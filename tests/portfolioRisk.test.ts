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
    expect(
      portfolio.holdings.reduce(
        (total, holding) => total + (holding.weightPct * holding.estimatedDrawdownPct) / 100,
        0,
      ),
    ).toBeLessThanOrEqual(8);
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
