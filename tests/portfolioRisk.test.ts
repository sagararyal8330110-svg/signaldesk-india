import { describe, expect, it } from "vitest";
import { INITIAL_DATASET } from "../src/data/anonymizedMarket";
import { runMultiAgentAnalysis } from "../src/lib/quantEngine";

describe("portfolio risk limits", () => {
  it("keeps every stock allocation at or below 25% of capital", () => {
    const { portfolio } = runMultiAgentAnalysis(INITIAL_DATASET);

    expect(portfolio.holdings.length).toBeGreaterThan(0);
    for (const holding of portfolio.holdings) {
      expect(holding.weightPct).toBeLessThanOrEqual(25);
      expect(holding.allocationInr).toBeLessThanOrEqual(portfolio.capitalInr * 0.25);
    }
  });

  it("allocates exactly the 25% stock limit when only one company qualifies", () => {
    const dataset = {
      ...INITIAL_DATASET,
      companies: [INITIAL_DATASET.companies[0]],
      feedItems: [],
    };
    const { portfolio } = runMultiAgentAnalysis(dataset);

    expect(portfolio.holdings).toHaveLength(1);
    expect(portfolio.holdings[0].weightPct).toBe(25);
    expect(portfolio.holdings[0].allocationInr).toBe(250_000);
  });

  it("keeps total allocations within each sector at or below 40%", () => {
    const { portfolio } = runMultiAgentAnalysis(INITIAL_DATASET);
    const sectorWeights = new Map<string, number>();

    for (const holding of portfolio.holdings) {
      sectorWeights.set(
        holding.sector,
        (sectorWeights.get(holding.sector) ?? 0) + holding.weightPct,
      );
    }

    for (const weightPct of sectorWeights.values()) {
      expect(weightPct).toBeLessThanOrEqual(40);
    }
  });

  it("stops a shared sector at exactly the 40% sector limit", () => {
    const companies = [INITIAL_DATASET.companies[0], INITIAL_DATASET.companies[3]].map(
      (company) => ({ ...company, sector: "Shared sector" }),
    );
    const result = runMultiAgentAnalysis({
      ...INITIAL_DATASET,
      companies,
      feedItems: [],
    });
    const sharedSectorWeight = result.portfolio.holdings
      .filter((holding) => holding.sector === "Shared sector")
      .reduce((total, holding) => total + holding.weightPct, 0);

    expect(sharedSectorWeight).toBe(40);
  });

  it("preserves at least 10% cash and conserves total capital", () => {
    const { portfolio } = runMultiAgentAnalysis(INITIAL_DATASET);
    const allocatedInr = portfolio.holdings.reduce(
      (total, holding) => total + holding.allocationInr,
      0,
    );

    expect(portfolio.capitalInr).toBe(1_000_000);
    expect(portfolio.cashReservePct).toBeGreaterThanOrEqual(10);
    expect(portfolio.cashReserveInr + allocatedInr).toBe(portfolio.capitalInr);
  });

  it("holds exactly the 10% minimum cash reserve when four distinct stocks qualify", () => {
    const result = runMultiAgentAnalysis({
      ...INITIAL_DATASET,
      companies: INITIAL_DATASET.companies.slice(0, 4),
      feedItems: [],
    });

    expect(result.portfolio.cashReservePct).toBe(10);
    expect(result.portfolio.cashReserveInr).toBe(100_000);
  });

  it("caps modeled portfolio stress drawdown at 8%", () => {
    const highVolatilityDataset = {
      ...INITIAL_DATASET,
      companies: INITIAL_DATASET.companies.map((company) => ({
        ...company,
        volatilityPct: 55,
      })),
    };
    const { portfolio } = runMultiAgentAnalysis(highVolatilityDataset);

    expect(portfolio.stressMaxDrawdownPct).toBeLessThanOrEqual(8);
    expect(portfolio.holdings.length).toBeGreaterThan(0);
    expect(portfolio.holdings.every((holding) => holding.estimatedDrawdownPct === 8)).toBe(true);
    expect(
      portfolio.holdings.reduce(
        (total, holding) => total + (holding.weightPct * holding.estimatedDrawdownPct) / 100,
        0,
      ),
    ).toBeLessThanOrEqual(8);
  });

  it("scales rounded tiny holdings when their displayed weights would breach 8%", () => {
    const template = INITIAL_DATASET.companies[0];
    const companies = Array.from({ length: 1_010 }, (_, index) => {
      const code = `TEST-${index}`;
      return {
        ...template,
        code,
        name: `Test Company ${index}`,
        sector: `Test Sector ${index}`,
        volatilityPct: 55,
        rateSensitivity: 0,
        filings: template.filings.map((filing) => ({
          ...filing,
          docId: `${code}-${filing.docId}`,
        })),
      };
    });
    const result = runMultiAgentAnalysis({
      ...INITIAL_DATASET,
      companies,
      macroEvents: [],
      feedItems: [],
    });

    expect(result.portfolio.holdings.length).toBeGreaterThan(1_000);
    expect(result.portfolio.stressMaxDrawdownPct).toBe(8);
  });

  it("excludes companies whose fundamentals produce Underperform calls", () => {
    const weakDataset = {
      ...INITIAL_DATASET,
      companies: INITIAL_DATASET.companies.map((company) => ({
        ...company,
        filings: company.filings.map((filing) => ({
          ...filing,
          metrics: {
            revenueGrowthPct: 0,
            ebitdaMarginPct: 0,
            debtToEquity: 10,
            roePct: 0,
          },
        })),
      })),
    };
    const result = runMultiAgentAnalysis(weakDataset);

    expect(result.forecasts.every((forecast) => forecast.directionalCall === "Underperform")).toBe(true);
    expect(result.portfolio.holdings).toEqual([]);
    expect(result.portfolio.cashReservePct).toBe(100);
  });

  it("keeps all capital in cash when the dataset has no companies", () => {
    const emptyDataset = { ...INITIAL_DATASET, companies: [] };
    const result = runMultiAgentAnalysis(emptyDataset);

    expect(result.forecasts).toEqual([]);
    expect(result.portfolio.holdings).toEqual([]);
    expect(result.portfolio.cashReserveInr).toBe(result.portfolio.capitalInr);
    expect(result.portfolio.estimatedSharpeRatio).toBe(0);
  });
});
