// Always shown in T1. T5 shows it only when a dataset is marked simulated.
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
          The data on this dashboard is simulated for demonstration. It is not
          official information from the Department of Agriculture (DOA)
          Malaysia or MET Malaysia.
        </p>
      </div>
    </aside>
  );
}
