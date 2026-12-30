import type { AreaAssessment } from "@/types";

type LocationFilterProps = {
  areas: AreaAssessment[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
};

/** A native select, grouped by state, so it works with any keyboard or phone. */
export function LocationFilter({
  areas,
  selectedId,
  onSelect,
}: LocationFilterProps) {
  const locations = areas
    .map(({ location }) => location)
    .sort((a, b) => a.displayName.localeCompare(b.displayName, "en"));
  const states = [...new Set(locations.map(({ state }) => state))].sort();

  return (
    <div className="w-full sm:w-72">
      <label
        htmlFor="location-filter"
        className="block text-sm font-semibold text-stone-800"
      >
        District
      </label>
      <select
        id="location-filter"
        value={selectedId ?? ""}
        onChange={(event) => onSelect(event.target.value || null)}
        className="mt-1 w-full rounded-md border border-stone-500 bg-white px-3 py-2 text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-800"
      >
        <option value="">Choose a district</option>
        {states.map((state) => (
          <optgroup key={state} label={state}>
            {locations
              .filter((location) => location.state === state)
              .map(({ id, displayName }) => (
                <option key={id} value={id}>
                  {displayName}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}
