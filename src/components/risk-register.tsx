import { useState, type FocusEvent } from "react";
import { RiskBadge, riskLabel } from "@/components/risk-badge";
import { SELECTED_AREA_ID } from "@/components/selected-area-panel";
import { formatMonth, formatScore } from "@/lib/format";
import type {
  AreaAssessment,
  ClimateClass,
  FactorKey,
  RiskAssessment,
} from "@/types";

// Short names that fit a table cell. The full names are in risk-config.ts.
const FACTOR_NAMES: Record<FactorKey, string> = {
  rainfall: "Rainfall",
  humidity: "Humidity",
  temperature: "Temperature",
  diseaseHistory: "Disease history",
  farmVulnerability: "Farm and drainage",
};

// On a phone the first three columns take only the width they need, so the
// district, its index and its class are seen together from 360px wide.
const NARROW = "max-sm:w-px";

/**
 * Keyboard only: moves the table when the focused control is under the pinned
 * District column. The browser counts it as in view, so it does not do this.
 */
function uncoverFocus({ currentTarget, target }: FocusEvent<HTMLElement>) {
  const pinned = currentTarget.querySelector("thead th");
  if (!pinned || target === currentTarget) return;
  if (!target.matches(":focus-visible")) return; // A mouse click must not move it.
  if (target.closest("th.sticky")) return;
  const covered =
    pinned.getBoundingClientRect().right - target.getBoundingClientRect().left;
  // 8px leaves room for the focus outline.
  if (covered > -8) currentTarget.scrollLeft -= covered + 8;
}

type SortKey = "district" | "score" | "climate";
type SortDirection = "ascending" | "descending";

// The direction each column starts with: A to Z, or highest first.
const FIRST_DIRECTION: Record<SortKey, SortDirection> = {
  district: "ascending",
  score: "descending",
  climate: "descending",
};

// Order for sorting only. `null` has no place on the scale, so it goes last.
const CLIMATE_ORDER: Record<ClimateClass, number | null> = {
  Low: 1,
  Moderate: 2,
  High: 3,
  Unassessed: null,
};

function sortValue(area: AreaAssessment, key: "score" | "climate") {
  if (key === "climate") return CLIMATE_ORDER[area.climateClass];
  return area.risk.status === "assessed" ? area.risk.score : null;
}

/**
 * A sorted copy. An area with no value for the sorted column stays last in both
 * directions; sorting by district uses the name only.
 */
function sortAreas(
  areas: AreaAssessment[],
  key: SortKey,
  direction: SortDirection,
): AreaAssessment[] {
  const sign = direction === "ascending" ? 1 : -1;
  const byName = (a: AreaAssessment, b: AreaAssessment) =>
    a.location.displayName.localeCompare(b.location.displayName, "en");

  return [...areas].sort((a, b) => {
    if (key === "district") return sign * byName(a, b);
    const first = sortValue(a, key);
    const second = sortValue(b, key);
    if (first === null && second === null) return byName(a, b);
    if (first === null) return 1;
    if (second === null) return -1;
    // Equal scores can differ by a hair in computer arithmetic. Sorting only.
    const difference = first - second;
    if (Math.abs(difference) < 1e-9) return byName(a, b);
    return sign * difference;
  });
}

function Factors({ risk }: { risk: RiskAssessment }) {
  if (risk.status === "unassessed") {
    const names = risk.fields.map((field) => FACTOR_NAMES[field]).join(", ");
    return (
      <>
        {risk.reason === "missing" ? "Missing" : "Invalid"}: {names}
      </>
    );
  }
  return (
    <ul className="flex flex-wrap gap-x-3">
      {risk.contributions.map(({ factor, points }) => (
        <li key={factor} className="whitespace-nowrap">
          {FACTOR_NAMES[factor]}{" "}
          <span className="font-semibold">{formatScore(points)}</span>
        </li>
      ))}
    </ul>
  );
}

type RiskRegisterProps = {
  areas: AreaAssessment[];
  disease: string;
  assessmentPeriod: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
};

/** Every area's result in one table. It shows the engine's output only. */
export function RiskRegister({
  areas,
  disease,
  assessmentPeriod,
  selectedId,
  onSelect,
}: RiskRegisterProps) {
  // How this table is ordered. The selection itself lives in <Dashboard>.
  const [sort, setSort] = useState<{ key: SortKey; direction: SortDirection }>({
    key: "score",
    direction: "descending",
  });

  const sortBy = (key: SortKey) =>
    setSort((current) => {
      if (current.key !== key) return { key, direction: FIRST_DIRECTION[key] };
      return {
        key,
        direction:
          current.direction === "ascending" ? "descending" : "ascending",
      };
    });

  const sortableHeader = (key: SortKey, label: string, className = "") => {
    const active = sort.key === key;
    // Keeps a focused heading clear of the pinned District column.
    const clearance = key === "district" ? "" : "scroll-ml-36";
    const arrow = sort.direction === "ascending" ? "▲" : "▼";
    return (
      <th
        scope="col"
        aria-sort={active ? sort.direction : undefined}
        className={`px-1.5 py-2 sm:px-3 ${className}`}
      >
        <button
          type="button"
          onClick={() => sortBy(key)}
          className={`cursor-pointer rounded-sm py-0.5 text-left font-semibold underline decoration-dotted underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-800 ${clearance}`}
        >
          {label} <span aria-hidden="true">{active ? arrow : "↕"}</span>
        </button>
      </th>
    );
  };

  return (
    <section
      aria-labelledby="risk-register-heading"
      className="min-w-0 rounded-lg border border-stone-200 bg-white p-4 sm:p-6"
    >
      <h2 id="risk-register-heading" className="font-semibold text-forest-800">
        Risk register
      </h2>
      {/* Above the table, so the limits are read before the numbers. */}
      <div className="mt-1 max-w-4xl space-y-2 text-sm text-stone-600">
        <p>
          Choose a district to select it across the dashboard. Use the
          underlined column headings to sort.
        </p>
        <p>
          The index is out of 100 and is not a probability or a forecast. It
          uses simulated factors. The points show how much each factor adds to
          the index.
        </p>
        <p>
          Climate class compares each district&apos;s estimated rainfall for{" "}
          {formatMonth(assessmentPeriod)} with ten reference districts: High is
          the wetter side, Moderate the drier side, and Low is drier than all
          ten. It is not a measure of disease risk and does not change the
          index.
        </p>
        {/* From `xl` up, every column fits. */}
        <p className="font-semibold text-stone-800 xl:hidden">
          Scroll the table sideways to see every column.
        </p>
      </div>

      {/* `relative` keeps screen-reader-only text inside the scrolling box. */}
      <div
        role="region"
        aria-label="Risk register table"
        tabIndex={0}
        onFocus={uncoverFocus}
        className="relative mt-4 overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-800"
      >
        <table className="w-full min-w-[72rem] border-collapse text-left text-sm">
          <caption className="sr-only">
            Demonstration risk index by district, {formatMonth(assessmentPeriod)}
          </caption>
          <thead className="border-b-2 border-stone-300 align-bottom text-stone-800">
            <tr>
              {sortableHeader(
                "district",
                "District",
                `sticky left-0 z-10 bg-white ${NARROW}`,
              )}
              {/* The soft hyphen lets the longest word break on a phone. */}
              {sortableHeader(
                "score",
                "Demon\u00adstration risk index",
                `${NARROW} sm:min-w-34`,
              )}
              <th scope="col" className={`px-1.5 py-2 sm:px-3 ${NARROW}`}>
                Risk class
              </th>
              <th scope="col" className="min-w-72 px-1.5 py-2 sm:px-3">
                Contributing factors (index points)
              </th>
              <th scope="col" className="px-1.5 py-2 sm:px-3">
                Indicative action
              </th>
              {sortableHeader("climate", "Climate class (rainfall)")}
              {/* The same in every row, so they come last. */}
              <th scope="col" className="px-1.5 py-2 sm:px-3">
                Disease
              </th>
              <th scope="col" className="px-1.5 py-2 sm:px-3">
                Assessment period
              </th>
            </tr>
          </thead>
          <tbody>
            {sortAreas(areas, sort.key, sort.direction).map((area) => {
              const { location, risk, climateClass } = area;
              const selected = location.id === selectedId;
              const rowColour = selected
                ? "bg-forest-100"
                : "bg-white hover:bg-forest-50";
              // The pinned cell needs its own solid colour to cover the others.
              const pinnedColour = selected
                ? "bg-forest-100"
                : "bg-white group-hover:bg-forest-50";
              return (
                // The row handles mouse clicks anywhere on it. Keyboard and
                // screen-reader users use the button, whose click reaches the
                // row too.
                <tr
                  key={location.id}
                  onClick={() => onSelect(location.id)}
                  className={`group cursor-pointer border-b border-stone-200 align-top ${rowColour}`}
                >
                  {/* The bar is a shadow: a border scrolls away from a pinned cell. */}
                  <th
                    scope="row"
                    className={`sticky left-0 z-10 px-1.5 py-2 font-normal sm:px-3 ${pinnedColour} ${
                      selected
                        ? "shadow-[inset_4px_0_0_var(--color-forest-800)]"
                        : ""
                    }`}
                  >
                    <button
                      type="button"
                      aria-current={selected ? "true" : undefined}
                      className="cursor-pointer rounded-sm py-0.5 text-left font-semibold text-forest-800 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-800"
                    >
                      {location.displayName}
                    </button>
                    <span className="block text-stone-600">
                      {location.state}
                    </span>
                  </th>
                  <td className="px-1.5 py-2 font-bold sm:px-3">
                    {risk.status === "assessed" ? (
                      formatScore(risk.score)
                    ) : (
                      <span className="font-normal">No score</span>
                    )}
                    {/* The result is far above this table. */}
                    {selected && (
                      <a
                        href={`#${SELECTED_AREA_ID}`}
                        className="block w-fit py-1 font-semibold text-forest-800 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-800"
                      >
                        See result
                        <span className="sr-only">
                          {" "}
                          for {location.displayName}
                        </span>
                      </a>
                    )}
                  </td>
                  <td className="px-1.5 py-2 sm:px-3">
                    <RiskBadge label={riskLabel(risk)} />
                  </td>
                  <td className="px-1.5 py-2 sm:px-3">
                    <Factors risk={risk} />
                  </td>
                  <td className="px-1.5 py-2 sm:px-3">{risk.action}</td>
                  {/* Plain text: the badge colours belong to the risk index. */}
                  <td className="px-1.5 py-2 sm:px-3">{climateClass}</td>
                  <td className="px-1.5 py-2 sm:px-3">{disease}</td>
                  <td className="px-1.5 py-2 sm:px-3">
                    {formatMonth(assessmentPeriod)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
