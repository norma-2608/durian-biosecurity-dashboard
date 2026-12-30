// Risk engine: the only place scores and classifications are computed.
//
// The output is a DEMONSTRATION INDEX. It is not a probability of infection,
// an outbreak forecast or an official DOA risk classification.
// See ARCHITECTURE.md §6.
//
// Pure function: no I/O, no React, no clock. It never rounds, clamps or
// repairs a value; rounding for display belongs to the interface.

import { RISK_CONFIG } from "@/lib/risk-config";
import {
  FACTOR_KEYS,
  type FactorKey,
  type RiskAssessment,
  type RiskClass,
  type RiskConfig,
  type RiskFactorInput,
} from "@/types";

/**
 * Corrects computer arithmetic only; it is not a scientific parameter.
 * Decimal weights can make a score that is exactly on a threshold on paper
 * compute a hair below it (39.99999999999999 instead of 40). Used only when
 * comparing a score with a threshold; the returned score is never changed.
 */
const THRESHOLD_TOLERANCE = 1e-9;

function isValid(value: unknown, range: RiskConfig["inputRange"]): boolean {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= range.min &&
    value <= range.max
  );
}

function classify(
  score: number,
  thresholds: RiskConfig["thresholds"],
): RiskClass {
  if (score >= thresholds.high - THRESHOLD_TOLERANCE) return "High";
  if (score >= thresholds.moderate - THRESHOLD_TOLERANCE) return "Moderate";
  return "Low";
}

/**
 * Turns five normalised factors into a score, a class and the contribution of
 * each factor, or returns Unassessed with the reason and the fields behind it.
 */
export function assessRisk(
  factors: RiskFactorInput,
  config: RiskConfig = RISK_CONFIG,
): RiskAssessment {
  const missing: FactorKey[] = [];
  const invalid: FactorKey[] = [];
  const valid: { factor: FactorKey; value: number }[] = [];

  for (const factor of FACTOR_KEYS) {
    const value = factors[factor];
    // The type says `number | null`, but the values come from JSON files,
    // so `undefined` and wrong types are checked here as well.
    if (value === null || value === undefined) {
      missing.push(factor);
    } else if (!isValid(value, config.inputRange)) {
      invalid.push(factor);
    } else {
      valid.push({ factor, value });
    }
  }

  // Invalid takes precedence over missing: bad data is fixed first.
  if (invalid.length > 0) {
    return {
      status: "unassessed",
      reason: "invalid",
      fields: invalid,
      action: config.actions.Unassessed,
    };
  }
  if (missing.length > 0) {
    return {
      status: "unassessed",
      reason: "missing",
      fields: missing,
      action: config.actions.Unassessed,
    };
  }

  const contributions = valid.map(({ factor, value }) => {
    const { weight } = config.factors[factor];
    return { factor, value, weight, points: value * weight };
  });
  const score = contributions.reduce((total, { points }) => total + points, 0);
  const classification = classify(score, config.thresholds);

  return {
    status: "assessed",
    score,
    classification,
    contributions,
    action: config.actions[classification],
  };
}
