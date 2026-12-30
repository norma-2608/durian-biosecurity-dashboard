// The page shows this only when at least one dataset is marked simulated.
// The wording matches the `simulated` flags, which tests/data-validation.test.ts
// pins; change both together.
// Blue "information" styling keeps amber free for the Moderate risk colour.
export function DemoDataBanner() {
  return (
    <aside
      aria-label="Demonstration data notice"
      className="border-b-2 border-sky-300 bg-sky-50 text-sky-950"
    >
      <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
        <p className="font-semibold">Capstone MVP — Demonstration Data</p>
        <p className="text-sm">
          The risk, disease and farm data on this dashboard are simulated.
          Climate figures are public model estimates (ERA5). None of this is
          official information from the Department of Agriculture (DOA)
          Malaysia or MET Malaysia.
        </p>
      </div>
    </aside>
  );
}
