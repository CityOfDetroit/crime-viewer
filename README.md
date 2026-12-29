# Detroit Crime Viewer

Interactive web application for exploring reported Detroit Police Department (DPD) RMS crime incidents across the City of Detroit by date range and offense category.

## Architecture

- **Build & UI**: React 18 + Vite + MapLibre GL JS
- **Crime Data**: Queries the City of Detroit's `RMS_Crime_Incidents` ArcGIS FeatureServer directly in binary Protocol Buffer (`f=pbf`) format using indexed `incident_year` and `rms_row_id` predicates, caches rolling 1-year data in IndexedDB for instant repeat loads + delta sync, and aggregates anonymized intersections in memory.
- **Basemap & Geocoding**: City of Detroit `Basemap_Dynamic_Detail` / `Basemap_Dynamic_Labels` vector tiles and `BaseUnitGeocoder`.

## Scripts

- `yarn start` / `yarn dev` — Start the Vite development server at `http://localhost:3000`
- `yarn test` — Run unit tests with Vitest
- `yarn build` — Build production bundle into `build/`
- `yarn deploy` — Deploy `build/` to GitHub Pages
