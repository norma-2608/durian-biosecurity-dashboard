// Recharts draws in the browser only, so <Dashboard> loads this file there
// (ARCHITECTURE §9). Never import it directly.
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatMonth, formatScore } from "@/lib/format";
import type { AreaAssessment, ClimateRecord, DatasetMeta } from "@/types";

type MeasureKey = "rainfallMm" | "humidityPct" | "temperatureC";

type Measure = {
  key: MeasureKey;
  title: string;
  unit: string;
  /** How the monthly figure is made from the daily ones. */
  summary: string;
  /** Rainfall is an amount, so it gets bars from zero. The others are levels. */
  shape: "bars" | "line";
  /** The gap between axis labels, in the measure's own unit. */
  step: number;
};

const MEASURES: Measure[] = [
  {
    key: "rainfallMm",
    title: "Rainfall",
    unit: "mm",
    summary: "Monthly total",
    shape: "bars",
    step: 100,
  },
  {
    key: "humidityPct",
    title: "Relative humidity",
    unit: "%",
    summary: "Monthly average",
    shape: "line",
    step: 10,
  },
  {
    key: "temperatureC",
    title: "Temperature",
    unit: "°C",
    summary: "Monthly average",
    shape: "line",
    step: 2,
  },
];

// Blue, because green, amber and red belong to the risk index.
const SERIES_COLOUR = "#1d5f9e";
const GRID_COLOUR = "#e7e5e4";
const AXIS_COLOUR = "#57534e";
// In rem, so the labels grow when the reader enlarges the text.
const AXIS_TEXT = { fontSize: "0.75rem", fill: AXIS_COLOUR };
const CHART_MARGIN = { top: 8, right: 14, bottom: 0, left: 4 };

/** One month on the charts. A missing measurement is `null`, never 0. */
type MonthPoint = { month: string } & Record<MeasureKey, number | null>;

/** Every month from start to end, both included: "2025-12", "2026-01"… */
function monthsBetween({ start, end }: DatasetMeta["period"]): string[] {
  const months: string[] = [];
  let [year, month] = start.split("-").map(Number);
  for (let next = start; next <= end; ) {
    months.push(next);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
    next = `${year}-${String(month).padStart(2, "0")}`;
  }
  return months;
}

/**
 * One point per month of the dataset's period. A month whose row is absent or
 * was rejected still gets its place, as a gap.
 */
function monthlySeries(
  climate: ClimateRecord[],
  locationId: string,
  period: DatasetMeta["period"],
): MonthPoint[] {
  return monthsBetween(period).map((month) => {
    const row = climate.find(
      (r) => r.locationId === locationId && r.month === month,
    );
    return {
      month,
      rainfallMm: row?.rainfallMm ?? null,
      humidityPct: row?.humidityPct ?? null,
      temperatureC: row?.temperatureC ?? null,
    };
  });
}

/** Axis labels that cover every district, so districts can be compared. */
function axisTicks(climate: ClimateRecord[], measure: Measure): number[] {
  const { key, shape, step } = measure;
  const values = climate.map((r) => r[key]).filter((v) => v !== null);
  if (values.length === 0) return [];
  const first = shape === "bars" ? 0 : Math.floor(Math.min(...values) / step);
  const last = Math.max(first + 1, Math.ceil(Math.max(...values) / step));
  return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
}

/** "2026-11" → "Nov 2026". */
function shortMonth(month: string): string {
  const [name, year] = formatMonth(month).split(" ");
  return `${name.slice(0, 3)} ${year}`;
}

/** formatScore is the project's one-decimal rounding: 236.9 → "236.9". */
function formatValue(value: number | null, unit?: string): string {
  if (value === null) return "Missing";
  if (!unit) return formatScore(value);
  return `${formatScore(value)}${unit === "%" ? "" : " "}${unit}`;
}

function MeasureChart({
  measure,
  series,
  ticks,
  districtName,
}: {
  measure: Measure;
  series: MonthPoint[];
  ticks: number[];
  districtName: string;
}) {
  const { key, title, unit, summary, shape } = measure;
  const missing = series.filter((point) => point[key] === null);

  // Shared by both chart types. Recharts needs these as direct children.
  const frame = [
    <CartesianGrid key="grid" vertical={false} stroke={GRID_COLOUR} />,
    <XAxis
      key="x"
      dataKey="month"
      tickFormatter={(month: string) => shortMonth(month).slice(0, 3)}
      tick={AXIS_TEXT}
      stroke={AXIS_COLOUR}
      tickLine={false}
      // Where labels are skipped, the latest month keeps its own.
      interval="equidistantPreserveEnd"
    />,
    <YAxis
      key="y"
      domain={[ticks[0], ticks[ticks.length - 1]]}
      ticks={ticks}
      interval={0}
      width="auto"
      tick={AXIS_TEXT}
      axisLine={false}
      tickLine={false}
    />,
    <Tooltip
      key="tooltip"
      isAnimationActive={false}
      filterNull={false}
      cursor={
        shape === "bars" ? { fill: "#f5f5f4" } : { stroke: AXIS_COLOUR }
      }
      content={({ active, label }) => {
        const point = series.find(({ month }) => month === label);
        if (!active || !point) return null;
        return (
          <div className="rounded-md border border-stone-300 bg-white px-3 py-2 text-sm shadow-md">
            <p className="font-bold">{formatValue(point[key], unit)}</p>
            <p className="text-stone-600">{formatMonth(point.month)}</p>
          </div>
        );
      }}
    />,
  ];
  const chartProps = {
    data: series,
    margin: CHART_MARGIN,
    className:
      "[&_svg]:focus-visible:outline-2 [&_svg]:focus-visible:outline-forest-800",
    "aria-label": `${title} by month, ${districtName}. The table below the charts has the same figures.`,
  };

  return (
    <div className="min-w-0">
      <h3 className="text-sm font-semibold text-stone-800">
        {title} ({unit})
      </h3>
      <p className="text-sm text-stone-600">
        {summary}, {shortMonth(series[0].month)} to{" "}
        {shortMonth(series[series.length - 1].month)}
      </p>
      {missing.length === series.length ? (
        <p className="mt-2 text-sm text-stone-800">
          No {title.toLowerCase()} data for this district.
        </p>
      ) : (
        <>
          <div className="mt-2 h-52">
            <ResponsiveContainer width="100%" height="100%">
              {shape === "bars" ? (
                <BarChart {...chartProps}>
                  {frame}
                  <Bar
                    dataKey={key}
                    fill={SERIES_COLOUR}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={24}
                    isAnimationActive={false}
                  />
                </BarChart>
              ) : (
                <LineChart {...chartProps}>
                  {frame}
                  {/* The dots keep a month visible when both neighbours are
                      missing. A gap is never joined up. */}
                  <Line
                    dataKey={key}
                    type="linear"
                    stroke={SERIES_COLOUR}
                    strokeWidth={2}
                    dot={{ r: 3, fill: SERIES_COLOUR }}
                    activeDot={{ r: 5 }}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              )}
            </ResponsiveContainer>
          </div>
          {/* In words too: a missing bar looks the same as no rain. */}
          {missing.length > 0 && (
            <p className="mt-1 text-sm font-semibold text-stone-800">
              Missing, not zero:{" "}
              {missing.map(({ month }) => formatMonth(month)).join(", ")}
            </p>
          )}
        </>
      )}
    </div>
  );
}

/** The same figures as text, for anyone who cannot use the charts. */
function FiguresTable({
  series,
  districtName,
}: {
  series: MonthPoint[];
  districtName: string;
}) {
  return (
    <details className="mt-5 text-sm">
      <summary className="cursor-pointer py-1 font-semibold text-forest-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-800">
        Show the figures as a table
      </summary>
      {/* Scrolls on its own if enlarged text makes the table too wide. */}
      <div
        role="region"
        aria-label="Climate figures table"
        tabIndex={0}
        className="relative mt-2 overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-800"
      >
        <table className="w-full border-collapse text-left text-xs sm:text-sm">
          <caption className="sr-only">
            Monthly climate estimates, {districtName}
          </caption>
          <thead className="border-b-2 border-stone-300 align-bottom text-stone-800">
            <tr>
              <th scope="col" className="py-1.5 pr-1 sm:pr-2">
                Month
              </th>
              {MEASURES.map(({ key, title, unit }) => (
                <th
                  key={key}
                  scope="col"
                  className="px-1 py-1.5 text-right last:pr-0 sm:px-2"
                >
                  {/* The soft hyphen lets the longest word break on a phone. */}
                  {title.replace("Temperature", "Tempera\u00adture")} ({unit})
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {series.map((point) => (
              <tr key={point.month} className="border-b border-stone-200">
                <th scope="row" className="py-1.5 pr-1 sm:pr-2 font-normal">
                  {formatMonth(point.month)}
                </th>
                {MEASURES.map(({ key }) => (
                  <td
                    key={key}
                    className="px-1 py-1.5 text-right tabular-nums last:pr-0 sm:px-2"
                  >
                    {formatValue(point[key])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

type ClimateChartsProps = {
  area: AreaAssessment;
  climate: ClimateRecord[];
  /** Source, period and `simulated` flag, shown with the charts. */
  climateMeta: DatasetMeta;
};

/** The chosen district's climate, month by month. Context only: no risk here. */
export function ClimateCharts({
  area,
  climate,
  climateMeta,
}: ClimateChartsProps) {
  const { id, displayName, state } = area.location;
  const { period, simulated, source } = climateMeta;
  const series = monthlySeries(climate, id, period);

  return (
    <>
      <p className="mt-2 text-xl font-bold">{displayName}</p>
      <p className="text-sm text-stone-600">
        {state}, {formatMonth(period.start)} to {formatMonth(period.end)}
      </p>
      <div className="mt-4 grid gap-6 lg:grid-cols-3">
        {MEASURES.map((measure) => (
          <MeasureChart
            key={measure.key}
            measure={measure}
            series={series}
            ticks={axisTicks(climate, measure)}
            districtName={displayName}
          />
        ))}
      </div>
      <p className="mt-3 text-sm text-stone-600">
        Every district uses the same scales. The humidity and temperature scales
        do not start at zero.
      </p>
      <FiguresTable series={series} districtName={displayName} />
      <div className="mt-4 space-y-1 border-t border-stone-200 pt-4 text-sm text-stone-600">
        <p>
          {simulated
            ? "Simulated data, not real observations. "
            : "Model estimates for an area about 25 km wide, not weather-station readings and not MET Malaysia data. Neighbouring districts can have the same values. "}
          These figures are not used to calculate the demonstration risk index.
          Rainfall in the assessment month sets the separate climate class.
        </p>
        <p>
          Source: {source}.
          {/* Never credit a real provider with simulated figures. */}
          {!simulated && (
            <>
              {" "}
              <a
                href="https://open-meteo.com/"
                className="underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-800"
              >
                Weather data by Open-Meteo.com
              </a>{" "}
              (CC BY 4.0), summarised by month.
            </>
          )}
        </p>
      </div>
    </>
  );
}
