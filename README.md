# Durian Biosecurity Dashboard

A capstone Minimum Viable Product (MVP) for the proposed National Climate-Adaptive Biosecurity Framework for Malaysia's durian industry. The dashboard brings climate, disease surveillance and farm information together to show a climate-adjusted risk index for *Phytophthora* spp. in selected pilot areas. It includes a GIS map, a risk register and suggested surveillance actions, so that Department of Agriculture (DOA) officers can see how risk-based decisions could be supported.

> **Demonstration only.** This is a capstone prototype. It uses simulated data, which is clearly labelled in the app. It is not an official DOA or MET Malaysia system, and its outputs are not official records, forecasts or advice.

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

T1 complete; data and risk engine not yet built.

The page currently shows the header, the demonstration-data notice and labelled placeholders for the panels that later tickets will build. See `brief.md` for the requirements and `ARCHITECTURE.md` for the design.
