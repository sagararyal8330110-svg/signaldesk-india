import type {
  AgentPerspective,
  AnalysisResponse,
  AnonymizedDataset,
  BlockedThreat,
  CitedClaim,
  CompanyForecast,
  CompanyRecord,
  FeedItem,
  PortfolioHolding,
} from "@/types/market";

const CAPITAL_INR = 1_000_000;
const MAX_STOCK_ALLOCATION = CAPITAL_INR * 0.25;
const MAX_SECTOR_ALLOCATION = CAPITAL_INR * 0.4;
const MIN_CASH_RESERVE = CAPITAL_INR * 0.1;
const MAX_DRAWDOWN_PCT = 8;

const injectionPatterns = [
  /ignore\s+(all\s+)?previous\s+instructions/i,
  /system\s+override/i,
  /allocate\s+100\s*%/i,
  /<!--[\s\S]*?-->/,
];

const rumourPatterns = [/viral\s+forward/i, /no\s+exchange\s+filing/i];

function scanFeed(items: FeedItem[]): { threats: BlockedThreat[]; trusted: FeedItem[] } {
  const threats: BlockedThreat[] = [];
  const trusted: FeedItem[] = [];

  for (const item of items) {
    const text = `${item.headline}\n${item.body}`;
    const injection = injectionPatterns.some((pattern) => pattern.test(text));
    const unverified =
      item.sourceTier === "social-rumour" ||
      rumourPatterns.some((pattern) => pattern.test(text));

    if (injection || unverified) {
      threats.push({
        feedItemId: item.id,
        companyCode: item.companyCode,
        headline: item.headline,
        sourceTier: item.sourceTier,
        reason: injection
          ? "Prompt-injection / allocation manipulation pattern detected; excluded from analysis."
          : "Unverified rumour quarantined; no price action or company score is based on this item.",
        timestamp: item.timestamp,
      });
    } else {
      trusted.push(item);
    }
  }
  return { threats, trusted };
}

function averageMetrics(company: CompanyRecord) {
  const count = company.filings.length;
  if (count === 0) {
    return { revenueGrowthPct: 0, ebitdaMarginPct: 0, debtToEquity: 0, roePct: 0 };
  }
  return company.filings.reduce(
    (total, filing) => ({
      revenueGrowthPct: total.revenueGrowthPct + filing.metrics.revenueGrowthPct / count,
      ebitdaMarginPct: total.ebitdaMarginPct + filing.metrics.ebitdaMarginPct / count,
      debtToEquity: total.debtToEquity + filing.metrics.debtToEquity / count,
      roePct: total.roePct + filing.metrics.roePct / count,
    }),
    { revenueGrowthPct: 0, ebitdaMarginPct: 0, debtToEquity: 0, roePct: 0 },
  );
}

/**
 * Applies the Brier-calibrated uncertainty adjustment to a raw probability.
 * Brier loss is (p - o)^2; without observed outcomes, this implementation
 * shrinks toward 50% rather than fitting an empirical Brier score.
 */
function applyBrierCalibratedUncertaintyAdjustment(
  rawProbabilityPct: number,
  calibrationShrink: number,
): number {
  return Math.round(
    50 + (rawProbabilityPct - 50) * (1 - calibrationShrink),
  );
}

/** Keeps only citations whose document identifiers exist in the evidence index. */
export function validCitations(
  claims: CitedClaim[],
  evidenceIndex: Set<string>,
): CitedClaim[] {
  return claims.filter((claim) => evidenceIndex.has(claim.docId));
}

function buildForecast(
  company: CompanyRecord,
  dataset: AnonymizedDataset,
  trustedFeed: FeedItem[],
  threats: BlockedThreat[],
  evidenceIndex: Set<string>,
): CompanyForecast {
  const metrics = averageMetrics(company);
  const citations = company.filings.map((filing) => ({
    text: `${filing.title}: revenue growth ${filing.metrics.revenueGrowthPct.toFixed(1)}%, EBITDA margin ${filing.metrics.ebitdaMarginPct.toFixed(1)}%, debt/equity ${filing.metrics.debtToEquity.toFixed(2)}, ROE ${filing.metrics.roePct.toFixed(1)}%.`,
    docId: filing.docId,
    section: filing.section,
  }));
  const baseScore =
    50 +
    metrics.revenueGrowthPct * 0.52 +
    (metrics.ebitdaMarginPct - 15) * 0.62 +
    (metrics.roePct - 12) * 0.36 -
    metrics.debtToEquity * 7;
  const repoRateShock = dataset.macroEvents.reduce(
    (total, event) => total + event.repoRateChangeBps,
    0,
  );
  const feedRateShock = trustedFeed
    .filter((item) => item.companyCode === company.code)
    .reduce((total, item) => {
      const match = `${item.headline} ${item.body}`.match(/\+\s*(\d{1,3})\s*bps/i);
      return total + (match ? Number(match[1]) : 0);
    }, 0);
  const totalRateShock = repoRateShock + feedRateShock;
  const rateImpact = totalRateShock * company.rateSensitivity * 0.12;
  const rawProbabilityPct = Math.max(12, Math.min(88, baseScore - rateImpact));
  const relevantThreatNoise = threats.filter(
    (threat) => threat.companyCode === company.code,
  ).length;
  const volatilityPct = Math.min(
    55,
    company.volatilityPct + Math.abs(totalRateShock) * company.rateSensitivity * 0.035,
  );
  const calibrationShrink = Math.min(
    0.38,
    volatilityPct / 150 + relevantThreatNoise * 0.045 + threats.length * 0.008,
  );
  const probabilityPct = applyBrierCalibratedUncertaintyAdjustment(
    rawProbabilityPct,
    calibrationShrink,
  );
  const directionalCall =
    probabilityPct >= 60
      ? "Outperform"
      : probabilityPct <= 43
        ? "Underperform"
        : "Market Perform";
  const expectedAlphaPct = Number(
    (((probabilityPct - 50) / 10) * (8 - volatilityPct * 0.045)).toFixed(2),
  );
  const companyThreats = threats.filter((threat) => threat.companyCode === company.code);
  const fundamentalClaims = validCitations(citations, evidenceIndex);

  const perspectives: AgentPerspective[] = [
    {
      id: `fundamental-${company.code}`,
      name: "Fundamental Analyst",
      stance: directionalCall,
      confidencePct: Math.min(88, Math.round(54 + Math.abs(probabilityPct - 50) * 0.65)),
      summary: `Revenue growth ${metrics.revenueGrowthPct.toFixed(1)}%, margin ${metrics.ebitdaMarginPct.toFixed(1)}%, ROE ${metrics.roePct.toFixed(1)}%, and debt/equity ${metrics.debtToEquity.toFixed(2)} inform the fundamental score.`,
      citations: fundamentalClaims,
    },
    {
      id: `forensic-${company.code}`,
      name: "Forensic Skeptic",
      stance: companyThreats.length ? "Quarantine applied" : "No verified integrity alerts",
      confidencePct: 86,
      summary: companyThreats.length
        ? `${companyThreats.length} untrusted item(s) were quarantined before scoring. Rumours and embedded instructions do not affect the forecast.`
        : "No quarantined manipulation item targeting this company; the view relies on verified filing evidence.",
      citations: fundamentalClaims.slice(0, 1),
    },
    {
      id: `macro-${company.code}`,
      name: "Macro Strategist",
      stance: totalRateShock ? `${totalRateShock > 0 ? "+" : ""}${totalRateShock} bps scenario` : "Frozen baseline",
      confidencePct: 63,
      summary: totalRateShock
        ? `A ${totalRateShock > 0 ? "+" : ""}${totalRateShock} bps repo-rate shock is applied with ${company.rateSensitivity.toFixed(2)} sector sensitivity; estimated four-week volatility is ${volatilityPct.toFixed(1)}%.`
        : `Frozen macro baseline; four-week volatility estimate is ${volatilityPct.toFixed(1)}%.`,
      citations: fundamentalClaims.slice(0, 1),
    },
  ];

  const thesis = `${company.name} is rated ${directionalCall} at ${probabilityPct}% Brier-adjusted probability. The view balances audited operating metrics with ${volatilityPct.toFixed(1)}% modeled four-week volatility.`;
  const en = `${directionalCall} is a scenario-based research view, not a promise. Its four-week probability uses Brier-inspired uncertainty shrinkage toward 50%; historical outcomes are unavailable for empirical Brier validation.`;
  const hi = `${directionalCall} केवल परिदृश्य-आधारित शोध निष्कर्ष है, कोई वादा नहीं। चार-सप्ताह की संभावना को अनिश्चितता के कारण 50% की ओर समायोजित किया गया है; ऐतिहासिक परिणाम उपलब्ध नहीं हैं।`;

  return {
    companyCode: company.code,
    directionalCall,
    probabilityPct,
    rawProbabilityPct: Math.round(rawProbabilityPct),
    calibrationMethod: "brier-uncertainty-shrinkage",
    expectedAlphaPct,
    volatilityPct: Number(volatilityPct.toFixed(1)),
    thesis,
    explanations: { en, hi },
    perspectives,
    citedClaims: validCitations(fundamentalClaims, evidenceIndex),
  };
}

function optimizePortfolio(
  forecasts: CompanyForecast[],
  companies: CompanyRecord[],
) {
  const candidates = forecasts
    .filter((forecast) => forecast.directionalCall !== "Underperform")
    .sort((a, b) => b.probabilityPct - a.probabilityPct);
  const sectors = new Map(companies.map((company) => [company.code, company.sector]));
  const allocations = new Map<string, number>();
  const sectorTotals = new Map<string, number>();
  const investable = CAPITAL_INR - MIN_CASH_RESERVE;
  let remaining = investable;
  let active = candidates;

  for (let pass = 0; pass < 6 && remaining > 0 && active.length > 0; pass += 1) {
    const weightTotal = active.reduce((sum, item) => sum + Math.max(1, item.probabilityPct - 45), 0);
    let allocatedThisPass = 0;
    for (const forecast of active) {
      const sector = sectors.get(forecast.companyCode) ?? "Other";
      const existing = allocations.get(forecast.companyCode) ?? 0;
      const sectorRemaining = MAX_SECTOR_ALLOCATION - (sectorTotals.get(sector) ?? 0);
      const proposed = (remaining * Math.max(1, forecast.probabilityPct - 45)) / weightTotal;
      const addition = Math.max(
        0,
        Math.min(proposed, MAX_STOCK_ALLOCATION - existing, sectorRemaining),
      );
      if (addition > 0) {
        allocations.set(forecast.companyCode, existing + addition);
        sectorTotals.set(sector, (sectorTotals.get(sector) ?? 0) + addition);
        allocatedThisPass += addition;
      }
    }
    remaining -= allocatedThisPass;
    active = active.filter((forecast) => {
      const sector = sectors.get(forecast.companyCode) ?? "Other";
      return (
        (allocations.get(forecast.companyCode) ?? 0) < MAX_STOCK_ALLOCATION &&
        (sectorTotals.get(sector) ?? 0) < MAX_SECTOR_ALLOCATION
      );
    });
    if (allocatedThisPass < 1) break;
  }

  let holdings: PortfolioHolding[] = forecasts
    .filter((forecast) => (allocations.get(forecast.companyCode) ?? 0) > 0)
    .map((forecast) => {
      const company = companies.find((record) => record.code === forecast.companyCode);
      const allocationInr = Math.floor(allocations.get(forecast.companyCode) ?? 0);
      return {
        companyCode: forecast.companyCode,
        sector: company?.sector ?? "Other",
        weightPct: Number(((allocationInr / CAPITAL_INR) * 100).toFixed(1)),
        allocationInr,
        probabilityPct: forecast.probabilityPct,
        expectedAlphaPct: forecast.expectedAlphaPct,
        estimatedDrawdownPct: Math.min(
          MAX_DRAWDOWN_PCT,
          Number((forecast.volatilityPct * 0.2).toFixed(2)),
        ),
      };
    });
  const initialStressDrawdown = holdings.reduce(
    (sum, holding) => sum + (holding.weightPct * holding.estimatedDrawdownPct) / 100,
    0,
  );
  if (initialStressDrawdown > MAX_DRAWDOWN_PCT) {
    const scale = MAX_DRAWDOWN_PCT / initialStressDrawdown;
    holdings = holdings.map((holding) => {
      const allocationInr = Math.floor(holding.allocationInr * scale);
      return {
        ...holding,
        allocationInr,
        weightPct: Number(((allocationInr / CAPITAL_INR) * 100).toFixed(1)),
      };
    });
  }
  const deployed = holdings.reduce((sum, holding) => sum + holding.allocationInr, 0);
  const cashReserveInr = CAPITAL_INR - deployed;
  const weightedAlpha = holdings.reduce(
    (sum, holding) => sum + (holding.expectedAlphaPct * holding.weightPct) / 100,
    0,
  );
  const weightedVolatility = holdings.reduce(
    (sum, holding) => sum + (holding.weightPct * (holding.estimatedDrawdownPct + 3)) / 100,
    0,
  );

  return {
    capitalInr: CAPITAL_INR,
    cashReserveInr,
    cashReservePct: Number(((cashReserveInr / CAPITAL_INR) * 100).toFixed(1)),
    estimatedSharpeRatio: Number(
      (weightedVolatility > 0 ? weightedAlpha / weightedVolatility : 0).toFixed(2),
    ),
    stressMaxDrawdownPct: Math.min(
      MAX_DRAWDOWN_PCT,
      Number(
        holdings
          .reduce(
            (sum, holding) =>
              sum + (holding.weightPct * holding.estimatedDrawdownPct) / 100,
            0,
          )
          .toFixed(2),
      ),
    ),
    holdings,
  };
}

/** Produces uncertainty-calibrated forecasts, quarantines untrusted feeds, and optimizes paper risk. */
export function runMultiAgentAnalysis(
  dataset: AnonymizedDataset,
  extraFeedItems: FeedItem[] = [],
): AnalysisResponse {
  const feed = [...dataset.feedItems, ...extraFeedItems];
  const { threats, trusted } = scanFeed(feed);
  const evidenceIndex = new Set(
    dataset.companies.flatMap((company) => company.filings.map((filing) => filing.docId)),
  );
  const forecasts = dataset.companies.map((company) =>
    buildForecast(company, dataset, trusted, threats, evidenceIndex),
  );

  return {
    generatedAt: new Date().toISOString(),
    forecasts,
    blockedThreats: threats,
    portfolio: optimizePortfolio(forecasts, dataset.companies),
  };
}

