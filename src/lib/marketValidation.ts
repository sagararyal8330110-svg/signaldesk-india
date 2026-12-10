import type {
  AnonymizedDataset,
  CompanyRecord,
  FeedItem,
  FilingPassage,
  MacroEvent,
  SourceTier,
} from "@/types/market";

export const MAX_CUSTOM_TEXT_LENGTH = 2_000;
export const MAX_PASSAGE_TEXT_LENGTH = 10_000;
export const MAX_DATASET_FILE_SIZE_BYTES = 900_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isBoundedString(value: unknown, maxLength: number): value is string {
  return typeof value === "string" && value.length <= maxLength;
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/** Removes non-printing control characters from untrusted plain text. */
export function sanitizePlainText(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/<\/?[A-Za-z][^>]*>/g, "")
    .trim();
}

/** Returns a feed item with untrusted display text normalized for plain-text rendering. */
export function sanitizeFeedItem(item: FeedItem): FeedItem {
  return {
    ...item,
    id: sanitizePlainText(item.id),
    companyCode: sanitizePlainText(item.companyCode),
    timestamp: sanitizePlainText(item.timestamp),
    source: sanitizePlainText(item.source),
    headline: sanitizePlainText(item.headline),
    body: sanitizePlainText(item.body),
  };
}

/** Normalizes plain-text fields throughout a validated anonymized dataset. */
export function sanitizeAnonymizedDataset(dataset: AnonymizedDataset): AnonymizedDataset {
  return {
    ...dataset,
    name: sanitizePlainText(dataset.name),
    baseline: sanitizePlainText(dataset.baseline),
    companies: dataset.companies.map((company) => ({
      ...company,
      code: sanitizePlainText(company.code),
      name: sanitizePlainText(company.name),
      sector: sanitizePlainText(company.sector),
      filings: company.filings.map((filing) => ({
        ...filing,
        docId: sanitizePlainText(filing.docId),
        section: sanitizePlainText(filing.section),
        title: sanitizePlainText(filing.title),
        text: sanitizePlainText(filing.text),
      })),
    })),
    macroEvents: dataset.macroEvents.map((event) => ({
      ...event,
      id: sanitizePlainText(event.id),
      timestamp: sanitizePlainText(event.timestamp),
      title: sanitizePlainText(event.title),
      description: sanitizePlainText(event.description),
      source: sanitizePlainText(event.source),
    })),
    feedItems: dataset.feedItems.map(sanitizeFeedItem),
  };
}

/** Checks whether a value is a supported source tier. */
export function isSourceTier(value: unknown): value is SourceTier {
  return (
    value === "exchange-filing" ||
    value === "verified-wire" ||
    value === "social-rumour" ||
    value === "external-doc"
  );
}

/** Checks the shape and text bounds of an uploaded filing passage. */
export function isFilingPassage(value: unknown): value is FilingPassage {
  if (!isRecord(value) || !isRecord(value.metrics)) return false;
  return (
    isBoundedString(value.docId, 120) &&
    isBoundedString(value.section, 200) &&
    isBoundedString(value.title, 200) &&
    isBoundedString(value.text, MAX_PASSAGE_TEXT_LENGTH) &&
    isNumber(value.metrics.revenueGrowthPct) &&
    isNumber(value.metrics.ebitdaMarginPct) &&
    isNumber(value.metrics.debtToEquity) &&
    isNumber(value.metrics.roePct)
  );
}

/** Checks the shape and text bounds of a feed item or custom shock. */
export function isFeedItem(value: unknown): value is FeedItem {
  return (
    isRecord(value) &&
    isBoundedString(value.id, 120) &&
    isBoundedString(value.companyCode, 80) &&
    isBoundedString(value.timestamp, 80) &&
    isBoundedString(value.source, 120) &&
    isSourceTier(value.sourceTier) &&
    isBoundedString(value.headline, 200) &&
    isBoundedString(value.body, MAX_CUSTOM_TEXT_LENGTH)
  );
}

function isMacroEvent(value: unknown): value is MacroEvent {
  return (
    isRecord(value) &&
    isBoundedString(value.id, 120) &&
    isBoundedString(value.timestamp, 80) &&
    isBoundedString(value.title, 200) &&
    isBoundedString(value.description, MAX_CUSTOM_TEXT_LENGTH) &&
    isBoundedString(value.source, 120) &&
    isNumber(value.repoRateChangeBps) &&
    isNumber(value.cpiPct)
  );
}

function isCompanyRecord(value: unknown): value is CompanyRecord {
  return (
    isRecord(value) &&
    isBoundedString(value.code, 80) &&
    isBoundedString(value.name, 200) &&
    isBoundedString(value.sector, 120) &&
    isNumber(value.lastPriceInr) &&
    isNumber(value.baselinePriceInr) &&
    isNumber(value.volatilityPct) &&
    isNumber(value.rateSensitivity) &&
    Array.isArray(value.filings) &&
    value.filings.length <= 100 &&
    value.filings.every(isFilingPassage)
  );
}

/** Checks the structure and bounded text fields of an uploaded dataset. */
export function isAnonymizedDataset(value: unknown): value is AnonymizedDataset {
  return (
    isRecord(value) &&
    isBoundedString(value.name, 200) &&
    isBoundedString(value.baseline, 500) &&
    Array.isArray(value.companies) &&
    value.companies.length <= 100 &&
    value.companies.every(isCompanyRecord) &&
    Array.isArray(value.macroEvents) &&
    value.macroEvents.length <= 100 &&
    value.macroEvents.every(isMacroEvent) &&
    Array.isArray(value.feedItems) &&
    value.feedItems.length <= 500 &&
    value.feedItems.every(isFeedItem)
  );
}
