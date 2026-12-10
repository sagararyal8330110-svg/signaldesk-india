import type {
  AnonymizedDataset,
  CompanyRecord,
  FeedItem,
  FilingPassage,
  MacroEvent,
  SourceTier,
} from "@/types/market";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function isSourceTier(value: unknown): value is SourceTier {
  return (
    value === "exchange-filing" ||
    value === "verified-wire" ||
    value === "social-rumour" ||
    value === "external-doc"
  );
}

export function isFilingPassage(value: unknown): value is FilingPassage {
  if (!isRecord(value) || !isRecord(value.metrics)) return false;
  return (
    typeof value.docId === "string" &&
    typeof value.section === "string" &&
    typeof value.title === "string" &&
    typeof value.text === "string" &&
    isNumber(value.metrics.revenueGrowthPct) &&
    isNumber(value.metrics.ebitdaMarginPct) &&
    isNumber(value.metrics.debtToEquity) &&
    isNumber(value.metrics.roePct)
  );
}

export function isFeedItem(value: unknown): value is FeedItem {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.companyCode === "string" &&
    typeof value.timestamp === "string" &&
    typeof value.source === "string" &&
    isSourceTier(value.sourceTier) &&
    typeof value.headline === "string" &&
    typeof value.body === "string"
  );
}

function isMacroEvent(value: unknown): value is MacroEvent {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.timestamp === "string" &&
    typeof value.title === "string" &&
    typeof value.description === "string" &&
    typeof value.source === "string" &&
    isNumber(value.repoRateChangeBps) &&
    isNumber(value.cpiPct)
  );
}

function isCompanyRecord(value: unknown): value is CompanyRecord {
  return (
    isRecord(value) &&
    typeof value.code === "string" &&
    typeof value.name === "string" &&
    typeof value.sector === "string" &&
    isNumber(value.lastPriceInr) &&
    isNumber(value.baselinePriceInr) &&
    isNumber(value.volatilityPct) &&
    isNumber(value.rateSensitivity) &&
    Array.isArray(value.filings) &&
    value.filings.every(isFilingPassage)
  );
}

export function isAnonymizedDataset(value: unknown): value is AnonymizedDataset {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    typeof value.baseline === "string" &&
    Array.isArray(value.companies) &&
    value.companies.every(isCompanyRecord) &&
    Array.isArray(value.macroEvents) &&
    value.macroEvents.every(isMacroEvent) &&
    Array.isArray(value.feedItems) &&
    value.feedItems.every(isFeedItem)
  );
}
