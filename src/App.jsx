import React, { useEffect, useMemo, useState } from "react";
import { AlertCircle, Filter, Loader2, RefreshCw, SlidersHorizontal } from "lucide-react";
import MapView from "./components/Map";
import Sidebar from "./components/Sidebar";
import DateFilter from "./components/DateFilter";
import CrimeTypeFilter from "./components/CrimeTypeFilter";
import Intersection from "./components/Intersection";
import WelcomeModal from "./components/WelcomeModal";
import { aggregateIntersections, crimeStore } from "./services/crimeStore";
import {
  getDefaultDateRange,
  parseEndOfDayMs,
  parseStartOfDayMs,
} from "./utils/dates";
import "./css/App.css";

function App() {
  const [selectedId, setSelectedId] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);

  const [dateRange, setDateRange] = useState(() => getDefaultDateRange());
  const [crimeTypes, setCrimeTypes] = useState({
    Violent: [],
    Property: [],
    Other: [],
  });

  const [storeState, setStoreState] = useState(() => crimeStore.getSnapshot());

  useEffect(() => {
    const unsubscribe = crimeStore.subscribe(setStoreState);
    crimeStore.start();
    return () => {
      unsubscribe();
    };
  }, []);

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
        crimeTypes
      ),
    [storeState.records, storeState.version, startMs, endMs, crimeTypes]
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

  const handleSelectIntersection = (id) => {
    setSelectedId(id);
    setMobilePanelOpen(true);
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
