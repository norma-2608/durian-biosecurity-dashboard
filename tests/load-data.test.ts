import { describe, expect, it } from "vitest";
import climate from "@/data/climate.json";
import disease from "@/data/disease.json";
import farms from "@/data/farms.json";
import locations from "@/data/locations.json";
import riskFactors from "@/data/risk-factors.json";
import { buildDashboardData, loadDashboardData } from "@/lib/load-data";
import { assessRisk } from "@/lib/risk-engine";

/** A fresh copy of the real files that a test can change. */
const raw = () =>
  structuredClone({ locations, climate, disease, farms, riskFactors });

const area = (data: ReturnType<typeof loadDashboardData>, id: string) =>
  data.areas.find(({ location }) => location.id === id);

describe("loadDashboardData", () => {
  const data = loadDashboardData();

  it("assesses every location once, in the order of the file", () => {
    expect(data.areas.map(({ location }) => location.id)).toEqual(
      locations.records.map(({ id }) => id),
    );
  });

  it("uses the risk engine's own result for each area", () => {
    for (const { location, risk } of data.areas) {
      const factors = riskFactors.records.find(
        (r) => r.locationId === location.id,
      );
      expect(risk).toEqual(assessRisk(factors!));
    }
  });

  it("keeps the risk index and the climate class apart", () => {
    expect(area(data, "KDH-BANDARBAHARU")).toMatchObject({
      risk: { classification: "Moderate" },
      climateClass: "High",
    });
    // No score, but the rainfall is known.
    expect(area(data, "KDH-PADANGTERAP")).toMatchObject({
      risk: { status: "unassessed", fields: ["farmVulnerability"] },
      climateClass: "Moderate",
    });
  });

  it("gives the disease, period, metadata and validation report", () => {
    expect(data.disease).toBe("Phytophthora spp.");
    expect(data.assessmentPeriod).toBe("2026-11");
    expect(data.metadata.map(({ datasetId }) => datasetId)).toEqual([
      "locations",
      "climate",
      "disease",
      "farms",
      "risk-factors",
    ]);
    expect(data.report.flatMap(({ rejected }) => rejected)).toHaveLength(1);
  });
});

describe("loadDashboardData: disease and farm records", () => {
  const data = loadDashboardData();
  const DATES = ["2026-01-15", "2026-06-15", "2026-11-15"];

  it("gives every district the same dates, in order, and its own rows", () => {
    for (const { location, records } of data.areas) {
      expect(records.observations.map((o) => o.observationDate)).toEqual(DATES);
      for (const { observationDate, record } of records.observations) {
        if (record) {
          expect(record).toMatchObject({
            locationId: location.id,
            observationDate,
          });
        }
      }
      expect(records.farm).toEqual(
        farms.records.find((r) => r.locationId === location.id),
      );
    }
  });

  it("shows a rejected row as no record, and only that one", () => {
    const empty = data.areas.flatMap(({ location, records }) =>
      records.observations
        .filter(({ record }) => record === null)
        .map(({ observationDate }) => [location.id, observationDate]),
    );
    expect(empty).toEqual([["PRK-HULUPERAK", "2026-06-15"]]);
  });

  it("keeps missing values as null", () => {
    expect(
      area(data, "JHR-SEGAMAT")?.records.observations[1].record,
    ).toMatchObject({ incidencePct: null, severity: null });
    expect(area(data, "KDH-PADANGTERAP")?.records.farm).toMatchObject({
      drainage: "moderate",
      vulnerability: null,
    });
  });

  it("never lets the records change the index or the climate class", () => {
    const files = raw();
    files.disease.records = files.disease.records.slice(0, 1);
    files.farms.records = [];
    const results = ({ areas }: typeof data) =>
      areas.map(({ risk, climateClass }) => ({ risk, climateClass }));
    expect(results(buildDashboardData(files))).toEqual(results(data));
  });
});

describe("buildDashboardData: missing records", () => {
  it("keeps a date whose rows were all rejected, but not an impossible date", () => {
    const files = raw();
    for (const row of files.disease.records) {
      if (row.observationDate === "2026-06-15") row.incidencePct = 112;
      if (row.observationDate === "2026-11-15") {
        row.observationDate = "2026-02-30";
      }
    }
    for (const { records } of buildDashboardData(files).areas) {
      expect(records.observations).toMatchObject([
        {
          observationDate: "2026-01-15",
          record: { disease: "Phytophthora spp." },
        },
        { observationDate: "2026-06-15", record: null },
      ]);
    }
  });

  it("puts dates in order and keeps a district without any rows", () => {
    const files = raw();
    files.disease.records = files.disease.records
      .filter((r) => r.locationId !== "SGR-PETALING")
      .reverse();
    files.farms.records = files.farms.records.filter(
      (r) => r.locationId !== "SGR-PETALING",
    );
    expect(area(buildDashboardData(files), "SGR-PETALING")?.records).toEqual({
      observations: ["2026-01-15", "2026-06-15", "2026-11-15"].map(
        (observationDate) => ({ observationDate, record: null }),
      ),
      farm: null,
    });
  });

  it("shows an area without factors as Unassessed instead of leaving it out", () => {
    const files = raw();
    files.riskFactors.records = files.riskFactors.records.filter(
      (r) => r.locationId !== "SGR-PETALING",
    );
    const data = buildDashboardData(files);
    expect(data.areas).toHaveLength(locations.records.length);
    expect(area(data, "SGR-PETALING")?.risk).toMatchObject({
      status: "unassessed",
      reason: "missing",
    });
  });

  it("does not use factors from another period", () => {
    const files = raw();
    files.riskFactors.records[1].assessmentPeriod = "2026-10";
    expect(area(buildDashboardData(files), "SGR-PETALING")?.risk.status).toBe(
      "unassessed",
    );
  });

  it("gives an Unassessed climate class when the month is missing", () => {
    const files = raw();
    files.climate.records = files.climate.records.filter(
      (r) => !(r.locationId === "PHG-RAUB" && r.month === "2026-11"),
    );
    expect(area(buildDashboardData(files), "PHG-RAUB")?.climateClass).toBe(
      "Unassessed",
    );
  });
});

describe("buildDashboardData: problems that must fail the build", () => {
  it("throws for an unknown location", () => {
    const files = raw();
    files.farms.records[0].locationId = "ZZZ";
    expect(() => buildDashboardData(files)).toThrow(/locationId "ZZZ"/);
  });

  it("throws for two sets of factors for one area", () => {
    const files = raw();
    files.riskFactors.records.push({ ...files.riskFactors.records[0] });
    expect(() => buildDashboardData(files)).toThrow(
      /2 risk-factors records for KTN-KOTABHARU/,
    );
  });

  it.each(["2026-11", "2026-04"])(
    "throws for two climate rows for one district in %s",
    (month) => {
      const files = raw();
      const row = files.climate.records.find((r) => r.month === month)!;
      files.climate.records.push({ ...row });
      expect(() => buildDashboardData(files)).toThrow(
        `2 climate records for KTN-KOTABHARU in ${month}`,
      );
    },
  );

  it("throws for two disease rows for one district and date", () => {
    const files = raw();
    files.disease.records.push({ ...files.disease.records[0] });
    expect(() => buildDashboardData(files)).toThrow(
      "2 disease records for KTN-KOTABHARU on 2026-01-15",
    );
  });

  it("throws for two farm rows for one district", () => {
    const files = raw();
    files.farms.records.push({ ...files.farms.records[0] });
    expect(() => buildDashboardData(files)).toThrow(
      "2 farm records for KTN-KOTABHARU",
    );
  });

  it("throws when no factors match the assessment period", () => {
    const files = raw();
    files.riskFactors.meta.period.end = "2026-12";
    expect(() => buildDashboardData(files)).toThrow(
      "No risk-factors record is for 2026-12",
    );
  });

  it("throws when there is no disease data", () => {
    const files = raw();
    files.disease.records = [];
    expect(() => buildDashboardData(files)).toThrow(/one disease group/);
  });
});
