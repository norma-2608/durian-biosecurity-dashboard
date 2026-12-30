// Risk configuration: the only place weights, thresholds and action text live.
//
// Every value below is a DEMONSTRATION ASSUMPTION, not a validated scientific
// parameter. Weights, thresholds, input range, factor names and actions come
// from brief.md §8; the index name comes from ARCHITECTURE.md §6.4. The index
// is not a probability of infection, an outbreak forecast or an official DOA
// risk classification. See ARCHITECTURE.md §6.3.

import type { RiskConfig } from "@/types";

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
