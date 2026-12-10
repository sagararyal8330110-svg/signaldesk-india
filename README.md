# SignalDesk India — Signal in the Noise

SignalDesk India is an educational market-research and paper-simulation dashboard for the **Promptwaves hackathon, Signal in the Noise track**. It demonstrates evidence-grounded company research, a deterministic multi-perspective debate, input quarantine, and portfolio risk limits using an anonymized frozen dataset.

> **EDUCATIONAL RESEARCH & PAPER SIMULATION ONLY — NOT INVESTMENT ADVICE · NO GUARANTEED RETURNS · ANONYMIZED DATA ONLY.**

The sample is not connected to a live exchange, brokerage, WhatsApp, or a generative-AI service. Its figures are illustrative model outputs, not investment recommendations or historical performance.

## Six-pillar requirements traceability

| Pillar | Exact implementation |
| --- | --- |
| Multi-Agent Research & Debate | `src/lib/quantEngine.ts`: `buildForecast` constructs Fundamental Analyst, Forensic Skeptic, and Macro Strategist perspectives and computes the final call, thesis, and probability. `runMultiAgentAnalysis` orchestrates the analysis. `src/components/AgentDebateBoard.tsx` presents the Judge Agent view. |
| Passage-Level Citation Verification | `src/lib/quantEngine.ts`: `runMultiAgentAnalysis` builds `evidenceIndex` from filing `docId`s; `validCitations` filters unsourced claims. `src/components/AgentDebateBoard.tsx`: `CitationButton` formats `[DocID §Section]`. `src/components/EvidenceDrawer.tsx` displays the matching passage and metrics. |
| Brier-Calibrated 4-Week Probability Forecasting | `src/lib/quantEngine.ts`: `buildForecast` computes raw probability and uncertainty-shrunk probability for the four-week view. The shrinkage uses volatility and quarantined-rumour noise. The standard Brier score formula and the limits of this sample are documented below. |
| Pre-Agent Manipulation & Prompt-Injection Firewall | `src/lib/quantEngine.ts`: `runMultiAgentAnalysis` calls `scanFeed` before `buildForecast`; suspicious overrides and unverified rumours are quarantined from the trusted feed. `src/lib/marketValidation.ts` bounds and normalizes uploaded documents and custom shocks. |
| Risk-Capped ₹10,00,000 Paper Portfolio | `src/lib/quantEngine.ts`: `optimizePortfolio` applies stock, sector, cash, and drawdown guardrails and calculates the estimated Sharpe ratio. `src/components/PortfolioCard.tsx` displays the portfolio. |
| Bilingual Plain-Language Retail UX & Live Market Shock Console | `src/app/page.tsx` provides the English/हिन्दी toggle; `src/lib/quantEngine.ts` produces both explanations; `src/components/AgentDebateBoard.tsx` renders the selected language. `src/components/ShockSimulator.tsx` provides the RBI hike, rumour, poisoned-document, and bounded custom-shock scenarios; `src/app/api/analyze/route.ts` validates and sanitizes requests. |

## Approach and Logic

The four-week forecast starts with filing-derived financial metrics and the frozen macro baseline, then applies rate shocks and modeled volatility. `applyBrierCalibratedUncertaintyAdjustment` in `src/lib/quantEngine.ts` shrinks that raw probability toward 50% as volatility and quarantined-threat noise increase. The resulting `calibrationMethod` metadata is `brier-uncertainty-shrinkage`.

The Brier loss for one binary outcome is **Brier Score = (p - o)^2**, where `p` is the predicted probability from 0 to 1 and `o` is the observed outcome (0 or 1). The available anonymized sample has no outcome labels, so the engine cannot calculate an empirical Brier score; its Brier-inspired adjustment is a transparent uncertainty shrinkage, not historical score fitting or validation.

## How the Solution Works

`runMultiAgentAnalysis` quarantines untrusted feed items before producing company forecasts. Forecasts combine filing metrics, macro-rate effects, and uncertainty shrinkage; the portfolio optimizer then applies stock, sector, cash, and drawdown caps. For the four-week probability, the adjustment is `round(50 + (rawProbabilityPct - 50) × (1 - calibrationShrink))`, pulling uncertain estimates toward 50%. This is the documented Brier-informed adjustment, not an empirically measured Brier calibration because observed outcomes are absent.

### 1. Multi-Agent Research & Debate

`buildForecast` in `src/lib/quantEngine.ts` creates three distinct `AgentPerspective` records:

- **Fundamental Analyst** summarizes filing-derived growth, margin, leverage, and ROE.
- **Forensic Skeptic** reports whether feed threats were quarantined.
- **Macro Strategist** describes the rate scenario and modeled volatility.

The same function combines the evidence and perspectives into the final `CompanyForecast` fields: `directionalCall`, `probabilityPct`, `thesis`, and bilingual explanations. This deterministic final view is presented as **Judge Agent** in `src/components/AgentDebateBoard.tsx`. `runMultiAgentAnalysis` runs the firewall, forecast generation, and portfolio optimizer for the full dataset.

### 2. Passage-Level Citation Verification

`runMultiAgentAnalysis` creates `evidenceIndex` as a set of `docId`s from the dataset’s `FilingPassage` records. `validCitations` in `src/lib/quantEngine.ts` retains a `CitedClaim` only when its `docId` exists in that set, preventing unsupported document IDs from appearing as evidence. `CitationButton` in `src/components/AgentDebateBoard.tsx` displays the citation as `[DocID §Section]`; selecting it opens `EvidenceDrawer`, which shows the exact filing passage, section, and metrics. The invalid-ID filter is tested in `tests/quantEngine.test.ts`.

### 3. Brier-Calibrated 4-Week Probability Forecasting

The standard Brier score evaluates probabilistic forecasts against observed binary outcomes:

```text
BS = (1 / N) × Σ (pᵢ − oᵢ)²
```

Here, `pᵢ` is a forecast probability from 0 to 1, `oᵢ` is the observed outcome (0 or 1), and lower scores are better. For a single forecast, **Brier Score = (p - o)^2**. The bundled anonymized sample has no outcome labels, so it cannot produce an empirical Brier score. The engine is transparent about this limitation: its forecast is uncertainty-shrunk, not trained or historically validated against Brier scores.

In `buildForecast`, raw probability is derived from averaged filing metrics and rate impact. The uncertainty factor is:

```text
calibrationShrink =
  min(0.38, volatilityPct / 150
      + relevantThreatNoise × 0.045
      + threats.length × 0.008)

probabilityPct =
  round(50 + (rawProbabilityPct − 50) × (1 − calibrationShrink))
```

Thus, higher modeled volatility and rumour/manipulation noise shrink the forecast toward 50%. The `CompanyForecast` describes a four-week research scenario, not a promise or measured hit rate.

### 4. Pre-Agent Manipulation & Prompt-Injection Firewall

`runMultiAgentAnalysis` invokes `scanFeed` before any company forecast is built. `scanFeed` quarantines:

- social-rumour source tiers and detected “viral forward” / “no exchange filing” rumour phrases;
- embedded instruction patterns such as “system override,” “ignore previous instructions,” allocation-to-100% requests, and HTML-comment payloads.

Quarantined items are returned as `BlockedThreat`s and excluded from the trusted feed used for rate scoring. The firewall is deterministic pattern matching and defense in depth, not a guarantee that every malicious input can be identified. Request sizes, document lengths, and shock text are bounded and normalized in `src/lib/marketValidation.ts` and `src/app/api/analyze/route.ts`; React renders user text as text rather than injecting HTML. See `SECURITY.md` and `tests/securityFirewall.test.ts`.

### 5. Risk-Capped ₹10,00,000 Paper Portfolio

`optimizePortfolio` in `src/lib/quantEngine.ts` uses paper capital of **₹10,00,000** and:

- excludes forecasts called `Underperform`;
- limits a single holding to **25%** of capital and a sector to **40%**;
- keeps at least **10%** of capital in cash;
- caps each estimated holding drawdown and total modeled stress drawdown at **8%**;
- reports `estimatedSharpeRatio`, calculated from weighted expected alpha divided by weighted volatility (or zero when weighted volatility is zero).

`PortfolioSummary` and `PortfolioHolding` in `src/types/market.ts` define the output contract. `tests/portfolioRisk.test.ts` exercises exact stock, sector, and cash boundaries, stress drawdown, and empty/Underperform-only portfolios.

### 6. Bilingual Plain-Language Retail UX & Live Market Shock Console

The language controls in `src/app/page.tsx` expose English and **हिन्दी** choices with `aria-pressed` state. `buildForecast` creates `explanations.en` and `explanations.hi`; `AgentDebateBoard` displays the selected explanation and marks its language for assistive technology.

`ShockSimulator` in `src/components/ShockSimulator.tsx` provides:

1. A verified-wire **+50 bps RBI rate-hike** scenario.
2. A simulated **fake WhatsApp-style viral-forward rumour** (a local scenario, not a WhatsApp integration).
3. A **poisoned-document prompt-injection** scenario.
4. A custom feed shock, limited to 2,000 characters, and a reset action.

The console calls `POST /api/analyze` in `src/app/api/analyze/route.ts`; validated inputs are passed through `runMultiAgentAnalysis`, and forecasts plus the risk-capped portfolio are recalculated. `tests/quantEngine.test.ts`, `tests/securityFirewall.test.ts`, and `tests/accessibility.test.ts` cover the scenario, bilingual rendering, and accessible status controls.

## Architecture

```mermaid
flowchart LR
  User[User] --> Dashboard[Next.js dashboard]
  Dashboard --> Upload[Dataset upload or shock console]
  Upload --> API[POST /api/analyze]
  API --> Validate[Shape, length, and text validation]
  Validate --> Analysis[runMultiAgentAnalysis]
  Analysis --> Firewall[scanFeed before forecasts]
  Firewall --> Forecast[buildForecast and validCitations]
  Forecast --> Debate[Analyst perspectives and Judge view]
  Forecast --> Optimizer[optimizePortfolio]
  Debate --> Response[AnalysisResponse]
  Optimizer --> Response
  Response --> Dashboard
  Dashboard --> Evidence[Passage-level evidence drawer]
  Dashboard --> Portfolio[Risk-capped paper portfolio]
```

All market data is defined in `src/data/anonymizedMarket.ts`; shared input/output contracts are in `src/types/market.ts`. Security headers are configured in `next.config.ts`. The debate and forecast engine is deterministic and does not send user data to an external AI service.

## Setup and commands

Use Node.js and npm versions supported by the lockfile.

```bash
npm ci
npm run dev
```

Run unit tests and build the production application:

```bash
npm test
npm run build
```

Additional verification:

```bash
npx tsc --noEmit
npm run lint
npm run test:coverage
```
