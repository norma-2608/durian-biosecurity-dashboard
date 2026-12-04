import { DemoDataBanner } from "@/components/demo-data-banner";
import { SiteHeader } from "@/components/site-header";

type PlaceholderProps = {
  id: string;
  title: string;
  className?: string;
};

// Labelled stand-in for a panel that a later ticket builds.
function Placeholder({ id, title, className = "" }: PlaceholderProps) {
  const headingId = `${id}-heading`;
  return (
    <section
      aria-labelledby={headingId}
      className={`rounded-lg border border-dashed border-stone-300 bg-white p-6 ${className}`}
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

export default function DashboardPage() {
  return (
    <>
      {/* Lets keyboard users jump past the header and banner. */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:font-semibold focus:text-forest-800 focus:outline-2 focus:outline-offset-2 focus:outline-forest-800"
      >
        Skip to content
      </a>
      <SiteHeader active="dashboard" />
      <DemoDataBanner />

      <main id="main-content" tabIndex={-1} className="mx-auto max-w-7xl focus:outline-none space-y-6 px-4 py-6 sm:px-6">
        <div>
          <h1 className="text-2xl font-bold text-stone-900 sm:text-3xl">
            Durian Biosecurity Dashboard
          </h1>
          <p className="mt-1 text-stone-600">
            <em>Phytophthora</em> spp. climate-adjusted risk, pilot areas
          </p>
        </div>

        <Placeholder id="summary" title="Summary" />

        <div className="grid gap-6 lg:grid-cols-3">
          <Placeholder id="map" title="Risk map" className="lg:col-span-2" />
          <Placeholder id="selected-area" title="Selected area" />
        </div>

        <Placeholder id="climate-trends" title="Climate trends" />
        <Placeholder id="risk-register" title="Risk register" />
        <Placeholder id="methodology" title="Methodology and sources" />
      </main>
    </>
  );
}
