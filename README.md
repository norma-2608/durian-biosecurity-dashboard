# Durian Biosecurity Dashboard

A capstone Minimum Viable Product (MVP) for the proposed National Climate-Adaptive Biosecurity Framework for Malaysia's durian industry. The dashboard brings climate, disease surveillance and farm information together to show a climate-adjusted risk index for *Phytophthora* spp. in selected pilot areas. It includes a GIS map, a risk register and suggested surveillance actions, so that Department of Agriculture (DOA) officers can see how risk-based decisions could be supported.

> **Demonstration only.** This is a capstone prototype. Its risk, disease and farm data are simulated and labelled in the app; its climate data are public ERA5 model estimates from [Open-Meteo.com](https://open-meteo.com/). It is not an official DOA or MET Malaysia system, and its outputs are not official records, forecasts or advice.

## Prerequisites

- [Node.js](https://nodejs.org/) 22.13 or later (the current LTS, Node.js 24, is recommended) and npm

## Commands

```bash
npm ci          # install the exact dependency versions from package-lock.json
npm run dev     # start the development server at http://localhost:3000
npm run test    # run the tests once (Vitest)
npm run lint    # check the code with ESLint
npm run build   # create the production build
```

## Current status

T1 to T11 built: data, validation, risk engine, climate class, district filter, summary cards, risk register, risk map, selected-area panel, climate charts, disease and farm records, recommendations, the methodology panel, and a polish pass on phone layout, loading states and keyboard use.

The page shows the summary, the risk map, the chosen district's result with the factors behind it and an indicative action, its climate, disease and farm records, the risk register, and the methodology with data sources, data checks and limitations. See `brief.md` for the requirements and `ARCHITECTURE.md` for the design.
