import { resolveOffenseInfo } from "../data/arrestCodes.js";
import { decodeEsriPbf } from "./esriPbf.js";

const RMS_QUERY_URL =
  "https://services2.arcgis.com/qvkbeam7Wirps6zC/arcgis/rest/services/RMS_Crime_Incidents/FeatureServer/0/query";

const OUT_FIELDS = [
  "rms_row_id",
  "incident_entry_id",
  "nearest_intersection",
  "offense_category",
  "offense_description",
  "arrest_charge",
  "incident_occurred_at",
  "report_number",
  "neighborhood",
  "council_district",
  "police_precinct",
  "zip_code",
  "longitude",
  "latitude",
].join(",");

const PAGE_SIZE = 2000;
const INITIAL_BURST_PAGES = 3; // 6,000 newest rows (~28 days) in ~650ms via CDN-cached PK scan
const OBJECTID_CONCURRENCY = 2; // Polite 2-way concurrency for clustered PK POST chunks (~2.5s/chunk)
const REQUEST_TIMEOUT_MS = 20_000;
const DAY_MS = 86_400_000;

const IDB_NAME = "detroit_crime_viewer_v4";
const IDB_VERSION = 1;
const STORE_CHUNKS = "chunks";
const STORE_META = "meta";
const CACHE_TTL_MS = 7 * DAY_MS;

function isValidDetroitCoord(lng, lat) {
  return (
    Number.isFinite(lng) &&
    Number.isFinite(lat) &&
    lng >= -83.45 &&
    lng <= -82.8 &&
    lat >= 42.15 &&
    lat <= 42.55
  );
}

function normalizeDistrict(val) {
  if (val == null) return "";
  const trimmed = String(val).trim().replace(/^0+/, "");
  return /^[1-7]$/.test(trimmed) ? trimmed : trimmed;
}

export function normalizeRawRow(raw) {
  if (!raw || raw.rms_row_id == null || raw.incident_occurred_at == null) {
    return null;
  }
  const lng = Number(raw.longitude);
  const lat = Number(raw.latitude);
  if (!isValidDetroitCoord(lng, lat)) {
    return null;
  }

  const occurredAt = Number(raw.incident_occurred_at);
  if (!Number.isFinite(occurredAt)) {
    return null;
  }

  const charge = raw.arrest_charge != null ? String(raw.arrest_charge).trim() : "";
  const rawCat = raw.offense_category != null ? String(raw.offense_category).trim() : "";
  const rawDesc = raw.offense_description != null ? String(raw.offense_description).trim() : "";
  const offense = resolveOffenseInfo(charge, rawCat, rawDesc);

  const neighborhood =
    raw.neighborhood != null ? String(raw.neighborhood).trim() : "";
  const councilDistrict = normalizeDistrict(raw.council_district);
  const precinct =
    raw.police_precinct != null && String(raw.police_precinct).trim() !== ""
      ? String(Math.trunc(Number(raw.police_precinct)) || String(raw.police_precinct).trim())
      : "";
  const zipCode = raw.zip_code != null ? String(raw.zip_code).trim() : "";

  return {
    id: Number(raw.rms_row_id),
    entryId:
      raw.incident_entry_id != null
        ? String(raw.incident_entry_id).trim()
        : String(raw.rms_row_id),
    intersection:
      raw.nearest_intersection != null && String(raw.nearest_intersection).trim()
        ? String(raw.nearest_intersection).trim()
        : "Nearest Intersection Unavailable",
    area: offense.area,
    category: offense.category,
    description: offense.description,
    charge,
    occurredAt,
    reportNumber:
      raw.report_number != null && String(raw.report_number).trim()
        ? String(raw.report_number).trim()
        : "N/A",
    neighborhood,
    councilDistrict,
    precinct,
    zipCode,
    lng,
    lat,
    coordKey: `${lng.toFixed(5)},${lat.toFixed(5)}`,
  };
}

export function aggregateIntersections(
  records,
  startMs,
  endMs,
  crimeTypes,
  areaFilter = {}
) {
  const selectedKeys = new Set();
  if (crimeTypes) {
    for (const [area, categories] of Object.entries(crimeTypes)) {
      if (Array.isArray(categories)) {
        for (const category of categories) {
          selectedKeys.add(`${area}:${category}`);
        }
      }
    }
  }
  const hasCategoryFilter = selectedKeys.size > 0;
  const targetDistrict = areaFilter?.councilDistrict
    ? String(areaFilter.councilDistrict).trim()
    : "";
  const targetNeighborhood = areaFilter?.neighborhood
    ? String(areaFilter.neighborhood).trim()
    : "";

  const groups = new Map();
  const matchingIncidents = [];
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;

  for (let i = 0; i < records.length; i++) {
    const rec = records[i];
    if (rec.occurredAt < startMs || rec.occurredAt > endMs) continue;
    if (targetDistrict && rec.councilDistrict !== targetDistrict) continue;
    if (targetNeighborhood && rec.neighborhood !== targetNeighborhood) continue;
    if (hasCategoryFilter && !selectedKeys.has(`${rec.area}:${rec.category}`)) {
      continue;
    }

    matchingIncidents.push(rec);
    if (rec.lng < minLng) minLng = rec.lng;
    if (rec.lat < minLat) minLat = rec.lat;
    if (rec.lng > maxLng) maxLng = rec.lng;
    if (rec.lat > maxLat) maxLat = rec.lat;

    let group = groups.get(rec.coordKey);
    if (!group) {
      group = {
        id: rec.coordKey,
        lng: rec.lng,
        lat: rec.lat,
        label: rec.intersection,
        neighborhood: rec.neighborhood || "",
        councilDistrict: rec.councilDistrict || "",
        incidents: [rec],
      };
      groups.set(rec.coordKey, group);
    } else {
      group.incidents.push(rec);
      if (!group.neighborhood && rec.neighborhood) {
        group.neighborhood = rec.neighborhood;
      }
      if (!group.councilDistrict && rec.councilDistrict) {
        group.councilDistrict = rec.councilDistrict;
      }
    }
  }

  const features = [];
  const byId = new Map();

  for (const group of groups.values()) {
    group.incidents.sort((a, b) => b.occurredAt - a.occurredAt);
    if (
      group.label === "Nearest Intersection Unavailable" &&
      group.incidents.length > 1
    ) {
      const named = group.incidents.find(
        (inc) => inc.intersection !== "Nearest Intersection Unavailable"
      );
      if (named) group.label = named.intersection;
    }

    const count = group.incidents.length;
    const summary = {
      id: group.id,
      lng: group.lng,
      lat: group.lat,
      label: group.label,
      neighborhood: group.neighborhood,
      councilDistrict: group.councilDistrict,
      count,
      incidents: group.incidents,
    };
    byId.set(group.id, summary);

    features.push({
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [group.lng, group.lat],
      },
      properties: {
        id: group.id,
        count,
        label: group.label,
      },
    });
  }

  const bounds =
    matchingIncidents.length > 0
      ? [
          [minLng, minLat],
          [maxLng, maxLat],
        ]
      : null;

  return {
    geojson: {
      type: "FeatureCollection",
      features,
    },
    byId,
    matchingIncidents,
    bounds,
    totalIncidents: matchingIncidents.length,
    totalIntersections: features.length,
  };
}

// --- IndexedDB Chunked Cache ---
function openCacheDb() {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_CHUNKS)) {
          db.createObjectStore(STORE_CHUNKS, { keyPath: "chunkId" });
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META, { keyPath: "key" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readCachedState(db) {
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction([STORE_META, STORE_CHUNKS], "readonly");
      const metaReq = tx.objectStore(STORE_META).get("state");
      const chunksReq = tx.objectStore(STORE_CHUNKS).getAll();
      tx.oncomplete = () => {
        resolve({
          meta: metaReq.result || null,
          chunks: chunksReq.result || [],
        });
      };
      tx.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeCacheChunk(db, chunkId, rows, metaPatch) {
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction([STORE_META, STORE_CHUNKS], "readwrite");
      if (rows && rows.length > 0) {
        tx.objectStore(STORE_CHUNKS).put({ chunkId, rows });
      }
      if (metaPatch) {
        tx.objectStore(STORE_META).put({ key: "state", ...metaPatch });
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function clearCacheDb(db) {
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction([STORE_META, STORE_CHUNKS], "readwrite");
      tx.objectStore(STORE_CHUNKS).clear();
      tx.objectStore(STORE_META).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function createTimedSignal(parentSignal, timeoutMs = REQUEST_TIMEOUT_MS) {
  if (
    typeof AbortSignal !== "undefined" &&
    AbortSignal.any &&
    AbortSignal.timeout
  ) {
    return parentSignal
      ? AbortSignal.any([parentSignal, AbortSignal.timeout(timeoutMs)])
      : AbortSignal.timeout(timeoutMs);
  }
  return parentSignal;
}

async function fetchRecentBurstPage({ yearsClause, resultOffset, signal }) {
  const baseParams = {
    where: yearsClause,
    outFields: OUT_FIELDS,
    returnGeometry: "false",
    orderByFields: "rms_row_id DESC",
    resultRecordCount: String(PAGE_SIZE),
    resultOffset: String(resultOffset),
    cacheHint: "true",
  };

  for (const cacheMode of ["default", "reload"]) {
    try {
      const pbfParams = new URLSearchParams({ ...baseParams, f: "pbf" });
      const res = await fetch(`${RMS_QUERY_URL}?${pbfParams}`, {
        cache: cacheMode,
        signal: createTimedSignal(signal),
      });
      if (res.ok) {
        const contentType = res.headers.get("content-type") || "";
        if (!contentType.includes("json")) {
          const buf = await res.arrayBuffer();
          if (buf.byteLength > 0) {
            const decoded = decodeEsriPbf(buf);
            if (decoded.fields.length > 0 && decoded.rows.length > 0) {
              return {
                rows: decoded.rows,
                exceededTransferLimit: decoded.exceededTransferLimit,
              };
            }
          }
        }
      }
    } catch (err) {
      if (signal?.aborted) throw err;
    }
  }

  try {
    const pbfBody = new URLSearchParams({ ...baseParams, f: "pbf" });
    const res = await fetch(RMS_QUERY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: pbfBody,
      signal: createTimedSignal(signal),
    });
    if (res.ok) {
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("json")) {
        const buf = await res.arrayBuffer();
        if (buf.byteLength > 0) {
          const decoded = decodeEsriPbf(buf);
          if (decoded.fields.length > 0) {
            return {
              rows: decoded.rows,
              exceededTransferLimit: decoded.exceededTransferLimit,
            };
          }
        }
      }
    }
  } catch (err) {
    if (signal?.aborted) throw err;
  }

  const jsonBody = new URLSearchParams({ ...baseParams, f: "json" });
  const res = await fetch(RMS_QUERY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: jsonBody,
    signal: createTimedSignal(signal),
  });
  if (!res.ok) throw new Error(`Crime service HTTP ${res.status}`);
  const data = await res.json();
  if (data.error) throw new Error(data.error.message || "Query failed");
  return {
    rows: (data.features || []).map((f) => f.attributes),
    exceededTransferLimit: Boolean(data.exceededTransferLimit),
  };
}

async function fetchYearObjectIds(year, signal) {
  const params = new URLSearchParams({
    where: `incident_year = ${year}`,
    returnIdsOnly: "true",
    cacheHint: "true",
    f: "json",
  });
  const res = await fetch(`${RMS_QUERY_URL}?${params}`, {
    signal: createTimedSignal(signal),
  });
  if (!res.ok) throw new Error(`ObjectId index query HTTP ${res.status}`);
  const data = await res.json();
  if (data.error) throw new Error(data.error.message || "ObjectId query error");
  return (data.objectIds || []).sort((a, b) => a - b);
}

async function fetchByObjectIds(idChunk, signal) {
  const baseFields = {
    objectIds: idChunk.join(","),
    outFields: OUT_FIELDS,
    returnGeometry: "false",
  };

  try {
    const pbfBody = new URLSearchParams({ ...baseFields, f: "pbf" });
    const res = await fetch(RMS_QUERY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: pbfBody,
      signal: createTimedSignal(signal),
    });
    if (res.ok) {
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("json")) {
        const buf = await res.arrayBuffer();
        if (buf.byteLength > 0) {
          const decoded = decodeEsriPbf(buf);
          if (decoded.fields.length > 0) {
            return decoded.rows;
          }
        }
      }
    }
  } catch (err) {
    if (signal?.aborted) throw err;
  }

  const jsonBody = new URLSearchParams({ ...baseFields, f: "json" });
  const res = await fetch(RMS_QUERY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: jsonBody,
    signal: createTimedSignal(signal),
  });
  if (!res.ok) throw new Error(`Chunk fetch HTTP ${res.status}`);
  const data = await res.json();
  if (data.error) throw new Error(data.error.message || "Chunk query error");
  return (data.features || []).map((f) => f.attributes);
}

export class CrimeDataController {
  constructor() {
    this.byRowId = new Map();
    this.records = [];
    this.neighborhoodSet = new Set();
    this.neighborhoodDistricts = new Map(); // neighborhood -> Set<district>
    this.version = 0;
    this.maxRowId = -Infinity;
    this.completedChunks = new Set();
    this.syncedYears = new Set();
    this.syncingYears = new Set();
    this.initialLoading = true;
    this.syncingHistory = false;
    this.error = null;
    this.listeners = new Set();
    this.abortController = null;
    this.started = false;
    this.dbPromise = null;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getSnapshot() {
    return {
      records: this.records,
      neighborhoods: Array.from(this.neighborhoodSet),
      neighborhoodDistricts: this.neighborhoodDistricts,
      version: this.version,
      initialLoading: this.initialLoading,
      syncingHistory: this.syncingHistory,
      syncedYears: Array.from(this.syncedYears),
      error: this.error,
    };
  }

  emit() {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  getMinCutoffMs() {
    return Date.now() - 370 * DAY_MS;
  }

  ingestNormalizedRows(normRows, minCutoffMs) {
    let added = 0;
    for (let i = 0; i < normRows.length; i++) {
      const rec = normRows[i];
      if (!rec || rec.occurredAt < minCutoffMs) continue;
      if (rec.id > this.maxRowId) this.maxRowId = rec.id;
      if (!this.byRowId.has(rec.id)) {
        this.byRowId.set(rec.id, rec);
        this.records.push(rec);
        if (rec.neighborhood) {
          this.neighborhoodSet.add(rec.neighborhood);
          if (rec.councilDistrict) {
            let set = this.neighborhoodDistricts.get(rec.neighborhood);
            if (!set) {
              set = new Set();
              this.neighborhoodDistricts.set(rec.neighborhood, set);
            }
            set.add(rec.councilDistrict);
          }
        }
        added++;
      }
    }
    if (added > 0) {
      this.version++;
    }
    return added;
  }

  ingestRawRows(rawRows, minCutoffMs) {
    const normalized = [];
    let batchMinRowId = Infinity;
    for (let i = 0; i < rawRows.length; i++) {
      const raw = rawRows[i];
      if (raw?.rms_row_id != null) {
        const rid = Number(raw.rms_row_id);
        if (Number.isFinite(rid) && rid < batchMinRowId) batchMinRowId = rid;
      }
      const rec = normalizeRawRow(raw);
      if (rec && rec.occurredAt >= minCutoffMs) {
        normalized.push(rec);
      }
    }
    const added = this.ingestNormalizedRows(normalized, minCutoffMs);
    return { added, normalized, batchMinRowId };
  }

  getMetaPayload() {
    return {
      completedChunks: Array.from(this.completedChunks),
      syncedYears: Array.from(this.syncedYears),
      updatedAt: Date.now(),
    };
  }

  async start() {
    if (this.started) return;
    this.started = true;
    await this.runInitialAndBackgroundSync();
  }

  async retry() {
    if (this.abortController) this.abortController.abort();
    this.error = null;
    if (this.records.length === 0) this.initialLoading = true;
    this.emit();
    await this.runInitialAndBackgroundSync();
  }

  stop() {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
  }

  async ensureYearForTimestamp(timestampMs) {
    if (!Number.isFinite(timestampMs)) return;
    const year = new Date(timestampMs).getFullYear();
    const currYear = new Date().getFullYear();
    if (year < currYear - 1 || year > currYear) return;
    if (this.syncedYears.has(year) || this.syncingYears.has(year)) return;

    const signal = this.abortController?.signal;
    if (!signal || signal.aborted) return;

    const db = await (this.dbPromise || (this.dbPromise = openCacheDb()));
    await this.syncCalendarYear(year, db, signal);
  }

  async runInitialAndBackgroundSync() {
    this.abortController = new AbortController();
    const { signal } = this.abortController;
    const now = new Date();
    const currYear = now.getFullYear();
    const prevYear = currYear - 1;
    const yearsClause = `incident_year IN (${prevYear}, ${currYear})`;
    const minCutoffMs = this.getMinCutoffMs();

    this.dbPromise = openCacheDb();
    const db = await this.dbPromise;

    try {
      const cached = await readCachedState(db);
      if (
        cached?.meta &&
        cached.chunks.length > 0 &&
        now.getTime() - (cached.meta.updatedAt || 0) < CACHE_TTL_MS
      ) {
        for (const c of cached.meta.completedChunks || []) {
          this.completedChunks.add(c);
        }
        for (const y of cached.meta.syncedYears || []) {
          this.syncedYears.add(y);
        }
        for (const chunk of cached.chunks) {
          if (Array.isArray(chunk.rows)) {
            this.ingestNormalizedRows(chunk.rows, minCutoffMs);
          }
        }

        if (this.records.length > 0) {
          this.initialLoading = false;
          this.emit();

          const prevMax = this.maxRowId;
          const topPage = await fetchRecentBurstPage({
            yearsClause,
            resultOffset: 0,
            signal,
          });
          const delta = this.ingestRawRows(topPage.rows, minCutoffMs);
          if (delta.added > 0) {
            await writeCacheChunk(
              db,
              `burst_delta_${Date.now()}`,
              delta.normalized,
              this.getMetaPayload()
            );
            this.emit();
          }
          if (
            Number.isFinite(prevMax) &&
            delta.batchMinRowId > prevMax &&
            topPage.exceededTransferLimit
          ) {
            const p2 = await fetchRecentBurstPage({
              yearsClause,
              resultOffset: PAGE_SIZE,
              signal,
            });
            const d2 = this.ingestRawRows(p2.rows, minCutoffMs);
            if (d2.added > 0) {
              await writeCacheChunk(
                db,
                `burst_delta2_${Date.now()}`,
                d2.normalized,
                this.getMetaPayload()
              );
              this.emit();
            }
          }
        }
      } else if (cached?.chunks?.length) {
        await clearCacheDb(db);
      }

      if (this.records.length === 0 || !this.completedChunks.has("burst_ok")) {
        if (this.records.length === 0) {
          this.initialLoading = true;
          this.error = null;
          this.emit();
        }

        const burstPages = await Promise.all(
          Array.from({ length: INITIAL_BURST_PAGES }, (_, idx) =>
            fetchRecentBurstPage({
              yearsClause,
              resultOffset: idx * PAGE_SIZE,
              signal,
            })
          )
        );

        const combinedRaw = [];
        for (const page of burstPages) {
          combinedRaw.push(...page.rows);
        }

        const ingested = this.ingestRawRows(combinedRaw, minCutoffMs);
        this.initialLoading = false;

        if (ingested.normalized.length > 0) {
          this.completedChunks.add("burst_ok");
          await writeCacheChunk(
            db,
            "burst_initial",
            ingested.normalized,
            this.getMetaPayload()
          );
        }
        this.emit();
      }

      if (!this.syncedYears.has(currYear) && !signal.aborted) {
        await this.syncCalendarYear(currYear, db, signal);
      }

      if (
        now.getMonth() <= 2 &&
        !this.syncedYears.has(prevYear) &&
        !signal.aborted
      ) {
        await this.syncCalendarYear(prevYear, db, signal);
      }
    } catch (err) {
      if (signal.aborted) return;
      this.initialLoading = false;
      this.syncingHistory = false;
      if (this.records.length === 0) {
        this.error = err?.message || "Unable to load Detroit crime data.";
      }
      this.emit();
    }
  }

  async syncCalendarYear(year, db, signal) {
    if (this.syncedYears.has(year) || this.syncingYears.has(year)) return;
    this.syncingYears.add(year);
    this.syncingHistory = true;
    this.emit();

    try {
      const minCutoffMs = this.getMinCutoffMs();
      const allIds = await fetchYearObjectIds(year, signal);

      const pendingChunks = [];
      const totalChunks = Math.ceil(allIds.length / PAGE_SIZE);
      for (let idx = 0; idx < totalChunks; idx++) {
        const chunkKey = `${year}_${idx}`;
        if (!this.completedChunks.has(chunkKey)) {
          pendingChunks.push({
            chunkKey,
            ids: allIds.slice(idx * PAGE_SIZE, (idx + 1) * PAGE_SIZE),
          });
        }
      }

      pendingChunks.reverse();

      for (
        let i = 0;
        i < pendingChunks.length && !signal.aborted;
        i += OBJECTID_CONCURRENCY
      ) {
        const slice = pendingChunks.slice(i, i + OBJECTID_CONCURRENCY);
        const rawResults = await Promise.all(
          slice.map((item) => fetchByObjectIds(item.ids, signal))
        );

        let batchAdded = 0;
        for (let j = 0; j < slice.length; j++) {
          const { chunkKey } = slice[j];
          const ingested = this.ingestRawRows(rawResults[j], minCutoffMs);
          batchAdded += ingested.added;
          this.completedChunks.add(chunkKey);
          await writeCacheChunk(
            db,
            chunkKey,
            ingested.normalized,
            this.getMetaPayload()
          );
        }

        if (batchAdded > 0) {
          this.emit();
        }
      }

      if (!signal.aborted) {
        this.syncedYears.add(year);
        await writeCacheChunk(db, null, null, this.getMetaPayload());
      }
    } catch (err) {
      if (!signal?.aborted && this.records.length === 0) {
        this.error = err?.message || "Unable to sync historical crime data.";
      }
    } finally {
      this.syncingYears.delete(year);
      this.syncingHistory = this.syncingYears.size > 0;
      if (!signal?.aborted) {
        this.emit();
      }
    }
  }
}

export const crimeStore = new CrimeDataController();
