import { describe, expect, it } from "vitest";
import { RISK_CONFIG } from "@/lib/risk-config";
import { assessRisk } from "@/lib/risk-engine";
import {
  FACTOR_KEYS,
  type RiskAssessment,
  type RiskConfig,
  type RiskFactorInput,
} from "@/types";

/** Builds an input from five values in FACTOR_KEYS order. */
function input(
  rainfall: number | null,
  humidity: number | null,
  temperature: number | null,
  diseaseHistory: number | null,
  farmVulnerability: number | null,
): RiskFactorInput {
  return { rainfall, humidity, temperature, diseaseHistory, farmVulnerability };
}

const all = (value: number) => input(value, value, value, value, value);

/** Narrows to the assessed branch, failing the test if it is Unassessed. */
function assessed(result: RiskAssessment) {
  if (result.status !== "assessed") {
    throw new Error(`Expected assessed, got unassessed (${result.reason})`);
  }
  return result;
}

describe("assessRisk: scores and classes", () => {
  it.each([
    [0, "Low"],
    [39.99, "Low"],
    [40, "Moderate"],
    [69.99, "Moderate"],
    [70, "High"],
    [100, "High"],
  ] as const)("all factors %d → %s", (value, classification) => {
    const result = assessed(assessRisk(all(value)));
    expect(result.score).toBeCloseTo(value, 9);
    expect(result.classification).toBe(classification);
    expect(result.action).toBe(RISK_CONFIG.actions[classification]);
  });

  it("gives exactly 0 and exactly 100 at the ends of the range", () => {
    expect(assessed(assessRisk(all(0))).score).toBe(0);
    expect(assessed(assessRisk(all(100))).score).toBe(100);
  });

  it("classifies a mixed input that sums to exactly 40 as Moderate", () => {
    const result = assessed(assessRisk(input(100, 0, 0, 60, 0)));
    expect(result.score).toBe(40);
    expect(result.classification).toBe("Moderate");
  });

  it.each([
    [input(0, 81, 4, 64, 37), 40, "Moderate"],
    [input(49, 99, 74, 99, 29), 70, "High"],
  ] as const)(
    "tolerates computer arithmetic at a threshold without changing the score (%#)",
    (factors, threshold, classification) => {
      const result = assessed(assessRisk(factors));
      // On paper the score is exactly the threshold; computed, it is just below.
      expect(result.score).toBeLessThan(threshold);
      expect(result.score).toBeCloseTo(threshold, 9);
      expect(result.classification).toBe(classification);
    },
  );

  it.each([
    [39.999999, "Low"],
    [69.999999, "Moderate"],
  ] as const)(
    "does not let the tolerance lift a score that is really below (%d → %s)",
    (value, classification) => {
      expect(assessed(assessRisk(all(value))).classification).toBe(
        classification,
      );
    },
  );

  it("classifies from the unrounded score (69.96 would display as 70.0)", () => {
    const result = assessed(assessRisk(all(69.96)));
    expect(result.score).toBeCloseTo(69.96, 9);
    expect(result.classification).toBe("Moderate");
  });

  it("matches a hand-calculated example", () => {
    // 80×0.25=20, 65×0.20=13, 50×0.10=5, 40×0.25=10, 30×0.20=6 → 54
    const result = assessed(assessRisk(input(80, 65, 50, 40, 30)));
    expect(result.score).toBeCloseTo(54, 9);
    expect(result.classification).toBe("Moderate");
    const expected = [20, 13, 5, 10, 6];
    expect(result.contributions).toHaveLength(expected.length);
    result.contributions.forEach(({ points }, index) => {
      expect(points).toBeCloseTo(expected[index], 9);
    });
  });
});

describe("assessRisk: contributions", () => {
  const factors = input(12.3, 45.6, 78.9, 33.3, 66.7);
  const result = assessed(assessRisk(factors));

  it("lists all five factors in FACTOR_KEYS order with value and weight", () => {
    expect(
      result.contributions.map(({ factor, value, weight }) => ({
        factor,
        value,
        weight,
      })),
    ).toEqual(
      FACTOR_KEYS.map((factor) => ({
        factor,
        value: factors[factor],
        weight: RISK_CONFIG.factors[factor].weight,
      })),
    );
  });

  it("has points that add up to the score", () => {
    const sum = result.contributions.reduce((total, c) => total + c.points, 0);
    expect(sum).toBeCloseTo(result.score, 9);
  });
});

describe("assessRisk: missing and invalid inputs", () => {
  const unassessed = (reason: "missing" | "invalid", fields: string[]) => ({
    status: "unassessed",
    reason,
    fields,
    action: "Obtain or verify missing information",
  });

  it.each(FACTOR_KEYS)("is Unassessed (missing) when %s is null", (key) => {
    expect(assessRisk({ ...all(50), [key]: null })).toEqual(
      unassessed("missing", [key]),
    );
  });

  it("lists every missing field, in FACTOR_KEYS order", () => {
    expect(assessRisk(input(50, null, 50, 50, null))).toEqual(
      unassessed("missing", ["humidity", "farmVulnerability"]),
    );
  });

  it("treats an absent field as missing", () => {
    const factors: Partial<RiskFactorInput> = all(50);
    delete factors.humidity;
    expect(assessRisk(factors as RiskFactorInput)).toEqual(
      unassessed("missing", ["humidity"]),
    );
  });

  it.each([-1, 101, NaN, Infinity, -Infinity])(
    "is Unassessed (invalid) for %d",
    (value) => {
      expect(assessRisk({ ...all(50), temperature: value })).toEqual(
        unassessed("invalid", ["temperature"]),
      );
    },
  );

  it("rejects a number written as text", () => {
    const factors = { ...all(50), rainfall: "50" as unknown as number };
    expect(assessRisk(factors)).toEqual(unassessed("invalid", ["rainfall"]));
  });

  it("reports only the invalid field when another is missing", () => {
    expect(assessRisk(input(null, 50, 50, 101, 50))).toEqual(
      unassessed("invalid", ["diseaseHistory"]),
    );
  });
});

describe("assessRisk: purity and configuration", () => {
  it("gives the same result for the same input", () => {
    const factors = input(80, 65, 50, 40, 30);
    expect(assessRisk(factors)).toEqual(assessRisk(factors));
  });

  it.each([
    ["assessed", input(80, 65, 50, 40, 30)],
    ["unassessed", input(80, null, 101, 40, 30)],
  ])("does not change the input (%s)", (status, factors) => {
    const before = structuredClone(factors);
    expect(assessRisk(factors).status).toBe(status);
    expect(factors).toEqual(before);
  });

  it("uses a custom configuration instead of the default", () => {
    const custom: RiskConfig = {
      ...RISK_CONFIG,
      factors: {
        ...RISK_CONFIG.factors,
        rainfall: { ...RISK_CONFIG.factors.rainfall, weight: 0.2 },
        diseaseHistory: { ...RISK_CONFIG.factors.diseaseHistory, weight: 0.3 },
      },
      thresholds: { moderate: 10, high: 25 },
      actions: { ...RISK_CONFIG.actions, High: "Custom high" },
    };
    // 0.3 × 90 = 27: High under the custom config, Low under the default.
    const factors = input(0, 0, 0, 90, 0);
    const result = assessed(assessRisk(factors, custom));
    expect(result.score).toBeCloseTo(27, 9);
    expect(result.classification).toBe("High");
    expect(result.action).toBe("Custom high");
    expect(assessed(assessRisk(factors)).classification).toBe("Low");
  });

  it("uses the input range and Unassessed action from a custom configuration", () => {
    const custom: RiskConfig = {
      ...RISK_CONFIG,
      inputRange: { min: 10, max: 90 },
      actions: { ...RISK_CONFIG.actions, Unassessed: "Custom unassessed" },
    };
    const expected = (reason: "missing" | "invalid") => ({
      status: "unassessed",
      reason,
      fields: ["humidity"],
      action: "Custom unassessed",
    });
    expect(assessRisk({ ...all(50), humidity: 5 }, custom)).toEqual(
      expected("invalid"),
    );
    expect(assessRisk({ ...all(50), humidity: 95 }, custom)).toEqual(
      expected("invalid"),
    );
    expect(assessRisk({ ...all(50), humidity: null }, custom)).toEqual(
      expected("missing"),
    );
  });
});
