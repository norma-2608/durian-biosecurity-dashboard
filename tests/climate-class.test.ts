import { describe, expect, it } from "vitest";
import climate from "@/data/climate.json";
import locations from "@/data/locations.json";
import { classifyClimate } from "@/lib/climate-class";
import { CLIMATE_CLASS_CONFIG } from "@/lib/risk-config";

describe("classifyClimate", () => {
  it.each([
    [0, "Low"],
    [174.9, "Low"],
    [175, "Moderate"],
    [323.9, "Moderate"],
    [324, "High"],
    [1000, "High"],
  ] as const)("%d mm → %s", (rainfall, expected) => {
    expect(classifyClimate(rainfall)).toBe(expected);
  });

  it.each([null, NaN, Infinity, -1])("%j is Unassessed, never Low", (value) => {
    expect(classifyClimate(value)).toBe("Unassessed");
  });

  it("treats absent rainfall and text as Unassessed", () => {
    for (const value of [undefined, "", "400"]) {
      expect(classifyClimate(value as unknown as number)).toBe("Unassessed");
    }
  });

  it("uses a custom configuration instead of the default", () => {
    const custom = {
      ...CLIMATE_CLASS_CONFIG,
      rainfallMm: { moderate: 10, high: 20 },
    };
    expect([5, 10, 20].map((mm) => classifyClimate(mm, custom))).toEqual([
      "Low",
      "Moderate",
      "High",
    ]);
  });
});

describe("CLIMATE_CLASS_CONFIG", () => {
  it("holds the cut-offs agreed in brief §8", () => {
    expect(CLIMATE_CLASS_CONFIG.rainfallMm).toEqual({
      moderate: 175,
      high: 324,
    });
  });

  it("explains every class without calling it disease risk", () => {
    const { meanings, status } = CLIMATE_CLASS_CONFIG;
    for (const meaning of Object.values(meanings)) {
      expect(meaning.trim()).not.toBe("");
      expect(meaning).not.toMatch(/risk|disease/i);
    }
    // Some High districts are drier than all of the wetter five, so the label
    // may only say which side of the dividing line a district is on.
    expect(meanings.High).toContain("wetter side");
    expect(meanings.Moderate).toContain("drier side");
    expect(status).toContain("not a measure of disease risk");
  });
});

describe("the real rainfall for November 2026", () => {
  const classes = locations.records.map(({ id }) => {
    const row = climate.records.find(
      (r) => r.locationId === id && r.month === "2026-11",
    );
    return [id, classifyClimate(row?.rainfallMm ?? null)] as const;
  });

  it("splits the ten reference districts five and five", () => {
    expect(Object.fromEntries(classes.slice(0, 10))).toEqual({
      "KTN-KOTABHARU": "High",
      "SGR-PETALING": "High",
      "KDH-YAN": "Moderate",
      "JHR-SEGAMAT": "Moderate",
      "PHG-BENTONG": "Moderate",
      "SGR-HULUSELANGOR": "High",
      "KDH-PADANGTERAP": "Moderate",
      "PRK-HULUPERAK": "Moderate",
      "PHG-PEKAN": "High",
      "KDH-BANDARBAHARU": "High",
    });
  });

  it("gives ten High, one Moderate and no Low for the durian-growing districts", () => {
    const durian = classes.slice(10);
    expect(durian).toHaveLength(11);
    expect(durian.filter(([, c]) => c !== "High")).toEqual([
      ["KDH-KUALAMUDA", "Moderate"],
    ]);
  });
});
