// Risk configuration: the only place weights, thresholds and action text live.
//
// Every value below is a DEMONSTRATION ASSUMPTION, not a validated scientific
// parameter. Weights, thresholds, input range, factor names and actions come
// from brief.md §8; the index name comes from ARCHITECTURE.md §6.4. The index
// is not a probability of infection, an outbreak forecast or an official DOA
// risk classification. See ARCHITECTURE.md §6.3.

import type { ClimateClassConfig, RiskConfig } from "@/types";

export const RISK_CONFIG: RiskConfig = {
  factors: {
    rainfall: { weight: 0.25, label: "Rainfall suitability" },
    humidity: { weight: 0.2, label: "Humidity suitability" },
    temperature: { weight: 0.1, label: "Temperature suitability" },
    diseaseHistory: { weight: 0.25, label: "Disease history" },
    farmVulnerability: { weight: 0.2, label: "Farm vulnerability and drainage" },
  },
  inputRange: { min: 0, max: 100 },
  thresholds: { moderate: 40, high: 70 },
  actions: {
    Low: "Continue routine surveillance",
    Moderate: "Increase monitoring and review farm conditions",
    High: "Prioritise field assessment and targeted surveillance",
    Unassessed: "Obtain or verify missing information",
  },
  indexName: "Demonstration risk index",
  status: "Demonstration assumptions, not validated scientific parameters",
};

// Climate class: a label shown beside the index, never part of it.
//
// The cut-offs only compare a district's rainfall for November 2026 with the
// ten original districts. They are NOT scientific disease thresholds.
// 324 mm is the midpoint between Pekan (353.8) and Bentong (293.8), 323.8,
// rounded to a whole number. It splits the ten into five and five. 175 mm is just under Hulu Perak (175.3),
// the driest of the ten. See ARCHITECTURE.md §6.5.
export const CLIMATE_CLASS_CONFIG: ClimateClassConfig = {
  rainfallMm: { moderate: 175, high: 324 },
  meanings: {
    High: "On the wetter side of the ten reference districts",
    Moderate: "On the drier side of the ten reference districts",
    Low: "Drier than all ten reference districts",
    Unassessed: "No rainfall data",
  },
  status: "Relative comparison for one month, not a measure of disease risk",
};
