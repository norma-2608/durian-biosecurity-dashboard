// Shared types for the Durian Biosecurity Dashboard.
// Risk types from T2 (ARCHITECTURE §6.1), dataset types from T4 (§5.1),
// climate class types from T4b (§6.5).
// Data Map source types come in T14.

/**
 * The five normalised risk factors, in the fixed order used by the engine
 * and the interface everywhere.
 */
export const FACTOR_KEYS = [
  "rainfall",
  "humidity",
  "temperature",
  "diseaseHistory",
  "farmVulnerability",
] as const;

export type FactorKey = (typeof FACTOR_KEYS)[number];

/** One normalised value (0–100) per factor. A missing value is `null`, never 0. */
export type RiskFactorInput = Record<FactorKey, number | null>;

export type RiskClass = "Low" | "Moderate" | "High";

export type FactorContribution = {
  factor: FactorKey;
  value: number;
  weight: number;
  points: number;
};

/**
 * The engine's result. An Unassessed area has no `score`, so a component
 * must check `status` before it can display one.
 */
export type RiskAssessment =
  | {
      status: "assessed";
      /** Unrounded, 0–100. */
      score: number;
      /** Derived from the unrounded score. */
      classification: RiskClass;
      contributions: FactorContribution[];
      action: string;
    }
  | {
      status: "unassessed";
      reason: "missing" | "invalid";
      /** Which inputs caused it. */
      fields: FactorKey[];
      action: string;
    };

/** Shape of `RISK_CONFIG` in `src/lib/risk-config.ts`. */
export type RiskConfig = {
  factors: Record<FactorKey, { weight: number; label: string }>;
  inputRange: { min: number; max: number };
  thresholds: { moderate: number; high: number };
  actions: Record<RiskClass | "Unassessed", string>;
  indexName: string;
  status: string;
};

// ---- Climate class (T4b) ----

/** Shown beside the risk index. It is never a disease-risk class. */
export type ClimateClass = RiskClass | "Unassessed";

/** Shape of `CLIMATE_CLASS_CONFIG` in `src/lib/risk-config.ts`. */
export type ClimateClassConfig = {
  /** Lowest rainfall, in mm for the assessment month, for each class. */
  rainfallMm: { moderate: number; high: number };
  /** What each class means, in words for the interface. */
  meanings: Record<ClimateClass, string>;
  status: string;
};

// ---- Dashboard data (T5) ----

/** One pilot area with its results. Every panel reads the same list. */
export type AreaAssessment = {
  location: LocationRecord;
  risk: RiskAssessment;
  /** Shown beside the risk index, never part of it. */
  climateClass: ClimateClass;
  /** Shown with the climate charts. The risk index never reads them. */
  records: DistrictRecords;
};

/** One district's disease and farm records (T9b). */
export type DistrictRecords = {
  /**
   * One entry per date in the whole disease dataset, oldest first. `record` is
   * `null` when the district has no accepted row for that date.
   */
  observations: { observationDate: string; record: DiseaseRecord | null }[];
  /** `null` when the district has no accepted row. */
  farm: FarmRecord | null;
};

export type DashboardData = {
  /** One entry per location, in the order of `locations.json`. */
  areas: AreaAssessment[];
  disease: string;
  /** `YYYY-MM` */
  assessmentPeriod: string;
  climate: ClimateRecord[];
  metadata: DatasetMeta[];
  report: ValidationReport;
};

// ---- Datasets (T4) ----

export type DatasetId =
  | "locations"
  | "climate"
  | "disease"
  | "farms"
  | "risk-factors";

/** Says where a dataset comes from. Required on every file in `src/data`. */
export type DatasetMeta = {
  datasetId: DatasetId;
  title: string;
  source: string;
  /** Months, `YYYY-MM`, both included. */
  period: { start: string; end: string };
  /** `true` means invented for demonstration: never an official record. */
  simulated: boolean;
  /** `null` when no licence applies, as for the synthetic datasets. */
  licence: string | null;
  notes: string;
};

export type Dataset<T> = { meta: DatasetMeta; records: T[] };

/** A pilot district, placed at a reference town. Never a farm location. */
export type LocationRecord = {
  id: string;
  district: string;
  state: string;
  displayName: string;
  lat: number;
  lon: number;
  /** Reference town, public source and the date it was checked. */
  coordinateSource: string;
};

// In the records below, a missing measurement is `null`, never 0.

export type ClimateRecord = {
  locationId: string;
  /** `YYYY-MM` */
  month: string;
  rainfallMm: number | null;
  humidityPct: number | null;
  temperatureC: number | null;
};

export type DiseaseRecord = {
  locationId: string;
  /** `YYYY-MM-DD` */
  observationDate: string;
  disease: string;
  incidencePct: number | null;
  severity: "low" | "moderate" | "high" | null;
};

/** District-level aggregate: no farm names, growers or coordinates. */
export type FarmRecord = {
  locationId: string;
  /** `YYYY-MM-DD` */
  assessmentDate: string;
  drainage: "good" | "moderate" | "poor" | null;
  vulnerability: "low" | "moderate" | "high" | null;
};

/** The only dataset the risk engine reads. */
export type RiskFactorRecord = {
  locationId: string;
  /** `YYYY-MM` */
  assessmentPeriod: string;
} & RiskFactorInput;

export type RejectedRow = {
  datasetId: DatasetId;
  /** Position in the file's `records` array, counting from 0. */
  index: number;
  reason: string;
};

/** One entry per dataset, including those with nothing rejected. */
export type ValidationReport = {
  datasetId: DatasetId;
  /** Rows in the file before validation. */
  total: number;
  rejected: RejectedRow[];
}[];
