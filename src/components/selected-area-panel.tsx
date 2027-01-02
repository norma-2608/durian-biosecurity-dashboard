import { FactorBreakdown } from "@/components/factor-breakdown";
import { Recommendations } from "@/components/recommendations";
import { RiskBadge, riskLabel } from "@/components/risk-badge";
import { formatMonth, formatScore } from "@/lib/format";
import type { MouseEvent } from "react";
import type {
  AreaAssessment,
  ClimateClass,
  FactorKey,
  RiskAssessment,
} from "@/types";

/** Where the link under the district menu leads. */
export const SELECTED_AREA_ID = "selected-area";

/** The pop-ups about the chosen district, and the buttons that open them. */
export type DistrictDetail = "climate" | "records";
const DETAIL_BUTTONS: [DistrictDetail, string][] = [
  ["climate", "Climate charts"],
  ["records", "Disease and farm records"],
];

/** Shared with the two buttons under the map. */
export const DETAIL_BUTTON =
  "cursor-pointer rounded-md border border-forest-800 bg-white px-4 py-2 text-sm font-semibold text-forest-800 hover:bg-forest-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-800";

function MissingInputs({
  risk,
  factorLabels,
}: {
  risk: Extract<RiskAssessment, { status: "unassessed" }>;
  factorLabels: Record<FactorKey, string>;
}) {
  return (
    <div className="mt-2 text-sm text-stone-800">
      <p>No score, because this information is {risk.reason}:</p>
      <ul className="mt-1 list-disc pl-5 font-semibold">
        {risk.fields.map((field) => (
          <li key={field}>{factorLabels[field]}</li>
        ))}
      </ul>
    </div>
  );
}

type SelectedAreaPanelProps = {
  area: AreaAssessment | undefined;
  assessmentPeriod: string;
  /** The full factor names, from risk-config.ts. */
  factorLabels: Record<FactorKey, string>;
  /** What each climate class means, from risk-config.ts. */
  climateMeanings: Record<ClimateClass, string>;
  onOpen: (detail: DistrictDetail, event: MouseEvent<HTMLElement>) => void;
};

/** The chosen district's result and the reasons for it. Engine output only. */
export function SelectedAreaPanel({
  area,
  assessmentPeriod,
  factorLabels,
  climateMeanings,
  onOpen,
}: SelectedAreaPanelProps) {
  return (
    <section
      id={SELECTED_AREA_ID}
      tabIndex={-1}
      aria-labelledby="selected-area-heading"
      className="min-w-0 scroll-mt-4 rounded-lg border border-stone-200 bg-white p-4 sm:p-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-800"
    >
      <h2 id="selected-area-heading" className="font-semibold text-forest-800">
        Selected area
      </h2>
      {/* Screen readers read out the result when the selection changes. The
          details below stay outside, so they are not all read out each time. */}
      <div aria-live="polite" aria-atomic="true" className="mt-2">
        {area ? (
          <>
            <p className="text-xl font-bold">{area.location.displayName}</p>
            <p className="text-sm text-stone-600">
              {area.location.state}, {formatMonth(assessmentPeriod)}
            </p>
            <h3 className="mt-4 text-sm font-semibold text-stone-800">
              Demonstration risk index
            </h3>
            <p className="mt-1 flex flex-wrap items-center gap-3">
              {area.risk.status === "assessed" && (
                <span className="text-3xl font-bold">
                  {formatScore(area.risk.score)}
                </span>
              )}
              <RiskBadge label={riskLabel(area.risk)} />
            </p>
            {area.risk.status === "assessed" ? (
              <p className="mt-1 text-sm text-stone-600">
                Out of 100. Not a probability or a forecast.
              </p>
            ) : (
              <MissingInputs risk={area.risk} factorLabels={factorLabels} />
            )}
          </>
        ) : (
          <p className="text-sm text-stone-600">
            Choose a district from the menu, the map or the risk register to
            see its result.
          </p>
        )}
      </div>

      {area?.risk.status === "assessed" && (
        <div className="mt-5">
          <h3 className="text-sm font-semibold text-stone-800">
            What makes up the index
          </h3>
          <FactorBreakdown
            contributions={area.risk.contributions}
            score={area.risk.score}
            factorLabels={factorLabels}
          />
        </div>
      )}

      {area && <Recommendations risk={area.risk} />}

      {area && (
        <div className="mt-5 border-t border-stone-200 pt-4 text-sm">
          <h3 className="font-semibold text-stone-800">
            Climate class (rainfall)
          </h3>
          {/* Plain text: the badge colours belong to the risk index. */}
          <p className="mt-1">
            <span className="font-bold">{area.climateClass}</span>:{" "}
            {climateMeanings[area.climateClass]}
          </p>
          <p className="mt-1 text-stone-600">
            {area.climateClass !== "Unassessed" &&
              `Based on estimated rainfall for ${formatMonth(assessmentPeriod)}. `}
            Not a measure of disease risk, and not part of the index.
          </p>
        </div>
      )}

      {area && (
        <div className="mt-5 flex flex-col gap-2 border-t border-stone-200 pt-4">
          {DETAIL_BUTTONS.map(([detail, label]) => (
            <button
              key={detail}
              type="button"
              aria-haspopup="dialog"
              onClick={(event) => onOpen(detail, event)}
              className={DETAIL_BUTTON}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
