import { describe, expect, it } from "vitest";
import { emptyHartwig, emptyNaranjo, emptySchumock, emptyWho, schumockCategory } from "@/lib/adr/assessments";
import { assessmentState, decodeAssessment, encodeAssessment, HARTWIG_KEYS, requiredItems, SCALES, type Scale } from "@/lib/adr/completion";
import { derive, status, flatRows } from "@/lib/adr/derive";
import { assessmentPayload, rowToCase } from "@/lib/adr/store";
import { buildDemoCases } from "@/lib/adr/demo";
import type { Assessments } from "@/lib/adr/types";

const review = (a: Assessments, scale: Scale, confirmed = true): Assessments => ({ ...a, review: { ...a.review, [scale]: { version: 2, reviewed: requiredItems(scale), confirmed } } });
const noHartwig = (): NonNullable<Assessments["hartwig"]> => ({ treatmentChanged: "no", antidoteOrTreatment: "no", prolongedStayOrAdmission: "no", intensiveCare: "no", permanentHarm: "no", death: "no" });
const noSchumock = () => ({ a: [false, false, false, false], b: [false, false, false, false] });
const legacyDemoCase = () => {
  const c = buildDemoCases(1)[0];
  if (!c) throw new Error("Missing legacy demo fixture");
  return {
    ...c,
    assessments: {
      who: { infoStatus: "sufficient" as const, temporalPlausible: "yes" as const, alternativeExplains: "no" as const, dechallengePositive: "no" as const, rechallengeOrDefinite: "unknown" as const },
      naranjo: Array(10).fill("no"),
      hartwig: noHartwig(),
      schumock: noSchumock(),
    },
  };
};

describe("assessment review gates", () => {
  it.each(SCALES)("%s absent/default/legacy is not completed", (scale) => {
    expect(assessmentState({}, scale)).toBe("Not assessed");
    const defaults: Assessments = { who: emptyWho(), naranjo: emptyNaranjo(), hartwig: emptyHartwig(), schumock: emptySchumock() };
    expect(assessmentState(defaults, scale)).toBe("Incomplete");
    const legacy = legacyDemoCase();
    expect(assessmentState(legacy.assessments, scale)).toBe("Incomplete");
    expect(assessmentState(review(defaults, scale), scale)).toBe("Incomplete");
  });
  it("Naranjo all Unknown is incomplete even after confirmation", () => {
    expect(assessmentState(review({ naranjo: Array(10).fill("unknown") }, "naranjo"), "naranjo")).toBe("Incomplete");
    expect(assessmentState(review({ naranjo: ["no", ...Array(9).fill("unknown")] }, "naranjo"), "naranjo")).toBe("Completed");
  });
  it("requires every Naranjo item to be reviewed and confirmation", () => {
    const a = review({ naranjo: Array(10).fill("no") }, "naranjo", false);
    expect(assessmentState(a, "naranjo")).toBe("Incomplete");
    expect(assessmentState({ ...a, review: { naranjo: { version: 2, confirmed: true, reviewed: ["0"] } } }, "naranjo")).toBe("Incomplete");
  });
  it("WHO distinguishes pending, unassessable and completed", () => {
    const who = { infoStatus: "sufficient" as const, temporalPlausible: "yes" as const, alternativeExplains: "no" as const, dechallengePositive: "yes" as const, rechallengeOrDefinite: "unknown" as const };
    expect(assessmentState(review({ who }, "who"), "who")).toBe("Completed");
    expect(assessmentState(review({ who: { ...who, temporalPlausible: "unknown" } }, "who"), "who")).toBe("Pending");
    expect(assessmentState(review({ who: { ...who, infoStatus: "pending" } }, "who", false), "who")).toBe("Pending");
    expect(assessmentState(review({ who: { ...who, infoStatus: "insufficient" } }, "who"), "who")).toBe("Unassessable");
  });
  it("explicit reviewed No establishes Level 1, but Unknown does not", () => {
    expect(assessmentState(review({ hartwig: noHartwig() }, "hartwig"), "hartwig")).toBe("Completed");
    expect(assessmentState(review({ hartwig: { ...noHartwig(), death: "unknown" } }, "hartwig"), "hartwig")).toBe("Incomplete");
  });
  it("Schumock keeps A precedence, never interprets Unknown as No", () => {
    expect(assessmentState(review({ schumock: noSchumock() }, "schumock"), "schumock")).toBe("Completed");
    const uncertain = { a: ["unknown", "no", "no", "no"] as const, b: ["yes", "no", "no", "no"] as const };
    expect(assessmentState(review({ schumock: { a: [...uncertain.a], b: [...uncertain.b] } }, "schumock"), "schumock")).toBe("Incomplete");
    const positive = { a: ["yes", "unknown", "no", "no"] as const, b: ["yes", "unknown", "no", "no"] as const };
    expect(schumockCategory({ a: [...positive.a], b: [...positive.b] })).toBe("Definitely preventable");
    expect(assessmentState(review({ schumock: { a: [...positive.a], b: [...positive.b] } }, "schumock"), "schumock")).toBe("Completed");
    expect(assessmentState(review({ schumock: { a: ["no", "no", "no", "no"], b: ["yes", "unknown", "no", "no"] } }, "schumock"), "schumock")).toBe("Completed");
  });
});

describe("persistence and counts", () => {
  it("round-trips completed and draft metadata through case-linked rows", () => {
    const c = legacyDemoCase();
    const a = review(review({ naranjo: Array(10).fill("no"), hartwig: noHartwig() }, "naranjo"), "hartwig", false);
    const payload = assessmentPayload(a);
    const back = rowToCase({ id: c.id, case_number: c.caseNumber, patient_code: c.patientCode, age_group: c.ageGroup, sex: c.sex, setting: c.setting, department: c.department, report_date: c.reportDate, onset_date: c.onsetDate, reaction: c.reaction, soc: c.soc, serious: c.serious, outcome: c.outcome, notes: c.notes, created_at: c.createdAt, updated_at: c.updatedAt, case_drugs: [], case_assessments: JSON.parse(JSON.stringify(Object.entries(payload).map(([scale, v]) => ({ scale, answers: v.answers })))) });
    expect(back.id).toBe(c.id);
    expect(back.assessments).toEqual(a);
    expect(derive(back).assessedCount).toBe(1);
    expect(derive(back).naranjo).toBe("Possible"); // all No totals 1
    expect(derive(back).severity).toBeUndefined();
    expect(payload["hartwig"]?.result).toBe("Incomplete");
    expect(payload["hartwig"]?.score).toBeNull();
    expect(status(back)).toBe("Partial");
    expect(flatRows([back])[0]?.["Hartwig review status"]).toBe("Incomplete");
  });
  it("legacy answers are preserved but never counted or re-saved as final", () => {
    const c = buildDemoCases(1)[0];
    if (!c) throw new Error("Missing fixture");
    expect(derive(c).assessedCount).toBe(0);
    expect(status(c)).toBe("Incomplete");
    const a: Assessments = {};
    const raw = ["unknown", ...Array(9).fill("unknown")];
    decodeAssessment(a, "naranjo", raw);
    expect(encodeAssessment(a, "naranjo")).toEqual(raw);
    expect(assessmentPayload(a)["naranjo"]?.result).toBe("Incomplete");
    expect(assessmentPayload(a)["naranjo"]?.score).toBeNull();
  });
});
import { assessmentState as demoState, SCALES as DEMO_SCALES } from "@/lib/adr/completion";
describe("demo seed assessments", () => {
  it("every assessed demo case passes all four completion gates", () => {
    const assessed = buildDemoCases().filter((c) => c.assessments.naranjo);
    expect(assessed.length).toBeGreaterThan(15);
    for (const c of assessed) for (const s of DEMO_SCALES) expect(demoState(c.assessments, s)).toBe("Completed");
  });
  it("no demo Naranjo worksheet is all Unknown", () => {
    for (const c of buildDemoCases()) if (c.assessments.naranjo) expect(c.assessments.naranjo.every((v) => v === "unknown")).toBe(false);
  });
});
