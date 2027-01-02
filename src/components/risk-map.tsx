// Leaflet needs `window`, so <Dashboard> loads this file in the browser only
// (ARCHITECTURE §4.3). Never import it directly.
import "leaflet/dist/leaflet.css";

import {
  divIcon,
  latLngBounds,
  type Map as LeafletMap,
  type Marker as LeafletMarker,
} from "leaflet";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AttributionControl,
  MapContainer,
  Marker,
  TileLayer,
  Tooltip,
  useMap,
  ZoomControl,
} from "react-leaflet";
import {
  RISK_COLOURS,
  RiskBadge,
  riskLabel,
  type RiskLabel,
} from "@/components/risk-badge";
import { formatScore } from "@/lib/format";
import type { AreaAssessment } from "@/types";

// The text on each marker, so colour is never the only signal.
const LETTERS: Record<RiskLabel, string> = {
  High: "H",
  Moderate: "M",
  Low: "L",
  Unassessed: "U",
};
const LABELS: RiskLabel[] = ["High", "Moderate", "Low", "Unassessed"];

// Where markers overlap, the ones that need attention go on top. The steps are
// large because Leaflet also adds the marker's position on the map, in pixels.
const STACKING: Record<RiskLabel, number> = {
  High: 30_000,
  Unassessed: 20_000,
  Moderate: 10_000,
  Low: 0,
};
const SELECTED_STACKING = 40_000;
const HOVER_STACKING = 100_000;

const MARKER_SIZE = 28;
const DOT =
  "flex size-7 items-center justify-center rounded-full border-2 border-white text-sm font-bold";

/** The marker's content. Built as elements, so names are never read as HTML. */
function markerContent(name: string, label: RiskLabel): HTMLElement {
  const content = document.createElement("div");
  const dot = document.createElement("span");
  dot.className = `${DOT} ${RISK_COLOURS[label]} shadow-md group-aria-[current=true]:ring-4 group-aria-[current=true]:ring-stone-900`;
  dot.setAttribute("aria-hidden", "true");
  dot.textContent = LETTERS[label];
  const accessibleName = document.createElement("span");
  accessibleName.className = "sr-only";
  accessibleName.textContent = `${name}: ${label}`;
  content.append(dot, accessibleName);
  return content;
}

/** Moves the map only when the district's marker is not already in view. */
function bringIntoView(
  map: LeafletMap,
  { location }: AreaAssessment,
  animate: boolean,
) {
  map.panInside([location.lat, location.lon], {
    paddingTopLeft: [72, 40], // Clear of the zoom buttons on the left.
    paddingBottomRight: [40, 40],
    animate,
  });
}

type DistrictMarkerProps = {
  area: AreaAssessment;
  selected: boolean;
  animate: boolean;
  onSelect: (id: string) => void;
};

function DistrictMarker({
  area,
  selected,
  animate,
  onSelect,
}: DistrictMarkerProps) {
  const map = useMap();
  const { location, risk } = area;
  const label = riskLabel(risk);
  const markerRef = useRef<LeafletMarker>(null);

  const icon = useMemo(
    () =>
      divIcon({
        html: markerContent(location.displayName, label),
        iconSize: [MARKER_SIZE, MARKER_SIZE],
        // The z-index puts a marker focused by keyboard above its neighbours.
        className:
          "group rounded-full focus-visible:z-[100000]! focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-forest-800",
      }),
    [location.displayName, label],
  );

  // Marks the existing element. A new icon would lose the keyboard focus.
  useEffect(() => {
    const element = markerRef.current?.getElement();
    if (selected) element?.setAttribute("aria-current", "true");
    else element?.removeAttribute("aria-current");
  }, [selected, icon]);

  // Leaflet's own version also pans on mouse focus, which can move the marker
  // away before the click is finished. This one is for the keyboard only.
  useEffect(() => {
    const element = markerRef.current?.getElement();
    const onFocus = () => {
      if (element?.matches(":focus-visible")) bringIntoView(map, area, animate);
    };
    element?.addEventListener("focus", onFocus);
    return () => element?.removeEventListener("focus", onFocus);
  }, [map, area, animate, icon]);

  return (
    <Marker
      ref={markerRef}
      position={[location.lat, location.lon]}
      icon={icon}
      autoPanOnFocus={false}
      riseOnHover
      riseOffset={HOVER_STACKING}
      zIndexOffset={selected ? SELECTED_STACKING : STACKING[label]}
      eventHandlers={{
        click: () => onSelect(location.id),
        // Leaflet gives markers the button role but not its keys.
        keydown: ({ originalEvent }) => {
          if (originalEvent.key === "Escape") markerRef.current?.closeTooltip();
          if (originalEvent.key !== "Enter" && originalEvent.key !== " ") return;
          originalEvent.preventDefault(); // Space would scroll the page.
          onSelect(location.id);
        },
      }}
    >
      {/* Hidden on phones, where it would not fit. The Selected area panel,
          just below the map there, shows the same result. */}
      <Tooltip
        direction="top"
        offset={[0, -MARKER_SIZE / 2]}
        className="hidden sm:block"
      >
        <div className="w-44 text-sm whitespace-normal">
          <span className="block font-bold">{location.displayName}</span>
          <span className="block">
            {risk.status === "assessed"
              ? `Demonstration risk index ${formatScore(risk.score)} (${label})`
              : `No score (${label})`}
          </span>
        </div>
      </Tooltip>
    </Marker>
  );
}

/** Names the map for screen readers and keeps the selected marker in view. */
function MapBehaviour({
  selectedArea,
  animate,
}: {
  selectedArea: AreaAssessment | undefined;
  animate: boolean;
}) {
  const map = useMap();

  useEffect(() => {
    const container = map.getContainer();
    container.setAttribute("role", "region");
    container.setAttribute("aria-label", "Map of districts");
  }, [map]);

  useEffect(() => {
    if (selectedArea) bringIntoView(map, selectedArea, animate);
  }, [map, selectedArea, animate]);

  return null;
}

/** OpenStreetMap background. Reports whether any part in view is missing. */
function BackgroundMap({ onGaps }: { onGaps: (gaps: boolean) => void }) {
  // Leaflet does not retry a failed tile, so it stays blank until it is removed.
  const failedTiles = useRef(new Set<HTMLElement>());
  return (
    <TileLayer
      // The address and the credit are set by OpenStreetMap's tile usage policy.
      url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      maxZoom={19}
      eventHandlers={{
        tileerror: ({ tile }) => {
          failedTiles.current.add(tile);
          onGaps(true);
        },
        tileunload: ({ tile }) => {
          failedTiles.current.delete(tile);
          onGaps(failedTiles.current.size > 0);
        },
      }}
    />
  );
}

type RiskMapProps = {
  areas: AreaAssessment[];
  selectedId: string | null;
  onSelect: (id: string) => void;
};

/** One marker per district, at its reference town. Shows engine output only. */
export function RiskMap({ areas, selectedId, onSelect }: RiskMapProps) {
  const [backgroundGaps, setBackgroundGaps] = useState(false);
  const [animate] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  // North to south, so the Tab key moves down the map.
  const ordered = useMemo(
    () => [...areas].sort((a, b) => b.location.lat - a.location.lat),
    [areas],
  );
  const bounds = useMemo(
    () => latLngBounds(areas.map(({ location: l }) => [l.lat, l.lon])),
    [areas],
  );

  return (
    <>
      <p className="mt-1 text-sm text-stone-600">
        Choose a marker to select its district. Each marker sits at the
        district&apos;s reference town, not at a farm. Zoom in where markers
        overlap.
      </p>
      <ul
        aria-label="Map key: demonstration risk index"
        className="mt-3 flex flex-wrap gap-x-5 gap-y-2"
      >
        {LABELS.map((label) => (
          <li key={label} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`${DOT} ${RISK_COLOURS[label]}`}>
              {LETTERS[label]}
            </span>
            <RiskBadge label={label} />
          </li>
        ))}
      </ul>
      <p role="status" className="mt-2 text-sm font-semibold text-stone-800">
        {backgroundGaps &&
          "Some or all of the background map could not be loaded. The markers and the rest of the dashboard still work."}
      </p>
      {/* `isolate` keeps Leaflet's layers below the rest of the page. The margin
          keeps the zoom buttons above the map credit on narrow phones. */}
      <MapContainer
        bounds={bounds}
        // Room for the northernmost tooltip and, at the bottom, the map credit.
        boundsOptions={{ paddingTopLeft: [24, 60], paddingBottomRight: [24, 28] }}
        // Never as tall as the screen: a finger on the map moves the map, so a
        // phone on its side needs some page left to scroll by.
        className="isolate mt-2 h-[25rem] max-h-[75svh] rounded-md border border-stone-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-800 sm:h-[34rem] lg:h-[28rem] [&_.leaflet-control-zoom]:mb-7! [&_a]:focus-visible:outline-2 [&_a]:focus-visible:outline-forest-800"
        // Half steps let a phone start closer in, so fewer markers overlap.
        zoomSnap={0.5}
        // The page must still scroll when the pointer is over the map.
        scrollWheelZoom={false}
        attributionControl={false}
        zoomControl={false}
        zoomAnimation={animate}
        fadeAnimation={animate}
        markerZoomAnimation={animate}
      >
        <AttributionControl prefix='<a href="https://leafletjs.com">Leaflet</a>' />
        <BackgroundMap onGaps={setBackgroundGaps} />
        {ordered.map((area) => (
          <DistrictMarker
            key={area.location.id}
            area={area}
            selected={area.location.id === selectedId}
            animate={animate}
            onSelect={onSelect}
          />
        ))}
        {/* Bottom left: clear of the markers, and after them in Tab order. */}
        <ZoomControl position="bottomleft" />
        <MapBehaviour
          selectedArea={areas.find(({ location }) => location.id === selectedId)}
          animate={animate}
        />
      </MapContainer>
      <p className="mt-2 text-xs text-stone-600">
        District points:{" "}
        <a
          href="https://www.geonames.org/"
          className="underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-800"
        >
          GeoNames
        </a>{" "}
        (CC BY 4.0), Wikipedia (CC BY-SA 4.0) and other public web sources.
      </p>
    </>
  );
}
