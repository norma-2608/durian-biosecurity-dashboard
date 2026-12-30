// Climate class: compares a district's rainfall with the ten reference
// districts. It is shown beside the demonstration risk index and never changes
// it. It is NOT a measure of disease risk. See ARCHITECTURE.md §6.5.
//
// Pure function: no I/O, no React, no clock.

import { CLIMATE_CLASS_CONFIG } from "@/lib/risk-config";
import type { ClimateClass, ClimateClassConfig } from "@/types";

/**
 * Takes the rainfall for the assessment month, in mm. Missing or impossible
 * rainfall gives Unassessed, so it can never look like a dry district.
 */
export function classifyClimate(
  rainfallMm: number | null,
  config: ClimateClassConfig = CLIMATE_CLASS_CONFIG,
): ClimateClass {
  if (rainfallMm === null || !Number.isFinite(rainfallMm) || rainfallMm < 0) {
    return "Unassessed";
  }
  if (rainfallMm >= config.rainfallMm.high) return "High";
  if (rainfallMm >= config.rainfallMm.moderate) return "Moderate";
  return "Low";
}
