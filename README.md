# SignalDesk India

**Signal in the Noise** is an educational market-research and paper-simulation dashboard built for the Promptwaves hackathon. Company identifiers, filing extracts, dates, and scaled prices in the included sample are anonymized. The deterministic demo is not connected to a live exchange or a real portfolio.

> **EDUCATIONAL RESEARCH & PAPER SIMULATION ONLY — NOT INVESTMENT ADVICE · NO GUARANTEED RETURNS · ANONYMIZED DATASET ONLY.**

## Requirements traceability

| Hackathon objective | Implementation |
| --- | --- |
| Multi-agent debate | `src/lib/quantEngine.ts`: `buildForecast` creates the Fundamental Analyst, Forensic Skeptic, and Macro Strategist perspectives; `runMultiAgentAnalysis` returns them in each forecast. `src/components/AgentDebateBoard.tsx`: renders the debate and Judge view. |
| Passage-level citations | `src/lib/quantEngine.ts`: `validCitations` restricts claims to filing `docId`s in the dataset evidence index. `src/types/market.ts`: `FilingPassage` and `CitedClaim`. `src/components/EvidenceDrawer.tsx`: displays the cited passage and metrics. |
| Brier probability calibration | `src/lib/quantEngine.ts`: `buildForecast` computes raw probability and shrinks it toward 50% according to volatility and quarantined threat counts. `src/types/market.ts`: `CompanyForecast.rawProbabilityPct` and `probabilityPct`. The standard Brier score used to evaluate forecasts against observed outcomes is `BS = (1/N) Σ (pᵢ − oᵢ)²`, where `pᵢ` is a forecast probability from 0 to 1 and `oᵢ` is the observed binary outcome. Lower scores are better. The bundled anonymized data has no observed outcomes, so the demo cannot calculate a historical Brier score; its uncertainty shrinkage is not presented as empirical Brier-score validation. |
| Manipulation and prompt-injection firewall | `src/lib/quantEngine.ts`: `scanFeed` quarantines prompt-injection patterns, social rumours, and rumour phrases before scoring. `src/lib/marketValidation.ts`: `isFeedItem`, bounded text checks, and sanitizers validate custom shocks and uploaded filing text. `tests/securityFirewall.test.ts`: adversarial, boundary, and sanitation tests. |
| ₹10,00,000 risk-capped portfolio | `src/lib/quantEngine.ts`: `optimizePortfolio` applies a 25% stock cap, 40% sector cap, 10% cash minimum, and 8% estimated drawdown ceiling. `src/types/market.ts`: `PortfolioSummary` and `PortfolioHolding`. `src/components/PortfolioCard.tsx`: portfolio presentation. |
| English/Hindi plain-language UX | `src/lib/quantEngine.ts`: `buildForecast` produces `explanations.en` and `explanations.hi`. `src/app/page.tsx`: language toggle state. `src/components/AgentDebateBoard.tsx`: renders the selected explanation with its language marked for assistive technology. |
| Live market shock console | `src/components/ShockSimulator.tsx`: preset RBI, rumour, and prompt-injection scenarios plus bounded custom shocks. `src/app/api/analyze/route.ts`: validates and sanitizes bounded analysis requests. `src/lib/quantEngine.ts`: `runMultiAgentAnalysis` recalculates forecasts and portfolio risk. |

### Probability calibration note

The engine computes `calibrationShrink = min(0.38, volatilityPct / 150 + relevantThreatNoise × 0.045 + threats.length × 0.008)` and then:

```text
probabilityPct = round(50 + (rawProbabilityPct - 50) × (1 - calibrationShrink))
```

This is uncertainty-based shrinkage toward 50%, not a learned calibration model. The Brier score formula above describes how forecast quality can be measured once outcomes are available.

## Architecture

```mermaid
flowchart LR
  User[User] --> UI[Next.js dashboard]
  UI --> Upload[Dataset upload and shock console]
  Upload --> API[POST /api/analyze]
  API --> Validate[Shape, length, and text validation]
  Validate --> Engine[runMultiAgentAnalysis]
  Engine --> Firewall[scanFeed]
  Firewall --> Forecast[buildForecast and citations]
  Forecast --> Portfolio[optimizePortfolio]
  Forecast --> Response[AnalysisResponse]
  Portfolio --> Response
  Response --> UI
  UI --> Debate[Agent debate and evidence drawer]
  UI --> PortfolioView[Risk-capped portfolio]
```

- **Next.js App Router** serves the dashboard and `POST /api/analyze`.
- **TypeScript** defines the anonymized dataset, filing evidence, forecast, and portfolio contracts in `src/types/market.ts`.
- **Deterministic analysis** generates three named analyst perspectives and a Judge-facing forecast. It does not call an external generative-AI service.
- **Evidence citations** are tied to the loaded filing set. Select a citation to inspect its passage and extracted financial metrics.
- **Input limits** cap dataset uploads at 900 KB, API requests at 1 MB, custom feed text at 2,000 characters, and filing passage text at 10,000 characters. Untrusted control characters are removed before user-provided text is analyzed or displayed. React renders the remaining content as text, not HTML.
- **Security headers** are configured in `next.config.ts`; scripts and styles allow Next.js inline bootstrap/style behavior without enabling `unsafe-eval`.

All figures are educational model outputs, not investment advice or performance guarantees. The current agent debate is a transparent deterministic prototype, not a deployed generative-AI service. It does not access camera or microphone APIs.

## Local development and verification

Requires Node.js and npm versions compatible with the lockfile.

```bash
npm ci
npm run dev
```

Run the checks used by CI:

```bash
npm run lint
npm test
npm run build
```

Generate a V8 coverage report:

```bash
npm run test:coverage
```
