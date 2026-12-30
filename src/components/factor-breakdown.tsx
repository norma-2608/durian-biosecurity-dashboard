import { formatScore, formatWeight } from "@/lib/format";
import type { FactorContribution, FactorKey } from "@/types";

type FactorBreakdownProps = {
  contributions: FactorContribution[];
  /** The engine's score, so the total is never added up here. */
  score: number;
  /** The full factor names, from risk-config.ts. */
  factorLabels: Record<FactorKey, string>;
};

/** How the index was made: value × weight = points, as the engine returned them. */
export function FactorBreakdown({
  contributions,
  score,
  factorLabels,
}: FactorBreakdownProps) {
  // The most points any one factor can add. Sets the length of the bars only.
  const longestBar = Math.max(...contributions.map(({ weight }) => weight * 100));

  return (
    <>
      <p className="text-sm text-stone-600">
        Value × weight = points. A higher value adds more to the index. Values
        are simulated, from 0 to 100. They are not measurements.
      </p>
      {/* Scrolls on its own if enlarged text makes the table too wide. */}
      <div
        role="region"
        aria-label="Factor table"
        tabIndex={0}
        className="relative mt-2 overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-800"
      >
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">Points from each factor</caption>
          <thead className="border-b-2 border-stone-300 align-bottom text-stone-800">
            <tr>
              <th scope="col" className="py-1.5 pr-1">
                Factor
              </th>
              <th scope="col" className="px-1 py-1.5 text-right">
                Value
              </th>
              <th scope="col" className="px-1 py-1.5 text-right">
                Weight
              </th>
              <th scope="col" className="py-1.5 pl-1 text-right">
                Points
              </th>
            </tr>
          </thead>
          <tbody>
            {contributions.map(({ factor, value, weight, points }) => (
              <tr key={factor} className="border-b border-stone-200 align-top">
                <th scope="row" className="py-1.5 pr-1 font-normal">
                  {factorLabels[factor]}
                  {/* Grey, because the risk colours belong to the class. */}
                  <span
                    aria-hidden="true"
                    className="mt-1 block h-1.5 rounded-full bg-stone-200"
                  >
                    <span
                      className="block h-full rounded-full bg-stone-600"
                      style={{ width: `${(points / longestBar) * 100}%` }}
                    />
                  </span>
                </th>
                <td className="px-1 py-1.5 text-right tabular-nums">{value}</td>
                <td className="px-1 py-1.5 text-right tabular-nums">
                  {formatWeight(weight)}
                </td>
                <td className="py-1.5 pl-1 text-right font-semibold tabular-nums">
                  {formatScore(points)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={3} className="py-1.5 pr-1">
                Index
              </th>
              <td className="py-1.5 pl-1 text-right font-bold tabular-nums">
                {formatScore(score)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  );
}
