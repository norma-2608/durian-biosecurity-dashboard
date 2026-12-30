import { riskLabel } from "@/components/risk-badge";
import type { RiskAssessment } from "@/types";

/**
 * The action for the chosen district. The engine picks it from the class, so
 * this panel and the risk register always show the same words.
 */
export function Recommendations({ risk }: { risk: RiskAssessment }) {
  return (
    <div className="mt-5 border-t border-stone-200 pt-4 text-sm">
      <h3 className="font-semibold text-stone-800">Indicative action</h3>
      <p className="mt-1 text-base font-semibold">{risk.action}</p>
      <p className="mt-1 text-stone-600">
        Every district classed as {riskLabel(risk)} gets this action. It is a
        demonstration suggestion, not official advice.
      </p>
    </div>
  );
}
