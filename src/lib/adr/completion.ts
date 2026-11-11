import type { Assessments } from "./types";
import { isNo, isYes } from "./assessments";

export type Scale = "who" | "naranjo" | "hartwig" | "schumock";
export const SCALES: Scale[] = ["who", "naranjo", "hartwig", "schumock"];
export const WHO_KEYS = ["infoStatus", "temporalPlausible", "alternativeExplains", "dechallengePositive", "rechallengeOrDefinite"] as const;
export const HARTWIG_KEYS = ["treatmentChanged", "antidoteOrTreatment", "prolongedStayOrAdmission", "intensiveCare", "permanentHarm", "death"] as const;
export const requiredItems = (scale: Scale): string[] => scale === "who" ? [...WHO_KEYS] : scale === "hartwig" ? [...HARTWIG_KEYS] : scale === "naranjo" ? Array.from({ length: 10 }, (_, i) => String(i)) : ["a0", "a1", "a2", "a3", "b0", "b1", "b2", "b3"];
export type AssessmentState = "Not assessed" | "Incomplete" | "Pending" | "Unassessable" | "Completed";

/** One gate for UI, counts, exports and storage. Historic answers never imply review. */
export function assessmentState(a: Assessments, scale: Scale): AssessmentState {
  const value = a[scale];
  if (!value) return "Not assessed";
  const review = a.review?.[scale];
  if (review?.version !== 2 || !requiredItems(scale).every((k) => review.reviewed.includes(k))) return "Incomplete";
  if (scale === "naranjo") {
    const answers = a.naranjo;
    if (!answers || answers.length !== 10 || !answers.every((v) => v === "yes" || v === "no" || v === "unknown") || answers.every((v) => v === "unknown")) return "Incomplete";
  }
  if (scale === "who") {
    const who = a.who;
    if (!who || !["sufficient", "pending", "insufficient"].includes(who.infoStatus ?? "") || !WHO_KEYS.slice(1).every((k) => ["yes", "no", "unknown"].includes(String(who[k])))) return "Incomplete";
    if (who.infoStatus === "insufficient") return "Unassessable";
    if (who.infoStatus === "pending" || who.temporalPlausible === "unknown") return "Pending";
  }
  if (scale === "hartwig" && (!a.hartwig || !HARTWIG_KEYS.every((k) => isYes(a.hartwig?.[k] ?? null) || isNo(a.hartwig?.[k] ?? null)))) return "Incomplete";
  if (scale === "schumock") {
    const st = a.schumock;
    if (!st || st.a.length !== 4 || st.b.length !== 4 || ![...st.a, ...st.b].every((v) => isYes(v) || isNo(v) || v === "unknown")) return "Incomplete";
    // Unknown cannot establish a negative criterion or rule out a higher A category.
    if (!st.a.some(isYes) && (!st.a.every(isNo) || (!st.b.some(isYes) && !st.b.every(isNo)))) return "Incomplete";
  }
  return review.confirmed ? "Completed" : "Incomplete";
}

/** Versioned JSON envelope fits existing case_assessments.answers, including arrays. */
export function encodeAssessment(a: Assessments, scale: Scale): unknown {
  const review = a.review?.[scale];
  return review ? { version: 2, values: a[scale], reviewed: review.reviewed, confirmed: review.confirmed } : a[scale];
}

export function decodeAssessment(a: Assessments, scale: Scale, raw: unknown) {
  if (raw && typeof raw === "object" && "version" in raw && raw.version === 2 && "values" in raw) {
    Object.assign(a, { [scale]: raw.values });
    const reviewed = "reviewed" in raw && Array.isArray(raw.reviewed) ? raw.reviewed.filter((v): v is string => typeof v === "string") : [];
    a.review = { ...a.review, [scale]: { version: 2, reviewed, confirmed: "confirmed" in raw && raw.confirmed === true } };
  } else Object.assign(a, { [scale]: raw });
}