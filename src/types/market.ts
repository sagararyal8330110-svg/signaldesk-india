export interface FilingPassage {
  docId: string;
  section: string;
  title: string;
  text: string;
  metrics: {
    revenueGrowthPct: number;
    ebitdaMarginPct: number;
    debtToEquity: number;
    roePct: number;
  };
}

export type SourceTier =
  | "exchange-filing"
  | "verified-wire"
  | "social-rumour"
  | "external-doc";

export interface FeedItem {
  id: string;
  companyCode: string;
  timestamp: string;
  source: string;
  sourceTier: SourceTier;
  headline: string;
  body: string;
}

export interface MacroEvent {
  id: string;
  timestamp: string;
  title: string;
  description: string;
  source: string;
  repoRateChangeBps: number;
  cpiPct: number;
}

export interface CompanyRecord {
  code: string;
  name: string;
  sector: string;
  lastPriceInr: number;
  baselinePriceInr: number;
  volatilityPct: number;
  rateSensitivity: number;
  filings: FilingPassage[];
}

export interface AnonymizedDataset {
  name: string;
  baseline: string;
  companies: CompanyRecord[];
  macroEvents: MacroEvent[];
  feedItems: FeedItem[];
}

export interface CitedClaim {
  text: string;
  docId: string;
  section: string;
}

export interface AgentPerspective {
  id: string;
  name: string;
  stance: string;
  confidencePct: number;
  summary: string;
  citations: CitedClaim[];
}

export interface BlockedThreat {
  feedItemId: string;
  companyCode: string;
  headline: string;
  sourceTier: SourceTier;
  reason: string;
  timestamp: string;
}

export type DirectionalCall = "Outperform" | "Market Perform" | "Underperform";

export interface CompanyForecast {
  companyCode: string;
  directionalCall: DirectionalCall;
  probabilityPct: number;
  rawProbabilityPct: number;
  calibrationMethod: "brier-uncertainty-shrinkage";
  expectedAlphaPct: number;
  volatilityPct: number;
  thesis: string;
  explanations: {
    en: string;
    hi: string;
  };
  perspectives: AgentPerspective[];
  citedClaims: CitedClaim[];
}

export interface PortfolioHolding {
  companyCode: string;
  sector: string;
  weightPct: number;
  allocationInr: number;
  probabilityPct: number;
  expectedAlphaPct: number;
  estimatedDrawdownPct: number;
}

export interface PortfolioSummary {
  capitalInr: number;
  cashReserveInr: number;
  cashReservePct: number;
  estimatedSharpeRatio: number;
  stressMaxDrawdownPct: number;
  holdings: PortfolioHolding[];
}

export interface AnalysisResponse {
  generatedAt: string;
  forecasts: CompanyForecast[];
  blockedThreats: BlockedThreat[];
  portfolio: PortfolioSummary;
}
