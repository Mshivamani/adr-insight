import { useSyncExternalStore } from "react";
import type { AdrCase } from "./types";
import { buildDemoCases } from "./demo";

/**
 * Browser-local storage only. There is no server, no authentication and no
 * shared persistence. Two isolated workspaces: "local" (your own entries in
 * this browser) and "demo" (fictional records, resettable).
 */
export type Workspace = "local" | "demo";

const KEY = (w: Workspace) => `adr-insight:cases:${w}`;
const MODE_KEY = "adr-insight:workspace";

type State = { workspace: Workspace; cases: AdrCase[]; ready: boolean };
const SERVER_STATE: State = { workspace: "demo", cases: [], ready: false };
let state: State = SERVER_STATE;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function read(w: Workspace): AdrCase[] {
  try {
    const raw = localStorage.getItem(KEY(w));
    if (raw) return JSON.parse(raw) as AdrCase[];
  } catch {
    /* ignore corrupt storage */
  }
  if (w === "demo") {
    const seeded = buildDemoCases();
    localStorage.setItem(KEY(w), JSON.stringify(seeded));
    return seeded;
  }
  return [];
}

function init() {
  if (state.ready || typeof window === "undefined") return;
  const w = (localStorage.getItem(MODE_KEY) as Workspace) || "demo";
  state = { workspace: w, cases: read(w), ready: true };
}

function persist(cases: AdrCase[]) {
  localStorage.setItem(KEY(state.workspace), JSON.stringify(cases));
  state = { ...state, cases };
  emit();
}

export const adrStore = {
  subscribe(l: () => void) {
    listeners.add(l);
    if (!state.ready) {
      init();
      queueMicrotask(emit);
    }
    return () => listeners.delete(l);
  },
  get: () => state,
  setWorkspace(w: Workspace) {
    localStorage.setItem(MODE_KEY, w);
    state = { workspace: w, cases: read(w), ready: true };
    emit();
  },
  upsert(c: AdrCase) {
    const exists = state.cases.some((x) => x.id === c.id);
    persist(exists ? state.cases.map((x) => (x.id === c.id ? c : x)) : [c, ...state.cases]);
  },
  remove(id: string) {
    persist(state.cases.filter((x) => x.id !== id));
  },
  resetDemo() {
    if (state.workspace !== "demo") return;
    persist(buildDemoCases());
  },
  clearLocal() {
    if (state.workspace !== "local") return;
    persist([]);
  },
};

export function useAdr() {
  return useSyncExternalStore(adrStore.subscribe, adrStore.get, () => SERVER_STATE);
}

export function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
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
