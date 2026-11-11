import { describe, expect, it } from "vitest";
import {
  emptyHartwig,
  emptyNaranjo,
  hartwigLevel,
  hartwigSeverity,
  naranjoCategory,
  naranjoScore,
  schumockCategory,
  whoUmcCategory,
} from "@/lib/adr/assessments";

describe("Naranjo", () => {
  it("all unknown scores 0 = Doubtful", () => {
    expect(naranjoScore(emptyNaranjo())).toBe(0);
    expect(naranjoCategory(0)).toBe("Doubtful");
  });
  it("max score is 13 and Definite at ≥9", () => {
    const a = ["yes", "yes", "yes", "yes", "no", "no", "yes", "yes", "yes", "yes"] as const;
    expect(naranjoScore([...a])).toBe(13);
    expect(naranjoCategory(9)).toBe("Definite");
  });
  it("thresholds 5–8 Probable, 1–4 Possible", () => {
    expect(naranjoCategory(-1)).toBe("Doubtful");
    expect(naranjoCategory(0)).toBe("Doubtful");
    expect(naranjoCategory(8)).toBe("Probable");
    expect(naranjoCategory(5)).toBe("Probable");
    expect(naranjoCategory(4)).toBe("Possible");
    expect(naranjoCategory(1)).toBe("Possible");
  });
});

describe("WHO-UMC", () => {
  const base = {
    infoStatus: "sufficient" as const,
    temporalPlausible: "yes" as const,
    alternativeExplains: "no" as const,
    dechallengePositive: "yes" as const,
    rechallengeOrDefinite: "yes" as const,
  };
  it("Certain", () => expect(whoUmcCategory(base)).toBe("Certain"));
  it("Probable without rechallenge", () =>
    expect(whoUmcCategory({ ...base, rechallengeOrDefinite: "unknown" })).toBe("Probable/Likely"));
  it("Possible when alternative explains", () =>
    expect(whoUmcCategory({ ...base, alternativeExplains: "yes" })).toBe("Possible"));
  it("Unlikely when timing implausible", () =>
    expect(whoUmcCategory({ ...base, temporalPlausible: "no" })).toBe("Unlikely"));
  it("Unassessable / Conditional by info status", () => {
    expect(whoUmcCategory({ ...base, infoStatus: "insufficient" })).toBe("Unassessable/Unclassifiable");
    expect(whoUmcCategory({ ...base, infoStatus: "pending" })).toBe("Conditional/Unclassified");
  });
});

describe("Hartwig–Siegel", () => {
  it("levels and severity", () => {
    expect(hartwigLevel(emptyHartwig())).toBe(1);
    expect(hartwigLevel({ ...emptyHartwig(), treatmentChanged: true })).toBe(2);
    expect(hartwigLevel({ ...emptyHartwig(), antidoteOrTreatment: true })).toBe(3);
    expect(hartwigLevel({ ...emptyHartwig(), prolongedStayOrAdmission: true })).toBe(4);
    expect(hartwigLevel({ ...emptyHartwig(), intensiveCare: true })).toBe(5);
    expect(hartwigLevel({ ...emptyHartwig(), death: true })).toBe(7);
    expect(hartwigLevel({ ...emptyHartwig(), permanentHarm: true })).toBe(6);
    expect(hartwigLevel({ ...emptyHartwig(), treatmentChanged: "no", death: "unknown" })).toBe(1);
    expect(hartwigSeverity(2)).toBe("Mild");
    expect(hartwigSeverity(4)).toBe("Moderate");
    expect(hartwigSeverity(5)).toBe("Severe");
    expect(hartwigSeverity(1)).toBe("Mild");
    expect(hartwigSeverity(3)).toBe("Moderate");
    expect(hartwigSeverity(7)).toBe("Severe");
  });
});

describe("Schumock–Thornton", () => {
  it("A beats B", () => {
    expect(schumockCategory({ a: [false, true, false, false], b: [true, false, false, false] })).toBe(
      "Definitely preventable",
    );
    expect(schumockCategory({ a: [false, false, false, false], b: [false, true, false, false] })).toBe(
      "Probably preventable",
    );
    expect(schumockCategory({ a: [false, false, false, false], b: [false, false, false, false] })).toBe(
      "Not preventable",
    );
  });
});
