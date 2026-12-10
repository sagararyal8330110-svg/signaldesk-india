import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import AgentDebateBoard from "../src/components/AgentDebateBoard";
import { INITIAL_DATASET } from "../src/data/anonymizedMarket";
import { runMultiAgentAnalysis, validCitations } from "../src/lib/quantEngine";

describe("multi-agent quant engine", () => {
  it("generates bounded, uncertainty-shrunk forecasts for every company", () => {
    const result = runMultiAgentAnalysis(INITIAL_DATASET);
    expect(result.forecasts).toHaveLength(INITIAL_DATASET.companies.length);

    for (const forecast of result.forecasts) {
      expect(forecast.probabilityPct).toBeGreaterThanOrEqual(12);
      expect(forecast.probabilityPct).toBeLessThanOrEqual(88);
      expect(forecast.rawProbabilityPct).toBeGreaterThanOrEqual(12);
      expect(forecast.rawProbabilityPct).toBeLessThanOrEqual(88);
      expect(forecast.calibrationMethod).toBe("brier-uncertainty-shrinkage");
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

  it("filters citations with document IDs absent from the evidence index", () => {
    const claims = [
      { text: "Supported claim", docId: "A17-AR25", section: "Management discussion" },
      { text: "Unsupported claim", docId: "MISSING-DOC", section: "Unknown" },
    ];

    expect(validCitations(claims, new Set(["A17-AR25"]))).toEqual([claims[0]]);
  });

  it("provides three distinct agent perspectives and bilingual explanations", () => {
    const result = runMultiAgentAnalysis(INITIAL_DATASET);
    const forecast = result.forecasts[0];

    expect(forecast.perspectives.map((perspective) => perspective.name)).toEqual([
      "Fundamental Analyst",
      "Forensic Skeptic",
      "Macro Strategist",
    ]);
    expect(forecast.explanations.en.length).toBeGreaterThan(15);
    expect(forecast.explanations.en).toContain("Brier-inspired uncertainty shrinkage");
    expect(forecast.explanations.hi).toMatch(/[\u0900-\u097F]/);

    const englishMarkup = renderToStaticMarkup(createElement(AgentDebateBoard, {
      forecast,
      blockedThreats: result.blockedThreats,
      language: "en",
      onCitation: () => undefined,
    }));
    const hindiMarkup = renderToStaticMarkup(createElement(AgentDebateBoard, {
      forecast,
      blockedThreats: result.blockedThreats,
      language: "hi",
      onCitation: () => undefined,
    }));
    expect(englishMarkup).toContain('lang="en"');
    expect(hindiMarkup).toContain('lang="hi"');
    expect(hindiMarkup).toContain(forecast.explanations.hi);
    expect(englishMarkup).toContain('aria-label="Open filing passage A17-AR25, section Management discussion · T-12d"');
  });

  it("renders accessible empty-citation and no-threat states plus each call tone", () => {
    const forecast = runMultiAgentAnalysis(INITIAL_DATASET).forecasts[0];
    const renderForecast = (directionalCall: typeof forecast.directionalCall) =>
      renderToStaticMarkup(createElement(AgentDebateBoard, {
        forecast: {
          ...forecast,
          directionalCall,
          citedClaims: [],
          perspectives: forecast.perspectives.map((perspective) => ({
            ...perspective,
            citations: [],
          })),
        },
        blockedThreats: [],
        language: "en",
        onCitation: () => undefined,
      }));

    expect(renderForecast("Outperform")).toContain("bg-emerald-50 text-emerald-800");
    expect(renderForecast("Underperform")).toContain("bg-rose-50 text-rose-800");
    expect(renderForecast("Market Perform")).toContain("No untrusted items were detected");
    expect(renderForecast("Market Perform")).toContain("bg-amber-50 text-amber-800");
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
    const baselineC29 = baseline.forecasts.find((forecast) => forecast.companyCode === "C29");
    const shockedC29 = shocked.forecasts.find((forecast) => forecast.companyCode === "C29");
    const baselineA17 = baseline.forecasts.find((forecast) => forecast.companyCode === "A17");
    const shockedA17 = shocked.forecasts.find((forecast) => forecast.companyCode === "A17");

    expect(shockedC29?.rawProbabilityPct).toBeLessThan(baselineC29?.rawProbabilityPct ?? 0);
    expect(shockedA17?.rawProbabilityPct).toBe(baselineA17?.rawProbabilityPct);
  });

  it("represents a negative repo-rate change as a negative macro scenario", () => {
    const dataset = {
      ...INITIAL_DATASET,
      macroEvents: INITIAL_DATASET.macroEvents.map((event, index) =>
        index === 0 ? { ...event, repoRateChangeBps: -50 } : event,
      ),
    };
    const forecast = runMultiAgentAnalysis(dataset).forecasts.find(
      (item) => item.companyCode === "C29",
    );

    expect(forecast?.perspectives[2].stance).toContain("-50 bps");
    expect(forecast?.perspectives[2].summary).toContain("A -50 bps repo-rate shock");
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
