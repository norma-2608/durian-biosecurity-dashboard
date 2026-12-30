import type { RiskAssessment, RiskClass } from "@/types";

export type RiskLabel = RiskClass | "Unassessed";

/** Used by <RiskBadge> and the map markers. Always add a text label. */
export const RISK_COLOURS: Record<RiskLabel, string> = {
  Low: "bg-risk-low text-on-risk-low",
  Moderate: "bg-risk-moderate text-on-risk-moderate",
  High: "bg-risk-high text-on-risk-high",
  Unassessed: "bg-risk-unassessed text-on-risk-unassessed",
};

/** The engine's result as one label. It reads the class; it never works it out. */
export function riskLabel(risk: RiskAssessment): RiskLabel {
  return risk.status === "assessed" ? risk.classification : "Unassessed";
}

/** Colour and text together, so colour is never the only signal. */
export function RiskBadge({ label }: { label: RiskLabel }) {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-sm font-semibold ${RISK_COLOURS[label]}`}
    >
      {label}
    </span>
  );
}
