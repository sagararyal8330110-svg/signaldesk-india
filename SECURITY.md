# Security

## Input and analysis boundaries

Untrusted feed items are scanned by `scanFeed` in `src/lib/quantEngine.ts` before forecast scoring. Prompt-injection and allocation-manipulation patterns, social-rumour sources, and identified rumour phrases are quarantined and reported as blocked threats; quarantined text does not enter the trusted feed used for scoring.

The API and dataset uploader apply the shared shape and length checks in `src/lib/marketValidation.ts`. Custom shock text is limited to 2,000 characters, filing passage text to 10,000 characters, dataset files to 900 KB, and API request bodies to 1 MB. Control characters and HTML tag syntax are removed from untrusted plain text. React renders the remaining text as text rather than injecting HTML.

The firewall uses deterministic pattern matching. It is a demo safeguard, not a complete prompt-injection detector or a substitute for review before using external data. The dashboard uses anonymized data and is not connected to a live exchange or brokerage.

## Reporting a vulnerability

Please report security issues through a private GitHub Security Advisory for this repository when available. Include the affected component and reproduction details, but do not include real investor data, credentials, or other sensitive information in a public issue.
