/** Pure helpers for follow-up entries and seriousness review. No inference from severity, outcome or free text. */

export const SERIOUS_CRITERIA = [
  { key: "death", label: "Death" },
  { key: "life_threatening", label: "Life-threatening" },
  { key: "hospitalisation", label: "Initial or prolonged hospitalisation" },
  { key: "disability", label: "Persistent or significant disability/incapacity" },
  { key: "congenital_anomaly", label: "Congenital anomaly / birth defect" },
  { key: "medically_important", label: "Other medically important event" },
] as const;
export type SeriousCriterion = (typeof SERIOUS_CRITERIA)[number]["key"];

export interface SeriousnessReview {
  criteria: SeriousCriterion[];
  notSerious: boolean;
  evidence: string;
  reviewer: string;
  reviewDate: string;
}

export const FOLLOWUP_STATUSES = ["Improved", "Recovered", "Worsened", "Ongoing", "Unknown"] as const;
export type FollowUpStatus = (typeof FOLLOWUP_STATUSES)[number];

export interface FollowUp {
  id: string;
  date: string;
  status: FollowUpStatus;
  treatmentChange: string;
  note: string;
  recordedAt: string;
}

/** Heuristics that flag likely direct identifiers in free text. */
export const IDENTIFIER_PATTERNS = [/\b\d{7,}\b/, /@\w+\.\w+/, /\+?\d[\d\s-]{8,}\d/, /\b(mr|mrs|ms|miss)\.?\s+[A-Z]/i];
export const looksIdentifying = (text: string) => IDENTIFIER_PATTERNS.some((r) => r.test(text));

const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

export type SeriousnessState = "Not assessed" | "Needs criteria review" | "Serious" | "Not serious";

/**
 * State of the seriousness review. The legacy yes/no flag is never converted:
 * it only surfaces as "Needs criteria review" until a reviewer completes the panel.
 */
export function seriousnessState(review: SeriousnessReview | undefined, legacySerious: boolean): SeriousnessState {
  if (review && validateSeriousness(review).length === 0) return review.notSerious ? "Not serious" : "Serious";
  return legacySerious ? "Needs criteria review" : "Not assessed";
}

export function validateSeriousness(s: SeriousnessReview): string[] {
  const e: string[] = [];
  const valid = new Set<string>(SERIOUS_CRITERIA.map((c) => c.key));
  if (s.criteria.some((c) => !valid.has(c))) e.push("Unknown seriousness criterion.");
  if (s.notSerious && s.criteria.length) e.push("Choose criteria or “Not serious”, not both.");
  if (!s.notSerious && !s.criteria.length) e.push("Tick at least one criterion, or mark “Reviewed: not serious”.");
  if (!s.reviewer.trim()) e.push("Enter the reviewer.");
  if (!isDate(s.reviewDate)) e.push("Enter the review date.");
  if (s.evidence.length > 1000) e.push("Evidence note is too long (max 1000 characters).");
  if (s.reviewer.length > 80) e.push("Reviewer is too long (max 80 characters).");
  if (looksIdentifying(s.evidence)) e.push("Evidence note looks like it may contain a patient identifier. Please remove it.");
  return e;
}

/** Only rules the approved form supports: a valid date, a listed status, length and identifier checks. */
export function validateFollowUp(f: Pick<FollowUp, "date" | "status" | "treatmentChange" | "note">): string[] {
  const e: string[] = [];
  if (!isDate(f.date)) e.push("Enter the follow-up date.");
  if (!(FOLLOWUP_STATUSES as readonly string[]).includes(f.status)) e.push("Choose a follow-up status.");
  if (f.treatmentChange.length > 500) e.push("Treatment change is too long (max 500 characters).");
  if (f.note.length > 1000) e.push("Note is too long (max 1000 characters).");
  if (looksIdentifying(`${f.treatmentChange} ${f.note}`)) e.push("Text looks like it may contain a patient identifier. Please remove it.");
  return e;
}

/** Newest first by follow-up date, then by when it was recorded. Never drops entries. */
export function sortFollowUps(list: FollowUp[]): FollowUp[] {
  return [...list].sort((a, b) => b.date.localeCompare(a.date) || b.recordedAt.localeCompare(a.recordedAt));
}

export const criterionLabel = (k: string) => SERIOUS_CRITERIA.find((c) => c.key === k)?.label ?? k;
