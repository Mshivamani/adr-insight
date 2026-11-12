import { describe, expect, it } from "vitest";
import { seriousnessState, sortFollowUps, validateFollowUp, validateSeriousness, type FollowUp, type SeriousnessReview } from "@/lib/adr/pvCapture";
import { casePayload, keepPv, rowToCase } from "@/lib/adr/store";
import { buildDemoCases } from "@/lib/adr/demo";
import { derive } from "@/lib/adr/derive";

const review = (p: Partial<SeriousnessReview> = {}): SeriousnessReview => ({ criteria: ["hospitalisation"], notSerious: false, evidence: "", reviewer: "R1", reviewDate: "2026-01-10", ...p });

describe("seriousness review", () => {
  it("is not assessed without a review, and never inferred from severity or outcome", () => {
    const c = buildDemoCases(5).find((x) => !x.serious && !x.seriousness);
    expect(c).toBeDefined();
    expect(seriousnessState(undefined, false)).toBe("Not assessed");
    expect(seriousnessState(c?.seriousness, c?.serious ?? false)).toBe("Not assessed");
  });
  it("keeps a legacy serious flag as needing review instead of converting it", () => {
    expect(seriousnessState(undefined, true)).toBe("Needs criteria review");
    expect(seriousnessState(review({ reviewDate: "" }), true)).toBe("Needs criteria review");
  });
  it("allows multiple criteria and a reviewed not-serious outcome", () => {
    expect(seriousnessState(review({ criteria: ["death", "medically_important"] }), false)).toBe("Serious");
    expect(seriousnessState(review({ criteria: [], notSerious: true }), true)).toBe("Not serious");
  });
  it("requires criteria or not-serious (not both), reviewer and review date", () => {
    expect(validateSeriousness(review({ criteria: [] }))).not.toHaveLength(0);
    expect(validateSeriousness(review({ notSerious: true }))).not.toHaveLength(0);
    expect(validateSeriousness(review({ reviewer: " " }))).not.toHaveLength(0);
    expect(validateSeriousness(review({ reviewDate: "" }))).not.toHaveLength(0);
    expect(validateSeriousness(review())).toHaveLength(0);
  });
});

describe("follow-ups", () => {
  const base = { date: "2026-02-01", status: "Improved" as const, treatmentChange: "", note: "" };
  it("needs only a valid date and a listed status; text is optional", () => {
    expect(validateFollowUp(base)).toHaveLength(0);
    expect(validateFollowUp({ ...base, date: "" })).not.toHaveLength(0);
    expect(validateFollowUp({ ...base, status: "Better" as never })).not.toHaveLength(0);
    expect(validateFollowUp({ ...base, date: "2020-01-01" })).toHaveLength(0); // no unsupported date window
  });
  it("blocks likely identifiers in notes", () => {
    expect(validateFollowUp({ ...base, note: "call +91 98765 43210" })).not.toHaveLength(0);
  });
  it("sorts newest first and keeps every entry", () => {
    const l: FollowUp[] = [
      { id: "a", date: "2026-01-01", status: "Ongoing", treatmentChange: "", note: "", recordedAt: "1" },
      { id: "b", date: "2026-01-05", status: "Recovered", treatmentChange: "", note: "", recordedAt: "2" },
      { id: "c", date: "2026-01-05", status: "Improved", treatmentChange: "", note: "", recordedAt: "1" },
    ];
    expect(sortFollowUps(l).map((x) => x.id)).toEqual(["b", "c", "a"]);
  });
});

describe("case saves never overwrite follow-ups or seriousness", () => {
  it("case payload excludes follow-ups and seriousness", () => {
    const c = { ...buildDemoCases(2)[1]!, followUps: [{ id: "f", date: "2026-01-01", status: "Ongoing" as const, treatmentChange: "", note: "", recordedAt: "x" }], seriousness: review() };
    const p = casePayload(c) as Record<string, unknown>;
    expect(p).not.toHaveProperty("followUps");
    expect(p).not.toHaveProperty("seriousness");
  });
  it("demo edit keeps stored follow-ups and review", () => {
    const stored = { ...buildDemoCases(1)[0]!, followUps: [{ id: "f", date: "2026-01-01", status: "Ongoing" as const, treatmentChange: "", note: "", recordedAt: "x" }], seriousness: review() };
    const edited = { ...stored, reaction: "changed", followUps: [], seriousness: undefined };
    const merged = keepPv(edited as never, stored);
    expect(merged.reaction).toBe("changed");
    expect(merged.followUps).toHaveLength(1);
    expect(merged.seriousness?.criteria).toEqual(["hospitalisation"]);
  });
  it("database rows load brand name, follow-ups and seriousness; Hartwig untouched", () => {
    const c = rowToCase({
      id: "1", case_number: "X", patient_code: "P", age_group: "Not recorded", sex: "Not recorded", setting: "Inpatient", department: "", report_date: "2026-01-01", onset_date: null,
      reaction: "r", soc: "General / other", serious: true, outcome: "Unknown", notes: "", created_at: "t", updated_at: "t", case_assessments: [],
      case_drugs: [{ id: "d", role: "concomitant", position: 1, name: "metformin", brand_name: "", dose: "", route: "Oral", frequency: "", indication: "", start_date: null, stop_date: null, action: "Unknown" }],
      case_followups: [{ id: "f", followup_date: "2026-01-03", status: "Worsened", treatment_change: "", note: "", created_at: "t" }],
      case_seriousness: { criteria: ["life_threatening"], not_serious: false, evidence: "", reviewer: "R", review_date: "2026-01-02" },
    } as never);
    expect(c.concomitant?.[0]?.brandName).toBe("");
    expect(c.followUps).toHaveLength(1);
    expect(seriousnessState(c.seriousness, c.serious)).toBe("Serious");
    expect(derive(c).severity).toBeUndefined();
  });
});
