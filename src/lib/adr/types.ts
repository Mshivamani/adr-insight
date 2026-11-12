import type {
  HartwigInput,
  NaranjoAnswers,
  SchumockInput,
  WhoUmcInput,
} from "./assessments";
import type { FollowUp, SeriousnessReview } from "./pvCapture";

export type Sex = "Male" | "Female" | "Other" | "Not recorded";

export const AGE_GROUPS = [
  "0–1 y",
  "2–11 y",
  "12–17 y",
  "18–44 y",
  "45–64 y",
  "65–74 y",
  "≥75 y",
  "Not recorded",
] as const;
export type AgeGroup = (typeof AGE_GROUPS)[number];

export const SETTINGS = ["Inpatient", "Outpatient", "Emergency", "ICU", "Community"] as const;

export const SOC = [
  "Skin & subcutaneous",
  "Gastrointestinal",
  "Nervous system",
  "Cardiac",
  "Renal & urinary",
  "Hepatobiliary",
  "Blood & lymphatic",
  "Metabolism & nutrition",
  "Immune system",
  "Respiratory",
  "Musculoskeletal",
  "General / other",
] as const;

export const OUTCOMES = [
  "Recovered",
  "Recovering",
  "Not recovered",
  "Recovered with sequelae",
  "Fatal",
  "Unknown",
] as const;
export type Outcome = (typeof OUTCOMES)[number];

export const DRUG_ACTIONS = ["Withdrawn", "Dose reduced", "Dose unchanged", "Unknown"] as const;
export const ROUTES = ["Oral", "IV", "IM", "SC", "Topical", "Inhaled", "Other"] as const;

export interface SuspectedDrug {
  id: string;
  name: string;
  /** Brand name, only if recorded. Optional. */
  brandName?: string;
  dose: string;
  route: string;
  frequency: string;
  indication: string;
  startDate: string;
  stopDate: string;
  action: (typeof DRUG_ACTIONS)[number];
}

export interface Assessments {
  review?: Partial<Record<"who" | "naranjo" | "hartwig" | "schumock", { version: 2; reviewed: string[]; confirmed: boolean }>>;
  who?: WhoUmcInput;
  naranjo?: NaranjoAnswers;
  hartwig?: HartwigInput;
  schumock?: SchumockInput;
}

export type CaseStatus = "Draft" | "Under assessment" | "Assessed";

export interface AdrCase {
  id: string;
  caseNumber: string;
  patientCode: string;
  ageGroup: AgeGroup;
  sex: Sex;
  setting: string;
  department: string;
  reportDate: string;
  onsetDate: string;
  reaction: string;
  soc: string;
  serious: boolean;
  outcome: Outcome;
  drugs: SuspectedDrug[];
  /** Concomitant (non-suspected) medications. Optional for older/demo records. */
  concomitant?: SuspectedDrug[];
  notes: string;
  /** Relevant medical history / comorbidities (no identifiers). */
  history?: string;
  /** Management of the reaction (treatment given, drug withdrawn, etc.). */
  management?: string;
  /** Relevant laboratory findings. */
  labFindings?: string;
  assessments: Assessments;
  /** Seriousness review (ICH criteria), separate from Hartwig severity. */
  seriousness?: SeriousnessReview;
  /** Dated follow-up entries; append-only. */
  followUps?: FollowUp[];
  createdAt: string;
  updatedAt: string;
}
