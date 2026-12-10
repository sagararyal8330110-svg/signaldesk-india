# SignalDesk India

**Signal in the Noise** is an educational research and paper-simulation dashboard built for the promptwaves hackathon. All company identifiers, filing extracts, dates, and scaled prices in the included sample are anonymized. The deterministic demo is not connected to a live exchange or a real portfolio.

> **EDUCATIONAL RESEARCH & PAPER SIMULATION ONLY — NOT INVESTMENT ADVICE · NO GUARANTEED RETURNS · ANONYMIZED DATASET ONLY.**

## Baseline 4-week forecast

The figures below are generated from the bundled frozen sample. Probabilities are uncertainty-shrunk estimates, not measured historical hit rates or promises of return.

| Company | Sector | Directional call | Calibrated probability | Estimated 4-week alpha |
| --- | --- | --- | ---: | ---: |
| A17 | Specialty Pharma | Market Perform | 59% | +6.47% |
| B04 | Auto & EV Components | Market Perform | 51% | +0.68% |
| C29 | Renewable Power | Market Perform | 59% | +5.94% |
| D12 | Consumer Staples | Market Perform | 59% | +6.67% |
| E08 | Midcap IT Services | Market Perform | 59% | +6.35% |

## Baseline ₹10,00,000 paper portfolio

The optimizer excludes Underperform calls, keeps at least 10% as cash, and observes the per-stock and per-sector caps. The totals below reflect the bundled sample.

| Code | Sector | Weight | INR allocation | Calibrated probability | 4-week estimated alpha |
| --- | --- | ---: | ---: | ---: | ---: |
| A17 | Specialty Pharma | 20.3% | ₹2,03,225 | 59% | +6.47% |
| B04 | Auto & EV Components | 8.7% | ₹87,096 | 51% | +0.68% |
| C29 | Renewable Power | 20.3% | ₹2,03,225 | 59% | +5.94% |
| D12 | Consumer Staples | 20.3% | ₹2,03,225 | 59% | +6.67% |
| E08 | Midcap IT Services | 20.3% | ₹2,03,225 | 59% | +6.35% |
| Cash reserve | — | 10.0% | ₹1,00,004 | — | — |
| **Total** | | **100.0%** | **₹10,00,000** | | |

Portfolio metrics are model outputs for illustration only; simulated Sharpe ratio and stress drawdown are not performance guarantees.
Weights are rounded to one decimal place and may not add up exactly to 100.0%.

## Architecture

- **Next.js App Router** serves the responsive dashboard and `POST /api/analyze`.
- **TypeScript** defines the anonymized market dataset, feed, evidence, forecast, and portfolio contracts.
- **Deterministic analysis engine** runs the Fundamental Analyst, Forensic Skeptic, Macro Strategist, and Judge Agent perspectives. Feed items matching prompt-injection or unverified-rumour signals are quarantined before scoring.
- **Evidence citations** are accepted only when their document identifiers exist in the loaded filing set. Select a citation to inspect the passage and its extracted financial metrics.
- **Portfolio optimizer** targets ₹10,00,000 paper capital and enforces a 25% per-stock cap, a 40% per-sector cap, at least 10% cash, and an 8% estimated stress drawdown ceiling.
- **Tailwind CSS and Lucide Icons** provide the daylight institutional interface. Load another anonymized dataset through the header’s JSON upload control or run the built-in market shock scenarios.

### Tools & AI Disclosure

- **Next.js** — App Router framework and API route.
- **TypeScript** — application and dataset types.
- **Tailwind CSS** — styling and responsive layout.
- **Lucide Icons** — interface iconography.
- **Gnani AI** — listed as a potential hackathon AI platform; this demo does not call Gnani AI or send user data to it.
- **GitHub Copilot** — development assistance; it is not an inference dependency at runtime.

The current agent debate is a transparent, deterministic prototype, not a deployed generative-AI service. It does not access camera or microphone APIs and does not provide investment advice.

## Local development

```bash
npm install
npm run dev
```

Verify a production build with:

```bash
npm run build
```
