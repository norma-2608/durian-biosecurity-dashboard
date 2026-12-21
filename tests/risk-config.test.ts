import { describe, expect, it } from "vitest";
import { RISK_CONFIG } from "@/lib/risk-config";
import { FACTOR_KEYS } from "@/types";

describe("RISK_CONFIG", () => {
  it("has weights that sum to 1.0", () => {
    const sum = FACTOR_KEYS.reduce(
      (total, key) => total + RISK_CONFIG.factors[key].weight,
      0,
    );
    // Decimal fractions don't add exactly in floating point, so allow 1e-9.
    expect(Math.abs(sum - 1)).toBeLessThan(1e-9);
  });

  it("gives every factor a positive weight and a non-empty label", () => {
    expect(Object.keys(RISK_CONFIG.factors).sort()).toEqual(
      [...FACTOR_KEYS].sort(),
    );
    for (const key of FACTOR_KEYS) {
      expect(RISK_CONFIG.factors[key].weight).toBeGreaterThan(0);
      expect(RISK_CONFIG.factors[key].label.trim()).not.toBe("");
    }
  });

  it("orders the thresholds inside the input range", () => {
    const { thresholds, inputRange } = RISK_CONFIG;
    expect(thresholds.moderate).toBeGreaterThan(inputRange.min);
    expect(thresholds.high).toBeGreaterThan(thresholds.moderate);
    expect(thresholds.high).toBeLessThanOrEqual(inputRange.max);
  });

  it("has a non-empty action for every class and for Unassessed", () => {
    for (const key of ["Low", "Moderate", "High", "Unassessed"] as const) {
      expect(RISK_CONFIG.actions[key].trim()).not.toBe("");
    }
  });

  it("matches the weights and thresholds in brief §8 exactly", () => {
    const weights = Object.fromEntries(
      FACTOR_KEYS.map((key) => [key, RISK_CONFIG.factors[key].weight]),
    );
    expect(weights).toEqual({
      rainfall: 0.25,
      humidity: 0.2,
      temperature: 0.1,
      diseaseHistory: 0.25,
      farmVulnerability: 0.2,
    });
    expect(RISK_CONFIG.thresholds).toEqual({ moderate: 40, high: 70 });
  });
});
