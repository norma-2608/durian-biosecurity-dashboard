import type { ReactNode } from "react";
import {
  RiskBadge,
  riskLabel,
  type RiskLabel,
} from "@/components/risk-badge";
import { formatMonth } from "@/lib/format";
import type { AreaAssessment } from "@/types";

const LABELS: RiskLabel[] = ["High", "Moderate", "Low", "Unassessed"];

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-stone-200 bg-white p-4">
      <h3 className="text-sm font-semibold text-stone-600">{title}</h3>
      <div className="mt-2">{children}</div>
    </div>
  );
}

type SummaryCardsProps = {
  areas: AreaAssessment[];
  disease: string;
  assessmentPeriod: string;
};

export function SummaryCards({
  areas,
  disease,
  assessmentPeriod,
}: SummaryCardsProps) {
  // Counts the engine's results; no class is worked out here.
  const count = (label: RiskLabel) =>
    areas.filter(({ risk }) => riskLabel(risk) === label).length;
  const assessed = areas.length - count("Unassessed");

  return (
    <section aria-labelledby="summary-heading">
      <h2 id="summary-heading" className="font-semibold text-forest-800">
        Summary
      </h2>
      <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card title="Districts assessed">
          <p className="text-3xl font-bold">{assessed}</p>
          <p className="text-sm text-stone-600">of {areas.length} districts</p>
        </Card>

        <Card title="Demonstration risk index">
          <ul className="space-y-1.5">
            {LABELS.map((label) => (
              <li key={label} className="flex items-center justify-between">
                <RiskBadge label={label} />
                <span className="font-semibold">{count(label)}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Disease focus">
          <p className="text-xl font-bold">{disease}</p>
          <p className="text-sm text-stone-600">Root and stem rot in durian</p>
        </Card>

        <Card title="Assessment period">
          <p className="text-xl font-bold">{formatMonth(assessmentPeriod)}</p>
        </Card>
      </div>
    </section>
  );
}
