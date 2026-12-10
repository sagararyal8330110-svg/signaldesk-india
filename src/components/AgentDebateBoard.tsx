"use client";

import { AlertTriangle, ChevronRight, ShieldCheck } from "lucide-react";
import { memo } from "react";
import type { AgentPerspective, BlockedThreat, CompanyForecast } from "@/types/market";

interface AgentDebateBoardProps {
  forecast: CompanyForecast;
  blockedThreats: BlockedThreat[];
  language: "en" | "hi";
  onCitation: (docId: string) => void;
}

function CitationButton({
  docId,
  section,
  onCitation,
}: {
  docId: string;
  section: string;
  onCitation: (docId: string) => void;
}) {
  return (
    <button
      className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-1 text-xs font-medium text-blue-800 hover:bg-blue-100"
      aria-label={`Open filing passage ${docId}, section ${section}`}
      onClick={() => onCitation(docId)}
      type="button"
    >
      [{docId} §{section.split(" · ")[0]}]
      <ChevronRight size={12} />
    </button>
  );
}

function AgentCard({
  perspective,
  onCitation,
}: {
  perspective: AgentPerspective;
  onCitation: (docId: string) => void;
}) {
  return (
    <article className="rounded-lg border border-line bg-white p-4">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink">{perspective.name}</h3>
        <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-700">{perspective.confidencePct}%</span>
      </div>
      <p className="mt-2 text-xs font-medium text-blue-800">{perspective.stance}</p>
      <p className="mt-3 min-h-16 text-sm leading-5 text-slate-600">{perspective.summary}</p>
      {perspective.citations.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {perspective.citations.map((citation) => (
            <CitationButton key={citation.docId} {...citation} onCitation={onCitation} />
          ))}
        </div>
      )}
    </article>
  );
}

/** Shows the forecast, agent perspectives, citations, and quarantined threats. */
export default memo(function AgentDebateBoard({
  forecast,
  blockedThreats,
  language,
  onCitation,
}: AgentDebateBoardProps) {
  const probabilityTone =
    forecast.directionalCall === "Outperform"
      ? "bg-emerald-50 text-emerald-800"
      : forecast.directionalCall === "Underperform"
        ? "bg-rose-50 text-rose-800"
        : "bg-amber-50 text-amber-800";

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-line bg-white p-5">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Judge Agent · 4-week view</p>
          <h2 className="mt-1 text-lg font-semibold text-ink">{forecast.thesis}</h2>
          <p lang={language} className="mt-2 text-sm leading-6 text-slate-600">{forecast.explanations[language]}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {forecast.citedClaims.map((claim) => (
              <CitationButton key={claim.docId} {...claim} onCitation={onCitation} />
            ))}
          </div>
        </div>
        <div className={`min-w-32 rounded-lg px-4 py-3 text-center ${probabilityTone}`}>
          <p className="text-2xl font-bold tabular-nums">{forecast.probabilityPct}%</p>
          <p className="text-xs font-semibold">Brier-adjusted probability</p>
          <p className="mt-1 text-[10px]">{forecast.directionalCall}</p>
        </div>
      </div>

      <div className="rounded-lg border border-blue-100 bg-blue-50/60 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-blue-900">
          Plain-language · {language === "en" ? "First-time investor" : "नए निवेशक"}
        </p>
        <p lang={language} className="mt-1 text-sm leading-6 text-blue-950">{forecast.explanations[language]}</p>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        {forecast.perspectives.map((perspective) => (
          <AgentCard key={perspective.id} onCitation={onCitation} perspective={perspective} />
        ))}
      </div>

      <div className="rounded-lg border border-line bg-white">
        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          <ShieldCheck className="text-emerald-700" size={17} />
          <h3 className="text-sm font-semibold text-ink">Manipulation &amp; prompt-injection quarantine</h3>
        </div>
        {blockedThreats.length === 0 ? (
          <p className="px-4 py-4 text-sm text-muted">No untrusted items were detected in this analysis run.</p>
        ) : (
          <ul className="divide-y divide-line">
            {blockedThreats.map((threat) => (
              <li className="flex gap-3 px-4 py-3" key={`${threat.feedItemId}-${threat.timestamp}`}>
                <AlertTriangle className="mt-0.5 shrink-0 text-amber-600" size={16} />
                <div>
                  <p className="text-sm font-medium text-ink">{threat.feedItemId} · {threat.companyCode} · {threat.headline}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-600">{threat.reason}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
});

