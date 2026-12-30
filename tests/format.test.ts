import { describe, expect, it } from "vitest";
import { formatDate, formatMonth, formatScore, formatWeight } from "@/lib/format";

describe("formatScore", () => {
  it.each([
    [0, "0.0"],
    [48, "48.0"],
    [78.2, "78.2"],
    [49.25, "49.3"],
    [52.55, "52.6"],
    [52.549, "52.5"],
    [69.96, "70.0"],
    [100, "100.0"],
  ])("%d → %s", (score, expected) => {
    expect(formatScore(score)).toBe(expected);
  });
});

describe("formatWeight", () => {
  it.each([
    [0.25, "25%"],
    [0.1, "10%"],
    [0.07, "7%"],
    [0.125, "12.5%"],
  ])("%d → %s", (weight, expected) => {
    expect(formatWeight(weight)).toBe(expected);
  });
});

describe("formatMonth", () => {
  it.each([
    ["2026-01", "January 2026"],
    ["2026-11", "November 2026"],
    ["2025-12", "December 2025"],
  ])("%s → %s", (month, expected) => {
    expect(formatMonth(month)).toBe(expected);
  });
});

describe("formatDate", () => {
  it.each([
    ["2026-06-15", "15 June 2026"],
    ["2026-01-05", "5 January 2026"],
    ["2025-12-31", "31 December 2025"],
  ])("%s → %s", (date, expected) => {
    expect(formatDate(date)).toBe(expected);
  });
});
