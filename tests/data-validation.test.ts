import { describe, expect, it } from "vitest";
import climate from "@/data/climate.json";
import disease from "@/data/disease.json";
import farms from "@/data/farms.json";
import locations from "@/data/locations.json";
import riskFactors from "@/data/risk-factors.json";
import { validateDatasets } from "@/lib/data-validation";
import { assessRisk } from "@/lib/risk-engine";
import { FACTOR_KEYS } from "@/types";

// ---- A small valid set of datasets that each test can spoil ----

type AnyRecord = Record<string, unknown>;
type AnyFile = { meta: AnyRecord; records: unknown[] };

const file = (datasetId: string, ...records: unknown[]): AnyFile => ({
  meta: {
    datasetId,
    title: "Test",
    source: "Test",
    period: { start: "2025-12", end: "2026-11" },
    simulated: true,
    licence: null,
    notes: "Test",
  },
  records,
});

const location = (id: string) => ({
  id,
  district: "Test",
  state: "Test",
  displayName: "Test",
  lat: 3,
  lon: 101,
  coordinateSource: "Test",
});
const climateRow = {
  locationId: "A",
  month: "2026-11",
  rainfallMm: 200,
  humidityPct: 85,
  temperatureC: 27,
};
const diseaseRow = {
  locationId: "A",
  observationDate: "2026-11-15",
  disease: "Phytophthora spp.",
  incidencePct: 5,
  severity: "low",
};
const farmRow = {
  locationId: "A",
  assessmentDate: "2026-11-15",
  drainage: "good",
  vulnerability: "low",
};
const factorRow = {
  locationId: "A",
  assessmentPeriod: "2026-11",
  rainfall: 50,
  humidity: 50,
  temperature: 50,
  diseaseHistory: 50,
  farmVulnerability: 50,
};

const valid = () => ({
  locations: file("locations", location("A"), location("B")),
  climate: file("climate", climateRow),
  disease: file("disease", diseaseRow),
  farms: file("farms", farmRow),
  riskFactors: file("risk-factors", factorRow),
});

type Key = keyof ReturnType<typeof valid>;
const KEYS = Object.keys(valid()) as Key[];

const base = {
  climate: climateRow,
  disease: diseaseRow,
  farms: farmRow,
  riskFactors: factorRow,
};

/** Validates one spoiled row, followed by the good row for the same dataset. */
function withRow(key: keyof typeof base, change: AnyRecord) {
  const raw = valid();
  raw[key].records = [{ ...base[key], ...change }, base[key]];
  const result = validateDatasets(raw);
  return {
    records: result[key].records as unknown[],
    rejected: result.report.flatMap((entry) => entry.rejected),
  };
}

// ---- Tests ----

describe("the real datasets", () => {
  const data = validateDatasets({
    locations,
    climate,
    disease,
    farms,
    riskFactors,
  });
  const ids = data.locations.records.map(({ id }) => id);

  it("reject only the one deliberately bad disease row", () => {
    expect(data.report.map(({ datasetId, total }) => [datasetId, total])).toEqual(
      [
        ["locations", 21],
        ["climate", 252],
        ["disease", 63],
        ["farms", 21],
        ["risk-factors", 21],
      ],
    );
    const rejected = data.report.flatMap((entry) => entry.rejected);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].datasetId).toBe("disease");
    expect(rejected[0].reason).toBe(
      "incidencePct must be between 0 and 100, got 112",
    );
    // The metadata says which row it is, so nobody mistakes it for an error.
    expect(disease.records[rejected[0].index]).toMatchObject({
      locationId: "PRK-HULUPERAK",
      observationDate: "2026-06-15",
    });
    expect(data.disease.meta.notes).toContain(
      "PRK-HULUPERAK row for 2026-06-15",
    );
    expect(data.disease.records).toHaveLength(62);
  });

  it("use the 21 districts in ARCHITECTURE §5.2", () => {
    expect(
      data.locations.records.map((r) => [r.id, r.displayName, r.state]),
    ).toEqual([
      ["KTN-KOTABHARU", "Kota Bharu", "Kelantan"],
      ["SGR-PETALING", "Petaling (Serdang)", "Selangor"],
      ["KDH-YAN", "Yan", "Kedah"],
      ["JHR-SEGAMAT", "Segamat", "Johor"],
      ["PHG-BENTONG", "Bentong", "Pahang"],
      ["SGR-HULUSELANGOR", "Hulu Selangor", "Selangor"],
      ["KDH-PADANGTERAP", "Padang Terap", "Kedah"],
      ["PRK-HULUPERAK", "Hulu Perak", "Perak"],
      ["PHG-PEKAN", "Pekan", "Pahang"],
      ["KDH-BANDARBAHARU", "Bandar Baharu", "Kedah"],
      ["SGR-HULULANGAT", "Hulu Langat (Semenyih)", "Selangor"],
      ["SGR-KUALASELANGOR", "Kuala Selangor (Bestari Jaya)", "Selangor"],
      ["PHG-RAUB", "Raub", "Pahang"],
      ["JHR-MUAR", "Muar", "Johor"],
      ["JHR-TANGKAK", "Tangkak", "Johor"],
      ["JHR-BATUPAHAT", "Batu Pahat", "Johor"],
      ["JHR-KOTATINGGI", "Kota Tinggi", "Johor"],
      ["PNG-BARATDAYA", "Barat Daya (Balik Pulau)", "Pulau Pinang"],
      ["KTN-GUAMUSANG", "Gua Musang", "Kelantan"],
      ["PRK-LARUTMATANGSELAMA", "Larut, Matang and Selama (Batu Kurau)", "Perak"],
      ["KDH-KUALAMUDA", "Kuala Muda (Gurun)", "Kedah"],
    ]);
  });

  it("place every area in Peninsular Malaysia, with a dated source", () => {
    for (const { lat, lon, coordinateSource } of data.locations.records) {
      // A rough box: catches swapped or mistyped coordinates.
      expect(lat).toBeGreaterThan(1.2);
      expect(lat).toBeLessThan(6.8);
      expect(lon).toBeGreaterThan(99.6);
      expect(lon).toBeLessThan(104.4);
      expect(coordinateSource).toMatch(/checked \d{1,2} \w{3} \d{4}$/);
    }
  });

  it("label the climate as real model estimates, not MET Malaysia data", () => {
    const { meta } = data.climate;
    expect(meta.simulated).toBe(false);
    expect(meta.source).toContain("ERA5");
    expect(meta.source).toContain("Open-Meteo.com");
    expect(meta.licence).toContain("CC BY 4.0");
    expect(meta.notes).toContain("not MET Malaysia data");
  });

  it("label the disease, farm and risk-factor data as simulated", () => {
    expect(data.locations.meta.simulated).toBe(false);
    for (const key of ["disease", "farms", "riskFactors"] as const) {
      const { meta } = data[key];
      expect(meta.simulated).toBe(true);
      expect(meta.source).toBe("Synthetic data generated for the capstone MVP");
      expect(meta.notes).toContain("Not DOA or MET Malaysia data");
    }
  });

  it("cover every area once per month, and once for farms and factors", () => {
    const months = [
      "2025-12",
      ...Array.from(
        { length: 11 },
        (_, i) => `2026-${String(i + 1).padStart(2, "0")}`,
      ),
    ];
    expect(data.climate.records.map((r) => `${r.locationId} ${r.month}`)).toEqual(
      ids.flatMap((id) => months.map((month) => `${id} ${month}`)),
    );
    expect(data.farms.records.map((r) => r.locationId)).toEqual(ids);
    expect(data.riskFactors.records.map((r) => r.locationId)).toEqual(ids);
    expect(new Set(data.disease.records.map((r) => r.locationId))).toEqual(
      new Set(ids),
    );
  });

  it("stay inside the period their metadata declares", () => {
    const dated = [
      [data.climate.meta, data.climate.records.map((r) => r.month)],
      [data.disease.meta, data.disease.records.map((r) => r.observationDate)],
      [data.farms.meta, data.farms.records.map((r) => r.assessmentDate)],
      [
        data.riskFactors.meta,
        data.riskFactors.records.map((r) => r.assessmentPeriod),
      ],
    ] as const;
    for (const [{ period }, dates] of dated) {
      for (const date of dates) {
        expect(date.slice(0, 7) >= period.start).toBe(true);
        expect(date.slice(0, 7) <= period.end).toBe(true);
      }
    }
  });

  it("have no climate gaps, because the source has none", () => {
    for (const row of data.climate.records) {
      expect(row.rainfallMm).not.toBeNull();
      expect(row.humidityPct).not.toBeNull();
      expect(row.temperatureC).not.toBeNull();
    }
  });

  it("give wetter districts a higher rainfall factor", () => {
    const rows = data.riskFactors.records
      .map(({ locationId, rainfall }) => ({
        factor: rainfall ?? NaN,
        mm:
          data.climate.records.find(
            (r) => r.locationId === locationId && r.month === "2026-11",
          )?.rainfallMm ?? NaN,
      }))
      .sort((a, b) => a.mm - b.mm);
    for (let i = 1; i < rows.length; i++) {
      // Districts that share a climate grid cell share a factor.
      if (rows[i].mm === rows[i - 1].mm) {
        expect(rows[i].factor).toBe(rows[i - 1].factor);
      } else {
        expect(rows[i].factor).toBeGreaterThan(rows[i - 1].factor);
      }
    }
  });

  it("show every class, with Padang Terap Unassessed", () => {
    const results = new Map(
      data.riskFactors.records.map((r) => [r.locationId, assessRisk(r)]),
    );
    const classes = [...results.values()].map((r) =>
      r.status === "assessed" ? r.classification : "Unassessed",
    );
    expect(new Set(classes)).toEqual(
      new Set(["Low", "Moderate", "High", "Unassessed"]),
    );
    expect(results.get("KDH-PADANGTERAP")).toMatchObject({
      status: "unassessed",
      reason: "missing",
      fields: ["farmVulnerability"],
    });
    expect(
      data.farms.records.find((r) => r.locationId === "KDH-PADANGTERAP")
        ?.vulnerability,
    ).toBeNull();
  });
});

describe("fatal failures", () => {
  it("accepts the unspoiled test datasets", () => {
    const { report } = validateDatasets(valid());
    expect(report.flatMap((entry) => entry.rejected)).toEqual([]);
  });

  it.each(KEYS)("throws and names the dataset when %s has no meta", (key) => {
    const raw = { ...valid(), [key]: { records: [] } };
    const name = key === "riskFactors" ? "risk-factors" : key;
    expect(() => validateDatasets(raw)).toThrow(
      `Dataset "${name}": meta is missing`,
    );
  });

  it.each([
    ["datasetId", "disease"],
    ["title", ""],
    ["source", undefined],
    ["notes", " "],
    ["simulated", "true"],
    ["simulated", undefined],
    ["licence", undefined],
    ["period", undefined],
    ["period", { start: "2025-12" }],
    ["period", { start: "2025-13", end: "2026-11" }],
    ["period", { start: "2026-11", end: "2025-12" }],
  ])("throws when meta.%s is %j", (field, value) => {
    const raw = valid();
    raw.climate.meta[field] = value;
    expect(() => validateDatasets(raw)).toThrow(
      new RegExp(`^Dataset "climate": meta\\.${field}`),
    );
  });

  it.each([undefined, null, {}, "rows"])("throws when records is %j", (value) => {
    const raw = { ...valid(), farms: { ...valid().farms, records: value } };
    expect(() => validateDatasets(raw)).toThrow(
      'Dataset "farms": records must be a list',
    );
  });

  it.each(["climate", "disease", "farms", "riskFactors"] as const)(
    "throws for an unknown, missing or null location in %s",
    (key) => {
      for (const locationId of ["Z", undefined, null, ""]) {
        expect(() => withRow(key, { locationId })).toThrow(
          /row 0: locationId .* is not in the locations dataset/,
        );
      }
    },
  );

  it("throws for an unknown location even when the row also has a bad value", () => {
    expect(() =>
      withRow("climate", { locationId: "Z", humidityPct: 112 }),
    ).toThrow(/locationId "Z"/);
  });

  it.each([
    ["a bad latitude", [{ ...location("A"), lat: 91 }]],
    ["a null longitude", [{ ...location("A"), lon: null }]],
    ["no coordinate source", [{ ...location("A"), coordinateSource: "" }]],
    ["a repeated id", [location("A"), location("A")]],
    ["a row that is not a record", ["A"]],
    ["no rows", []],
  ])("throws when locations has %s", (_, records) => {
    const raw = valid();
    raw.locations.records = records;
    expect(() => validateDatasets(raw)).toThrow(/^Dataset "locations": /);
  });
});

describe("row-level failures", () => {
  it.each([
    ["climate", "rainfallMm", "200"],
    ["climate", "rainfallMm", -1],
    ["climate", "rainfallMm", ""],
    ["climate", "rainfallMm", undefined],
    ["climate", "rainfallMm", NaN],
    ["climate", "rainfallMm", Infinity],
    ["climate", "humidityPct", 100.1],
    ["climate", "humidityPct", -0.1],
    ["climate", "humidityPct", ""],
    ["climate", "temperatureC", 50.1],
    ["climate", "temperatureC", -10.1],
    ["climate", "month", "2026-13"],
    ["climate", "month", "Nov 2026"],
    ["climate", "month", "2026-11-01"],
    ["climate", "month", null],
    ["disease", "incidencePct", 101],
    ["disease", "incidencePct", true],
    ["disease", "severity", "severe"],
    ["disease", "severity", ""],
    ["disease", "disease", null],
    ["disease", "disease", "Anthracnose"],
    ["disease", "observationDate", "2026-02-30"],
    ["disease", "observationDate", "15/11/2026"],
    ["disease", "observationDate", null],
    ["farms", "drainage", "wet"],
    ["farms", "vulnerability", undefined],
    ["farms", "assessmentDate", "2026-11"],
    ["riskFactors", "assessmentPeriod", null],
    ...FACTOR_KEYS.flatMap((key) => [
      ["riskFactors", key, 100.1] as const,
      ["riskFactors", key, -0.1] as const,
      ["riskFactors", key, "50"] as const,
      ["riskFactors", key, ""] as const,
    ]),
  ] as const)("%s: rejects %s = %j and keeps the good row", (key, field, value) => {
    const { records, rejected } = withRow(key, { [field]: value });
    expect(records).toEqual([base[key]]);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].index).toBe(0);
    expect(rejected[0].reason).toMatch(new RegExp(`^${field} `));
  });

  it("rejects a row that is not a record", () => {
    const raw = valid();
    raw.climate.records = [null, climateRow, []];
    const { climate: result, report } = validateDatasets(raw);
    expect(result.records).toEqual([climateRow]);
    expect(
      report.flatMap((entry) => entry.rejected).map(({ index }) => index),
    ).toEqual([0, 2]);
  });

  it.each([NaN, Infinity])("reports %d as itself, not as null", (value) => {
    const { rejected } = withRow("climate", { rainfallMm: value });
    expect(rejected[0].reason).toBe(
      `rainfallMm must be a number, got ${value}`,
    );
  });

  it("lists every problem in a row", () => {
    const { rejected } = withRow("climate", {
      rainfallMm: -5,
      humidityPct: 112,
    });
    expect(rejected).toEqual([
      {
        datasetId: "climate",
        index: 0,
        reason:
          "rainfallMm must not be negative, got -5; humidityPct must be between 0 and 100, got 112",
      },
    ]);
  });
});

describe("values that are kept", () => {
  it.each([
    ["climate", ["rainfallMm", "humidityPct", "temperatureC"]],
    ["disease", ["incidencePct", "severity"]],
    ["farms", ["drainage", "vulnerability"]],
    ["riskFactors", [...FACTOR_KEYS]],
  ] as const)("%s: null stays null, never 0", (key, fields) => {
    const nulls = Object.fromEntries(fields.map((field) => [field, null]));
    const { records, rejected } = withRow(key, nulls);
    expect(rejected).toEqual([]);
    expect(records[0]).toEqual({ ...base[key], ...nulls });
  });

  it.each([
    { rainfallMm: 0, humidityPct: 0, temperatureC: -10 },
    { rainfallMm: 900, humidityPct: 100, temperatureC: 50 },
  ])("accepts values exactly on a limit: %j", (limits) => {
    const { records, rejected } = withRow("climate", limits);
    expect(rejected).toEqual([]);
    expect(records[0]).toEqual({ ...climateRow, ...limits });
  });

  it("leaves out fields it does not know, such as a grower's name", () => {
    const { records } = withRow("farms", { growerName: "Someone" });
    expect(records[0]).toEqual(farmRow);
  });

  it("does not change the input", () => {
    const raw = valid();
    raw.climate.records.push({ ...climateRow, humidityPct: 112 });
    const before = structuredClone(raw);
    validateDatasets(raw);
    expect(raw).toEqual(before);
  });
});
