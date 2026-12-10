"use client";

import { X } from "lucide-react";
import type { FilingPassage } from "@/types/market";

interface EvidenceDrawerProps {
  passage: FilingPassage | null;
  onClose: () => void;
}

export default function EvidenceDrawer({ passage, onClose }: EvidenceDrawerProps) {
  if (!passage) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/25" onMouseDown={onClose}>
      <aside
        aria-label="Verified filing evidence"
        aria-modal="true"
        className="h-full w-full max-w-lg overflow-y-auto border-l border-line bg-white p-6 shadow-xl"
        onMouseDown={(event) => event.stopPropagation()}
        role="dialog"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Verified filing passage</p>
            <h2 className="mt-2 text-xl font-semibold text-ink">{passage.title}</h2>
            <p className="mt-1 text-sm text-muted">{passage.docId} · {passage.section}</p>
          </div>
          <button aria-label="Close evidence" className="rounded-md p-2 text-slate-500 hover:bg-slate-100" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        <div className="mt-6 rounded-lg border border-line bg-slate-50 p-4 text-sm leading-6 text-slate-700">
          {passage.text}
        </div>
        <h3 className="mb-3 mt-6 text-sm font-semibold text-ink">Extracted financial metrics</h3>
        <dl className="grid grid-cols-2 gap-3">
          {[
            ["Revenue growth", `${passage.metrics.revenueGrowthPct.toFixed(1)}%`],
            ["EBITDA margin", `${passage.metrics.ebitdaMarginPct.toFixed(1)}%`],
            ["Debt / equity", passage.metrics.debtToEquity.toFixed(2)],
            ["Return on equity", `${passage.metrics.roePct.toFixed(1)}%`],
          ].map(([label, value]) => (
            <div className="rounded-lg border border-line p-3" key={label}>
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="mt-1 font-semibold tabular-nums text-ink">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-6 text-xs leading-5 text-muted">
          Evidence is drawn from the anonymized sample dataset and is provided for educational research only.
        </p>
      </aside>
    </div>
  );
}
