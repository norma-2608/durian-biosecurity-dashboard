import type { ReactNode } from "react";
import { formatDate, formatScore } from "@/lib/format";
import type { AreaAssessment, DatasetMeta } from "@/types";

/** "poor" → "Poor". A missing value is named, never left blank or shown as 0. */
function inWords(value: string | null): string {
  return value === null
    ? "Missing"
    : value.charAt(0).toUpperCase() + value.slice(1);
}

function RecordBlock({
  title,
  meta: { simulated, source },
  children,
}: {
  title: string;
  meta: DatasetMeta;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h3 className="text-sm font-semibold text-stone-800">{title}</h3>
        {/* Outlined, because the filled badges belong to the risk index. */}
        {simulated && (
          <span className="rounded-md border border-stone-500 px-2 text-sm font-semibold text-stone-800">
            Simulated
          </span>
        )}
      </div>
      {children}
      <p className="mt-2 text-sm text-stone-600">
        {simulated && "Not official records. "}Source: {source}.
      </p>
    </div>
  );
}

type DistrictRecordsProps = {
  area: AreaAssessment;
  disease: string;
  /** Source and `simulated` flag of each dataset, shown with its records. */
  diseaseMeta: DatasetMeta;
  farmMeta: DatasetMeta;
};

/** The chosen district's disease and farm records. Context only: no risk here. */
export function DistrictRecords({
  area,
  disease,
  diseaseMeta,
  farmMeta,
}: DistrictRecordsProps) {
  const { displayName } = area.location;
  const { observations, farm } = area.records;
  const [genus, ...species] = disease.split(" ");

  return (
    <div className="mt-6 border-t border-stone-200 pt-4">
      <p className="text-sm text-stone-800">
        Disease and farm records for{" "}
        <span className="font-semibold">{displayName}</span>. They are not used
        to calculate the demonstration risk index, which uses a separate set of
        factor values.
      </p>
      <div className="mt-4 grid gap-6 lg:grid-cols-2">
        <RecordBlock title="Disease observations" meta={diseaseMeta}>
          {/* Scrolls on its own if enlarged text makes the table too wide. */}
          <div
            role="region"
            aria-label="Disease observations table"
            tabIndex={0}
            className="relative mt-2 overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-800"
          >
            <table className="w-full border-collapse text-left text-sm">
              <caption className="pb-1 text-left text-stone-600">
                <span className="sr-only">
                  Disease observations, {displayName}:{" "}
                </span>
                {/* Only the genus is in italics: Phytophthora spp. */}
                <em>{genus}</em> {species.join(" ")}
              </caption>
              <thead className="border-b-2 border-stone-300 align-bottom text-stone-800">
                <tr>
                  <th scope="col" className="py-1.5 pr-2">
                    Date
                  </th>
                  <th scope="col" className="px-2 py-1.5">
                    Incidence (%)
                  </th>
                  <th scope="col" className="py-1.5 pl-2">
                    Severity
                  </th>
                </tr>
              </thead>
              <tbody>
                {observations.map(({ observationDate, record }) => (
                  <tr key={observationDate} className="border-b border-stone-200">
                    <th scope="row" className="py-1.5 pr-2 font-normal">
                      {formatDate(observationDate)}
                    </th>
                    {record ? (
                      <>
                        <td className="px-2 py-1.5 tabular-nums">
                          {record.incidencePct === null
                            ? "Missing"
                            : formatScore(record.incidencePct)}
                        </td>
                        <td className="py-1.5 pl-2">
                          {inWords(record.severity)}
                        </td>
                      </>
                    ) : (
                      <td colSpan={2} className="px-2 py-1.5">
                        No valid record
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </RecordBlock>

        <RecordBlock title="Farm conditions" meta={farmMeta}>
          {farm ? (
            <dl className="mt-2 space-y-1.5 text-sm">
              {[
                ["Assessment date", formatDate(farm.assessmentDate)],
                ["Drainage", inWords(farm.drainage)],
                ["Vulnerability", inWords(farm.vulnerability)],
              ].map(([term, value]) => (
                // The value moves below its name if enlarged text needs it to.
                <div key={term} className="flex flex-wrap gap-x-4">
                  <dt className="w-32 text-stone-600">{term}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-2 text-sm">No valid record</p>
          )}
          <p className="mt-2 text-sm text-stone-600">
            One summary for the whole district. No farm is identified.
          </p>
        </RecordBlock>
      </div>
    </div>
  );
}
