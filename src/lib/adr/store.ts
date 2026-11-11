import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type { AdrCase, Assessments, SuspectedDrug } from "./types";
import { assessmentState, decodeAssessment, encodeAssessment, SCALES } from "./completion";
import { buildDemoCases } from "./demo";
import {
  hartwigLevel,
  hartwigSeverity,
  naranjoCategory,
  naranjoScore,
  schumockCategory,
  whoUmcCategory,
} from "./assessments";

/**
 * Two fully separate workspaces:
 *  - "demo":  fictional records kept in this browser only (never sent to the database).
 *  - "cloud": real saved records in the database, scoped by sign-in and row-level security.
 */
export type Workspace = "demo" | "cloud";

export interface SessionUser {
  id: string;
  email: string;
  displayName: string | null;
  roles: string[];
  approval: "pending" | "approved" | "rejected";
}

type State = {
  workspace: Workspace;
  cases: AdrCase[];
  ready: boolean;
  loading: boolean;
  error: string | null;
  authReady: boolean;
  user: SessionUser | null;
};

const DEMO_KEY = "adr-insight:cases:demo";
const LEGACY_LOCAL_KEY = "adr-insight:cases:local";
const MODE_KEY = "adr-insight:workspace";

const SERVER_STATE: State = { workspace: "demo", cases: [], ready: false, loading: false, error: null, authReady: false, user: null };
let state: State = SERVER_STATE;
let started = false;
const listeners = new Set<() => void>();

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

/* ---------------- demo (browser-only, fictional) ---------------- */

function readDemo(): AdrCase[] {
  try {
    const raw = localStorage.getItem(DEMO_KEY);
    if (raw) return JSON.parse(raw) as AdrCase[];
  } catch {
    /* ignore corrupt storage */
  }
  const seeded = buildDemoCases();
  localStorage.setItem(DEMO_KEY, JSON.stringify(seeded));
  return seeded;
}
function writeDemo(cases: AdrCase[]) {
  localStorage.setItem(DEMO_KEY, JSON.stringify(cases));
  set({ cases });
}

/* ---------------- cloud (database) ---------------- */

type DrugRow = { id: string; role: string; position: number; name: string; dose: string; route: string; frequency: string; indication: string; start_date: string | null; stop_date: string | null; action: string };
type AssessRow = { scale: string; answers: Json };
type CaseRow = {
  id: string; case_number: string; patient_code: string; age_group: string; sex: string; setting: string; department: string;
  report_date: string; onset_date: string | null; reaction: string; soc: string; serious: boolean; outcome: string; notes: string; management?: string; lab_findings?: string; history?: string;
  created_at: string; updated_at: string; case_drugs: DrugRow[]; case_assessments: AssessRow[];
};

function toDrug(r: DrugRow): SuspectedDrug {
  return { id: r.id, name: r.name, dose: r.dose, route: r.route, frequency: r.frequency, indication: r.indication, startDate: r.start_date ?? "", stopDate: r.stop_date ?? "", action: r.action as SuspectedDrug["action"] };
}

export function rowToCase(r: CaseRow): AdrCase {
  const drugs = [...r.case_drugs].sort((a, b) => a.position - b.position);
  const assessments: Assessments = {};
  for (const a of r.case_assessments) {
    const scale = SCALES.find((s) => s === a.scale);
    if (scale) decodeAssessment(assessments, scale, a.answers);
  }
  return {
    id: r.id, caseNumber: r.case_number, patientCode: r.patient_code, ageGroup: r.age_group as AdrCase["ageGroup"], sex: r.sex as AdrCase["sex"],
    setting: r.setting, department: r.department, reportDate: r.report_date, onsetDate: r.onset_date ?? "", reaction: r.reaction, soc: r.soc,
    serious: r.serious, outcome: r.outcome as AdrCase["outcome"], notes: r.notes,
    management: r.management ?? "", labFindings: r.lab_findings ?? "", history: r.history ?? "",
    drugs: drugs.filter((d) => d.role === "suspect").map(toDrug),
    concomitant: drugs.filter((d) => d.role === "concomitant").map(toDrug),
    assessments, createdAt: r.created_at, updatedAt: r.updated_at,
  };
}

/** Results are always computed by the pure scoring functions, then stored next to the answers. */
export function assessmentPayload(a: Assessments) {
  const out: Record<string, { answers: unknown; result: string; score: number | null }> = {};
  if (a.who) out["who"] = { answers: a.who, result: whoUmcCategory(a.who), score: null };
  if (a.naranjo) { const s = naranjoScore(a.naranjo); out["naranjo"] = { answers: a.naranjo, result: naranjoCategory(s), score: s }; }
  if (a.hartwig) { const l = hartwigLevel(a.hartwig); out["hartwig"] = { answers: a.hartwig, result: hartwigSeverity(l), score: l }; }
  if (a.schumock) out["schumock"] = { answers: a.schumock, result: schumockCategory(a.schumock), score: null };
  for (const scale of SCALES) {
    const entry = out[scale];
    if (!entry) continue;
    entry.answers = encodeAssessment(a, scale);
    const completion = assessmentState(a, scale);
    if (completion !== "Completed") { entry.result = completion; entry.score = null; }
  }
  return out;
}

export function casePayload(c: AdrCase) {
  const drug = (role: string) => (d: SuspectedDrug) => ({ ...d, role });
  return {
    id: c.id, caseNumber: c.caseNumber, patientCode: c.patientCode, ageGroup: c.ageGroup, sex: c.sex, setting: c.setting,
    department: c.department, reportDate: c.reportDate, onsetDate: c.onsetDate, reaction: c.reaction, soc: c.soc,
    serious: c.serious, outcome: c.outcome, notes: c.notes,
    management: c.management ?? "", labFindings: c.labFindings ?? "", history: c.history ?? "",
    drugs: [...c.drugs.map(drug("suspect")), ...(c.concomitant ?? []).map(drug("concomitant"))],
    assessments: assessmentPayload(c.assessments),
  };
}

function friendly(msg: string) {
  if (/duplicate key.*case_number/i.test(msg)) return "That case number already exists. Reload and try again.";
  if (/JWT|not signed in/i.test(msg)) return "Your session has expired. Please sign in again.";
  if (/row-level security|permission/i.test(msg)) return "You do not have permission to change this record.";
  if (/Failed to fetch|NetworkError/i.test(msg)) return "Could not reach the database. Check your connection and try again.";
  return msg;
}

async function loadCloud() {
  if (!state.user) { set({ cases: [], ready: true, loading: false }); return; }
  set({ loading: true, error: null });
  const { data, error } = await supabase
    .from("adr_cases")
    .select("*, case_drugs(*), case_assessments(scale, answers)")
    .order("report_date", { ascending: false })
    .limit(5000);
  if (state.workspace !== "cloud") return;
  if (error) { set({ loading: false, ready: true, error: friendly(error.message) }); return; }
  set({ cases: (data as unknown as CaseRow[]).map(rowToCase), loading: false, ready: true, error: null });
}

async function loadUser(session: { user: { id: string; email?: string | undefined } } | null) {
  if (!session) { set({ user: null, authReady: true }); return; }
  const [{ data: roles }, { data: profile }] = await Promise.all([
    supabase.from("user_roles").select("role").eq("user_id", session.user.id),
    supabase.from("profiles").select("display_name, approval_status").eq("id", session.user.id).maybeSingle(),
  ]);
  const approval = (profile?.approval_status ?? "pending") as SessionUser["approval"];
  set({ user: { id: session.user.id, email: session.user.email ?? "", displayName: profile?.display_name ?? null, roles: (roles ?? []).map((r) => r.role), approval }, authReady: true });
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  const stored = localStorage.getItem(MODE_KEY);
  const workspace: Workspace = stored === "demo" ? "demo" : stored ? "cloud" : "demo";
  state = { ...state, workspace, ...(workspace === "demo" ? { cases: readDemo(), ready: true } : {}) };
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === "TOKEN_REFRESHED") return;
    // Defer Supabase calls out of the auth callback to avoid client deadlocks.
    setTimeout(async () => {
      const prev = state.user?.id;
      await loadUser(session);
      if (state.workspace === "cloud" && (event === "INITIAL_SESSION" || prev !== state.user?.id || !state.ready)) {
        if (!state.user) set({ cases: [], ready: true });
        else await loadCloud();
      }
    }, 0);
  });
}

export const adrStore = {
  subscribe(l: () => void) {
    listeners.add(l);
    if (!started) { start(); queueMicrotask(() => listeners.forEach((x) => x())); }
    return () => listeners.delete(l);
  },
  get: () => state,
  async setWorkspace(w: Workspace) {
    localStorage.setItem(MODE_KEY, w);
    if (w === "demo") { set({ workspace: w, cases: readDemo(), ready: true, error: null, loading: false }); return; }
    set({ workspace: w, cases: [], ready: false, error: null });
    await loadCloud();
  },
  reload: () => (state.workspace === "cloud" ? loadCloud() : Promise.resolve()),
  /** Resolves only after the database confirms the write. Throws a readable Error otherwise. */
  async upsert(c: AdrCase) {
    if (state.workspace === "demo") {
      const exists = state.cases.some((x) => x.id === c.id);
      writeDemo(exists ? state.cases.map((x) => (x.id === c.id ? c : x)) : [c, ...state.cases]);
      return;
    }
    if (!state.user) throw new Error("Please sign in to save records.");
    const { error } = await supabase.rpc("save_adr_case", { p: casePayload(c) as unknown as Json });
    if (error) throw new Error(friendly(error.message));
    await loadCloud();
  },
  async remove(id: string) {
    if (state.workspace === "demo") { writeDemo(state.cases.filter((x) => x.id !== id)); return; }
    const { data, error } = await supabase.from("adr_cases").delete().eq("id", id).select("id");
    if (error) throw new Error(friendly(error.message));
    if (!data?.length) throw new Error("The case was not deleted — it no longer exists or you do not have permission.");
    await loadCloud();
  },
  resetDemo() {
    if (state.workspace !== "demo") return;
    writeDemo(buildDemoCases());
  },
  /** Cases left over from the earlier browser-only "local workspace". */
  legacyLocal(): AdrCase[] {
    try { return JSON.parse(localStorage.getItem(LEGACY_LOCAL_KEY) ?? "[]") as AdrCase[]; } catch { return []; }
  },
  clearLegacyLocal() { localStorage.removeItem(LEGACY_LOCAL_KEY); },
  async importLegacyLocal() {
    if (!state.user) throw new Error("Please sign in first.");
    const items = adrStore.legacyLocal();
    let ok = 0; const failed: string[] = [];
    for (const c of items) {
      const fresh: AdrCase = { ...c, id: isUuid(c.id) ? c.id : uid(), drugs: c.drugs.map((d) => ({ ...d, id: isUuid(d.id) ? d.id : uid() })), concomitant: (c.concomitant ?? []).map((d) => ({ ...d, id: isUuid(d.id) ? d.id : uid() })) };
      const { error } = await supabase.rpc("save_adr_case", { p: casePayload(fresh) as unknown as Json });
      if (error) failed.push(`${c.caseNumber}: ${friendly(error.message)}`); else ok++;
    }
    await loadCloud();
    return { ok, failed };
  },
  async signOut() {
    await supabase.auth.signOut();
    set({ user: null, cases: state.workspace === "cloud" ? [] : state.cases });
  },
};

export function useAdr() {
  return useSyncExternalStore(adrStore.subscribe, adrStore.get, () => SERVER_STATE);
}

const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

export function uid() {
  return crypto.randomUUID();
}

/** Random, non-derivable pseudonymous code. Never built from name/ID/DOB. */
export function newPatientCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return "PT-" + Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

export function nextCaseNumber(cases: AdrCase[], date = new Date()) {
  const y = date.getFullYear();
  const nums = cases
    .map((c) => c.caseNumber.match(new RegExp(`^ADR-${y}-(\\d+)$`))?.[1])
    .filter(Boolean)
    .map(Number);
  const n = (nums.length ? Math.max(...nums) : 0) + 1;
  return `ADR-${y}-${String(n).padStart(4, "0")}`;
}
