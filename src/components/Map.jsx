import React, { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { baseStyle } from "../styles/mapstyle";
import AddressSearch from "./AddressSearch";

const EMPTY_COLLECTION = {
  type: "FeatureCollection",
  features: [],
};

const DETROIT_CENTER = [-83.0457, 42.331];
const DETROIT_MAX_BOUNDS = [
  [-83.52, 42.12],
  [-82.72, 42.58],
];

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const MapView = ({
  geojson,
  intersectionsById,
  selectedId,
  onSelectIntersection,
  boundaryGeojson,
  areaFocusKey,
  areaBounds,
}) => {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const fittedFocusKeyRef = useRef("::");
  const latestGeojsonRef = useRef(geojson || EMPTY_COLLECTION);
  const latestBoundaryRef = useRef(boundaryGeojson || EMPTY_COLLECTION);
  const latestSelectedIdRef = useRef(selectedId);
  const intersectionsByIdRef = useRef(intersectionsById);
  const onSelectRef = useRef(onSelectIntersection);

  const [mapReady, setMapReady] = useState(false);

  latestGeojsonRef.current = geojson || EMPTY_COLLECTION;
  latestBoundaryRef.current = boundaryGeojson || EMPTY_COLLECTION;
  latestSelectedIdRef.current = selectedId;
  intersectionsByIdRef.current = intersectionsById;
  onSelectRef.current = onSelectIntersection;

  useEffect(() => {
    if (!containerRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: baseStyle,
      center: DETROIT_CENTER,
      zoom: 13.6,
      minZoom: 9.8,
      maxZoom: 19,
      maxBounds: DETROIT_MAX_BOUNDS,
      attributionControl: false,
    });
    mapRef.current = map;

    map.addControl(
      new maplibregl.AttributionControl({
        compact: true,
        customAttribution: "City of Detroit Open Data",
      }),
      "bottom-right"
    );
    map.addControl(new maplibregl.NavigationControl(), "top-right");
    map.addControl(
      new maplibregl.GeolocateControl({
        positionOptions: { enableHighAccuracy: true },
        trackUserLocation: true,
      }),
      "top-right"
    );

    const hoverPopup = new maplibregl.Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 12,
      className: "intersection-tooltip",
    });

    map.on("load", () => {
      const beforeLabelsLayer = map.getLayer("Roads/label/Local")
        ? "Roads/label/Local"
        : undefined;

      map.addSource("selected-boundary", {
        type: "geojson",
        data: latestBoundaryRef.current,
      });

      map.addLayer(
        {
          id: "selected-boundary-fill",
          source: "selected-boundary",
          type: "fill",
          paint: {
            "fill-color": "#004445",
            "fill-opacity": 0.055,
          },
        },
        beforeLabelsLayer
      );

      map.addLayer(
        {
          id: "selected-boundary-glow",
          source: "selected-boundary",
          type: "line",
          layout: {
            "line-cap": "round",
            "line-join": "round",
          },
          paint: {
            "line-color": "#004445",
            "line-width": 5,
            "line-opacity": 0.12,
            "line-blur": 2,
          },
        },
        beforeLabelsLayer
      );

      map.addLayer(
        {
          id: "selected-boundary-line",
          source: "selected-boundary",
          type: "line",
          layout: {
            "line-cap": "round",
            "line-join": "round",
          },
          paint: {
            "line-color": "#004445",
            "line-width": 1.8,
            "line-opacity": 0.52,
            "line-dasharray": [3, 2],
          },
        },
        beforeLabelsLayer
      );

      map.addSource("intersections", {
        type: "geojson",
        data: latestGeojsonRef.current,
      });

      map.addLayer({
        id: "intersections-highlight",
        source: "intersections",
        type: "circle",
        filter: ["==", ["get", "id"], latestSelectedIdRef.current || "__none__"],
        paint: {
          "circle-color": "#FEB70D",
          "circle-opacity": 0.92,
          "circle-stroke-color": "#B45309",
          "circle-stroke-width": 2,
          "circle-radius": [
            "interpolate",
            ["linear"],
            ["zoom"],
            10,
            ["+", ["*", ["log2", ["get", "count"]], 1.8], 7],
            14,
            ["+", ["*", ["log2", ["get", "count"]], 4], 12],
            17,
            ["+", ["*", ["log2", ["get", "count"]], 5], 15],
          ],
        },
      });

      map.addLayer({
        id: "intersections",
        source: "intersections",
        type: "circle",
        paint: {
          "circle-color": [
            "interpolate",
            ["linear"],
            ["get", "count"],
            1,
            "#1E7F74",
            3,
            "#0D5E57",
            8,
            "#003F40",
            20,
            "#00292A",
          ],
          "circle-opacity": 0.82,
          "circle-stroke-color": "#FFFFFF",
          "circle-stroke-width": [
            "interpolate",
            ["linear"],
            ["zoom"],
            10,
            0.8,
            13,
            1.4,
            16,
            1.8,
          ],
          "circle-radius": [
            "interpolate",
            ["linear"],
            ["zoom"],
            10,
            ["+", ["*", ["log2", ["get", "count"]], 1.5], 3],
            14,
            ["+", ["*", ["log2", ["get", "count"]], 3.8], 5.5],
            17,
            ["+", ["*", ["log2", ["get", "count"]], 4.8], 7.5],
          ],
        },
      });

      map.on("click", (e) => {
        const clicked = map.queryRenderedFeatures(e.point, {
          layers: ["intersections", "intersections-highlight"],
        });
        if (clicked.length > 0) {
          const id = clicked[0].properties?.id;
          const record = intersectionsByIdRef.current?.get(id);
          if (record) {
            map.easeTo({
              center: [record.lng, record.lat],
              duration: 380,
            });
            onSelectRef.current?.(record.id);
          }
        }
      });

      map.on("mousemove", "intersections", (e) => {
        map.getCanvas().style.cursor = "pointer";
        const feat = e.features?.[0];
        if (!feat) return;
        const coords = feat.geometry.coordinates.slice();
        const label = feat.properties?.label || "Intersection";
        const count = Number(feat.properties?.count || 0);
        hoverPopup
          .setLngLat(coords)
          .setHTML(
            `<div class="tooltip-title">${escapeHtml(label)}</div>` +
              `<div class="tooltip-sub">${count} matching incident${
                count === 1 ? "" : "s"
              }</div>`
          )
          .addTo(map);
      });

      map.on("mouseleave", "intersections", () => {
        map.getCanvas().style.cursor = "";
        hoverPopup.remove();
      });

      setMapReady(true);
    });

    return () => {
      hoverPopup.remove();
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, []);

  // Sync GeoJSON data into MapLibre source whenever filtered intersections change
  useEffect(() => {
    if (!mapReady || !mapRef.current) return;
    const src = mapRef.current.getSource("intersections");
    if (src) {
      src.setData(geojson || EMPTY_COLLECTION);
    }
  }, [geojson, mapReady]);

  // Sync selected Council District / Neighborhood subtle boundary polygon
  useEffect(() => {
    if (!mapReady || !mapRef.current) return;
    const boundarySrc = mapRef.current.getSource("selected-boundary");
    if (boundarySrc) {
      boundarySrc.setData(boundaryGeojson || EMPTY_COLLECTION);
    }
  }, [boundaryGeojson, mapReady]);

  // Sync highlighted intersection filter
  useEffect(() => {
    if (!mapReady || !mapRef.current) return;
    if (mapRef.current.getLayer("intersections-highlight")) {
      mapRef.current.setFilter("intersections-highlight", [
        "==",
        ["get", "id"],
        selectedId || "__none__",
      ]);
    }
  }, [selectedId, mapReady]);

  // Smoothly frame viewport when user selects a Council District or Neighborhood
  useEffect(() => {
    if (!mapReady || !mapRef.current) return;
    if (!areaFocusKey || areaFocusKey === "::") {
      fittedFocusKeyRef.current = "::";
      return;
    }
    if (fittedFocusKeyRef.current === areaFocusKey) return;
    if (!areaBounds) return;

    fittedFocusKeyRef.current = areaFocusKey;
    const [[minLng, minLat], [maxLng, maxLat]] = areaBounds;
    const map = mapRef.current;

    if (
      Math.abs(maxLng - minLng) < 0.0002 &&
      Math.abs(maxLat - minLat) < 0.0002
    ) {
      map.flyTo({
        center: [minLng, minLat],
        zoom: 15,
        duration: 650,
      });
    } else {
      map.fitBounds(areaBounds, {
        padding: 64,
        maxZoom: 15.2,
        duration: 650,
      });
    }
  }, [areaFocusKey, areaBounds, mapReady]);

  const handleSelectAddress = (loc) => {
    const map = mapRef.current;
    if (!map) return;

    if (markerRef.current) {
      markerRef.current.remove();
    }

    const pin = document.createElement("div");
    pin.className = "searched-address-pin";
    pin.title = loc.fullAddress;

    markerRef.current = new maplibregl.Marker({ element: pin })
      .setLngLat([loc.lng, loc.lat])
      .addTo(map);

    map.flyTo({
      center: [loc.lng, loc.lat],
      zoom: Math.max(map.getZoom(), 15.2),
      duration: 850,
    });
  };

  const handleClearAddress = () => {
    if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }
  };

  return (
    <div className="map-shell">
      <AddressSearch
        onSelectLocation={handleSelectAddress}
        onClearLocation={handleClearAddress}
      />
      <div ref={containerRef} id="map" className="map-canvas" />
    </div>
  );
};

export default MapView;
