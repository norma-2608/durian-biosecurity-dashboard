# Architecture: Durian Biosecurity Dashboard

**Status:** v0.15, simpler main page with pop-up details (T19, §4.2, §8, AD-18); sign-in moved to last and the Data Map design settled (§4.4, §15; scope-change-005); methodology and README completed (T12); polish pass (T11, §4.3, §8); recommendations and methodology panel built (T10, §4.2); district records (T9b, §4.2, §8); 21 districts (§5.2) and climate class (§6.5), both built in T4b; real climate data (§5.1); threshold tolerance added (§6.2); sign-in added (§4.6, scope-change-002); aligned with the ticket list (coverage table in §16)
**Repository:** `durian-biosecurity-dashboard` (GitHub, deployed with Vercel)
**Scope:** Capstone MVP, as defined in `brief.md`
**Companion docs:** `brief.md` (scope and requirements, source of truth), `build-playbook.md` (how we build, ticket order), `tickets/` (one file per ticket), `docs/methodology.md` (risk method, data and limitations)

If this file and `brief.md` disagree, `brief.md` wins and this file gets corrected. If a ticket and this file disagree, this file wins: the ticket stops, this file is updated and the decision is logged in §15.

---

## 1. Purpose of this document

This document explains how the dashboard is put together: its parts, how data moves through it, where each rule lives, and why. A reviewer, an examiner or a future developer should be able to read it and understand the whole system without reading the code.

It covers the MVP only. Future capabilities (live agency data, early warning, Agentic AI) appear in §14 only to show where they would attach later. They are not part of the design.

## 2. Architectural principles

1. **One page, few parts.** A single Next.js dashboard page (plus the Data Map page, §4.4, and a sign-in page, §4.6). No database for dashboard data; Neon holds accounts only. The only server route is the sign-in handler supplied by the Neon SDK, and the only secrets are its environment variables. Every extra part is another place to fail (playbook §4).
2. **One source of risk truth.** Only `src/lib/risk-engine.ts` computes scores and classifications. Only `src/lib/risk-config.ts` holds weights and thresholds. Components display what the engine returns. They never calculate risk.
3. **Data honesty is built into the data model.** Every dataset carries its source, observation period and a `simulated` flag. A missing value is `null`, never `0`, and a missing or invalid required input produces **Unassessed**, never a score.
4. **Explainable by design.** Every score comes with its factor contributions, so the interface can always show why an area got its rating.
5. **Boring, stable stack.** TypeScript (strict), Next.js App Router, Tailwind, Recharts, Leaflet, Vitest, Vercel, exactly as in brief §10.
6. **The app works after every ticket.** The architecture is layered so that each ticket (T1–T16) adds one piece without breaking the others. §16 lists which ticket builds each file.

## 3. System context

```text
┌──────────────────────────┐
│  Browser                 │   DOA / state DOA officer, MET Malaysia,
│  (desktop first, mobile) │   researchers, growers: same view for all
└────────────┬─────────────┘
             │ HTTPS
             ▼
┌──────────────────────────────────────────────┐
│  Vercel (Next.js, region sin1)               │
│  · Sign-in check on every request (T13)      │
│  · Pre-rendered dashboard page               │
│  · Static JSON datasets bundled at build     │
│  · One server route: Neon sign-in handler    │
│  · Secrets only in Vercel env variables      │
└───────┬───────────────────────┬──────────────┘
        │ sign-in, sessions     │ map tile requests (browser → tile server)
        ▼                       ▼
┌────────────────────────┐ ┌──────────────────────────────────┐
│  Neon (Singapore)      │ │  OpenStreetMap tile server       │
│  Managed sign-in +     │ │  (no key; attribution on map)    │
│  Postgres: accounts    │ └──────────────────────────────────┘
│  and sessions only     │
└────────────────────────┘

GitHub (main + feature branches) ── push ──► Vercel
   · Pull request → preview deployment
   · Merge to main → production deployment
```

**External dependencies at runtime:** two. The map tile server: if it is unavailable, the map shows an error state and every other panel still works, because the risk data does not depend on the map. Neon (from T13): if it is unavailable, nobody can sign in, and the sign-in page says so in plain words. Neon never holds or serves dashboard data.

## 4. Runtime architecture

The dashboard is a single route (`/`) made of two layers.

### 4.1 Server layer (build time)

`src/app/page.tsx` is a **Server Component**. At build time it calls `load-data.ts`, which:

1. Imports the JSON datasets from `src/data/`.
2. Runs them through `data-validation.ts`, which checks types, ranges, location IDs and metadata. Invalid rows are rejected and listed in a validation report. They are not repaired or guessed.
3. Runs `risk-engine.ts` over each pilot area to produce one `AreaAssessment` per location. A pilot area with no valid `risk-factors` record for the assessment period is Unassessed (reason `missing`), never skipped. Two valid records for the same area and period stop the build: the app never picks one silently. A rejected row does not count; it appears in the validation report. The build also stops if no area has factors for the assessment period.

`page.tsx` then renders, in order: `<SiteHeader active="dashboard">`, `<DemoDataBanner>` (only when any dataset has `simulated: true`), and the client `<Dashboard>`, passing the assessed areas, climate series, dataset metadata and validation report as serialisable props.

Because the data is static, the page is pre-rendered once and served as static HTML plus JavaScript. There is no request-time server work.

### 4.2 Client layer (in the browser)

`src/components/dashboard.tsx` is the single **Client Component** boundary (`"use client"`) on the dashboard page. It:

- Holds the two shared state values: `selectedLocationId: string | null`, and `openDetail`, which says which pop-up is open: `"factors" | "climate" | "records" | "register" | "method" | null`. One value means one pop-up at a time. The register keeps its own sort order, which no other panel needs; it starts again at highest index first each time the register is opened.
- Passes the assessed areas and the selection down to every panel.
- Receives selection events from the location filter, the map and the register, so all three update the same state.

```text
page.tsx (server, build time)
  ├─ <SiteHeader active="dashboard">                ← server, no state
  ├─ <DemoDataBanner>                               ← server, shown if any dataset is simulated
  └─ load-data → validate → risk engine
      └─ <Dashboard areas climate …Meta …>          ← "use client"
           ├─ <LocationFilter>                      → setSelected(id)
           ├─ <SummaryCards areas>
           ├─ <RiskMap areas selected>              → setSelected(id)
           │     (dynamic import, ssr: false)
           ├─ <SelectedAreaPanel area factorLabels>  → setOpenDetail("factors" | "climate" | "records")
           │     └─ <Recommendations risk>
           ├─ Two buttons                           → setOpenDetail("register" | "method")
           ├─ One line: demonstration index limit, Open-Meteo.com link
           └─ <DetailDialog title>                  ← only while openDetail is set; holds one of:
                 ├─ <RatingDetail area factorLabels climateMeanings>
                 │     └─ <FactorBreakdown contributions>
                 ├─ <ClimateCharts area climate climateMeta>   (dynamic import, ssr: false)
                 ├─ <DistrictRecords area disease diseaseMeta farmMeta>
                 ├─ <RiskRegister areas selected>   → setSelected(id), closes the pop-up
                 └─ <MethodologyPanel areas assessmentPeriod metadata report>
```

**Why this keeps the panels consistent (brief §6, acceptance criteria):** every panel reads from the same `areas` array, computed once by the same engine, and the same `selectedLocationId`. No panel holds its own copy of risk data, so the map and the register cannot disagree.

**Pop-up details (T19).** The page answers three questions: the overall picture, where the risk is, and what to do in the chosen district. Everything else opens in `<DetailDialog>`, one reusable pop-up built on the browser's own `<dialog>` element (AD-18). Pop-ups read the same `areas` and selection as the page, so nothing is recalculated. Content is rendered only while the pop-up is open, so the charts are measured at their real width and Recharts is fetched only when it is needed. The pop-up closes with its Close button, the Esc key or a click outside, and focus returns to the button that opened it. Choosing a district in the register closes the pop-up and moves focus to the selected-area panel. These never move into a pop-up alone: the demonstration-data banner, the index, its class, the recommended action, the missing inputs of an Unassessed district and, later, T17's weather warning.

**Disease and farm records (T9b).** `load-data.ts` joins them to each district at build time. Every district shows the same observation dates, taken from the whole disease dataset, rejected rows included. Only a rejected row whose date is itself invalid cannot be placed; it appears in the validation report. A date with no accepted row for a district shows "No valid record", so a rejected row never simply disappears. Two valid rows for one district and date stop the build, as for risk factors. So do two farm rows for one district, whatever their dates, and two climate rows for one district and month, for every month the charts show. A `null` value shows as "Missing". The records never feed the index (§6.3), and their pop-up says so.

**Recommendations and methodology (T10).** `<Recommendations>` shows the action the engine returned for the class, so it always matches the register. The methodology panel shows each dataset's own metadata, with location IDs and field names replaced by plain words, and the validation report. It opens without choosing a district. The Open-Meteo.com link that is always on the page is in the one line under the buttons (T19).

**Climate charts (T9).** Three separate charts, one per measure, so no chart has two scales. Recharts is fetched only when the charts are opened (T19). The charts show every month of the dataset's period: a `null` value, or a month with no accepted row, is a gap and is also named in words, because a missing rainfall bar looks the same as 0 mm. All districts share the same scales. The colour is blue, because green, amber and red belong to the risk index. An error boundary keeps a chart failure inside its own panel, as for the map.

**Why no state library:** two small values and a read-only dataset do not need Redux, Zustand or Context. Props from `Dashboard` are enough. If prop-passing becomes awkward, a single React Context is the next step.

**Why the selection exists from T5:** the filter, register and map are built in T5, T6 and T7. Each one connects to the shared selection as it is built, so nothing is rewired later.

### 4.3 Map rendering

Leaflet needs `window`, so `risk-map.tsx` is loaded with `next/dynamic(..., { ssr: false })` and shows a placeholder while it loads. This avoids the most common Next.js + Leaflet build error (playbook T7).

- **MVP:** one marker per pilot area at a verified **district-level** reference point. No farm coordinates, ever.
- **Not in the MVP:** district boundary polygons. They are on the roadmap (§14) and would be added only from a source whose licence is verified and recorded.
- Each marker is coloured by classification **and** carries a text label (and an accessible name), so colour is never the only signal. The visible label is a letter (H, M, L or U), explained by a key above the map, because 21 full labels would overlap.
- Where markers overlap, High is drawn on top, then Unassessed, Moderate and Low. The selected marker goes above them all. Tooltips are hidden on phones, where the selected-area panel just below the map shows the same result.
- The map is never taller than 75% of the screen, because a finger on the map moves the map, not the page. Its loading message reserves roughly the panel's height, so the page hardly moves when the map appears (T11).
- A failed map stays inside its own panel: an error boundary in `dashboard.tsx` catches a map that cannot load, and a message appears if only the background tiles fail.

### 4.4 Second page: Data Map (`/data-map`)

Added on 3 Dec 2026 (§15). Built after the core dashboard (T1–T12), T19 and T20, and before sign-in (T13). Public until T13.

- **Purpose:** a directory of official information sources for growers, officers and researchers. For each topic it shows the agency holding the information, its public platform, access type and a suggested next step.
- **Shape:** the same pattern as the dashboard. `src/app/data-map/page.tsx` (Server Component) loads and validates `sources.json` at build time and passes it to one client component, `data-map.tsx`, which holds two pieces of state: the selected category and the search text. Search and filtering run in the browser, through one pure, tested function in `source-search.ts`; there is no search service or API. Results are a list of cards, which read better than a table on a phone. Filtering by agency or access type is not in the MVP (brief §18).
- **Shared header:** `site-header.tsx` is a **server component** that takes an `active` prop (`"dashboard" | "data-map"`) from each page. It renders the forest-green "DURIAN BIOSECURITY" title band and the tabs, using Next.js `<Link>` and `aria-current="page"` on the active tab. It is built in T1 with one tab (Risk Dashboard); T13 adds the signed-in user and Sign out; T14 adds the Data Map tab. Passing `active` as a prop avoids a second client boundary.
- **Demonstration banner:** the Data Map lists real agency information, so the banner is not shown there unless a simulated dataset is used on that page.
- **Contacts:** each entry points to an office in T20's `contacts.json` by `contactId`. Contact details are never copied into `sources.json`. An unknown `contactId` stops the build.
- **Verification rule:** an entry's access type and deep link are displayed only when its `lastVerified` date is set. A contact follows its own `lastVerified` date in `contacts.json`. Unverified entries show "To verify" and a "Pending" badge, never a guessed number or URL.
- **Not a reporting portal:** "Report a pest or disease" links to the official DOA channel. The app never accepts submissions (brief §15).

### 4.5 Optional scenario control (T16): not designed yet

Brief §5 allows an optional scenario control that must not overwrite baseline observations. It does not fit the current design as it stands: scores are computed once at build time (AD-2), and components may not import the risk engine (§7). A scenario control would need to recompute scores in the browser.

**Rule:** T16 is blocked until a design decision is recorded here and in §15. The likely option is a single, clearly labelled client-side call to the same `assessRisk` function on a copy of one area's factors, displayed beside (never instead of) the baseline. That would be a deliberate, documented exception to the dependency rule. If time runs short, T16 moves to the roadmap.

### 4.6 Access control: sign-in (T13)

Added on 4 Dec 2026 (scope-change-002). Built last, after T19, T20, T14, T15 and T17 (scope-change-005); only the optional T18 comes after it. Until then the site is public and holds no personal or restricted data. Option A only: gate access, nothing more.

- **Provider:** Neon's managed sign-in service (Managed Better Auth). It stores users and sessions in a Neon Postgres database in a region close to Malaysia. Package names are confirmed against Neon's documentation at T13.
- **Neon holds accounts only.** All dashboard and Data Map data stay as static JSON (AD-1). The risk engine, validation and their tests do not change.
- **Request-level check.** A Next.js request check (`middleware.ts`, or `proxy.ts` on newer Next.js versions) runs before any page is served. A signed-out visitor is sent to `/sign-in`. Which paths are public is decided by one pure function, `isPublicPath`, in `src/lib/auth-paths.ts`, so it can be unit-tested. Public paths: `/sign-in`, the sign-in handler under `/api/auth/`, static assets and the 404 page.
- **Pages stay pre-rendered.** The check runs before the page; the page itself is still built once with the scores computed at build time (AD-2 unchanged).
- **One server route.** `src/app/api/auth/[...path]/route.ts` re-exports the Neon SDK's handler. We write no other server route and no route that accepts our own form data.
- **Server helper.** `src/lib/auth.ts` creates the Neon sign-in instance from environment variables. It is server-only and never imported by a client component.
- **Invite-only.** Self-registration is turned off in the Neon console. The sign-in page has no "Create account" link. Accounts are created by the project owner.
- **Header.** `site-header.tsx` shows the signed-in user's name and a Sign out control (`user-menu.tsx`, a small client component, because signing out is a browser action).
- **Secrets.** `NEON_AUTH_BASE_URL` and `NEON_AUTH_COOKIE_SECRET` (names confirmed at T13) live only in Vercel and in an untracked `.env.local`. `.env.example` lists the names with no values. Nothing secret is prefixed `NEXT_PUBLIC_`.
- **Previews.** Vercel previews use a separate Neon branch with test accounts, never the production accounts.
- **Privacy.** Only email address and name. The sign-in page carries a short privacy note: what is stored, why, and that this is a demonstration.
- **Not in the MVP:** roles, per-user data, audit logs (§14).

## 5. Data pipeline

```text
src/data/*.json
   │  (static import at build)
   ▼
data-validation.ts ── rejects bad rows ──► ValidationReport (shown in UI)
   │  typed, validated records (missing values remain null)
   ▼
risk-engine.ts  ◄── risk-config.ts (weights, thresholds, actions)
   │  AreaAssessment[]  (score, class, contributions, action, or Unassessed + reason)
   ▼
Dashboard (client) → every panel
```

### 5.1 Datasets

| File | Contents | Real or simulated (MVP) |
| --- | --- | --- |
| `locations.json` | Pilot area ID, district, state, display name, reference latitude and longitude, coordinate source | Real public geography, verified in T4 |
| `climate.json` | Monthly rainfall (mm), relative humidity (%), mean temperature (°C) per area | Real public data: ERA5 model estimates via Open-Meteo, about 25 km grid. Not MET Malaysia station readings |
| `disease.json` | *Phytophthora* observations: date, incidence, severity per area | Simulated |
| `farms.json` | Aggregated district-level drainage and vulnerability indicators | Simulated |
| `risk-factors.json` | Normalised 0–100 risk factors per area and assessment period | Simulated (see §6.3) |
| `sources.json` | Data Map directory: topic, category, agency, division, platform, access, link, next step, keywords, `contactId`, `lastVerified` | Real agency information, each entry verified by hand from official websites (T15) |

Every file has the same top-level shape, so metadata cannot be forgotten:

```ts
{
  "meta": {
    "datasetId": "climate",
    "title": "Monthly climate estimates",
    "source": "ERA5 reanalysis (...), via Open-Meteo.com, downloaded 30 Dec 2026",
    "period": { "start": "2025-12", "end": "2026-11" },
    "simulated": false,
    "licence": "Open-Meteo: CC BY 4.0 (...)",
    "notes": "Model estimates (...), not MET Malaysia data. (...)"
  },
  "records": [ ... ]
}
```

### 5.2 Data rules

- **Location IDs** are shared across every dataset. The ten original pilot areas, which are also the reference group for the climate class (§6.5), are:

  | ID | Display name | State |
  | --- | --- | --- |
  | `KTN-KOTABHARU` | Kota Bharu | Kelantan |
  | `SGR-PETALING` | Petaling (Serdang) | Selangor |
  | `KDH-YAN` | Yan | Kedah |
  | `JHR-SEGAMAT` | Segamat | Johor |
  | `PHG-BENTONG` | Bentong | Pahang |
  | `SGR-HULUSELANGOR` | Hulu Selangor | Selangor |
  | `KDH-PADANGTERAP` | Padang Terap | Kedah |
  | `PRK-HULUPERAK` | Hulu Perak | Perak |
  | `PHG-PEKAN` | Pekan | Pahang |
  | `KDH-BANDARBAHARU` | Bandar Baharu | Kedah |

  Eleven selected durian-growing districts are added in T4b (owner's selection, scope-change-003):

  | ID | Display name | State |
  | --- | --- | --- |
  | `SGR-HULULANGAT` | Hulu Langat (Semenyih) | Selangor |
  | `SGR-KUALASELANGOR` | Kuala Selangor (Bestari Jaya) | Selangor |
  | `PHG-RAUB` | Raub | Pahang |
  | `JHR-MUAR` | Muar | Johor |
  | `JHR-TANGKAK` | Tangkak | Johor |
  | `JHR-BATUPAHAT` | Batu Pahat | Johor |
  | `JHR-KOTATINGGI` | Kota Tinggi | Johor |
  | `PNG-BARATDAYA` | Barat Daya (Balik Pulau) | Pulau Pinang |
  | `KTN-GUAMUSANG` | Gua Musang | Kelantan |
  | `PRK-LARUTMATANGSELAMA` | Larut, Matang and Selama (Batu Kurau) | Perak |
  | `KDH-KUALAMUDA` | Kuala Muda (Gurun) | Kedah |

  Inclusion is for demonstration only and does not imply observed disease or priority status (brief §5). Reference coordinates are verified from public sources in T4.
- **Two kinds of validation failure** (§11):
  - *Fatal, the build fails:* a dataset with missing or invalid `meta`, `records` that is not an array, an invalid `locations.json`, or any record whose location ID is not in `locations.json`. These mean the datasets are out of step with each other, which is a configuration error, not a data-quality issue.
  - *Row-level, reported in the UI:* a record with a wrong type, an out-of-range value, an empty string or a badly formatted date. The row is rejected and listed in the validation report; the rest of the dataset is used.
- **Missing values are `null`.** The validator never converts `null`, `""` or `undefined` to `0`. `null` is accepted for measurement fields; `""` and `undefined` are rejected as invalid rows, because the JSON should say `null` when a value is missing. Charts render gaps, and the engine returns Unassessed.
- **Time span and assessment period.** Climate data is monthly, December 2025 to November 2026, so both monsoon seasons are visible in the charts. The assessment period is **November 2026**, stated in the summary cards.
- **Deliberate faults only in simulated data.** The bad row that demonstrates validation sits in `disease.json`. Real data is never altered, so the climate charts show a gap only where the source has one (none at present).
- **At least one area is deliberately incomplete** so that the Unassessed path is always visible in the demo (playbook T4).
- **No identifiable farm or grower data** in the repository or the deployment. Farm conditions are aggregated to district level.

## 6. Risk engine

### 6.1 Contract

```ts
// src/lib/risk-engine.ts — pure function: no I/O, no React, no dates from the clock
export function assessRisk(
  factors: RiskFactorInput,          // five values, each number | null
  config: RiskConfig = RISK_CONFIG   // injectable for tests
): RiskAssessment;
```

```ts
type FactorKey =
  | "rainfall" | "humidity" | "temperature"
  | "diseaseHistory" | "farmVulnerability";

type RiskFactorInput = Record<FactorKey, number | null>;

type RiskClass = "Low" | "Moderate" | "High";

type RiskAssessment =
  | {
      status: "assessed";
      score: number;                 // unrounded, 0–100
      classification: RiskClass;     // derived from the unrounded score
      contributions: Array<{ factor: FactorKey; value: number; weight: number; points: number }>;
      action: string;
    }
  | {
      status: "unassessed";
      reason: "missing" | "invalid";
      fields: FactorKey[];           // which inputs caused it
      action: string;                // "Obtain or verify missing information"
    };
```

A **discriminated union** means a component cannot display a score for an Unassessed area: TypeScript will not let it read `score` without first checking `status`.

### 6.2 Rules (brief §8)

| Rule | Implementation |
| --- | --- |
| Composite score | `Σ factor × weight`, with weights as fractions that sum to 1.0 |
| Valid input | Finite number, 0 ≤ x ≤ 100 |
| Missing input (`null`) | `unassessed`, reason `missing` |
| Out of range, `NaN`, `Infinity`, non-number | `unassessed`, reason `invalid` (rejected, never clamped) |
| Missing and invalid together | `invalid` takes precedence; `fields` lists the invalid inputs |
| Classification | Low < 40 ≤ Moderate < 70 ≤ High, using the **unrounded** score |
| Threshold tolerance | A score counts as reaching a threshold when `score >= threshold - 1e-9`. Decimal weights can make a score that is exactly 40 or 70 on paper compute as 39.99999999999999 or 69.99999999999999. The tolerance corrects that computer arithmetic only: it is not a scientific parameter, it is used only in the comparison, and the returned score is never changed. 39.99 is still Low and 69.99 is still Moderate |
| Rounding | The engine never rounds. `format.ts` shows the score to 1 decimal place in the UI only |

### 6.3 Configuration

`src/lib/risk-config.ts` is the only place weights, thresholds and action text are defined:

| Factor | Weight |
| --- | ---: |
| Rainfall suitability | 0.25 |
| Humidity suitability | 0.20 |
| Temperature suitability | 0.10 |
| Disease history | 0.25 |
| Farm vulnerability and drainage | 0.20 |

Thresholds: Moderate at 40, High at 70. Actions per class come from brief §8.

**Important design decision.** The engine takes **normalised factors** from `risk-factors.json`. It does **not** convert raw rainfall, humidity or temperature into factors. The brief says no scientifically valid conversion thresholds may be invented. Raw climate data is therefore displayed for context but does not feed the score in the MVP. The simulated rainfall factors are set by hand so that their order follows the real November 2026 rainfall, because the two are shown side by side; that is not a conversion. If an evidence-based transformation is agreed later, it becomes a separate pure function (`normalise-climate.ts`) with its own tests and its source cited in `docs/methodology.md`.

### 6.4 Labelling in the interface

The interface always calls the output a **"demonstration risk index"**. It never calls it a probability, a forecast or an official DOA classification, and the methodology panel says the weights are demonstration assumptions (playbook gate: scientific claims).

Because classification uses the unrounded score, a score such as 69.96 is shown as "70.0" but classified Moderate. The methodology panel explains this in one sentence (T10).

### 6.5 Climate class (T4b)

A label beside the demonstration risk index, never part of it. `climate-class.ts` is a pure function of one number: the district's rainfall in the assessment month.

| Class | Rainfall, November 2026 | Label in the interface |
| --- | --- | --- |
| High | 324 mm or more | On the wetter side of the ten reference districts |
| Moderate | 175 mm to below 324 mm | On the drier side of the ten reference districts |
| Low | Below 175 mm | Drier than all ten reference districts |
| Unassessed | `null` | No rainfall data |

- 324 mm is the midpoint between Pekan (353.8 mm) and Bentong (293.8 mm), 323.8 mm, rounded to a whole number. It is a dividing line: a High district can be slightly drier than the wetter five (Raub, Gua Musang and Tangkak are). 175 mm is Hulu Perak (175.3 mm), the driest of the ten.
- The cut-offs live in `risk-config.ts`. They are relative to ten districts in one month, not scientific disease thresholds.
- The interface says "climate class", never "disease risk". Map marker colours stay with the risk index.
- The climate grid is about 25 km. Hulu Langat shares a grid cell with Petaling, Barat Daya with Bandar Baharu and Kuala Muda with Yan, so each pair has the same class by construction. The interface says so.
- Result: 15 High, 6 Moderate, no Low. The rule is not changed to produce a Low.

## 7. Source layout

```text
durian-biosecurity-dashboard/
├── brief.md                     # Scope (source of truth)
├── ARCHITECTURE.md              # This file
├── CLAUDE.md                    # House rules (playbook §3)
├── README.md                    # Setup, scripts, limitations, deploy
├── package.json / package-lock.json
├── tsconfig.json                # strict: true
├── next.config.ts
├── vitest.config.ts
├── eslint.config.mjs
├── vercel.json                  # regions: ["sin1"]
├── .env.example                 # Names of sign-in variables, no values (T13)
├── src/
│   ├── app/
│   │   ├── layout.tsx           # Fonts, metadata, <html lang="en">
│   │   ├── page.tsx             # Server: header, banner, load → validate → assess
│   │   ├── data-map/
│   │   │   └── page.tsx         # Server: load + validate sources.json
│   │   ├── sign-in/
│   │   │   └── page.tsx         # Sign-in form + privacy note (T13)
│   │   ├── api/auth/[...path]/
│   │   │   └── route.ts         # Re-exports the Neon sign-in handler (T13)
│   │   ├── not-found.tsx        # Friendly 404
│   │   ├── error.tsx            # Friendly error, no stack trace
│   │   └── globals.css          # Tailwind + risk colour tokens
│   ├── middleware.ts            # Request check: signed out → /sign-in (T13)
│   ├── components/
│   │   ├── site-header.tsx      # Server: title band + tabs, `active` prop, signed-in user
│   │   ├── user-menu.tsx        # Client: user name + Sign out (T13)
│   │   ├── dashboard.tsx        # Client boundary, selection and open pop-up
│   │   ├── detail-dialog.tsx    # One reusable pop-up, native <dialog> (T19)
│   │   ├── data-map.tsx         # Client: category + search state, results list
│   │   ├── demo-data-banner.tsx
│   │   ├── location-filter.tsx
│   │   ├── summary-cards.tsx
│   │   ├── risk-map.tsx         # Leaflet (client only)
│   │   ├── selected-area-panel.tsx
│   │   ├── factor-breakdown.tsx
│   │   ├── recommendations.tsx
│   │   ├── climate-chart.tsx    # Recharts
│   │   ├── district-records.tsx # Disease and farm records for the district (T9b)
│   │   ├── risk-register.tsx
│   │   ├── methodology-panel.tsx # Method, sources, limitations, validation report
│   │   └── risk-badge.tsx       # Colour + text label, used everywhere
│   ├── data/
│   │   ├── locations.json
│   │   ├── climate.json
│   │   ├── disease.json
│   │   ├── farms.json
│   │   ├── risk-factors.json
│   │   └── sources.json         # Data Map directory (verified entries)
│   ├── lib/
│   │   ├── risk-config.ts       # Weights, thresholds, actions
│   │   ├── risk-engine.ts       # Pure scoring function
│   │   ├── climate-class.ts     # Rainfall → climate class, beside the index (T4b)
│   │   ├── data-validation.ts   # Parse + validate datasets
│   │   ├── load-data.ts         # Import JSON → validate → AreaAssessment[]
│   │   ├── source-search.ts     # Data Map search and category filter: pure (T14)
│   │   ├── auth.ts              # Server-only Neon sign-in instance (T13)
│   │   ├── auth-paths.ts        # isPublicPath: pure, tested (T13)
│   │   └── format.ts            # 1 d.p. scores, units, dates
│   └── types/
│       └── index.ts             # All shared types
├── public/                      # Static assets only
├── tests/
│   ├── risk-config.test.ts      # Weights sum to 1.0, thresholds ordered
│   ├── risk-engine.test.ts      # Boundaries, missing, invalid
│   ├── climate-class.test.ts    # Cut-offs, null, reference split (T4b)
│   ├── data-validation.test.ts  # Bad rows rejected, nulls preserved
│   ├── load-data.test.ts        # One assessment per area, nothing skipped (T5)
│   ├── format.test.ts           # 1 d.p. scores, month names (T5)
│   ├── source-search.test.ts    # Search words, category, no match (T14)
│   └── auth-paths.test.ts       # Only public paths skip sign-in (T13)
└── docs/
    └── methodology.md
```

Compared with the indicative structure in brief §11, this adds `risk-factors.json`, `load-data.ts`, `format.ts`, `risk-badge.tsx`, `site-header.tsx`, the selected-area and methodology panels, and `not-found.tsx` and `error.tsx`. Each one meets a requirement already in the brief. None adds new scope. The sign-in files (`middleware.ts`, `sign-in/page.tsx`, `api/auth/[...path]/route.ts`, `auth.ts`, `auth-paths.ts`, `user-menu.tsx`, `.env.example`) come from brief §19.

### Dependency direction

```text
types  ◄──  lib (config, engine, validation, load)  ◄──  app/page.tsx  ──►  components
```

- `lib/` never imports React or components. `lib/auth.ts` is the only file that imports the Neon SDK on the server, and no client component imports it.
- Components import types and `format.ts` only. They never import `risk-engine.ts` or `risk-config.ts` directly. The exception is `methodology-panel.tsx`, which reads `risk-config.ts` to **display** the weights, so the methodology shown on screen is always the one actually in use. Other wording from `risk-config.ts` reaches a component as a prop: `page.tsx` passes the factor names and climate class meanings to the selected-area panel (T8). (A second exception for T16 would need a decision; see §4.5.)

## 8. User interface structure

Desktop-first single page (brief §9). The main page holds the overview, the map and the chosen district's result; the rest opens in pop-ups (T19, §4.2). On mobile, columns stack in the same order and a pop-up fills the screen.

```text
┌──────────────────────────────────────────────────────────────┐
│ DURIAN BIOSECURITY  [Risk Dashboard] [Data Map]  Name · Sign out│
├──────────────────────────────────────────────────────────────┤
│ ⚠ Capstone MVP — Demonstration Data (not official DOA/MET)    │
├──────────────────────────────────────────────────────────────┤
│ Durian Biosecurity Dashboard          [ Location filter ▾ ]  │
├──────────────────────────────────────────────────────────────┤
│ [Areas assessed] [Low/Mod/High/Unassessed] [Disease] [Period]│
├───────────────────────────────┬──────────────────────────────┤
│                               │ Selected area                │
│          GIS risk map         │  score · class               │
│                               │  recommended action          │
│                               │  climate class               │
│                               │  [Why this rating]           │
│                               │  [Climate charts]            │
│                               │  [Disease and farm records]  │
├───────────────────────────────┴──────────────────────────────┤
│ [Open risk register (21 districts)] [Method and data sources]│
│ Demonstration risk index: not a forecast … · Open-Meteo link │
├──────────────────────────────────────────────────────────────┤
│ Contacts (planned, T20)                                      │
└──────────────────────────────────────────────────────────────┘
```

- **Risk colours** are defined once as Tailwind theme tokens and used only through `<RiskBadge>` and the map markers, which share its colours: green for Low, amber for Moderate, red for High, grey for Unassessed, always with a text label.
- **Accessibility:** the register is a real `<table>`, and rows are selectable with the keyboard. The filter is a native `<select>`. Map markers have accessible names, and the filter and register give a full non-map path through the dashboard. Focus order follows the visual order. A "Skip the map" link, shown on keyboard focus, passes over the 21 markers (T11).
- **Narrow screens:** the selected-area panel sits below the map, far from the district menu, so a link under the menu leads to the result once a district is chosen (T8). Choosing a row in the register closes the pop-up and moves focus to the result (T19). From 360px wide, the register shows the district, index and class together; the other columns scroll sideways (T11).
- **Empty and error states:** no selection shows a prompt to choose an area. A failed map shows a message, and the rest of the page keeps working. Rejected data rows are listed in the validation report.
- **No official branding** (DOA or MET logos, crests) without permission.

## 9. Cross-cutting concerns

| Concern | How the architecture handles it |
| --- | --- |
| Data honesty | `meta.simulated` on every dataset; the banner appears whenever any dataset is simulated; sources and periods are listed in the methodology panel |
| Missing data | `null` preserved end to end; engine returns Unassessed; charts show gaps |
| Consistency | One engine run, one `areas` array, one selection state |
| Explainability | Contributions returned by the engine and shown in `FactorBreakdown` |
| Errors | `error.tsx` and `not-found.tsx` show plain-language messages; detail goes to the console only; no empty `catch {}` |
| Security | Secrets only in Vercel and an untracked `.env.local`; the only server route is the Neon SDK handler; no form data of ours reaches a server; personal data limited to invited users' email and name; no grower data; production source maps off; `.gitignore` before the first commit |
| Access | Every page behind sign-in from T13 (§4.6); invite-only; previews use a separate Neon branch |
| Performance | Static pre-render; Leaflet and Recharts loaded on the client only; datasets are small |
| Licensing | OSM attribution visible on the map; a visible link to Open-Meteo.com wherever its climate data is shown (T9, T10) and always on the main page (T19); GeoJSON used only with a recorded licence |

## 10. Testing strategy

| Layer | Tool | What is tested |
| --- | --- | --- |
| `risk-config` | Vitest | Weights sum to 1.0 (within floating-point tolerance); thresholds are ordered; every factor has a weight; every class has an action |
| `risk-engine` | Vitest | All factors 0 → score 0, Low; all 100 → 100, High; 39.99 → Low; 40 → Moderate; 69.99 → Moderate; 70 → High; one `null` → Unassessed (missing); −1, 101, `NaN`, `Infinity` → Unassessed (invalid); classification uses the unrounded score; exact-threshold mixes that compute just below still classify correctly (in `FACTOR_KEYS` order, 0, 81, 4, 64, 37 → Moderate; 49, 99, 74, 99, 29 → High) |
| `data-validation` | Vitest | Unknown location ID is fatal; missing `meta` is fatal; wrong type rejected as a row; `""` rejected; `null` kept as `null` |
| `climate-class` | Vitest | 174.9 → Low; 175 → Moderate; 323.9 → Moderate; 324 → High; `null` → Unassessed; the ten reference districts split five High, five Moderate |
| `load-data` | Vitest | One assessment per area, in order; no factor record → Unassessed; two records for one area → build fails; a rejected or absent observation → "no valid record", `null` kept (T9b); unknown location → build fails |
| `format` | Vitest | Scores to 1 d.p.; weights as percentages; month and period names |
| `source-search` | Vitest | Empty search returns everything; capitals and spaces ignored; every word must match; search and category together; no match → empty list |
| `auth-paths` | Vitest | `/sign-in` and `/api/auth/*` are public; `/`, `/data-map` and any unknown page are not |
| Whole app | Manual smoke test (playbook §9) on every Vercel preview | All 21 areas selectable and consistent; Unassessed area visible; no console errors; 404 works; from T13: signed-out visit goes to sign-in, test account signs in and out, no sign-up possible |

Component tests are left out of the MVP on purpose. The logic that matters is in pure functions, and the smoke test covers the interface.

## 11. Build and deployment

| Script | Purpose |
| --- | --- |
| `npm ci` | Clean install from the lockfile |
| `npm run dev` | Local development server |
| `npm run test` | Vitest (run once, no watch) |
| `npm run lint` | ESLint (Next.js rules) |
| `npm run build` | Production build, which also type-checks and runs data validation |

**Pipeline:** feature branch → pull request → Vercel preview → smoke test and review by a different model → merge to `main` → production deploy. Vercel uses the Next.js framework preset and function region `sin1` (Singapore, closest to Malaysian users). Until T13 there are no environment variables. From T13 the sign-in variables are set in Vercel for production and for previews (previews point at a separate Neon branch).

**Failing the build on bad data:** a fatal validation failure (§5.2) throws during the build, so a broken dataset never reaches production unnoticed. Row-level failures are reported in the UI instead, so the demo can still show how validation works.

## 12. Key dependencies

Use current stable versions at T1 and commit the lockfile. Exact versions will be recorded in `package.json`, not here.

| Package | Role | Note |
| --- | --- | --- |
| `next`, `react`, `react-dom` | Framework | App Router |
| `typescript` | Language | `strict: true` |
| `tailwindcss` | Styling | Risk colour tokens in the theme |
| `recharts` | Climate charts | Client component |
| `leaflet`, `react-leaflet`, `@types/leaflet` | Map | `react-leaflet`'s major version must match the React major version |
| `vitest` | Unit tests | Node environment is enough for pure functions |
| `eslint`, `eslint-config-next` | Linting | |
| Neon sign-in SDK | Sign-in (T13) | Package name confirmed against Neon's docs at T13 |

No other runtime dependency without approval (house rules). No ORM: we write no database queries of our own. Validation is hand-written TypeScript; no schema library. shadcn/ui is optional and is added only if a specific component would otherwise need to be hand-built.

## 13. Architecture decisions

| # | Decision | Why | Alternative not taken |
| --- | --- | --- | --- |
| AD-1 | Static JSON bundled at build | Brief §7; no database or API needed for a demo | Database (Neon), CMS: N/A for MVP |
| AD-2 | Validation and risk assessment run at build time, on the server | One computation shared by every panel; errors caught before deploy | Computing in each component: risks inconsistency |
| AD-3 | Engine consumes normalised factors only | Avoids inventing scientific thresholds (brief §8) | Deriving factors from raw climate: needs evidence first |
| AD-4 | Discriminated union for assessed or Unassessed | The compiler stops a score being shown for missing data | Score of 0 or `-1` for missing: misleading |
| AD-5 | Single client boundary with `useState` for selection, created in T5 | Simplest way to keep panels consistent; panels connect as they are built | Global store or URL state: unnecessary for one value |
| AD-6 | Leaflet loaded client-only via `next/dynamic` | Leaflet needs `window`; avoids SSR errors | Server-rendered static map image: loses interactivity |
| AD-7 | District reference points, not farm locations | Privacy (brief §7); no verified boundary data yet | Farm points: personal data risk |
| AD-8 | OpenStreetMap tiles with attribution | Free, no key, licence permits low-volume demo use | Commercial tiles: needs an API key and an account |
| AD-9 | Dedicated `durian-biosecurity-dashboard` repo | Short, clean Vercel URL; matches the brief; the framework repo keeps the capstone documents | Building in the framework repo: very long URL, code mixed with documents |
| AD-10 | Official district names, with the industry name in brackets | Records match government boundaries; the familiar name stays visible | Using town names as districts: administratively wrong |
| AD-11 | Data Map as a separate page, built after the core | Shows the fragmented-information problem being solved and gives growers a way in, without crowding the decision dashboard | Restyling the whole dashboard as a directory: weakens the map, register and charts |
| AD-12 | `site-header.tsx` is a server component with an `active` prop, built in T1 | Shared header from the start; no restyle when the Data Map tab is added (T14); no extra client boundary | `usePathname` in a client header: a second client boundary for one attribute |
| AD-13 | Unknown location IDs are fatal; bad values are row-level | Mismatched IDs mean the datasets are out of step; bad values are data quality and the demo should show them | Treating every failure as row-level: hides configuration errors |
| AD-14 | Neon's managed sign-in service, holding accounts and sessions only | Owner's choice; managed, so no password handling of our own; dashboard data stays static, so the risk engine is untouched | Neon Postgres for all data: rewrites the data pipeline for no MVP benefit. Hand-built auth: security risk |
| AD-15 | Access gated by a request check with invite-only accounts; pages stay pre-rendered; built after T12 | Smallest change that demonstrates access control; MVP complete before sign-in is added | Roles or per-user data (options B–D): roadmap. Sign-in from T1: slows every preview |
| AD-18 | Pop-ups use the browser's native `<dialog>` element, in one component (T19). AD-16 and AD-17 are kept for scope-change-004 | Keeps keyboard focus inside the pop-up, closes on Esc and blocks the page behind without any library | A dialog library: a new dependency for one component. Separate pages per district: loses the map and the overview |

## 14. Future extension points (not built in the MVP)

These show where the roadmap in brief §16 would attach. None is implemented in Version 1.

| Future capability | Where it would attach |
| --- | --- |
| Authorised DOA or MET Malaysia data | Replace the JSON imports in `load-data.ts` with a fetch from an agreed source; the validator and engine stay the same |
| Evidence-based climate normalisation | New `normalise-climate.ts` feeding `risk-factors`, cited in the methodology |
| Validated or recalibrated weights | Change `risk-config.ts` only; tests and the methodology panel update together |
| District boundary polygons | `public/geojson/` plus a boundary layer in `risk-map.tsx`, from a licence-verified source |
| More diseases or districts | More records and a `disease` key on factors and config; no structural change |
| Data Map filters by agency or access type | Two more state values in `data-map.tsx`; no structural change |
| Roles (DOA officer, grower, researcher) | A role field on the account and a role check in `auth-paths.ts` and the pages; needs authorised data first |
| Per-user data and audit log | Our own tables in the same Neon database, with an ORM and migrations; a new architecture review |
| Early warning, Agentic AI, notifications | Would need a backend, scheduling and authentication: a new architecture review, not an add-on |

## 15. Decisions log

| Date | Decision | Recorded in |
| --- | --- | --- |
| 3 Dec 2026 | Fifth pilot area recorded as **Barat Daya (Balik Pulau)**, Pulau Pinang | §5.2, AD-10 |
| 3 Dec 2026 | **`risk-factors.json` approved.** The engine uses simulated normalised factors only; raw climate is displayed but does not affect scores | §5.1, §6.3, AD-3 |
| 3 Dec 2026 | **Monthly data, Dec 2025 to Nov 2026**; assessment period November 2026 | §5.2 |
| 3 Dec 2026 | **New repo `durian-biosecurity-dashboard`**; the framework repo holds the capstone documents | AD-9 |
| 3 Dec 2026 | **District markers only** for the MVP; boundaries moved to the roadmap | §4.3, §14 |
| 3 Dec 2026 | **Data Map page added** as a second page, built after T1–T12; contacts and links shown only once verified; visual style shared with the dashboard (forest-green title band, two tabs) | §4.4, §5.1, AD-11; scope-change-001-data-map.md |
| 3 Dec 2026 | **Tickets aligned with this document.** Coverage table added; every file in §7 has exactly one building ticket | §16 |
| 3 Dec 2026 | **Selection, data pipeline, risk badge and formatting built in T5**, so the register (T6) and map (T7) connect to the shared selection as they are built | §4.2, AD-5, §16 |
| 3 Dec 2026 | **Shared `site-header.tsx` built in T1** as a server component with an `active` prop; Data Map tab added in T13 | §4.4, AD-12 |
| 3 Dec 2026 | **Data Map filters: category and keyword search only.** Agency and access-type filters moved to the roadmap | §4.4, §14; brief §18 |
| 3 Dec 2026 | **T15 scenario control blocked** until a design decision is recorded | §4.5 |
| 3 Dec 2026 | **Validation failures split into fatal and row-level**; validation report displayed in the methodology panel (T10) | §5.2, §11, AD-13 |
| 3 Dec 2026 | **The engine never rounds**; display to 1 d.p. is done by `format.ts` | §6.2 |
| 4 Dec 2026 | **Scaffold on Next.js 16.5.0.** Tooling detail: Tailwind CSS v4 runs through the `@tailwindcss/turbopack` loader in `next.config.ts`, so there is no `postcss.config.mjs`. The starter's `cacheComponents` and `partialPrefetching` settings were removed to keep plain static pre-rendering (AD-2) | §3, AD-2, §16 |
| 4 Dec 2026 | **Sign-in added (option A, gate access).** Neon's managed sign-in service; Neon holds accounts only; invite-only; every page behind sign-in | §4.6, AD-14, AD-15; scope-change-002-authentication.md |
| 4 Dec 2026 | **Tickets renumbered.** T13 is sign-in; the Data Map moves to T14, verifying its entries to T15, the scenario control to T16. Earlier log entries keep their original numbers | §16; playbook §5 |
| 30 Dec 2026 | **Threshold tolerance of 1e-9 agreed**, found in the T2 review. Used only when comparing the score with 40 and 70; the score stays unrounded. The constant is defined in `risk-engine.ts` (T3) | §6.2, §10 |
| 30 Dec 2026 | **Ten pilot districts replace the original five**, across Kelantan, Selangor, Kedah, Johor, Pahang and Perak. Shown at district level only: one marker at a reference town, no village, road or farm named. Raub, Tangkak and Barat Daya are no longer pilot areas | §5.2; brief §5 |
| 30 Dec 2026 | **Real climate data replaces the simulated climate values** (owner's decision). ERA5 via Open-Meteo, downloaded once and stored as monthly JSON: no live API, no key. It does not feed the score (AD-3 unchanged); disease, farm and risk-factor data stay simulated. The deliberate bad row moves to `disease.json` | §5.1, §5.2, §9 |
| 30 Dec 2026 | **Eleven selected durian-growing districts added and a rainfall-based climate class shown beside the risk index** (owner's decision). The rule was agreed before the new districts' results were known. Built in T4b, before T5 | §5.2, §6.5; brief §5, §8; scope-change-003 |
| 30 Dec 2026 | **Simulated rainfall factors reordered to follow the real rainfall** (owner's decision). Still invented and set by hand; weights and thresholds unchanged. Bandar Baharu's demonstration index moves from Low to Moderate | §6.3 |
| 30 Dec 2026 | **T9b District records added** (owner's decision). Brief §6 step 4 asks for climate, disease and farm information together, but no ticket showed the disease and farm records. They go in the climate row, not beside the score, because they do not feed the index | §4.2, §8, §16 |
| 31 Dec 2026 | **Build order changed: T19, T20, T14, T15, T17, then T13** (owner's decision). Sign-in comes last; ticket numbers stay the same. The optional T18 still comes only after T13. The site is public until then | §4.4, §4.6; scope-change-005 |
| 31 Dec 2026 | **Data Map design settled.** Contacts come from `contacts.json` by `contactId`; search is one pure function; results are cards; English and Malay search words | §4.4, §5.1, §16; T14 |
| 2 Jan 2027 | **Simpler main page (T19).** Factors, climate charts, records, register and methodology open in pop-ups built on the native `<dialog>`. The banner, index, class, action, missing inputs and the one-line limit stay on the page. Scores are unchanged | §4.2, §8, AD-18, §16; brief §9 |

New decisions are added here with a date, so the history of the design stays visible to reviewers.

## 16. Ticket coverage

Every file in §7 has exactly one ticket that **builds** it. Later tickets may **extend** a file; that is listed separately. A file with no building ticket, or two, is a gap to fix before building. Tick the last column when the building ticket is merged.

### Root and configuration

| File | Built in | Extended in | Done |
| --- | --- | --- | --- |
| `.gitignore` | T1 | | ☑ |
| `brief.md`, `ARCHITECTURE.md`, `CLAUDE.md`, `docs/build-playbook.md` | T1 | kept in step with the project docs | ☑ |
| `README.md` | T1 | T12 (limitations, deploy), T19 (page layout), T14 (second page) | ☑ |
| `package.json`, `package-lock.json` | T1 | T7 (Leaflet), T9 (Recharts), T13 (Neon sign-in SDK) | ☑ |
| `tsconfig.json`, `next.config.ts`, `eslint.config.mjs` | T1 | | ☑ |
| `vitest.config.ts` | T1 | | ☑ |
| `vercel.json` | T1 | | ☑ |
| `.env.example` | T13 | | ☐ |
| `docs/methodology.md` | T12 | | ☑ |

### `src/app`

| File | Built in | Extended in | Done |
| --- | --- | --- | --- |
| `layout.tsx` | T1 | | ☑ |
| `page.tsx` | T1 (shell) | T5 (data pipeline, `<Dashboard>`), T8 (factor names, climate class meanings), T9 (climate series), T9b (disease and farm sources), T10 (all metadata, validation report), T19 (factor source) | ☑ |
| `not-found.tsx`, `error.tsx` | T1 | | ☑ |
| `globals.css` | T1 | T5 (risk colour tokens) | ☑ |
| `data-map/page.tsx` | T14 | | ☐ |
| `sign-in/page.tsx` | T13 | | ☐ |
| `api/auth/[...path]/route.ts` | T13 | | ☐ |
| `src/middleware.ts` | T13 | | ☐ |

### `src/components`

| File | Built in | Extended in | Done |
| --- | --- | --- | --- |
| `site-header.tsx` | T1 (one tab) | T13 (user + Sign out), T14 (Data Map tab) | ☑ |
| `user-menu.tsx` | T13 | | ☐ |
| `demo-data-banner.tsx` | T1 | T5 (shown only if a dataset is simulated) | ☑ |
| `dashboard.tsx` | T5 | each panel ticket adds its panel | ☑ |
| `detail-dialog.tsx` | T19 | | ☑ |
| `location-filter.tsx` | T5 | | ☑ |
| `summary-cards.tsx` | T5 | T19 (shorter on a laptop) | ☑ |
| `risk-badge.tsx` | T5 | T7 (colours shared with the map markers) | ☑ |
| `risk-register.tsx` | T6 | T19 (moved into a pop-up) | ☑ |
| `risk-map.tsx` | T7 | T19 (shorter on a laptop) | ☑ |
| `selected-area-panel.tsx` | T8 | T10 (recommendations), T19 (shorter, with pop-up buttons) | ☑ |
| `factor-breakdown.tsx` | T8 | | ☑ |
| `climate-chart.tsx` | T9 | | ☑ |
| `district-records.tsx` | T9b | T19 (spacing in the pop-up) | ☑ |
| `recommendations.tsx` | T10 | T19 (spacing) | ☑ |
| `methodology-panel.tsx` | T10 | T19 (moved into a pop-up) | ☑ |
| `data-map.tsx` | T14 | | ☐ |

### `src/lib` and `src/types`

| File | Built in | Extended in | Done |
| --- | --- | --- | --- |
| `types/index.ts` | T2 (risk types) | T4 (dataset types), T4b (climate class types), T5 (`AreaAssessment`), T9b (district records), T14 (source types) | ☑ |
| `risk-config.ts` | T2 | T4b (climate class cut-offs) | ☑ |
| `risk-engine.ts` | T3 | | ☑ |
| `climate-class.ts` | T4b | | ☑ |
| `data-validation.ts` | T4 | T9b (`isDate` shared with `load-data.ts`), T14 (`sources.json`) | ☑ |
| `load-data.ts` | T5 | T9b (district records), T14 (Data Map entries) | ☑ |
| `source-search.ts` | T14 | | ☐ |
| `format.ts` | T5 | T8 (weights as percentages), T9b (dates) | ☑ |
| `auth.ts` | T13 | | ☐ |
| `auth-paths.ts` | T13 | | ☐ |

### `src/data`

| File | Built in | Extended in | Done |
| --- | --- | --- | --- |
| `locations.json`, `climate.json`, `disease.json`, `farms.json`, `risk-factors.json` | T4 | T4b (11 districts) | ☑ |
| `sources.json` | T14 (entries marked "To verify") | T15 (verified entries) | ☐ |

### `tests`

| File | Built in | Extended in | Done |
| --- | --- | --- | --- |
| `setup.test.ts` (runner check) | T1 | removed in T2 | ☑ |
| `risk-config.test.ts` | T2 | | ☑ |
| `risk-engine.test.ts` | T3 | | ☑ |
| `climate-class.test.ts` | T4b | | ☑ |
| `load-data.test.ts`, `format.test.ts` | T5 | T8 (weights), T9b (district records, dates), T14 (Data Map entries) | ☑ |
| `source-search.test.ts` | T14 | | ☐ |
| `data-validation.test.ts` | T4 | T14 (`sources.json` cases) | ☑ |
| `auth-paths.test.ts` | T13 | | ☐ |

### Tickets that build no new file

| Ticket | Why |
| --- | --- |
| T11 Polish | Changes existing components only (states, layout, focus) |
| T15 Verify Data Map entries | Updates `sources.json` only |
| T16 Scenario control | Blocked until designed (§4.5) |
