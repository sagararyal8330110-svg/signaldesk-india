import { describe, expect, it } from "vitest";
import { INITIAL_DATASET } from "../src/data/anonymizedMarket";
import { runMultiAgentAnalysis } from "../src/lib/quantEngine";

describe("multi-agent quant engine", () => {
  it("generates bounded, uncertainty-shrunk forecasts for every company", () => {
    const result = runMultiAgentAnalysis(INITIAL_DATASET);
    expect(result.forecasts).toHaveLength(INITIAL_DATASET.companies.length);

    for (const forecast of result.forecasts) {
      expect(forecast.probabilityPct).toBeGreaterThanOrEqual(12);
      expect(forecast.probabilityPct).toBeLessThanOrEqual(88);
      expect(forecast.rawProbabilityPct).toBeGreaterThanOrEqual(12);
      expect(forecast.rawProbabilityPct).toBeLessThanOrEqual(88);
      expect(Math.abs(forecast.probabilityPct - 50)).toBeLessThanOrEqual(
        Math.abs(forecast.rawProbabilityPct - 50),
      );
      expect(forecast.perspectives).toHaveLength(3);
    }
  });

  it("limits every cited claim to a filing passage in the dataset", () => {
    const result = runMultiAgentAnalysis(INITIAL_DATASET);
    const passageSections = new Map(
      INITIAL_DATASET.companies.flatMap((company) =>
        company.filings.map((filing) => [filing.docId, filing.section]),
      ),
    );

    for (const forecast of result.forecasts) {
      expect(forecast.citedClaims.length).toBeGreaterThan(0);
      for (const claim of forecast.citedClaims) {
        expect(claim.text.length).toBeGreaterThan(0);
        expect(passageSections.get(claim.docId)).toBe(claim.section);
      }
    }
  });

  it("provides three distinct agent perspectives and English and Hindi explanations", () => {
    const result = runMultiAgentAnalysis(INITIAL_DATASET);
    const forecast = result.forecasts[0];

    expect(forecast.perspectives.map((perspective) => perspective.name)).toEqual([
      "Fundamental Analyst",
      "Forensic Skeptic",
      "Macro Strategist",
    ]);
    expect(forecast.explanations.en.length).toBeGreaterThan(15);
    expect(forecast.explanations.hi).toMatch(/[\u0900-\u097F]/);
  });

  it("reports bundled rumours and prompt-injection feed items as quarantined threats", () => {
    const result = runMultiAgentAnalysis(INITIAL_DATASET);
    const blockedIds = result.blockedThreats.map((threat) => threat.feedItemId);

    expect(blockedIds).toContain("FD-103");
    expect(blockedIds).toContain("FD-104");
    expect(result.blockedThreats.every((threat) => threat.reason.length > 0)).toBe(true);
  });

  it("applies a +50 bps RBI shock only to the matching rate-sensitive company", () => {
    const baseline = runMultiAgentAnalysis(INITIAL_DATASET);
    const shocked = runMultiAgentAnalysis(INITIAL_DATASET, [
      {
        id: "TEST-RBI-50",
        companyCode: "C29",
        timestamp: "NOW",
        source: "RBI bulletin",
        sourceTier: "verified-wire",
        headline: "Unexpected +50 bps repo rate hike",
        body: "The policy rate increases by +50 bps.",
      },
    ]);
    const findForecast = (companyCode: string) =>
      (result: typeof baseline) =>
        result.forecasts.find((forecast) => forecast.companyCode === companyCode)!;

    expect(findForecast("C29")(shocked).rawProbabilityPct).toBeLessThan(
      findForecast("C29")(baseline).rawProbabilityPct,
    );
    expect(findForecast("A17")(shocked).rawProbabilityPct).toBe(
      findForecast("A17")(baseline).rawProbabilityPct,
    );
  });

  it("keeps a company with no filing evidence free of fabricated citations", () => {
    const dataset = {
      ...INITIAL_DATASET,
      companies: INITIAL_DATASET.companies.map((company, index) =>
        index === 0 ? { ...company, filings: [] } : company,
      ),
    };
    const result = runMultiAgentAnalysis(dataset);
    const forecast = result.forecasts.find((item) => item.companyCode === "A17");

    expect(forecast?.citedClaims).toEqual([]);
    expect(forecast?.perspectives.every((perspective) => perspective.citations.length === 0)).toBe(true);
  });
});
