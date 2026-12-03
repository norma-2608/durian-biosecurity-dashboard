# House rules: Durian Biosecurity Dashboard
- Read brief.md, then ARCHITECTURE.md. Anything in "Out of Scope" stays out.
- Discuss the approach and wait for my OK before writing code. One ticket per branch; build only the files the ticket's "Builds" section lists.
- Never invent official records, scientific thresholds or validated findings. Every dataset carries source, period and `simulated: true|false`.
- Missing data stays `null` and gives "Unassessed". Never substitute 0.
- Risk scores come only from `src/lib/risk-engine.ts`; weights and thresholds live only in `src/lib/risk-config.ts`. Components never compute risk.
- If the ticket needs a design change, stop and ask: ARCHITECTURE.md is updated first. Don't add a library, database, API key, auth or AI service without asking.
- Before saying "done": `npm run test`, `npm run lint` and `npm run build` all pass.
- Explain each change in plain English before committing; no grower-identifiable data in the repo.
