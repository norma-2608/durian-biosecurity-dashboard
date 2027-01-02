"use client"; // The dashboard's only client boundary (ARCHITECTURE §4.2).

import dynamic from "next/dynamic";
import { Component, useState, type MouseEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { DetailDialog } from "@/components/detail-dialog";
import { DistrictRecords } from "@/components/district-records";
import { LocationFilter } from "@/components/location-filter";
import { MethodologyPanel } from "@/components/methodology-panel";
import { RiskRegister } from "@/components/risk-register";
import {
  DETAIL_BUTTON,
  RatingDetail,
  SELECTED_AREA_ID,
  SelectedAreaPanel,
  type DistrictDetail,
} from "@/components/selected-area-panel";
import { SummaryCards } from "@/components/summary-cards";
import type {
  ClimateClass,
  DashboardData,
  DatasetMeta,
  FactorKey,
} from "@/types";

// Browser only: Leaflet needs `window`, which the build does not have.
const RiskMap = dynamic(
  () => import("@/components/risk-map").then((module) => module.RiskMap),
  {
    ssr: false,
    // The map's own height (see risk-map.tsx) plus roughly that of the text
    // around it, so the page below hardly moves when the map appears.
    loading: () => (
      <p className="mt-1 min-h-[calc(min(25rem,75svh)+11.5rem)] text-sm text-stone-600 sm:min-h-[calc(min(34rem,75svh)+7rem)] lg:min-h-[calc(min(25rem,75svh)+7rem)]">
        Loading the map…
      </p>
    ),
  },
);

// Browser only, and fetched when its pop-up is opened: Recharts is large.
const ClimateCharts = dynamic(
  () =>
    import("@/components/climate-chart").then((module) => module.ClimateCharts),
  {
    ssr: false,
    loading: () => (
      <p className="mt-1 text-sm text-stone-600">Loading the charts…</p>
    ),
  },
);

/**
 * Keeps a failure inside its own panel. Without it, the error page would
 * replace the whole dashboard. React logs the detail to the console.
 */
class PanelBoundary extends Component<
  { message: string; children: ReactNode },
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
        {this.props.message}
      </p>
    );
  }
}

/** The pop-ups. One value, so only one can be open at a time. */
type OpenDetail = DistrictDetail | "register" | "method";

type DashboardProps = Pick<
  DashboardData,
  "areas" | "disease" | "assessmentPeriod" | "climate" | "metadata" | "report"
> & {
  factorMeta: DatasetMeta;
  climateMeta: DatasetMeta;
  diseaseMeta: DatasetMeta;
  farmMeta: DatasetMeta;
  factorLabels: Record<FactorKey, string>;
  climateMeanings: Record<ClimateClass, string>;
};

export function Dashboard({
  areas,
  disease,
  assessmentPeriod,
  climate,
  metadata,
  report,
  factorMeta,
  climateMeta,
  diseaseMeta,
  farmMeta,
  factorLabels,
  climateMeanings,
}: DashboardProps) {
  // The one shared selection. Every panel reads it or sets it.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [openDetail, setOpenDetail] = useState<OpenDetail | null>(null);
  const selectedArea = areas.find(({ location }) => location.id === selectedId);

  const open = (detail: OpenDetail, { currentTarget }: MouseEvent<HTMLElement>) => {
    // Safari does not focus a clicked button. Without this, focus would have
    // nowhere to return to when the pop-up closes.
    currentTarget.focus();
    setOpenDetail(detail);
  };

  const close = () => setOpenDetail(null);

  const chooseFromRegister = (id: string) => {
    // The page behind a pop-up cannot take focus, so the pop-up must be gone
    // before focus moves to the result.
    flushSync(() => {
      setSelectedId(id);
      close();
    });
    // Scrolled separately: on a short screen, focus alone can leave the
    // district's name above the top edge.
    const result = document.getElementById(SELECTED_AREA_ID);
    result?.focus({ preventScroll: true });
    result?.scrollIntoView({ block: "start" });
  };

  // Pop-ups about a district name it: "Climate charts: Raub, Pahang".
  const districtName =
    selectedArea &&
    `${selectedArea.location.displayName}, ${selectedArea.location.state}`;

  return (
    <div className="space-y-6 lg:space-y-4">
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
        <div className="w-full sm:w-72">
          <LocationFilter
            areas={areas}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
          {/* On narrow screens the result is far below the menu. */}
          {selectedArea && (
            <a
              href={`#${SELECTED_AREA_ID}`}
              className="mt-2 inline-block py-1 text-sm font-semibold text-forest-800 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-800 lg:hidden"
            >
              See the result for {selectedArea.location.displayName}
            </a>
          )}
        </div>
      </div>

      <SummaryCards
        areas={areas}
        disease={disease}
        assessmentPeriod={assessmentPeriod}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <section
          aria-labelledby="map-heading"
          className="relative min-w-0 rounded-lg border border-stone-200 bg-white p-4 sm:p-6 lg:col-span-2 lg:p-5"
        >
          <h2 id="map-heading" className="font-semibold text-forest-800">
            Risk map
          </h2>
          {/* Saves keyboard users a Tab stop for each of the markers. */}
          <a
            href={`#${SELECTED_AREA_ID}`}
            className="sr-only focus:not-sr-only focus:absolute focus:right-4 focus:top-3 focus:z-10 focus:rounded-md focus:bg-white focus:px-3 focus:py-1 focus:text-sm focus:font-semibold focus:text-forest-800 focus:outline-2 focus:outline-offset-2 focus:outline-forest-800"
          >
            Skip the map
          </a>
          <PanelBoundary message="The map could not be loaded. You can still choose a district from the District menu or the risk register. Reload the page to try the map again.">
            <RiskMap
              areas={areas}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />
          </PanelBoundary>
        </section>
        <SelectedAreaPanel
          area={selectedArea}
          assessmentPeriod={assessmentPeriod}
          factorLabels={factorLabels}
          onOpen={open}
        />
      </div>

      <div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={(event) => open("register", event)}
            className={DETAIL_BUTTON}
          >
            Open risk register ({areas.length} districts)
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={(event) => open("method", event)}
            className={DETAIL_BUTTON}
          >
            Method and data sources
          </button>
        </div>
        <p className="mt-3 text-sm text-stone-800">
          Demonstration risk index: not a forecast or an official DOA
          classification.
          {/* Never credit a real provider with simulated figures. */}
          {!climateMeta.simulated && (
            <>
              {" "}
              Climate data:{" "}
              <a
                href="https://open-meteo.com/"
                className="underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-800"
              >
                Open-Meteo.com
              </a>
            </>
          )}
        </p>
      </div>

      {selectedArea && openDetail === "factors" && (
        <DetailDialog
          title={`Why this rating: ${districtName}`}
          size="narrow"
          onClose={close}
        >
          <RatingDetail
            area={selectedArea}
            assessmentPeriod={assessmentPeriod}
            factorLabels={factorLabels}
            climateMeanings={climateMeanings}
            factorMeta={factorMeta}
            climateMeta={climateMeta}
          />
        </DetailDialog>
      )}
      {selectedArea && openDetail === "climate" && (
        <DetailDialog title={`Climate charts: ${districtName}`} onClose={close}>
          <PanelBoundary message="The climate charts could not be loaded. The rest of the dashboard still works. Reload the page to try the charts again.">
            <ClimateCharts
              area={selectedArea}
              climate={climate}
              climateMeta={climateMeta}
            />
          </PanelBoundary>
        </DetailDialog>
      )}
      {selectedArea && openDetail === "records" && (
        <DetailDialog
          title={`Disease and farm records: ${districtName}`}
          onClose={close}
        >
          <DistrictRecords
            area={selectedArea}
            disease={disease}
            diseaseMeta={diseaseMeta}
            farmMeta={farmMeta}
          />
        </DetailDialog>
      )}
      {openDetail === "register" && (
        <DetailDialog title="Risk register" onClose={close}>
          <RiskRegister
            areas={areas}
            disease={disease}
            assessmentPeriod={assessmentPeriod}
            factorMeta={factorMeta}
            climateMeta={climateMeta}
            selectedId={selectedId}
            onSelect={chooseFromRegister}
          />
        </DetailDialog>
      )}
      {openDetail === "method" && (
        <DetailDialog title="Method and data sources" onClose={close}>
          <MethodologyPanel
            areas={areas}
            assessmentPeriod={assessmentPeriod}
            metadata={metadata}
            report={report}
          />
        </DetailDialog>
      )}
    </div>
  );
}
