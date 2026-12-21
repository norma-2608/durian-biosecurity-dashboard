// Shared types for the Durian Biosecurity Dashboard.
// T2 adds the risk types (ARCHITECTURE §6.1). Dataset types come in T4,
// Data Map source types in T13.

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
