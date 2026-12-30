// Data pipeline: import → validate → assess. Runs once, at build time.
//
// A fatal data problem throws here, so `npm run build` fails and a broken
// dataset never reaches production. See ARCHITECTURE.md §4.1 and §5.

import climate from "@/data/climate.json";
import disease from "@/data/disease.json";
import farms from "@/data/farms.json";
import locations from "@/data/locations.json";
import riskFactors from "@/data/risk-factors.json";
import { classifyClimate } from "@/lib/climate-class";
import { validateDatasets, type RawDatasets } from "@/lib/data-validation";
import { assessRisk } from "@/lib/risk-engine";
import type { DashboardData, RiskFactorInput } from "@/types";

const NO_FACTORS: RiskFactorInput = {
  rainfall: null,
  humidity: null,
  temperature: null,
  diseaseHistory: null,
  farmVulnerability: null,
};

/** The matching record, or `undefined`. Two matches are never settled silently. */
function findOnly<T>(
  records: T[],
  matches: (record: T) => boolean,
  what: string,
): T | undefined {
  const found = records.filter(matches);
  if (found.length > 1) {
    throw new Error(`There are ${found.length} ${what}; expected one`);
  }
  return found[0];
}

/** Validates the raw files and assesses every location exactly once. */
export function buildDashboardData(raw: RawDatasets): DashboardData {
  const data = validateDatasets(raw);
  const assessmentPeriod = data.riskFactors.meta.period.end;

  // One area without factors is Unassessed. If no area has any for the period,
  // the period itself is wrong.
  if (
    !data.riskFactors.records.some(
      (r) => r.assessmentPeriod === assessmentPeriod,
    )
  ) {
    throw new Error(`No risk-factors record is for ${assessmentPeriod}`);
  }

  const diseases = new Set(data.disease.records.map((r) => r.disease));
  if (diseases.size !== 1) {
    throw new Error(`Expected one disease group, found ${diseases.size}`);
  }

  const areas = data.locations.records.map((location) => {
    const factors = findOnly(
      data.riskFactors.records,
      (r) =>
        r.locationId === location.id && r.assessmentPeriod === assessmentPeriod,
      `risk-factors records for ${location.id} in ${assessmentPeriod}`,
    );
    const weather = findOnly(
      data.climate.records,
      (r) => r.locationId === location.id && r.month === assessmentPeriod,
      `climate records for ${location.id} in ${assessmentPeriod}`,
    );
    return {
      location,
      // No factors at all gives Unassessed; the area is never left out.
      risk: assessRisk(factors ?? NO_FACTORS),
      climateClass: classifyClimate(weather?.rainfallMm ?? null),
    };
  });

  return {
    areas,
    disease: [...diseases][0],
    assessmentPeriod,
    climate: data.climate.records,
    metadata: [
      data.locations.meta,
      data.climate.meta,
      data.disease.meta,
      data.farms.meta,
      data.riskFactors.meta,
    ],
    report: data.report,
  };
}

export function loadDashboardData(): DashboardData {
  return buildDashboardData({ locations, climate, disease, farms, riskFactors });
}
