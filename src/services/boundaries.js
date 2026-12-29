const ORG_SERVICES =
  "https://services2.arcgis.com/qvkbeam7Wirps6zC/arcgis/rest/services";

const DISTRICTS_QUERY_URL = `${ORG_SERVICES}/city_council_districts_2026/FeatureServer/0/query`;
const NEIGHBORHOODS_QUERY_URL = `${ORG_SERVICES}/Current_City_of_Detroit_Neighborhoods/FeatureServer/0/query`;

export const EMPTY_BOUNDARY_COLLECTION = {
  type: "FeatureCollection",
  features: [],
};

let neighborhoodNamesPromise = null;
const boundaryCache = new Map();

/**
 * Fetches the authoritative list of Detroit neighborhood names (attributes only, ~3 KB)
 * from the City's Current_City_of_Detroit_Neighborhoods FeatureServer.
 */
export function fetchDetroitNeighborhoodNames() {
  if (!neighborhoodNamesPromise) {
    const params = new URLSearchParams({
      where: "1=1",
      outFields: "nhood_name",
      returnGeometry: "false",
      orderByFields: "nhood_name ASC",
      cacheHint: "true",
      f: "json",
    });

    neighborhoodNamesPromise = fetch(`${NEIGHBORHOODS_QUERY_URL}?${params}`)
      .then((res) => {
        if (!res.ok) throw new Error(`Neighborhood list HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        const names = new Set();
        for (const f of data.features || []) {
          const name = f.attributes?.nhood_name;
          if (name && String(name).trim()) {
            names.add(String(name).trim());
          }
        }
        return Array.from(names).sort((a, b) => a.localeCompare(b));
      })
      .catch(() => {
        neighborhoodNamesPromise = null;
        return [];
      });
  }
  return neighborhoodNamesPromise;
}

export function computeGeometryBounds(geometry) {
  if (!geometry || !geometry.coordinates) return null;
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;

  function visitCoords(coords) {
    if (!Array.isArray(coords) || coords.length === 0) return;
    if (typeof coords[0] === "number" && typeof coords[1] === "number") {
      const [lng, lat] = coords;
      if (lng < minLng) minLng = lng;
      if (lat < minLat) minLat = lat;
      if (lng > maxLng) maxLng = lng;
      if (lat > maxLat) maxLat = lat;
      return;
    }
    for (let i = 0; i < coords.length; i++) {
      visitCoords(coords[i]);
    }
  }

  visitCoords(geometry.coordinates);

  if (!Number.isFinite(minLng) || !Number.isFinite(minLat)) {
    return null;
  }
  return [
    [minLng, minLat],
    [maxLng, maxLat],
  ];
}

export function buildBoundaryWhereClause(areaFilter) {
  if (!areaFilter) return null;
  const neighborhood = areaFilter.neighborhood
    ? String(areaFilter.neighborhood).trim()
    : "";
  const councilDistrict = areaFilter.councilDistrict
    ? String(areaFilter.councilDistrict).trim()
    : "";

  if (neighborhood) {
    const escaped = neighborhood.replace(/'/g, "''");
    return {
      cacheKey: `nhood:${neighborhood.toLowerCase()}`,
      url: NEIGHBORHOODS_QUERY_URL,
      where: `nhood_name = '${escaped}'`,
      outFields: "nhood_name",
    };
  }

  if (councilDistrict && /^[1-7]$/.test(councilDistrict)) {
    return {
      cacheKey: `district:${councilDistrict}`,
      url: DISTRICTS_QUERY_URL,
      where: `district_number = ${Number(councilDistrict)}`,
      outFields: "district_number,district_name",
    };
  }

  return null;
}

/**
 * Fetches the single selected Council District or Neighborhood polygon live from
 * Detroit's ArcGIS FeatureServer (with session-level in-memory caching).
 */
export async function fetchSelectedBoundary(areaFilter, signal) {
  const querySpec = buildBoundaryWhereClause(areaFilter);
  if (!querySpec) {
    return { geojson: EMPTY_BOUNDARY_COLLECTION, bounds: null };
  }

  if (boundaryCache.has(querySpec.cacheKey)) {
    return boundaryCache.get(querySpec.cacheKey);
  }

  const params = new URLSearchParams({
    where: querySpec.where,
    outFields: querySpec.outFields,
    geometryPrecision: "5",
    outSR: "4326",
    cacheHint: "true",
    f: "geojson",
  });

  const res = await fetch(`${querySpec.url}?${params}`, { signal });
  if (!res.ok) {
    throw new Error(`Boundary query HTTP ${res.status}`);
  }
  const geojson = await res.json();
  const features = geojson?.features || [];
  if (features.length === 0) {
    return { geojson: EMPTY_BOUNDARY_COLLECTION, bounds: null };
  }

  // Compute combined bounds across all returned features (e.g. multi-part boundaries)
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;
  for (const feat of features) {
    const b = computeGeometryBounds(feat.geometry);
    if (b) {
      if (b[0][0] < minLng) minLng = b[0][0];
      if (b[0][1] < minLat) minLat = b[0][1];
      if (b[1][0] > maxLng) maxLng = b[1][0];
      if (b[1][1] > maxLat) maxLat = b[1][1];
    }
  }

  const result = {
    geojson: {
      type: "FeatureCollection",
      features,
    },
    bounds: Number.isFinite(minLng)
      ? [
          [minLng, minLat],
          [maxLng, maxLat],
        ]
      : null,
  };

  boundaryCache.set(querySpec.cacheKey, result);
  return result;
}
