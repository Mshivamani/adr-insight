/**
 * Causality, severity and preventability scales.
 * All functions are pure and deterministic so they can be unit tested and
 * shown transparently in the UI. They support, never replace, clinical judgement.
 */

// ---------- Naranjo ADR Probability Scale (Naranjo et al., 1981) ----------
export type YNU = "yes" | "no" | "unknown";

export const NARANJO_QUESTIONS: { q: string; yes: number; no: number; unknown: number }[] = [
  { q: "Are there previous conclusive reports on this reaction?", yes: 1, no: 0, unknown: 0 },
  { q: "Did the adverse event appear after the suspected drug was administered?", yes: 2, no: -1, unknown: 0 },
  { q: "Did the reaction improve when the drug was discontinued or a specific antagonist was given?", yes: 1, no: 0, unknown: 0 },
  { q: "Did the reaction reappear when the drug was readministered?", yes: 2, no: -1, unknown: 0 },
  { q: "Are there alternative causes (other than the drug) that could on their own have caused the reaction?", yes: -1, no: 2, unknown: 0 },
  { q: "Did the reaction reappear when a placebo was given?", yes: -1, no: 1, unknown: 0 },
  { q: "Was the drug detected in blood (or other fluids) in toxic concentrations?", yes: 1, no: 0, unknown: 0 },
  { q: "Was the reaction more severe when the dose was increased or less severe when decreased?", yes: 1, no: 0, unknown: 0 },
  { q: "Did the patient have a similar reaction to the same or similar drugs in any previous exposure?", yes: 1, no: 0, unknown: 0 },
  { q: "Was the adverse event confirmed by any objective evidence?", yes: 1, no: 0, unknown: 0 },
];

export type NaranjoAnswers = YNU[]; // length 10

export function naranjoScore(answers: NaranjoAnswers): number {
  return NARANJO_QUESTIONS.reduce((s, item, i) => s + item[answers[i] ?? "unknown"], 0);
}

export type NaranjoCategory = "Definite" | "Probable" | "Possible" | "Doubtful";
export function naranjoCategory(score: number): NaranjoCategory {
  if (score >= 9) return "Definite";
  if (score >= 5) return "Probable";
  if (score >= 1) return "Possible";
  return "Doubtful";
}

// ---------- WHO-UMC causality ----------
export interface WhoUmcInput {
  infoStatus: "sufficient" | "pending" | "insufficient"; // pending = more data awaited; insufficient = cannot be supplemented
  temporalPlausible: YNU; // event/lab abnormality with plausible time relationship to drug intake
  alternativeExplains: YNU; // disease or other drugs could explain
  dechallengePositive: YNU; // response to withdrawal clinically plausible
  rechallengeOrDefinite: YNU; // positive rechallenge OR pharmacologically/phenomenologically definitive event
}

export type WhoCategory =
  | "Certain"
  | "Probable/Likely"
  | "Possible"
  | "Unlikely"
  | "Conditional/Unclassified"
  | "Unassessable/Unclassifiable";

export function whoUmcCategory(i: WhoUmcInput): WhoCategory {
  if (i.infoStatus === "insufficient") return "Unassessable/Unclassifiable";
  if (i.infoStatus === "pending") return "Conditional/Unclassified";
  if (i.temporalPlausible === "no") return "Unlikely";
  if (i.temporalPlausible === "unknown") return "Conditional/Unclassified";
  // temporal plausible
  if (i.alternativeExplains === "no" && i.dechallengePositive === "yes") {
    return i.rechallengeOrDefinite === "yes" ? "Certain" : "Probable/Likely";
  }
  if (i.alternativeExplains === "yes" && i.dechallengePositive !== "yes") {
    // still possible: plausible timing, though other causes could explain
    return "Possible";
  }
  return "Possible";
}

// ---------- Modified Hartwig & Siegel severity ----------
export interface HartwigInput {
  treatmentChanged: boolean; // suspected drug held, discontinued or otherwise changed
  antidoteOrTreatment: boolean; // antidote or other treatment required
  prolongedStayOrAdmission: boolean; // increased LOS ≥1 day OR ADR was reason for admission
  intensiveCare: boolean;
  permanentHarm: boolean;
  death: boolean;
}

export function hartwigLevel(i: HartwigInput): number {
  if (i.death) return 7;
  if (i.permanentHarm) return 6;
  if (i.intensiveCare) return 5;
  if (i.prolongedStayOrAdmission) return 4;
  if (i.antidoteOrTreatment) return 3;
  if (i.treatmentChanged) return 2;
  return 1;
}

export type Severity = "Mild" | "Moderate" | "Severe";
export function hartwigSeverity(level: number): Severity {
  if (level <= 2) return "Mild";
  if (level <= 4) return "Moderate";
  return "Severe";
}

// ---------- Modified Schumock & Thornton preventability ----------
export const SCHUMOCK_A = [
  "Was there a history of allergy or previous reaction to the drug?",
  "Was the drug involved inappropriate for the patient's clinical condition?",
  "Was the dose, route or frequency inappropriate for age, weight or disease state?",
  "Was a toxic serum drug concentration (or laboratory monitoring value) documented?",
] as const;
export const SCHUMOCK_B = [
  "Was required therapeutic drug monitoring or other necessary laboratory testing not performed?",
  "Was a drug interaction involved in the ADR?",
  "Was poor compliance involved in the ADR?",
  "Were preventive measures not prescribed or administered to the patient?",
] as const;

export interface SchumockInput {
  a: boolean[];
  b: boolean[];
}

export type Preventability = "Definitely preventable" | "Probably preventable" | "Not preventable";
export function schumockCategory(i: SchumockInput): Preventability {
  if (i.a.some(Boolean)) return "Definitely preventable";
  if (i.b.some(Boolean)) return "Probably preventable";
  return "Not preventable";
}

// ---------- Defaults ----------
export const emptyNaranjo = (): NaranjoAnswers => Array(10).fill("unknown");
export const emptyWho = (): WhoUmcInput => ({
  infoStatus: "sufficient",
  temporalPlausible: "unknown",
  alternativeExplains: "unknown",
  dechallengePositive: "unknown",
  rechallengeOrDefinite: "unknown",
});
export const emptyHartwig = (): HartwigInput => ({
  treatmentChanged: false,
  antidoteOrTreatment: false,
  prolongedStayOrAdmission: false,
  intensiveCare: false,
  permanentHarm: false,
  death: false,
});
export const emptySchumock = (): SchumockInput => ({ a: [false, false, false, false], b: [false, false, false, false] });
