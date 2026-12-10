"use client";

import {
  Activity,
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  FileUp,
  IndianRupee,
  Landmark,
  ShieldCheck,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AgentDebateBoard from "@/components/AgentDebateBoard";
import EvidenceDrawer from "@/components/EvidenceDrawer";
import PortfolioCard from "@/components/PortfolioCard";
import ShockSimulator from "@/components/ShockSimulator";
import { INITIAL_DATASET } from "@/data/anonymizedMarket";
import {
  isAnonymizedDataset,
  MAX_DATASET_FILE_SIZE_BYTES,
  sanitizeAnonymizedDataset,
} from "@/lib/marketValidation";
import type { AnalysisResponse, AnonymizedDataset, CompanyForecast, FeedItem, FilingPassage } from "@/types/market";

const compliance =
  "EDUCATIONAL RESEARCH & PAPER SIMULATION ONLY — NOT INVESTMENT ADVICE · NO GUARANTEED RETURNS · ANONYMIZED DATASET ONLY.";

function formatInr(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function CallBadge({ forecast }: { forecast: CompanyForecast }) {
  const style =
    forecast.directionalCall === "Outperform"
      ? "bg-emerald-50 text-emerald-800"
      : forecast.directionalCall === "Underperform"
        ? "bg-rose-50 text-rose-800"
        : "bg-amber-50 text-amber-800";
  return <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${style}`}>{forecast.directionalCall}</span>;
}

/** Renders the anonymized market research and paper-simulation dashboard. */
export default function HomePage() {
  const [dataset, setDataset] = useState<AnonymizedDataset>(INITIAL_DATASET);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [selectedCode, setSelectedCode] = useState(INITIAL_DATASET.companies[0]?.code ?? "");
  const [language, setLanguage] = useState<"en" | "hi">("en");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedEvidence, setSelectedEvidence] = useState<FilingPassage | null>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const initialAnalysisStarted = useRef(false);

  const runAnalysis = useCallback(
    async (extraFeedItems: FeedItem[] = [], selectedDataset = dataset) => {
      setLoading(true);
      setError("");
      try {
        const response = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ dataset: selectedDataset, extraFeedItems }),
        });
        const result: unknown = await response.json();
        if (!response.ok) {
          const message =
            result && typeof result === "object" && "error" in result
              ? String(result.error)
              : "Analysis request failed.";
          throw new Error(message);
        }
        setAnalysis(result as AnalysisResponse);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Unable to run analysis.");
      } finally {
        setLoading(false);
      }
    },
    [dataset],
  );

  useEffect(() => {
    if (initialAnalysisStarted.current) return;
    initialAnalysisStarted.current = true;
    void runAnalysis();
  }, [runAnalysis]);

  const forecastsByCode = useMemo(
    () => new Map(analysis?.forecasts.map((forecast) => [forecast.companyCode, forecast]) ?? []),
    [analysis],
  );
  const selectedCompany = useMemo(
    () => dataset.companies.find((company) => company.code === selectedCode) ?? dataset.companies[0],
    [dataset, selectedCode],
  );
  const selectedForecast = forecastsByCode.get(selectedCode);
  const blockedThreats = useMemo(() => analysis?.blockedThreats ?? [], [analysis]);
  const allPassages = useMemo(
    () => dataset.companies.flatMap((company) => company.filings),
    [dataset],
  );

  const loadFile = useCallback(async (file?: File) => {
    if (!file) return;
    try {
      if (file.size > MAX_DATASET_FILE_SIZE_BYTES) {
        throw new Error("Dataset files must be 900 KB or smaller.");
      }
      const parsed: unknown = JSON.parse(await file.text());
      if (!isAnonymizedDataset(parsed)) {
        throw new Error("Dataset must include companies, macroEvents and feedItems arrays with valid company codes.");
      }
      const cleanDataset = sanitizeAnonymizedDataset(parsed);
      setDataset(cleanDataset);
      setSelectedCode(cleanDataset.companies[0]?.code ?? "");
      await runAnalysis([], cleanDataset);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not read dataset JSON.");
    } finally {
      if (uploadRef.current) uploadRef.current.value = "";
    }
  }, [runAnalysis]);

  const openEvidence = useCallback((docId: string) => {
    const passage = allPassages.find((item) => item.docId === docId);
    if (passage) setSelectedEvidence(passage);
    else setError(`Evidence ${docId} is not available in the loaded dataset.`);
  }, [allPassages]);
  const closeEvidence = useCallback(() => setSelectedEvidence(null), []);
  const runShockAnalysis = useCallback(
    (items: FeedItem[]) => runAnalysis(items),
    [runAnalysis],
  );

  return (
    <>
    <a className="sr-only fixed left-4 top-4 z-[60] rounded bg-white px-4 py-2 font-semibold text-blue-800 shadow focus:not-sr-only" href="#main-content">
      Skip to main content
    </a>
    <main className="min-h-screen bg-canvas" id="main-content">
      <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-[10px] font-bold tracking-wide text-amber-950 sm:text-xs">
        {compliance}
      </div>

      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-blue-700 p-2 text-white"><Activity size={21} /></div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-ink">SignalDesk <span className="text-blue-700">India</span></h1>
              <p className="text-xs text-muted">Signal in the Noise · Anonymized research terminal</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden text-xs text-muted sm:inline">{dataset.name}</span>
            <input accept=".json,application/json" className="hidden" onChange={(event) => void loadFile(event.target.files?.[0])} ref={uploadRef} type="file" />
            <button aria-label="Load anonymized dataset JSON" className="inline-flex items-center gap-2 rounded-md border border-line bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50" onClick={() => uploadRef.current?.click()} type="button">
              <FileUp size={15} /> Load Dataset JSON
            </button>
            <div aria-label="Explanation language" className="flex rounded-md border border-line p-0.5" role="group">
              <button aria-label="Show English explanations" aria-pressed={language === "en"} className={`rounded px-2 py-1.5 text-xs font-semibold ${language === "en" ? "bg-blue-700 text-white" : "text-slate-600"}`} onClick={() => setLanguage("en")} type="button">English</button>
              <button aria-label="Show Hindi explanations" aria-pressed={language === "hi"} className={`rounded px-2 py-1.5 text-xs font-semibold ${language === "hi" ? "bg-blue-700 text-white" : "text-slate-600"}`} onClick={() => setLanguage("hi")} type="button">हिन्दी</button>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">
            <AlertCircle size={17} /> {error}
            <button aria-label="Dismiss error message" className="ml-auto text-xs font-semibold underline" onClick={() => setError("")} type="button">Dismiss</button>
          </div>
        )}

        <div className="mb-5 grid gap-3 sm:grid-cols-3">
          <div className="flex items-center gap-3 rounded-xl border border-line bg-white p-4">
            <div className="rounded-lg bg-blue-50 p-2 text-blue-700"><Landmark size={18} /></div>
            <div><p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Frozen macro baseline</p><p className="mt-1 text-sm font-semibold text-ink">{dataset.baseline}</p></div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-line bg-white p-4">
            <div className="rounded-lg bg-emerald-50 p-2 text-emerald-700"><ShieldCheck size={18} /></div>
            <div><p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Evidence coverage</p><p className="mt-1 text-sm font-semibold text-ink">{dataset.companies.reduce((sum, item) => sum + item.filings.length, 0)} audited passages · {dataset.companies.length} anonymized companies</p></div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-line bg-white p-4">
            <div className="rounded-lg bg-amber-50 p-2 text-amber-700"><IndianRupee size={18} /></div>
            <div><p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Paper capital</p><p className="mt-1 text-sm font-semibold text-ink">₹10,00,000 · 4-week horizon</p></div>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          <aside className="space-y-4 lg:col-span-3">
            <section className="overflow-hidden rounded-xl border border-line bg-white">
              <div className="border-b border-line px-4 py-4">
                <div className="flex items-center gap-2"><BarChart3 className="text-blue-700" size={17} /><h2 className="text-sm font-semibold text-ink">Company watchlist</h2></div>
                <p className="mt-1 text-xs text-muted">Select a company to inspect agent debate</p>
              </div>
              <div className="divide-y divide-line">
                {dataset.companies.map((company) => {
                  const forecast = forecastsByCode.get(company.code);
                  const priceDelta = company.lastPriceInr - company.baselinePriceInr;
                  return (
                    <button aria-label={`Select ${company.name} forecast`} aria-pressed={selectedCode === company.code} className={`block w-full px-4 py-3 text-left hover:bg-slate-50 ${selectedCode === company.code ? "border-l-2 border-blue-700 bg-blue-50/50" : ""}`} key={company.code} onClick={() => setSelectedCode(company.code)} type="button">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-ink">{company.name}</span>
                        {forecast && <CallBadge forecast={forecast} />}
                      </div>
                      <p className="mt-1 text-[11px] text-muted">{company.sector}</p>
                      <div className="mt-2 flex items-center justify-between text-xs">
                        <span className="font-medium tabular-nums text-slate-700">{formatInr(company.lastPriceInr)}</span>
                        <span className={`inline-flex items-center gap-0.5 tabular-nums ${priceDelta >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                          {priceDelta >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                          {priceDelta > 0 ? "+" : ""}{formatInr(priceDelta)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
            <section className="rounded-xl border border-line bg-white p-4">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Macro event ledger</h2>
              <ul className="mt-3 space-y-3">
                {dataset.macroEvents.map((event) => (
                  <li className="border-l-2 border-blue-200 pl-3" key={event.id}>
                    <p className="text-xs font-semibold text-ink">{event.title} <span className="font-normal text-muted">· {event.timestamp}</span></p>
                    <p className="mt-1 text-xs leading-5 text-slate-600">{event.description}</p>
                    <p className="text-[10px] text-muted">Repo {event.repoRateChangeBps > 0 ? "+" : ""}{event.repoRateChangeBps} bps · CPI {event.cpiPct.toFixed(1)}%</p>
                  </li>
                ))}
              </ul>
            </section>
          </aside>

          <div className="space-y-5 lg:col-span-9">
            <ShockSimulator busy={loading} onRun={runShockAnalysis} />
            {loading && <div aria-busy="true" className="rounded-xl border border-line bg-white px-5 py-8 text-center text-sm text-muted">Running evidence-grounded analysis…</div>}
            {!loading && selectedForecast && (
              <AgentDebateBoard
                blockedThreats={blockedThreats}
                forecast={selectedForecast}
                language={language}
                onCitation={openEvidence}
              />
            )}
            {!loading && !selectedForecast && (
              <div className="rounded-xl border border-line bg-white px-5 py-8 text-center text-sm text-muted">No forecast is available for this company in the loaded dataset.</div>
            )}
            {analysis && <PortfolioCard portfolio={analysis.portfolio} />}
            {selectedCompany && (
              <div className="rounded-lg border border-line bg-white px-4 py-3 text-xs text-muted">
                <span className="font-semibold text-slate-700">{selectedCompany.code} market snapshot:</span> anonymized last price {formatInr(selectedCompany.lastPriceInr)} · baseline {formatInr(selectedCompany.baselinePriceInr)}. Prices are scaled sample values.
              </div>
            )}
          </div>
        </div>
        <p className="mt-5 text-center text-[10px] text-slate-600">Analysis generated {analysis ? new Date(analysis.generatedAt).toLocaleString("en-IN") : "—"} · English and Hindi explanations are informational translations.</p>
      </div>

      <div className="mt-8 border-t border-amber-200 bg-amber-50 px-4 py-3 text-center text-[10px] font-bold tracking-wide text-amber-950 sm:text-xs">
        {compliance}
      </div>
      <EvidenceDrawer onClose={closeEvidence} passage={selectedEvidence} />
    </main>
    </>
  );
}
