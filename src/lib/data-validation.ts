// Data validation: checks the five datasets before anything else uses them.
//
// Two kinds of failure (ARCHITECTURE.md §5.2, AD-13):
// - Fatal: the datasets are incomplete or out of step with each other. Throws.
// - Row-level: one row holds a bad value. The row is left out and listed in
//   the report; the other rows are used.
//
// Nothing is ever repaired or guessed. A missing measurement stays `null`.

import { RISK_CONFIG } from "@/lib/risk-config";
import {
  FACTOR_KEYS,
  type ClimateRecord,
  type Dataset,
  type DatasetId,
  type DatasetMeta,
  type DiseaseRecord,
  type FarmRecord,
  type LocationRecord,
  type RejectedRow,
  type RiskFactorRecord,
  type ValidationReport,
} from "@/types";

type Row = Record<string, unknown>;

/** Returns the problem in plain words, or `null` if the value is fine. */
type Check = (value: unknown) => string | null;

/** One check per field, so TypeScript reports a field that has none. */
type Checks<T> = Record<keyof T, Check>;

// ---- Checks for single values ----

function isRow(value: unknown): value is Row {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const isText = (value: unknown): value is string =>
  typeof value === "string" && value.trim() !== "";

const isMonth = (value: unknown): value is string =>
  typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);

/** `YYYY-MM-DD` and a day that exists, so 2026-02-30 is refused. */
export function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** JSON would write NaN and Infinity as null, which is an allowed value. */
const show = (value: unknown) =>
  typeof value === "number"
    ? String(value)
    : (JSON.stringify(value) ?? String(value));

const text: Check = (value) =>
  isText(value) ? null : `must be non-empty text, got ${show(value)}`;

const month: Check = (value) =>
  isMonth(value) ? null : `must be a month (YYYY-MM), got ${show(value)}`;

const date: Check = (value) =>
  isDate(value) ? null : `must be a date (YYYY-MM-DD), got ${show(value)}`;

const numberBetween =
  (min: number, max: number): Check =>
  (value) => {
    if (typeof value !== "number" || !Number.isFinite(value)) {
      return `must be a number, got ${show(value)}`;
    }
    return value >= min && value <= max
      ? null
      : `must be between ${min} and ${max}, got ${value}`;
  };

const notNegative: Check = (value) => {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return `must be a number, got ${show(value)}`;
  }
  return value >= 0 ? null : `must not be negative, got ${value}`;
};

const oneOf =
  (...allowed: string[]): Check =>
  (value) =>
    typeof value === "string" && allowed.includes(value)
      ? null
      : `must be one of ${allowed.join(", ")}, got ${show(value)}`;

/** A measurement may be `null`. An absent or empty value is an error. */
const orNull =
  (check: Check): Check =>
  (value) => {
    if (value === null) return null;
    if (value === undefined) return "is absent; write null if it is missing";
    if (value === "") return "is empty; write null if it is missing";
    return check(value);
  };

// ---- Checks for each dataset ----

const percentage = orNull(numberBetween(0, 100));
const factor = orNull(
  numberBetween(RISK_CONFIG.inputRange.min, RISK_CONFIG.inputRange.max),
);

const LOCATION_CHECKS: Checks<LocationRecord> = {
  id: text,
  district: text,
  state: text,
  displayName: text,
  lat: numberBetween(-90, 90),
  lon: numberBetween(-180, 180),
  coordinateSource: text,
};

const CLIMATE_CHECKS: Checks<ClimateRecord> = {
  locationId: text,
  month,
  rainfallMm: orNull(notNegative),
  humidityPct: percentage,
  // A sanity check that catches typing errors, not a scientific threshold.
  temperatureC: orNull(numberBetween(-10, 50)),
};

const DISEASE_CHECKS: Checks<DiseaseRecord> = {
  locationId: text,
  observationDate: date,
  // The MVP covers one disease group (brief §5).
  disease: oneOf("Phytophthora spp."),
  incidencePct: percentage,
  severity: orNull(oneOf("low", "moderate", "high")),
};

const FARM_CHECKS: Checks<FarmRecord> = {
  locationId: text,
  assessmentDate: date,
  drainage: orNull(oneOf("good", "moderate", "poor")),
  vulnerability: orNull(oneOf("low", "moderate", "high")),
};

const RISK_FACTOR_CHECKS: Checks<RiskFactorRecord> = {
  locationId: text,
  assessmentPeriod: month,
  ...(Object.fromEntries(FACTOR_KEYS.map((key) => [key, factor])) as Record<
    (typeof FACTOR_KEYS)[number],
    Check
  >),
};

// ---- Fatal checks ----

function fail(datasetId: DatasetId, problem: string): never {
  throw new Error(`Dataset "${datasetId}": ${problem}`);
}

function readMeta(meta: unknown, datasetId: DatasetId): DatasetMeta {
  if (!isRow(meta)) fail(datasetId, "meta is missing");
  if (meta.datasetId !== datasetId) {
    fail(
      datasetId,
      `meta.datasetId must be "${datasetId}", got ${show(meta.datasetId)}`,
    );
  }
  const { title, source, period, simulated, licence, notes } = meta;
  if (!isText(title)) fail(datasetId, "meta.title is missing");
  if (!isText(source)) fail(datasetId, "meta.source is missing");
  if (!isText(notes)) fail(datasetId, "meta.notes is missing");
  if (typeof simulated !== "boolean") {
    fail(datasetId, "meta.simulated must be true or false");
  }
  if (licence !== null && !isText(licence)) {
    fail(datasetId, "meta.licence must be text, or null if none applies");
  }
  if (!isRow(period) || !isMonth(period.start) || !isMonth(period.end)) {
    fail(datasetId, "meta.period needs a start and an end month (YYYY-MM)");
  }
  const { start, end } = period;
  if (start > end) fail(datasetId, "meta.period starts after it ends");
  return {
    datasetId,
    title,
    source,
    period: { start, end },
    simulated,
    licence,
    notes,
  };
}

function readFile(raw: unknown, datasetId: DatasetId) {
  if (!isRow(raw)) fail(datasetId, "the file must hold meta and records");
  const meta = readMeta(raw.meta, datasetId);
  if (!Array.isArray(raw.records)) fail(datasetId, "records must be a list");
  return { meta, rows: raw.records as unknown[] };
}

// ---- Rows ----

/** Every problem in a row, or an empty list if the row is good. */
function findProblems<T>(row: Row, checks: Checks<T>): string[] {
  return (Object.entries(checks) as [string, Check][]).flatMap(
    ([field, check]) => {
      const problem = check(row[field]);
      return problem === null ? [] : [`${field} ${problem}`];
    },
  );
}

/**
 * Copies only the fields we know. A field that should not be there, such as a
 * grower's name, never reaches the app.
 */
function pickFields<T>(row: Row, checks: Checks<T>): T {
  return Object.fromEntries(
    Object.keys(checks).map((field) => [field, row[field]]),
  ) as T;
}

/** Every location must be valid: all other datasets depend on this one. */
function readLocations(raw: unknown): Dataset<LocationRecord> {
  const { meta, rows } = readFile(raw, "locations");
  if (rows.length === 0) fail("locations", "there are no locations");
  const seen = new Set<string>();
  const records = rows.map((row, index) => {
    if (!isRow(row)) fail("locations", `row ${index} is not a record`);
    const problems = findProblems(row, LOCATION_CHECKS);
    if (problems.length > 0) {
      fail("locations", `row ${index}: ${problems.join("; ")}`);
    }
    const location = pickFields(row, LOCATION_CHECKS);
    if (seen.has(location.id)) {
      fail("locations", `row ${index}: id "${location.id}" is used twice`);
    }
    seen.add(location.id);
    return location;
  });
  return { meta, records };
}

function readDataset<T>(
  raw: unknown,
  datasetId: DatasetId,
  checks: Checks<T>,
  locationIds: ReadonlySet<unknown>,
) {
  const { meta, rows } = readFile(raw, datasetId);
  const records: T[] = [];
  const rejected: RejectedRow[] = [];
  rows.forEach((row, index) => {
    if (!isRow(row)) {
      rejected.push({ datasetId, index, reason: "is not a record" });
      return;
    }
    // Checked before the values, so a bad value cannot hide a wrong location.
    if (!locationIds.has(row.locationId)) {
      fail(
        datasetId,
        `row ${index}: locationId ${show(row.locationId)} is not in the locations dataset`,
      );
    }
    const problems = findProblems(row, checks);
    if (problems.length > 0) {
      rejected.push({ datasetId, index, reason: problems.join("; ") });
    } else {
      records.push(pickFields(row, checks));
    }
  });
  const dataset: Dataset<T> = { meta, records };
  return { dataset, report: { datasetId, total: rows.length, rejected } };
}

// ---- Entry point ----

/** The parsed contents of the five JSON files, not yet trusted. */
export type RawDatasets = {
  locations: unknown;
  climate: unknown;
  disease: unknown;
  farms: unknown;
  riskFactors: unknown;
};

export type ValidatedDatasets = {
  locations: Dataset<LocationRecord>;
  climate: Dataset<ClimateRecord>;
  disease: Dataset<DiseaseRecord>;
  farms: Dataset<FarmRecord>;
  riskFactors: Dataset<RiskFactorRecord>;
  report: ValidationReport;
};

/**
 * Checks all five datasets together. Throws on a fatal failure; otherwise
 * returns the good rows and a report of the rejected ones.
 */
export function validateDatasets(raw: RawDatasets): ValidatedDatasets {
  const locations = readLocations(raw.locations);
  const ids = new Set(locations.records.map(({ id }) => id));

  const climate = readDataset(raw.climate, "climate", CLIMATE_CHECKS, ids);
  const disease = readDataset(raw.disease, "disease", DISEASE_CHECKS, ids);
  const farms = readDataset(raw.farms, "farms", FARM_CHECKS, ids);
  const riskFactors = readDataset(
    raw.riskFactors,
    "risk-factors",
    RISK_FACTOR_CHECKS,
    ids,
  );

  return {
    locations,
    climate: climate.dataset,
    disease: disease.dataset,
    farms: farms.dataset,
    riskFactors: riskFactors.dataset,
    report: [
      { datasetId: "locations", total: locations.records.length, rejected: [] },
      climate.report,
      disease.report,
      farms.report,
      riskFactors.report,
    ],
  };
}
