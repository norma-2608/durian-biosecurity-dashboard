import { Dashboard } from "@/components/dashboard";
import { DemoDataBanner } from "@/components/demo-data-banner";
import { SiteHeader } from "@/components/site-header";
import { loadDashboardData } from "@/lib/load-data";
import { CLIMATE_CLASS_CONFIG, RISK_CONFIG } from "@/lib/risk-config";
import {
  FACTOR_KEYS,
  type DatasetId,
  type DatasetMeta,
  type FactorKey,
} from "@/types";

// Components may not import risk-config.ts, so its wording goes to them as props.
const factorLabels = Object.fromEntries(
  FACTOR_KEYS.map((key) => [key, RISK_CONFIG.factors[key].label]),
) as Record<FactorKey, string>;

// Runs at build time. A fatal data problem throws here and fails the build.
export default function DashboardPage() {
  const { areas, disease, assessmentPeriod, climate, metadata, report } =
    loadDashboardData();
  const metaOf = (id: DatasetId): DatasetMeta => {
    const meta = metadata.find(({ datasetId }) => datasetId === id);
    if (!meta) throw new Error(`The ${id} dataset has no metadata`);
    return meta;
  };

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
      {metadata.some(({ simulated }) => simulated) && <DemoDataBanner />}

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-7xl px-4 py-6 focus:outline-none sm:px-6"
      >
        <Dashboard
          areas={areas}
          disease={disease}
          assessmentPeriod={assessmentPeriod}
          climate={climate}
          metadata={metadata}
          report={report}
          factorMeta={metaOf("risk-factors")}
          climateMeta={metaOf("climate")}
          diseaseMeta={metaOf("disease")}
          farmMeta={metaOf("farms")}
          factorLabels={factorLabels}
          climateMeanings={CLIMATE_CLASS_CONFIG.meanings}
        />
      </main>
    </>
  );
}
