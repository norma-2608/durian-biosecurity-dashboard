"use client"; // The dashboard's only client boundary (ARCHITECTURE §4.2).

import dynamic from "next/dynamic";
import { Component, useState, type ReactNode } from "react";
import { LocationFilter } from "@/components/location-filter";
import { RiskBadge, riskLabel } from "@/components/risk-badge";
import { RiskRegister } from "@/components/risk-register";
import { SummaryCards } from "@/components/summary-cards";
import { formatScore } from "@/lib/format";
import type { AreaAssessment, DashboardData } from "@/types";

// Browser only: Leaflet needs `window`, which the build does not have.
const RiskMap = dynamic(
  () => import("@/components/risk-map").then((module) => module.RiskMap),
  {
    ssr: false,
    loading: () => (
      <p className="mt-1 text-sm text-stone-600">Loading the map…</p>
    ),
  },
);

/**
 * Keeps a map failure inside the map panel. Without it, the error page would
 * replace the whole dashboard. React logs the detail to the console.
 */
class MapBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <p role="alert" className="mt-1 text-sm text-stone-800">
        The map could not be loaded. You can still choose a district from the
        District menu or the risk register. Reload the page to try the map
        again.
      </p>
    );
  }
}

type PlaceholderProps = {
  id: string;
  title: string;
};

// Labelled stand-in for a panel that a later ticket builds.
function Placeholder({ id, title }: PlaceholderProps) {
  const headingId = `${id}-heading`;
  return (
    <section
      aria-labelledby={headingId}
      className="rounded-lg border border-dashed border-stone-300 bg-white p-6"
    >
      <h2 id={headingId} className="font-semibold text-forest-800">
        {title}
      </h2>
      <p className="mt-1 text-sm text-stone-600">
        {title}: coming soon. This panel is not built yet.
      </p>
    </section>
  );
}

// Short version of the panel. T8 replaces it with the full one.
function SelectedArea({ area }: { area: AreaAssessment | undefined }) {
  return (
    <section
      aria-labelledby="selected-area-heading"
      className="rounded-lg border border-stone-200 bg-white p-6"
    >
      <h2
        id="selected-area-heading"
        className="font-semibold text-forest-800"
      >
        Selected area
      </h2>
      {/* Read out in full, by screen readers, when the selection changes. */}
      <div aria-live="polite" aria-atomic="true" className="mt-2">
        {area ? (
          <>
            <p className="text-xl font-bold">{area.location.displayName}</p>
            <p className="text-sm text-stone-600">{area.location.state}</p>
            <p className="mt-4 text-sm font-semibold text-stone-600">
              Demonstration risk index
            </p>
            <p className="mt-1 flex items-center gap-3">
              {area.risk.status === "assessed" && (
                <span className="text-3xl font-bold">
                  {formatScore(area.risk.score)}
                </span>
              )}
              <RiskBadge label={riskLabel(area.risk)} />
            </p>
            <p className="mt-1 text-sm text-stone-600">
              {area.risk.status === "assessed"
                ? "Out of 100. Not a probability or a forecast."
                : "No score, because some information is missing or invalid."}
            </p>
          </>
        ) : (
          <p className="text-sm text-stone-600">
            Choose a district to see its result.
          </p>
        )}
      </div>
    </section>
  );
}

type DashboardProps = Pick<
  DashboardData,
  "areas" | "disease" | "assessmentPeriod"
>;

export function Dashboard({
  areas,
  disease,
  assessmentPeriod,
}: DashboardProps) {
  // The one shared selection. Every panel reads it or sets it.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedArea = areas.find(({ location }) => location.id === selectedId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900 sm:text-3xl">
            Durian Biosecurity Dashboard
          </h1>
          <p className="mt-1 text-stone-600">
            <em>Phytophthora</em> spp. demonstration risk index, selected
            districts
          </p>
        </div>
        <LocationFilter
          areas={areas}
          selectedId={selectedId}
          onSelect={setSelectedId}
        />
      </div>

      <SummaryCards
        areas={areas}
        disease={disease}
        assessmentPeriod={assessmentPeriod}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <section
          aria-labelledby="map-heading"
          className="min-w-0 rounded-lg border border-stone-200 bg-white p-6 lg:col-span-2"
        >
          <h2 id="map-heading" className="font-semibold text-forest-800">
            Risk map
          </h2>
          <MapBoundary>
            <RiskMap
              areas={areas}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />
          </MapBoundary>
        </section>
        <SelectedArea area={selectedArea} />
      </div>

      <Placeholder id="climate-trends" title="Climate trends" />
      <RiskRegister
        areas={areas}
        disease={disease}
        assessmentPeriod={assessmentPeriod}
        selectedId={selectedId}
        onSelect={setSelectedId}
      />
      <Placeholder id="methodology" title="Methodology and sources" />
    </div>
  );
}
