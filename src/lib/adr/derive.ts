import { criterionLabel, seriousnessState, sortFollowUps } from "./pvCapture";
import type { AdrCase } from "./types";
import { assessmentState, SCALES } from "./completion";
import {
  hartwigLevel,
  hartwigSeverity,
  naranjoCategory,
  naranjoScore,
  schumockCategory,
  whoUmcCategory,
} from "./assessments";

export interface Derived {
  naranjoScore?: number;
  naranjo?: string;
  who?: string;
  hartwigLevel?: number;
  severity?: string;
  preventability?: string;
  assessedCount: number; // of 4 scales
}

export function derive(c: AdrCase): Derived {
  const a = c.assessments;
  const d: Derived = { assessedCount: 0 };
  if (a.naranjo && assessmentState(a, "naranjo") === "Completed") {
    d.naranjoScore = naranjoScore(a.naranjo);
    d.naranjo = naranjoCategory(d.naranjoScore);
    d.assessedCount++;
  }
  if (a.who && assessmentState(a, "who") === "Completed") {
    d.who = whoUmcCategory(a.who);
    d.assessedCount++;
  }
  if (a.hartwig && assessmentState(a, "hartwig") === "Completed") {
    d.hartwigLevel = hartwigLevel(a.hartwig);
    d.severity = hartwigSeverity(d.hartwigLevel);
    d.assessedCount++;
  }
  if (a.schumock && assessmentState(a, "schumock") === "Completed") {
    d.preventability = schumockCategory(a.schumock);
    d.assessedCount++;
  }
  return d;
}

export function status(c: AdrCase) {
  const n = derive(c).assessedCount;
  return n === 4 ? "Assessed" : n > 0 ? "Partial" : SCALES.some((s) => c.assessments[s]) ? "Incomplete" : "Pending";
}

export function countBy<T>(items: T[], key: (t: T) => string | undefined) {
  const m = new Map<string, number>();
  for (const it of items) {
    const k = key(it);
    if (!k) continue;
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return [...m.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
}

export function monthlyTrend(cases: AdrCase[], months = 12) {
  const now = new Date();
  const buckets: { key: string; label: string; total: number; serious: number }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    buckets.push({
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      label: d.toLocaleString("en", { month: "short" }),
      total: 0,
      serious: 0,
    });
  }
  for (const c of cases) {
    const b = buckets.find((x) => x.key === c.reportDate.slice(0, 7));
    if (b) {
      b.total++;
      if (c.serious) b.serious++;
    }
  }
  return buckets;
}

export function flatRows(cases: AdrCase[]) {
  return cases.map((c) => {
    const d = derive(c);
    return {
      "Case No": c.caseNumber,
      "Patient code": c.patientCode,
      "Age group": c.ageGroup,
      Sex: c.sex,
      Setting: c.setting,
      Department: c.department,
      "Report date": c.reportDate,
      "Onset date": c.onsetDate,
      Reaction: c.reaction,
      SOC: c.soc,
      "Initial serious flag": c.serious ? "Yes" : "No",
      "Seriousness review": seriousnessState(c.seriousness, c.serious),
      "Seriousness criteria": (c.seriousness?.criteria ?? []).map(criterionLabel).join("; "),
      Outcome: c.outcome,
      "Suspected drugs": c.drugs.map((x) => `${x.name} ${x.dose} ${x.route}`.trim()).join("; "),
      "Concomitant drugs": (c.concomitant ?? []).map((x) => `${x.name}${x.brandName ? ` (${x.brandName})` : ""} ${x.dose} ${x.route}`.trim()).join("; "),
      "Follow-ups": sortFollowUps(c.followUps ?? []).map((f) => `${f.date}: ${f.status}`).join("; "),
      "Relevant history": c.history ?? "",
      Management: c.management ?? "",
      "Lab findings": c.labFindings ?? "",
      "WHO-UMC": d.who ?? "",
      "Naranjo score": d.naranjoScore ?? "",
      Naranjo: d.naranjo ?? "",
      "Hartwig level": d.hartwigLevel ?? "",
      Severity: d.severity ?? "",
      Preventability: d.preventability ?? "",
      Status: status(c),
      "WHO review status": assessmentState(c.assessments, "who"),
      "Naranjo review status": assessmentState(c.assessments, "naranjo"),
      "Hartwig review status": assessmentState(c.assessments, "hartwig"),
      "Schumock review status": assessmentState(c.assessments, "schumock"),
    };
  });
}
