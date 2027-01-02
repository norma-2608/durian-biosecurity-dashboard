# Durian Biosecurity Dashboard

A capstone Minimum Viable Product (MVP) for the proposed National Climate-Adaptive Biosecurity Framework for Malaysia's durian industry. The dashboard brings climate, disease surveillance and farm information together for 21 districts and shows a demonstration risk index for *Phytophthora* spp. It shows how risk-based surveillance decisions by Department of Agriculture (DOA) officers could be supported.

**Live demonstration:** <https://durian-biosecurity-dashboard.vercel.app>

> **Demonstration only.** This is a capstone prototype. Its risk, disease and farm data are simulated and labelled in the app; its climate data are public ERA5 model estimates from [Open-Meteo.com](https://open-meteo.com/). It is not an official DOA or MET Malaysia system, and its outputs are not official records, forecasts or advice.

## What it does

Choose a district from the menu, the map or the risk register. The map, the district's result, its records and the register all follow the same choice. The main page shows the overview, the map and the chosen district's result; the details open in pop-up windows.

- **Summary:** number of districts assessed, number in each risk class, disease and assessment period
- **Risk map:** one marker per district, at a reference town
- **Selected area:** the index, its class, an indicative action and the climate class, or the missing inputs if there is no score

In pop-up windows:

- **Why this rating:** the factors behind the index, and what the climate class means
- **Climate charts:** monthly rainfall, humidity and temperature
- **Disease and farm records:** the simulated records of the district
- **Risk register:** all districts in one sortable table
- **Method and data sources:** the method, data sources, data checks and limitations

## Run it on your computer

You need [Node.js](https://nodejs.org/) 22.13 or later in the 22 series, 24, or 26 or later, with npm.

```bash
git clone https://github.com/norma-2608/durian-biosecurity-dashboard.git
cd durian-biosecurity-dashboard
npm ci          # install the exact dependency versions from package-lock.json
npm run dev     # start the development server at http://localhost:3000
```

No account, API key, database or environment variable is needed. Once installed, only the map background needs an internet connection.

Other commands:

```bash
npm run test    # run the tests once (Vitest)
npm run lint    # check the code with ESLint
npm run build   # create the production build, checking the types and the data
npm run start   # serve the production build at http://localhost:3000
```

## Deploy it

The site runs on [Vercel](https://vercel.com/).

**First time**

1. In Vercel, import this GitHub repository.
2. Keep the **Next.js** framework preset and its default settings. Add no environment variables.
3. Deploy. `vercel.json` sets the function region to Singapore (`sin1`).

**Every change**

1. Work on a branch and open a pull request. Vercel builds a preview of it. Previews are private: you need to sign in to Vercel with access to the project.
2. Run the tests, lint and build, then go through the smoke test in [`docs/build-playbook.md`](docs/build-playbook.md) §9 on the preview.
3. Merge to `main`. **Merging publishes to the live site.**
4. Open the live site and check that the dashboard and the map load.

A dataset with a structural fault, such as a missing source or an unknown district, stops the build, so the live site keeps its last working version.

**If a bad change goes live**

1. Use **Instant Rollback** in Vercel to return to the previous deployment.
2. Fix the problem in a new pull request and merge it.
3. **Promote the new deployment to production in Vercel.** After a rollback, merging to `main` no longer updates the live site until you do this.

## Limitations

- The index is **not** a probability of infection, a forecast of outbreaks or an official risk classification. Its weights and thresholds are demonstration assumptions, not validated scientific parameters.
- The factor values behind the index are simulated. They are not calculated from the climate, disease or farm records in the dashboard, so the index does not respond to the weather.
- The disease and farm records are invented. No result says anything about real disease in a district.
- The climate figures are model estimates on a grid of about 25 km, not station readings and not MET Malaysia data.
- The dashboard covers one disease group and one assessment month, November 2026. Its data does not update by itself.

[`docs/methodology.md`](docs/methodology.md) explains the method and all its limitations.

## Project documents

| Document | What it covers |
| --- | --- |
| [`brief.md`](brief.md) | Scope and requirements |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | How the parts fit together, and design decisions |
| [`docs/methodology.md`](docs/methodology.md) | Risk index, climate class, data and limitations |
| [`docs/build-playbook.md`](docs/build-playbook.md) | Tickets, checks and smoke test |

## Data and map credits

- Climate: ERA5 reanalysis (ECMWF, Copernicus Climate Change Service), weather data by [Open-Meteo.com](https://open-meteo.com/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Daily values were combined into monthly figures.
- District reference points: [GeoNames](https://www.geonames.org/) (CC BY 4.0), Wikipedia (CC BY-SA 4.0) and other public web sources, listed for each district in `src/data/locations.json`.
- Map background: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.

## Status

The core dashboard (T1 to T12) is built. The MVP is complete once one intended user has done the usability test in [`docs/build-playbook.md`](docs/build-playbook.md) §9. Sign-in with invited accounts (T13) is built last; until then, anyone with the link can view the live site.
