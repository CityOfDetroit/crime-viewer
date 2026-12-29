import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Download,
  Filter,
  Loader2,
  RefreshCw,
  SlidersHorizontal,
} from "lucide-react";
import MapView from "./components/Map";
import Sidebar from "./components/Sidebar";
import DateFilter from "./components/DateFilter";
import AreaFilter from "./components/AreaFilter";
import CrimeTypeFilter from "./components/CrimeTypeFilter";
import Intersection from "./components/Intersection";
import WelcomeModal from "./components/WelcomeModal";
import { aggregateIntersections, crimeStore } from "./services/crimeStore";
import {
  EMPTY_BOUNDARY_COLLECTION,
  fetchDetroitNeighborhoodNames,
  fetchSelectedBoundary,
} from "./services/boundaries";
import {
  getDefaultDateRange,
  parseEndOfDayMs,
  parseStartOfDayMs,
} from "./utils/dates";
import { downloadIncidentsCsv } from "./utils/exportCsv";
import "./css/App.css";

function App() {
  const [selectedId, setSelectedId] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);

  const [dateRange, setDateRange] = useState(() => getDefaultDateRange());
  const [areaFilter, setAreaFilter] = useState({
    councilDistrict: "",
    neighborhood: "",
  });
  const [crimeTypes, setCrimeTypes] = useState({
    Violent: [],
    Property: [],
    Other: [],
  });

  const [storeState, setStoreState] = useState(() => crimeStore.getSnapshot());
  const [arcgisNeighborhoods, setArcgisNeighborhoods] = useState([]);
  const [selectedBoundary, setSelectedBoundary] = useState({
    key: "::",
    geojson: EMPTY_BOUNDARY_COLLECTION,
    bounds: null,
  });

  useEffect(() => {
    const unsubscribe = crimeStore.subscribe(setStoreState);
    crimeStore.start();
    fetchDetroitNeighborhoodNames().then(setArcgisNeighborhoods);
    return () => {
      unsubscribe();
    };
  }, []);

  const allNeighborhoods = useMemo(() => {
    const merged = new Set(storeState.neighborhoods || []);
    for (const name of arcgisNeighborhoods) {
      merged.add(name);
    }
    return Array.from(merged);
  }, [storeState.neighborhoods, arcgisNeighborhoods]);

  const startMs = useMemo(() => parseStartOfDayMs(dateRange[0]), [dateRange]);
  const endMs = useMemo(() => parseEndOfDayMs(dateRange[1]), [dateRange]);

  useEffect(() => {
    crimeStore.ensureYearForTimestamp(startMs);
  }, [startMs]);

  const aggregated = useMemo(
    () =>
      aggregateIntersections(
        storeState.records,
        startMs,
        endMs,
        crimeTypes,
        areaFilter
      ),
    [
      storeState.records,
      storeState.version,
      startMs,
      endMs,
      crimeTypes,
      areaFilter,
    ]
  );

  const selectedIntersection = selectedId
    ? aggregated.byId.get(selectedId) || null
    : null;

  const startYear = useMemo(
    () => new Date(startMs).getFullYear(),
    [startMs]
  );
  const isOlderRange = Date.now() - startMs > 18 * 86_400_000;
  const isSelectedRangeStillSyncing =
    isOlderRange &&
    storeState.syncingHistory &&
    !(storeState.syncedYears || []).includes(startYear);

  const areaFocusKey = `${areaFilter.councilDistrict}::${areaFilter.neighborhood}`;

  useEffect(() => {
    if (areaFocusKey === "::") {
      setSelectedBoundary({
        key: "::",
        geojson: EMPTY_BOUNDARY_COLLECTION,
        bounds: null,
      });
      return;
    }

    const controller = new AbortController();
    // Clear previous polygon immediately while fetching new boundary
    setSelectedBoundary((prev) =>
      prev.key === areaFocusKey
        ? prev
        : { key: "::", geojson: EMPTY_BOUNDARY_COLLECTION, bounds: null }
    );

    fetchSelectedBoundary(areaFilter, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setSelectedBoundary({
            key: areaFocusKey,
            geojson: res.geojson,
            bounds: res.bounds,
          });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setSelectedBoundary({
            key: areaFocusKey,
            geojson: EMPTY_BOUNDARY_COLLECTION,
            bounds: null,
          });
        }
      });

    return () => controller.abort();
  }, [areaFilter, areaFocusKey]);

  const activeBoundaryMatched = selectedBoundary.key === areaFocusKey;
  const focusBounds = activeBoundaryMatched
    ? selectedBoundary.bounds || aggregated.bounds
    : null;
  const effectiveFocusKey = activeBoundaryMatched ? areaFocusKey : "::";

  const handleSelectIntersection = (id) => {
    setSelectedId(id);
    setMobilePanelOpen(true);
  };

  const handleDownloadCsv = () => {
    downloadIncidentsCsv(aggregated.matchingIncidents, {
      dateRange,
      councilDistrict: areaFilter.councilDistrict,
      neighborhood: areaFilter.neighborhood,
    });
  };

  return (
    <div className="app-layout">
      <WelcomeModal open={modalOpen} onClose={() => setModalOpen(false)} />

      <Sidebar
        onOpenHelp={() => setModalOpen(true)}
        isOpenMobile={mobilePanelOpen}
        onCloseMobile={() => setMobilePanelOpen(false)}
      >
        <section className="panel-card">
          <div className="panel-card__header">
            <div className="panel-card__title-group">
              <Filter size={18} className="panel-card__icon" />
              <h2>Adjust filters</h2>
            </div>
          </div>

          <div className="panel-card__content">
            <DateFilter dateRange={dateRange} setDateRange={setDateRange} />
            <CrimeTypeFilter
              crimeTypes={crimeTypes}
              setCrimeTypes={setCrimeTypes}
            />
            <AreaFilter
              councilDistrict={areaFilter.councilDistrict}
              neighborhood={areaFilter.neighborhood}
              neighborhoods={allNeighborhoods}
              neighborhoodDistricts={storeState.neighborhoodDistricts}
              onChangeArea={setAreaFilter}
            />
          </div>

          <footer className="panel-card__footer status-bar" aria-live="polite">
            {storeState.initialLoading ? (
              <span className="status-bar__loading">
                <Loader2 size={15} className="spin" />
                Loading recent Detroit crime incidents…
              </span>
            ) : storeState.error && storeState.records.length === 0 ? (
              <div className="status-bar__error">
                <span>
                  <AlertCircle size={15} /> {storeState.error}
                </span>
                <button
                  type="button"
                  className="retry-btn"
                  onClick={() => crimeStore.retry()}
                >
                  <RefreshCw size={13} /> Retry
                </button>
              </div>
            ) : (
              <div className="status-bar__summary">
                <div className="status-bar__counts">
                  <span>
                    <strong>
                      {aggregated.totalIncidents.toLocaleString()}
                    </strong>{" "}
                    incident{aggregated.totalIncidents === 1 ? "" : "s"} across{" "}
                    <strong>
                      {aggregated.totalIntersections.toLocaleString()}
                    </strong>{" "}
                    intersection{aggregated.totalIntersections === 1 ? "" : "s"}
                  </span>
                  {isSelectedRangeStillSyncing && (
                    <span className="status-bar__syncing">
                      <Loader2 size={13} className="spin" />
                      Syncing older dates…
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  className="download-csv-btn"
                  onClick={handleDownloadCsv}
                  disabled={aggregated.totalIncidents === 0}
                  title={
                    aggregated.totalIncidents === 0
                      ? "No matching incidents to download"
                      : `Download ${aggregated.totalIncidents.toLocaleString()} matching incidents as CSV`
                  }
                >
                  <Download size={14} />
                  <span>Download CSV</span>
                </button>
              </div>
            )}
          </footer>
        </section>

        {selectedIntersection && (
          <Intersection
            intersection={selectedIntersection}
            onClose={() => setSelectedId(null)}
          />
        )}
      </Sidebar>

      <MapView
        geojson={aggregated.geojson}
        intersectionsById={aggregated.byId}
        selectedId={selectedIntersection ? selectedIntersection.id : null}
        onSelectIntersection={handleSelectIntersection}
        boundaryGeojson={selectedBoundary.geojson}
        areaFocusKey={effectiveFocusKey}
        areaBounds={focusBounds}
      />

      <button
        type="button"
        className="mobile-drawer-toggle"
        onClick={() => setMobilePanelOpen(true)}
      >
        <SlidersHorizontal size={16} />
        <span>
          Filters{selectedIntersection ? " & Details" : ""} (
          {aggregated.totalIncidents.toLocaleString()})
        </span>
      </button>
    </div>
  );
}

export default App;
