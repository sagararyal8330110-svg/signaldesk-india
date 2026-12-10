import { BriefcaseBusiness, ShieldAlert } from "lucide-react";
import { memo } from "react";
import type { PortfolioSummary } from "@/types/market";

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

interface PortfolioCardProps {
  portfolio: PortfolioSummary;
}

/** Displays risk caps, holdings, and cash reserve for the paper portfolio. */
export default memo(function PortfolioCard({ portfolio }: PortfolioCardProps) {
  return (
    <section className="overflow-hidden rounded-xl border border-line bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div className="flex items-center gap-2">
          <BriefcaseBusiness className="text-blue-700" size={18} />
          <div>
            <h2 className="font-semibold text-ink">Paper portfolio optimizer</h2>
            <p className="text-xs text-muted">₹10,00,000 simulated capital · 4-week horizon</p>
          </div>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">Paper only</span>
      </div>

      <div className="grid gap-3 p-4 sm:grid-cols-3">
        <div className="rounded-lg border border-line p-3">
          <p className="text-xs text-muted">Estimated Sharpe ratio</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-ink">{portfolio.estimatedSharpeRatio.toFixed(2)}</p>
        </div>
        <div className="rounded-lg border border-line p-3">
          <p className="text-xs text-muted">Stress max drawdown</p>
          <p className="mt-1 flex items-center gap-1 text-xl font-semibold tabular-nums text-amber-700">
            <ShieldAlert size={16} /> {portfolio.stressMaxDrawdownPct.toFixed(2)}%
          </p>
        </div>
        <div className="rounded-lg border border-line p-3">
          <p className="text-xs text-muted">Cash reserve · minimum 10%</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-emerald-700">{portfolio.cashReservePct.toFixed(1)}%</p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-xs">
          <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-600">
            <tr>
              <th className="px-4 py-3 font-semibold">Code</th>
              <th className="px-4 py-3 font-semibold">Sector</th>
              <th className="px-4 py-3 text-right font-semibold">Weight %</th>
              <th className="px-4 py-3 text-right font-semibold">INR allocation</th>
              <th className="px-4 py-3 text-right font-semibold">Brier-adjusted prob.</th>
              <th className="px-4 py-3 text-right font-semibold">4W est. alpha</th>
              <th className="px-4 py-3 text-right font-semibold">Cash reserve</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {portfolio.holdings.map((holding) => (
              <tr key={holding.companyCode}>
                <td className="px-4 py-3 font-semibold text-ink">{holding.companyCode}</td>
                <td className="px-4 py-3 text-slate-600">{holding.sector}</td>
                <td className="px-4 py-3 text-right tabular-nums">{holding.weightPct.toFixed(1)}%</td>
                <td className="px-4 py-3 text-right tabular-nums">{inr.format(holding.allocationInr)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{holding.probabilityPct}%</td>
                <td className={`px-4 py-3 text-right font-medium tabular-nums ${holding.expectedAlphaPct >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                  {holding.expectedAlphaPct > 0 ? "+" : ""}{holding.expectedAlphaPct.toFixed(2)}%
                </td>
                <td className="px-4 py-3 text-right text-muted">—</td>
              </tr>
            ))}
            <tr className="bg-slate-50 font-semibold text-ink">
              <td className="px-4 py-3">Cash reserve</td>
              <td className="px-4 py-3">—</td>
              <td className="px-4 py-3 text-right tabular-nums">{portfolio.cashReservePct.toFixed(1)}%</td>
              <td className="px-4 py-3 text-right">—</td>
              <td className="px-4 py-3 text-right">—</td>
              <td className="px-4 py-3 text-right">—</td>
              <td className="px-4 py-3 text-right tabular-nums">{inr.format(portfolio.cashReserveInr)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="px-5 py-3 text-[11px] leading-5 text-muted">
        Optimizer limits: 25% max per stock, 40% max per sector, at least 10% cash, and an 8% estimated stress drawdown ceiling. Simulated figures are not investment recommendations.
      </p>
    </section>
  );
});
