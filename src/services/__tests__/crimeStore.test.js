import { describe, expect, it } from "vitest";
import { CATEGORIES_BY_AREA, resolveOffenseInfo } from "../../data/arrestCodes";
import {
  CrimeDataController,
  aggregateIntersections,
  normalizeRawRow,
} from "../crimeStore";
import { decodeEsriPbf } from "../esriPbf";
import {
  parseEndOfDayMs,
  parseStartOfDayMs,
  toDateInputString,
} from "../../utils/dates";

describe("decodeEsriPbf", () => {
  it("decodes an Esri FeatureCollectionPBuffer payload with string, double, and int64 fields", () => {
    // Minimal hand-encoded FeatureCollectionPBuffer -> QueryResult -> FeatureResult
    // Field 0: "rms_row_id" (double = 441177701), Field 1: "arrest_charge" (string = "13001")
    const encStr = (str) => new TextEncoder().encode(str);
    const varint = (n) => {
      let v = BigInt(n);
      const out = [];
      while (v >= 0x80n) {
        out.push(Number((v & 0x7fn) | 0x80n));
        v >>= 7n;
      }
      out.push(Number(v));
      return out;
    };
    const msg = (fieldNo, bytes) => [
      ...varint((fieldNo << 3) | 2),
      ...varint(bytes.length),
      ...bytes,
    ];
    const f64Val = (num) => {
      const b = new Uint8Array(8);
      new DataView(b.buffer).setFloat64(0, num, true);
      return [(3 << 3) | 1, ...b];
    };
    const strVal = (s) => msg(1, [...encStr(s)]);

    const field1 = msg(1, [...encStr("rms_row_id")]);
    const field2 = msg(1, [...encStr("arrest_charge")]);
    const feature1 = [
      ...msg(1, f64Val(441177701)),
      ...msg(1, strVal("13001")),
    ];
    const featureResult = [
      (9 << 3) | 0,
      1, // exceededTransferLimit = true
      ...msg(13, field1),
      ...msg(13, field2),
      ...msg(15, feature1),
    ];
    const root = new Uint8Array(msg(2, msg(1, featureResult)));

    const decoded = decodeEsriPbf(root);
    expect(decoded.exceededTransferLimit).toBe(true);
    expect(decoded.fields).toEqual(["rms_row_id", "arrest_charge"]);
    expect(decoded.rows).toEqual([
      { rms_row_id: 441177701, arrest_charge: "13001" },
    ]);
  });
});

describe("arrestCodes & offense resolution", () => {
  it("sorts categories alphabetically within each crime area", () => {
    for (const area of ["Violent", "Property", "Other"]) {
      const list = CATEGORIES_BY_AREA[area];
      expect(list.length).toBeGreaterThan(0);
      const sorted = [...list].sort((a, b) => a.localeCompare(b));
      expect(list).toEqual(sorted);
    }
  });

  it("resolves known arrest_charge codes and falls back cleanly for unknown codes", () => {
    expect(resolveOffenseInfo("13001", "ASSAULT", "RAW")).toEqual({
      area: "Violent",
      category: "ASSAULT",
      description: "ASSAULT AND BATTERY/SIMPLE ASSAULT",
    });

    expect(
      resolveOffenseInfo("99999", "LARCENY", "LARCENY - NEW SUBTYPE   ")
    ).toEqual({
      area: "Property",
      category: "LARCENY",
      description: "LARCENY - NEW SUBTYPE",
    });
  });
});

describe("date utilities", () => {
  it("includes the full ending day up to 23:59:59.999", () => {
    const start = parseStartOfDayMs("2026-12-15");
    const end = parseEndOfDayMs("2026-12-29");
    expect(end - start).toBe(15 * 86_400_000 - 1);
    expect(toDateInputString(start)).toBe("2026-12-15");
    expect(toDateInputString(end)).toBe("2026-12-29");
  });
});

describe("normalizeRawRow & aggregateIntersections", () => {
  const sampleRows = [
    {
      rms_row_id: 101,
      incident_entry_id: "E-101",
      nearest_intersection: "Woodward Ave & Jefferson Ave  ",
      offense_category: "ASSAULT",
      offense_description: "ASSAULT AND BATTERY/SIMPLE ASSAULT   ",
      arrest_charge: "13001",
      incident_occurred_at: parseStartOfDayMs("2026-12-20") + 3600_000,
      report_number: "2612200001",
      longitude: -83.045751,
      latitude: 42.329512,
    },
    {
      rms_row_id: 102,
      incident_entry_id: "E-102",
      nearest_intersection: "Woodward Ave & Jefferson Ave",
      offense_category: "LARCENY",
      offense_description: "LARCENY - PERSONAL PROPERTY FROM MOTOR VEHICLE",
      arrest_charge: "23005",
      incident_occurred_at: parseStartOfDayMs("2026-12-29") + 18 * 3600_000, // 6 PM on end day
      report_number: "2612290042",
      longitude: -83.045754, // rounds to same 5-decimal intersection key
      latitude: 42.329511,
    },
    {
      rms_row_id: 103,
      incident_entry_id: "E-103",
      nearest_intersection: "Null Island",
      offense_category: "FRAUD",
      offense_description: "FRAUD",
      arrest_charge: "26005",
      incident_occurred_at: parseStartOfDayMs("2026-12-25"),
      report_number: "2612250009",
      longitude: 0,
      latitude: 0,
    },
  ];

  it("filters out invalid coordinates and aggregates matching intersections sorted newest-first", () => {
    const records = sampleRows.map(normalizeRawRow).filter(Boolean);
    expect(records).toHaveLength(2);

    const startMs = parseStartOfDayMs("2026-12-15");
    const endMs = parseEndOfDayMs("2026-12-29");

    const allResult = aggregateIntersections(records, startMs, endMs, {
      Violent: [],
      Property: [],
      Other: [],
    });
    expect(allResult.totalIncidents).toBe(2);
    expect(allResult.totalIntersections).toBe(1);

    const group = Array.from(allResult.byId.values())[0];
    expect(group.label).toBe("Woodward Ave & Jefferson Ave");
    // Newest incident (102) comes before older incident (101)
    expect(group.incidents.map((i) => i.id)).toEqual([102, 101]);

    // Filter to Violent -> ASSAULT only
    const violentOnly = aggregateIntersections(records, startMs, endMs, {
      Violent: ["ASSAULT"],
      Property: [],
      Other: [],
    });
    expect(violentOnly.totalIncidents).toBe(1);
    expect(
      Array.from(violentOnly.byId.values())[0].incidents[0].id
    ).toBe(101);
  });

  it("increments snapshot version whenever new records are ingested", () => {
    const ctrl = new CrimeDataController();
    const v0 = ctrl.getSnapshot().version;
    expect(v0).toBe(0);

    ctrl.ingestRawRows([sampleRows[0]], 0);
    const snap1 = ctrl.getSnapshot();
    expect(snap1.version).toBe(1);
    expect(snap1.records).toHaveLength(1);

    // Duplicate row id does not bump version
    ctrl.ingestRawRows([sampleRows[0]], 0);
    expect(ctrl.getSnapshot().version).toBe(1);

    // New row id bumps version so React useMemo invalidates
    ctrl.ingestRawRows([sampleRows[1]], 0);
    expect(ctrl.getSnapshot().version).toBe(2);
    expect(ctrl.getSnapshot().records).toHaveLength(2);
  });
});
