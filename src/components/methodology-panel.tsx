import type { ReactNode } from "react";
import { RiskBadge, type RiskLabel } from "@/components/risk-badge";
import { formatMonth, formatScore, formatWeight } from "@/lib/format";
// The one component that may import risk-config.ts (ARCHITECTURE §7), so the
// method shown here is always the one in use.
import { CLIMATE_CLASS_CONFIG, RISK_CONFIG } from "@/lib/risk-config";
import {
  FACTOR_KEYS,
  type ClimateClass,
  type DashboardData,
  type DatasetMeta,
} from "@/types";

const { thresholds, inputRange } = RISK_CONFIG;
const { rainfallMm } = CLIMATE_CLASS_CONFIG;

const SCORE_RANGES: [RiskLabel, string][] = [
  ["High", `${thresholds.high} to ${inputRange.max}`],
  ["Moderate", `${thresholds.moderate} to less than ${thresholds.high}`],
  ["Low", `${inputRange.min} to less than ${thresholds.moderate}`],
  ["Unassessed", "No score: an input is missing or invalid"],
];

const RAINFALL_RANGES: [ClimateClass, string][] = [
  ["High", `${rainfallMm.high} mm or more`],
  ["Moderate", `${rainfallMm.moderate} mm to less than ${rainfallMm.high} mm`],
  ["Low", `Less than ${rainfallMm.moderate} mm`],
  ["Unassessed", "No valid figure"],
];

// Just under the High threshold: it displays as the threshold itself.
const ALMOST_HIGH = thresholds.high - 0.04;

/** Field names that the files and the validation report use, in plain words. */
const FIELD_WORDS: Record<string, string> = {
  ...Object.fromEntries(
    // "rainfall" and the like are ordinary words already.
    (["diseaseHistory", "farmVulnerability"] as const).map((key) => [
      key,
      RISK_CONFIG.factors[key].label,
    ]),
  ),
  rainfallMm: "Rainfall (mm)",
  humidityPct: "Humidity (%)",
  temperatureC: "Temperature (°C)",
  incidencePct: "Incidence (%)",
  observationDate: "Observation date",
  assessmentDate: "Assessment date",
  assessmentPeriod: "Assessment month",
  coordinateSource: "coordinate source",
};

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-800";

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-6 border-t border-stone-200 pt-4">
      <h3 className="font-semibold text-stone-800">{title}</h3>
      <div className="mt-2 space-y-3 text-sm text-stone-800">{children}</div>
    </div>
  );
}

/** A real table that scrolls on its own if enlarged text makes it too wide. */
function Table({
  caption,
  columns,
  rows,
}: {
  caption: string;
  columns: string[];
  /** The first cell of each row is its header. */
  rows: { key: string; cells: ReactNode[] }[];
}) {
  return (
    <div
      role="region"
      aria-label={caption}
      tabIndex={0}
      className={`relative overflow-x-auto ${FOCUS}`}
    >
      <table className="w-full border-collapse text-left">
        <caption className="pb-1 text-left font-semibold">{caption}</caption>
        <thead className="border-b-2 border-stone-300 align-bottom">
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col" className="py-1.5 pr-2 sm:pr-4">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ key, cells: [header, ...cells] }) => (
            <tr key={key} className="border-b border-stone-200 align-top">
              <th scope="row" className="py-1.5 pr-2 font-normal sm:pr-4">
                {header}
              </th>
              {cells.map((cell, index) => (
                <td key={columns[index + 1]} className="py-1.5 pr-2 sm:pr-4">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function formatPeriod({ start, end }: DatasetMeta["period"]): string {
  return start === end
    ? formatMonth(start)
    : `${formatMonth(start)} to ${formatMonth(end)}`;
}

function Notes({ about, children }: { about: string; children: ReactNode }) {
  return (
    <details className="mt-2">
      <summary className={`cursor-pointer py-1 font-semibold ${FOCUS}`}>
        {about}
      </summary>
      <div className="mt-1 break-words">{children}</div>
    </details>
  );
}

/** One dataset's own metadata, with codes replaced by plain words. */
function DatasetEntry({
  meta: { datasetId, title, source, period, simulated, licence, notes },
  areas,
  inWords,
}: {
  meta: DatasetMeta;
  areas: DashboardData["areas"];
  inWords: (text: string) => string;
}) {
  const isRealClimate = datasetId === "climate" && !simulated;
  const realType = isRealClimate
    ? "Real data: model estimates, not station readings"
    : "Real data";
  return (
    <li className="min-w-0 rounded-md border border-stone-200 p-4">
      <h4 className="font-semibold">{title}</h4>
      <dl className="mt-2 space-y-1.5">
        {[
          ["Type", simulated ? "Simulated, not official records" : realType],
          ["Period", formatPeriod(period)],
          ["Source", inWords(source)],
          ["Licence", inWords(licence ?? "None: made for this project")],
        ].map(([term, value]) => (
          <div key={term}>
            <dt className="text-stone-600">{term}</dt>
            <dd className={term === "Type" ? "font-semibold" : "break-words"}>
              {value}
            </dd>
          </div>
        ))}
      </dl>
      {/* Never credit a real provider with simulated figures. */}
      {isRealClimate && (
        <p className="mt-2">
          <a
            href="https://open-meteo.com/"
            className={`inline-block py-1 underline underline-offset-2 ${FOCUS}`}
          >
            Weather data by Open-Meteo.com
          </a>
        </p>
      )}
      {datasetId === "locations" && (
        <Notes about="Coordinate source of each district">
          <ul className="space-y-1">
            {areas.map(({ location }) => (
              <li key={location.id}>
                {location.displayName}: {location.coordinateSource}
              </li>
            ))}
          </ul>
        </Notes>
      )}
      <Notes about={`Notes on ${title}`}>{inWords(notes)}</Notes>
    </li>
  );
}

type MethodologyPanelProps = Pick<
  DashboardData,
  "areas" | "assessmentPeriod" | "metadata" | "report"
>;

/** How the results are made, where the data comes from, and what to doubt. */
export function MethodologyPanel({
  areas,
  assessmentPeriod,
  metadata,
  report,
}: MethodologyPanelProps) {
  // The files use location IDs and field names. Readers know neither.
  const words = Object.entries(FIELD_WORDS).concat(
    areas.map(({ location }) => [location.id, location.displayName]),
  );
  const inWords = (text: string) =>
    words.reduce((result, [code, word]) => result.replaceAll(code, word), text);
  const month = formatMonth(assessmentPeriod);
  const titleOf = (id: string) =>
    metadata.find(({ datasetId }) => datasetId === id)?.title ?? id;
  const rejected = report.flatMap((dataset) => dataset.rejected);

  return (
    <section
      aria-labelledby="methodology-heading"
      className="min-w-0 rounded-lg border border-stone-200 bg-white p-4 sm:p-6"
    >
      <h2 id="methodology-heading" className="font-semibold text-forest-800">
        Methodology and sources
      </h2>
      <p className="mt-2 text-sm text-stone-800">
        The index is not a probability of infection, a forecast of outbreaks or
        an official DOA risk classification. Its weights and thresholds are
        demonstration assumptions, not validated scientific parameters.
      </p>

      <Part title="How the demonstration risk index is made">
        <p>
          The index uses five factors, each with a value from {inputRange.min}{" "}
          to {inputRange.max}. Each value is multiplied by its weight, and the
          results are added up.
        </p>
        <p>
          The factor values are simulated. They are not calculated from the
          climate, disease or farm records shown on this page. The rainfall
          values were set by hand so that districts with more rain in {month}{" "}
          have higher ones. That is not a scientific conversion.
        </p>
        <div className="grid gap-6 lg:grid-cols-2">
          <Table
            caption="Weight of each factor"
            columns={["Factor", "Weight"]}
            rows={FACTOR_KEYS.map((key) => ({
              key,
              cells: [
                RISK_CONFIG.factors[key].label,
                formatWeight(RISK_CONFIG.factors[key].weight),
              ],
            }))}
          />
          <Table
            caption="Risk classes and indicative actions"
            columns={["Class", "Index", "Indicative action"]}
            rows={SCORE_RANGES.map(([label, range]) => ({
              key: label,
              cells: [
                <RiskBadge key={label} label={label} />,
                range,
                RISK_CONFIG.actions[label],
              ],
            }))}
          />
        </div>
        <p>
          The class comes from the unrounded index, but the page shows one
          decimal place. An index of {ALMOST_HIGH.toFixed(2)} is therefore shown
          as {formatScore(ALMOST_HIGH)} and is still Moderate.
        </p>
        <p>
          A missing factor value is never replaced with 0. A district with a
          missing or invalid factor value is shown as Unassessed, which does not
          mean low risk.
        </p>
      </Part>

      <Part title="How the climate class is made">
        <p>
          The climate class compares a district&apos;s rainfall in {month}{" "}
          with ten reference districts. It is not a measure of
          disease risk, and it does not change the index. Low means drier than
          the ten, not a low risk of disease.
        </p>
        <Table
          caption="Climate classes"
          columns={["Class", `Rainfall in ${month}`, "Meaning"]}
          rows={RAINFALL_RANGES.map(([label, range]) => ({
            key: label,
            // Plain text: the badge colours belong to the risk index.
            cells: [label, range, CLIMATE_CLASS_CONFIG.meanings[label]],
          }))}
        />
        <p>
          The ten reference districts are Kota Bharu, Petaling (Serdang), Yan,
          Segamat, Bentong, Hulu Selangor, Padang Terap, Hulu Perak, Pekan and
          Bandar Baharu. The higher cut-off splits them into five wetter and
          five drier districts. The lower one is just under the driest of the
          ten. Both compare districts in one month only. They are not scientific
          disease thresholds.
        </p>
        <p>
          The rainfall figures are model estimates for areas about 25 km wide.
          Three pairs of districts share one of these areas, so they get almost
          the same figures: Hulu Langat with Petaling, Barat Daya with Bandar
          Baharu, and Kuala Muda with Yan. The area used for Barat Daya is
          centred on the mainland, about 31 km from Balik Pulau, so its figures
          may not match the weather there.
        </p>
      </Part>

      <Part title="Data sources">
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {metadata.map((meta) => (
            <DatasetEntry
              key={meta.datasetId}
              meta={meta}
              areas={areas}
              inWords={inWords}
            />
          ))}
        </ul>
      </Part>

      <Part title="Data checks">
        <p>
          Every record is checked before it is used. A record with an impossible
          or badly written value is left out and listed here. It is never
          corrected or guessed. An error in the list of districts, or a record
          for an unknown district, stops the site from being built.
        </p>
        <Table
          caption="Validation report"
          columns={["Dataset", "Records checked", "Left out"]}
          rows={report.map(({ datasetId, total, rejected: { length } }) => ({
            key: datasetId,
            cells: [titleOf(datasetId), total, length],
          }))}
        />
        {rejected.length > 0 ? (
          <>
            <p className="font-semibold">Records left out</p>
            <ul className="list-disc space-y-1 pl-5">
              {rejected.map(({ datasetId, index, reason }) => (
                <li key={`${datasetId}-${index}`} className="break-words">
                  {titleOf(datasetId)}, record {index + 1}:{" "}
                  {inWords(reason)}
                </li>
              ))}
            </ul>
            <p>
              The notes under Data sources say which faults were put in on
              purpose, to show that these checks work.
            </p>
          </>
        ) : (
          <p>No record was left out.</p>
        )}
      </Part>

      <Part title="Limitations">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            The risk, disease and farm data are invented. A district&apos;s
            result says nothing about real disease there.
          </li>
          <li>
            The climate figures are model estimates, not weather-station
            readings and not MET Malaysia data.
          </li>
          <li>
            The districts were chosen for this demonstration. Being listed does
            not mean that disease was found or that a district has priority.
          </li>
          <li>
            Each district is shown as one point and one result, which cannot
            show differences between farms.
          </li>
          <li>
            The dashboard covers one disease group and one assessment month. Its
            data does not update by itself.
          </li>
        </ul>
      </Part>
    </section>
  );
}
