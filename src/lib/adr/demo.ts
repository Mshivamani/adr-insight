import type { AdrCase, AgeGroup, Outcome, SuspectedDrug } from "./types";
import type { YNU } from "./assessments";
import type { Assessments } from "./types";
import { HARTWIG_KEYS, requiredItems } from "./completion";

/**
 * FICTIONAL teaching profiles, one per template (same index as TEMPLATES).
 * n = Naranjo answers (y/n/u), w = WHO alt/dechallenge/rechallenge (y/n/u),
 * h = Hartwig treatmentChanged/antidote/admission (y/n), a/b = Schumock A/B (y/n).
 * Results are computed by the existing scales, never stored.
 */
const PROFILES: { n: string; w: string; h: string; a: string; b: string }[] = [
  { n: "yyyunuuunu", w: "nyu", h: "yyn", a: "nnnn", b: "nnnn" }, // rash: Probable / Probable / L3 / Not prev.
  { n: "yyyuuuuynn", w: "nyu", h: "ynn", a: "nnnn", b: "nnnn" }, // nausea: Probable / Probable / L2
  { n: "yyyunuunnn", w: "nyu", h: "ynn", a: "nnnn", b: "nnnn" }, // cough: Probable / Probable / L2
  { n: "yyyuuunyny", w: "yyu", h: "yyn", a: "nnyn", b: "nnnn" }, // hypoglycaemia: Possible WHO / Definitely prev.
  { n: "yyyuyuyuny", w: "yyu", h: "yyy", a: "nnny", b: "ynnn" }, // AKI: Possible WHO / L4 / Definitely prev.
  { n: "yyyunuuuny", w: "nyu", h: "ynn", a: "nnnn", b: "ynnn" }, // liver enzymes: Probably prev.
  { n: "nyuuyuuunn", w: "yuu", h: "nnn", a: "nnnn", b: "nnnn" }, // dizziness: Naranjo Possible / L1
  { n: "yyyuuuuuny", w: "uyu", h: "yyy", a: "nnnn", b: "nnny" }, // GI bleed: L4 / Probably prev.
  { n: "yyyunuuuyu", w: "nyu", h: "yyn", a: "ynnn", b: "nnnn" }, // urticaria: prior allergy -> Definitely prev.
  { n: "yyyunuuyny", w: "nyu", h: "ynn", a: "nnnn", b: "nnnn" }, // bradycardia: Probable / L2
  { n: "yyyuuuuuny", w: "uyu", h: "yyn", a: "nnnn", b: "ynnn" }, // thrombocytopenia: Probably prev.
  { n: "yyyynuuunn", w: "nyy", h: "ynn", a: "nnnn", b: "nnnn" }, // myalgia: WHO Certain
  { n: "yyyynuuyny", w: "nyy", h: "yyn", a: "nnnn", b: "ynnn" }, // hypokalaemia: Naranjo Definite / Certain
  { n: "yyuunuuynu", w: "nuu", h: "ynn", a: "nnnn", b: "nnnn" }, // oedema: WHO Possible / L2
];
const ynu = (c: string): YNU => (c === "y" ? "yes" : c === "n" ? "no" : "unknown");
const confirmed = (scale: "who" | "naranjo" | "hartwig" | "schumock") => ({ version: 2 as const, reviewed: requiredItems(scale), confirmed: true });

function demoAssessments(i: number, serious: boolean, sequelae: boolean): Assessments {
  const p = PROFILES[i % PROFILES.length]!;
  const [alt, de, re] = [...p.w].map(ynu);
  const h = [...p.h].map((c) => (c === "y" ? "yes" : "no") as YNU);
  const hartwigVals: YNU[] = [h[0]!, h[1]!, serious ? "yes" : h[2]!, "no", sequelae ? "yes" : "no", "no"];
  return {
    naranjo: [...p.n].map(ynu),
    who: { infoStatus: "sufficient", temporalPlausible: "yes", alternativeExplains: alt!, dechallengePositive: de!, rechallengeOrDefinite: re! },
    hartwig: Object.fromEntries(HARTWIG_KEYS.map((k, j) => [k, hartwigVals[j]])) as unknown as NonNullable<Assessments["hartwig"]>,
    schumock: { a: [...p.a].map(ynu), b: [...p.b].map(ynu) },
    review: { who: confirmed("who"), naranjo: confirmed("naranjo"), hartwig: confirmed("hartwig"), schumock: confirmed("schumock") },
  };
}


/** Deterministic, clearly FICTIONAL demo records for training and UI demonstration. */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const TEMPLATES: { reaction: string; soc: string; drug: string; dose: string; route: string; indication: string }[] = [
  { reaction: "Maculopapular rash", soc: "Skin & subcutaneous", drug: "Amoxicillin", dose: "500 mg", route: "Oral", indication: "Respiratory infection" },
  { reaction: "Nausea and vomiting", soc: "Gastrointestinal", drug: "Metformin", dose: "500 mg", route: "Oral", indication: "Type 2 diabetes" },
  { reaction: "Dry cough", soc: "Respiratory", drug: "Enalapril", dose: "5 mg", route: "Oral", indication: "Hypertension" },
  { reaction: "Hypoglycaemia", soc: "Metabolism & nutrition", drug: "Gliclazide", dose: "80 mg", route: "Oral", indication: "Type 2 diabetes" },
  { reaction: "Acute kidney injury", soc: "Renal & urinary", drug: "Vancomycin", dose: "1 g", route: "IV", indication: "MRSA infection" },
  { reaction: "Elevated liver enzymes", soc: "Hepatobiliary", drug: "Isoniazid", dose: "300 mg", route: "Oral", indication: "Tuberculosis" },
  { reaction: "Dizziness", soc: "Nervous system", drug: "Amlodipine", dose: "5 mg", route: "Oral", indication: "Hypertension" },
  { reaction: "GI bleeding", soc: "Gastrointestinal", drug: "Diclofenac", dose: "50 mg", route: "Oral", indication: "Osteoarthritis pain" },
  { reaction: "Urticaria", soc: "Immune system", drug: "Ceftriaxone", dose: "1 g", route: "IV", indication: "Pneumonia" },
  { reaction: "Bradycardia", soc: "Cardiac", drug: "Metoprolol", dose: "50 mg", route: "Oral", indication: "Atrial fibrillation" },
  { reaction: "Thrombocytopenia", soc: "Blood & lymphatic", drug: "Heparin", dose: "5000 IU", route: "SC", indication: "VTE prophylaxis" },
  { reaction: "Myalgia", soc: "Musculoskeletal", drug: "Atorvastatin", dose: "40 mg", route: "Oral", indication: "Dyslipidaemia" },
  { reaction: "Hypokalaemia", soc: "Metabolism & nutrition", drug: "Furosemide", dose: "40 mg", route: "IV", indication: "Heart failure" },
  { reaction: "Peripheral oedema", soc: "General / other", drug: "Amlodipine", dose: "10 mg", route: "Oral", indication: "Hypertension" },
];
const CO_DRUGS = ["Paracetamol", "Omeprazole", "Aspirin", "Clopidogrel", "Warfarin", "Ciprofloxacin"];
const AGES: AgeGroup[] = ["18–44 y", "45–64 y", "65–74 y", "≥75 y", "12–17 y"];
const OUT: Outcome[] = ["Recovered", "Recovered", "Recovering", "Recovered", "Not recovered", "Unknown", "Recovered with sequelae"];
const DEPTS = ["Internal Medicine", "Surgery", "Cardiology", "Nephrology", "Infectious Diseases", "Geriatrics"];
export const DEMO_CASE_COUNT = 24;

/** Old random answers are still evaluated so the RNG sequence (dates, codes) stays stable. */
const legacyDraws = (_unused: unknown) => undefined;
const iso = (d: Date) => d.toISOString().slice(0, 10);

export function buildDemoCases(count = DEMO_CASE_COUNT): AdrCase[] {
  const r = rng(20261026);
  const pick = <T,>(a: readonly T[]): T => a[Math.floor(r() * a.length)] as T;
  const today = new Date();
  const out: AdrCase[] = [];
  for (let i = 0; i < count; i++) {
    const t = TEMPLATES[i % TEMPLATES.length] as (typeof TEMPLATES)[number];
    const daysAgo = Math.floor(r() * 330);
    const onset = new Date(today.getTime() - daysAgo * 864e5);
    const report = new Date(onset.getTime() + Math.floor(r() * 4) * 864e5);
    const start = new Date(onset.getTime() - (1 + Math.floor(r() * 10)) * 864e5);
    const drugs: SuspectedDrug[] = [
      { id: `d${i}a`, name: t.drug, dose: t.dose, route: t.route, frequency: "Once/twice daily", indication: t.indication, startDate: iso(start), stopDate: r() > 0.4 ? iso(onset) : "", action: r() > 0.35 ? "Withdrawn" : "Dose reduced" },
    ];
    if (r() > 0.6) {
      drugs.push({ id: `d${i}b`, name: pick(CO_DRUGS), dose: "Standard", route: "Oral", frequency: "Daily", indication: "Co-medication", startDate: iso(start), stopDate: "", action: "Dose unchanged" });
    }
    const serious = r() > 0.72;
    const assessed = i % 5 !== 4; // ~80% assessed, rest pending
    const yn = (p: number): YNU => (r() < p ? "yes" : r() < 0.5 ? "no" : "unknown");
    const outcome = pick(OUT);
    out.push({
      id: `demo-${i + 1}`,
      caseNumber: `DEMO-${String(i + 1).padStart(4, "0")}`,
      patientCode: `DEMO-PT-${String(1000 + Math.floor(r() * 9000))}`,
      ageGroup: pick(AGES),
      sex: r() > 0.5 ? "Female" : "Male",
      setting: serious ? "Inpatient" : pick(["Inpatient", "Outpatient", "Emergency"]),
      department: pick(DEPTS),
      reportDate: iso(report),
      onsetDate: iso(onset),
      reaction: t.reaction,
      soc: t.soc,
      serious,
      outcome,
      drugs,
      notes: "FICTIONAL demo record for training. Not a real patient.",
      assessments: assessed
        ? (legacyDraws({
            naranjo: [yn(0.7), "yes", yn(0.75), yn(0.15), r() > 0.5 ? "no" : "unknown", "unknown", "unknown", yn(0.3), yn(0.25), yn(0.5)],
            who: {
              infoStatus: "sufficient",
              temporalPlausible: "yes",
              alternativeExplains: r() > 0.6 ? "yes" : "no",
              dechallengePositive: yn(0.75),
              rechallengeOrDefinite: yn(0.15),
            },
            hartwig: {
              treatmentChanged: true,
              antidoteOrTreatment: r() > 0.5,
              prolongedStayOrAdmission: serious,
              intensiveCare: serious && r() > 0.7,
              permanentHarm: outcome === "Recovered with sequelae",
              death: false,
            },
            schumock: {
              a: [r() > 0.9, r() > 0.85, r() > 0.8, false],
              b: [r() > 0.8, drugs.length > 1 && r() > 0.5, r() > 0.9, r() > 0.85],
            },
          }), demoAssessments(i, serious, outcome === "Recovered with sequelae"))
        : {},
      // Fictional PV follow-up / seriousness examples on a few demo cases (no random draws, so other demo values stay stable).
      ...(i % 6 === 0
        ? { seriousness: serious
            ? { criteria: ["hospitalisation" as const], notSerious: false, evidence: "FICTIONAL demo: admitted for monitoring.", reviewer: "DEMO reviewer", reviewDate: iso(report) }
            : { criteria: [], notSerious: true, evidence: "FICTIONAL demo: managed without admission.", reviewer: "DEMO reviewer", reviewDate: iso(report) } }
        : {}),
      followUps: i % 4 === 1
        ? [
            { id: `f${i}a`, date: iso(new Date(report.getTime() + 3 * 864e5)), status: "Improved" as const, treatmentChange: "FICTIONAL: suspected drug withdrawn", note: "Demo follow-up entry.", recordedAt: report.toISOString() },
            { id: `f${i}b`, date: iso(new Date(report.getTime() + 10 * 864e5)), status: "Recovered" as const, treatmentChange: "", note: "Demo follow-up entry.", recordedAt: report.toISOString() },
          ]
        : [],
      createdAt: report.toISOString(),
      updatedAt: report.toISOString(),
    });
  }
  return out.sort((a, b) => b.reportDate.localeCompare(a.reportDate));
}
