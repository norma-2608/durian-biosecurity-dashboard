// Leaflet needs `window`, so <Dashboard> loads this file in the browser only
// (ARCHITECTURE §4.3). Never import it directly.
import "leaflet/dist/leaflet.css";

import { divIcon, latLngBounds, type Marker as LeafletMarker } from "leaflet";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AttributionControl,
  MapContainer,
  Marker,
  TileLayer,
  Tooltip,
  useMap,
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

type DistrictMarkerProps = {
  area: AreaAssessment;
  selected: boolean;
  onSelect: (id: string) => void;
};

function DistrictMarker({ area, selected, onSelect }: DistrictMarkerProps) {
  const { location, risk } = area;
  const label = riskLabel(risk);
  const markerRef = useRef<LeafletMarker>(null);

  const icon = useMemo(
    () =>
      divIcon({
        html: markerContent(location.displayName, label),
        iconSize: [MARKER_SIZE, MARKER_SIZE],
        className:
          "group rounded-full focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-forest-800",
      }),
    [location.displayName, label],
  );

  // Marks the existing element. A new icon would lose the keyboard focus.
  useEffect(() => {
    const element = markerRef.current?.getElement();
    if (selected) element?.setAttribute("aria-current", "true");
    else element?.removeAttribute("aria-current");
  }, [selected, icon]);

  return (
    <Marker
      ref={markerRef}
      position={[location.lat, location.lon]}
      icon={icon}
      riseOnHover
      riseOffset={HOVER_STACKING}
      zIndexOffset={selected ? SELECTED_STACKING : STACKING[label]}
      eventHandlers={{
        click: () => onSelect(location.id),
        // Leaflet gives markers the button role but not its keys.
        keydown: ({ originalEvent }) => {
          if (originalEvent.key !== "Enter" && originalEvent.key !== " ") return;
          originalEvent.preventDefault(); // Space would scroll the page.
          onSelect(location.id);
        },
      }}
    >
      <Tooltip direction="top" offset={[0, -MARKER_SIZE / 2]}>
        <span className="block text-sm font-bold">{location.displayName}</span>
        <span className="block text-sm">
          {risk.status === "assessed"
            ? `Demonstration risk index ${formatScore(risk.score)} (${label})`
            : `No score (${label})`}
        </span>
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
    if (!selectedArea) return;
    const { lat, lon } = selectedArea.location;
    // Does nothing when the marker is already in view.
    map.panInside([lat, lon], { padding: [40, 40], animate });
  }, [map, selectedArea, animate]);

  return null;
}

/** OpenStreetMap background. Reports whether a round of tiles all failed. */
function BackgroundMap({ onResult }: { onResult: (failed: boolean) => void }) {
  const round = useRef({ loaded: 0, failed: 0 });
  return (
    <TileLayer
      // The address and the credit are set by OpenStreetMap's tile usage policy.
      url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      maxZoom={19}
      eventHandlers={{
        loading: () => {
          round.current = { loaded: 0, failed: 0 };
        },
        tileload: () => {
          round.current.loaded += 1;
        },
        tileerror: () => {
          round.current.failed += 1;
        },
        // Fires when every tile in view has either loaded or failed.
        load: () => {
          const { loaded, failed } = round.current;
          if (loaded + failed > 0) onResult(loaded === 0);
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
  const [backgroundFailed, setBackgroundFailed] = useState(false);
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
        {backgroundFailed &&
          "The background map could not be loaded. The markers and the rest of the dashboard still work."}
      </p>
      {/* `isolate` keeps Leaflet's layers below the rest of the page. */}
      <MapContainer
        bounds={bounds}
        boundsOptions={{ padding: [24, 24] }}
        className="isolate mt-2 h-96 rounded-md border border-stone-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-800 sm:h-[34rem]"
        // Half steps let a phone start closer in, so fewer markers overlap.
        zoomSnap={0.5}
        // The page must still scroll when the pointer is over the map.
        scrollWheelZoom={false}
        attributionControl={false}
        zoomAnimation={animate}
        fadeAnimation={animate}
        markerZoomAnimation={animate}
      >
        <AttributionControl prefix='<a href="https://leafletjs.com">Leaflet</a>' />
        <BackgroundMap onResult={setBackgroundFailed} />
        {ordered.map((area) => (
          <DistrictMarker
            key={area.location.id}
            area={area}
            selected={area.location.id === selectedId}
            onSelect={onSelect}
          />
        ))}
        <MapBehaviour
          selectedArea={areas.find(({ location }) => location.id === selectedId)}
          animate={animate}
        />
      </MapContainer>
    </>
  );
}
