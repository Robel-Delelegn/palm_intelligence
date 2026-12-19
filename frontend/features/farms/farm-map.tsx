"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import maplibregl, { type Map as MapLibreMap, type Marker } from "maplibre-gl";
import { visibleWindow, type MapWindow } from "@/lib/maps/map-scan";
import type { Farm, Palm, ScreeningResult } from "@/lib/api/client";
import {
  priorityColor,
  priorityLabel,
} from "@/features/screening/screening-ui";
import {
  crownFeatures,
  farmBounds,
  PROVIDED_FARM_ID,
  PROVIDED_FARM_CENTER,
} from "@/lib/maps/geometry";
import { CompatibilityFarmMap } from "./compatibility-farm-map";
import { activeLanguage, translate, useT } from "@/lib/i18n/language";

let webglUnavailable = false;

export type MapView = "field" | "satellite";
export interface MapHandle {
  visibleArea: () => MapWindow | null;
  fit: () => void;
  locate: (palm: Palm) => void;
  zoom: (delta: number) => void;
  north: () => void;
}

export interface FarmMapProps {
  farm: Farm;
  palms: Palm[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  view: MapView;
  showCrowns: boolean;
  showLabels: boolean;
  onReady: (ready: boolean) => void;
  onSatelliteError: () => void;
  screening: Record<string, ScreeningResult>;
  visiblePalmIds: Set<string>;
}

export const FarmMap = forwardRef<MapHandle, FarmMapProps>(function FarmMap(
  {
    farm,
    palms,
    selectedId,
    onSelect,
    view,
    showCrowns,
    showLabels,
    onSatelliteError,
    onReady,
    screening,
    visiblePalmIds,
  },
  ref,
) {
  const t = useT();
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const compatibleMap = useRef<MapHandle>(null);
  const markers = useRef(
    new Map<string, { marker: Marker; element: HTMLButtonElement }>(),
  );
  const callbacks = useRef({ onSelect, onSatelliteError });
  const state = useRef({
    selectedId,
    view,
    showCrowns,
    showLabels,
    screening,
    visiblePalmIds,
  });
  const [mapFailed, setMapFailed] = useState(false);

  callbacks.current = { onSelect, onSatelliteError };
  state.current = {
    selectedId,
    view,
    showCrowns,
    showLabels,
    screening,
    visiblePalmIds,
  };

  const syncScreening = (instance: MapLibreMap) => {
    const current = state.current;
    markers.current.forEach(({ element }, id) => {
      const result = current.screening[id];
      element.dataset.priority = result?.status || "unassessed";
      element.style.setProperty(
        "--marker-color",
        result ? priorityColor[result.status] : "#e7f5ad",
      );
      element.hidden = !current.visiblePalmIds.has(id);
      const label = element.querySelector(".marker-label")?.textContent;
      element.setAttribute(
        "aria-label",
        `${translate(activeLanguage(), "Select palm {label}", { label: label ?? "" })}${result ? `, ${translate(activeLanguage(), priorityLabel[result.status])}` : ""}`,
      );
    });
    if (!instance.getLayer("crown-line")) return;
    const crowns = crownFeatures(palms);
    crowns.features = crowns.features.filter((feature) =>
      current.visiblePalmIds.has(feature.properties?.palm_id),
    );
    for (const feature of crowns.features) {
      const result = current.screening[feature.properties?.palm_id];
      feature.properties = {
        ...feature.properties,
        color: result ? priorityColor[result.status] : "#e7f5ad",
      };
    }
    (instance.getSource("crowns") as maplibregl.GeoJSONSource).setData(crowns);
    instance.setPaintProperty("crown-line", "line-color", ["get", "color"]);
    instance.setPaintProperty("crown-fill", "fill-color", ["get", "color"]);
    instance.setPaintProperty("crown-fill", "fill-opacity", 0.12);
  };

  const padding = () => ({
    top: (container.current?.clientWidth || 800) < 500 ? 110 : 90,
    bottom: (container.current?.clientWidth || 800) < 500 ? 220 : 140,
    left: (container.current?.clientWidth || 800) < 500 ? 32 : 70,
    right: (container.current?.clientWidth || 800) < 500 ? 44 : 85,
  });

  const fit = () => {
    if (compatibleMap.current) {
      compatibleMap.current.fit();
      return;
    }
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    map.current?.fitBounds(farmBounds(farm), {
      padding: padding(),
      duration: reduce ? 0 : 700,
      maxZoom: 20,
    });
  };

  useImperativeHandle(ref, () => ({
    fit,
    visibleArea() {
      if (compatibleMap.current) return compatibleMap.current.visibleArea();
      return map.current ? visibleWindow(map.current) : null;
    },
    locate(palm) {
      if (compatibleMap.current) {
        compatibleMap.current.locate(palm);
        return;
      }
      const reduce = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      map.current?.easeTo({
        center: [palm.longitude, palm.latitude],
        zoom: Math.max(map.current.getZoom(), 19.4),
        duration: reduce ? 0 : 650,
      });
    },
    zoom(delta) {
      if (compatibleMap.current) {
        compatibleMap.current.zoom(delta);
        return;
      }
      map.current?.zoomTo(map.current.getZoom() + delta, { duration: 250 });
    },
    north() {
      if (compatibleMap.current) {
        compatibleMap.current.north();
        return;
      }
      map.current?.resetNorth({ duration: 350 });
    },
  }));

  useEffect(() => {
    if (!container.current) return;
    if (webglUnavailable) {
      setMapFailed(true);
      return;
    }
    let instance: MapLibreMap;
    const syncView = () => {
      const current = state.current;
      instance.setLayoutProperty(
        "satellite",
        "visibility",
        current.view === "satellite" ? "visible" : "none",
      );
      for (const layer of ["crown-fill", "crown-line"])
        instance.setLayoutProperty(
          layer,
          "visibility",
          current.showCrowns ? "visible" : "none",
        );
      instance.setPaintProperty(
        "farm-line",
        "line-color",
        current.view === "field" ? "#496a48" : "#e7f5ad",
      );
      instance.setPaintProperty(
        "farm-fill",
        "fill-opacity",
        current.view === "field" ? 0.08 : 0.015,
      );
    };
    setMapFailed(false);
    try {
      instance = new maplibregl.Map({
        container: container.current,
        style: {
          version: 8,
          sources: {
            imagery: {
              type: "raster",
              tiles: [
                "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
              ],
              tileSize: 256,
              // The demo location has imagery through level 18. Level 19 returns
              // a successful HTTP response containing a "not available" tile.
              maxzoom: 18,
              attribution:
                'Imagery © <a href="https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9" target="_blank" rel="noopener noreferrer">Esri, Vantor, Earthstar Geographics & GIS User Community</a>',
            },
            boundary: {
              type: "geojson",
              data: {
                type: "Feature",
                geometry: farm.boundary,
                properties: {},
              },
            },
            corners: {
              type: "geojson",
              data: {
                type: "FeatureCollection",
                features: farm.boundary.coordinates[0]
                  .slice(0, -1)
                  .map((coordinates) => ({
                    type: "Feature",
                    geometry: { type: "Point", coordinates },
                    properties: {},
                  })),
              },
            },
            crowns: { type: "geojson", data: crownFeatures(palms) },
          },
          layers: [
            {
              id: "satellite",
              type: "raster",
              source: "imagery",
              layout: {
                visibility:
                  state.current.view === "satellite" ? "visible" : "none",
              },
              paint: { "raster-saturation": -0.25 },
            },
            {
              id: "farm-fill",
              type: "fill",
              source: "boundary",
              paint: { "fill-color": "#6f9473", "fill-opacity": 0.16 },
            },
            {
              id: "farm-line",
              type: "line",
              source: "boundary",
              paint: {
                "line-color": "#6c8768",
                "line-width": 2,
                "line-dasharray": [5, 3],
              },
            },
            {
              id: "farm-corners",
              type: "circle",
              source: "corners",
              paint: {
                "circle-radius": 3,
                "circle-color": "#e7f5ad",
                "circle-stroke-color": "#4b6039",
                "circle-stroke-width": 2,
              },
            },
            {
              id: "crown-fill",
              type: "fill",
              source: "crowns",
              paint: { "fill-color": "#e7f5ad", "fill-opacity": 0.07 },
            },
            {
              id: "crown-line",
              type: "line",
              source: "crowns",
              paint: {
                "line-color": "#e7f5ad",
                "line-width": 1,
                "line-opacity": 0.8,
              },
            },
          ],
        },
        bounds: farmBounds(farm),
        fitBoundsOptions: { padding: padding(), maxZoom: 20 },
        minZoom: 2,
        maxZoom: 22,
        attributionControl: false,
        pitchWithRotate: false,
        dragRotate: false,
        touchPitch: false,
        canvasContextAttributes: { antialias: true },
      });
    } catch (error) {
      if (error instanceof Error && /WebGL|webgl/i.test(error.message))
        webglUnavailable = true;
      console.warn(
        "Using the compatible farm map after renderer startup failed:",
        error,
      );
      setMapFailed(true);
      return;
    }
    map.current = instance;
    onReady(true);
    instance.addControl(
      new maplibregl.ScaleControl({ maxWidth: 85, unit: "metric" }),
      "bottom-left",
    );
    const attribution = new maplibregl.AttributionControl({ compact: true });
    instance.addControl(attribution, "bottom-right");
    instance.on("error", (event) => {
      if (
        (("sourceId" in event && event.sourceId === "imagery") ||
          event.error.message.includes("arcgisonline")) &&
        state.current.view === "satellite"
      )
        callbacks.current.onSatelliteError();
    });
    instance.on("load", () => {
      if (instance !== map.current) return;
      syncView();
      syncScreening(instance);
    });

    for (const palm of palms) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `palm-marker${palm.palm_id === state.current.selectedId ? " is-selected" : ""}`;
      button.setAttribute(
        "aria-label",
        translate(activeLanguage(), "Select palm {label}", {
          label: palm.label,
        }),
      );
      button.setAttribute(
        "aria-pressed",
        String(palm.palm_id === state.current.selectedId),
      );
      // Static icon only; record text is assigned through textContent below.
      button.innerHTML =
        '<span class="marker-center"></span><span class="marker-label"></span>';
      const label = button.querySelector(".marker-label") as HTMLElement;
      label.textContent = palm.label;
      label.hidden = !state.current.showLabels;
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        callbacks.current.onSelect(palm.palm_id);
      });
      const marker = new maplibregl.Marker({
        element: button,
        anchor: "center",
      })
        .setLngLat([palm.longitude, palm.latitude])
        .addTo(instance);
      markers.current.set(palm.palm_id, { marker, element: button });
    }
    if (farm.farm_id === PROVIDED_FARM_ID) {
      const pin = document.createElement("div");
      pin.className = "farm-center-pin";
      pin.setAttribute(
        "aria-label",
        "User-provided farm location: 23.078278 north, 54.107833 east",
      );
      pin.innerHTML =
        '<span class="farm-center-dot"></span><span class="farm-center-label">Farm location</span>';
      new maplibregl.Marker({ element: pin })
        .setLngLat(PROVIDED_FARM_CENTER)
        .addTo(instance);
      pin.setAttribute("role", "img");
      pin.tabIndex = -1;
    }
    let narrow = container.current.clientWidth < 500;
    const observer = new ResizeObserver(() => {
      instance.resize();
      const nextNarrow = (container.current?.clientWidth || 800) < 500;
      if (nextNarrow !== narrow) {
        narrow = nextNarrow;
        instance.fitBounds(farmBounds(farm), {
          padding: padding(),
          duration: 0,
          maxZoom: 20,
        });
      }
    });
    observer.observe(container.current);
    const activeMarkers = markers.current;
    return () => {
      observer.disconnect();
      activeMarkers.forEach((item) => item.marker.remove());
      activeMarkers.clear();
      instance.remove();
      map.current = null;
      onReady(false);
    };
  }, [farm, palms, onReady]);

  useEffect(() => {
    markers.current.forEach(({ element }, id) => {
      element.classList.toggle("is-selected", id === selectedId);
      element.setAttribute("aria-pressed", String(id === selectedId));
      (element.querySelector(".marker-label") as HTMLElement).hidden =
        !showLabels;
    });
    if (!map.current?.getLayer("satellite")) return;
    map.current.setLayoutProperty(
      "satellite",
      "visibility",
      view === "satellite" ? "visible" : "none",
    );
    for (const layer of ["crown-fill", "crown-line"])
      map.current.setLayoutProperty(
        layer,
        "visibility",
        showCrowns ? "visible" : "none",
      );
    map.current.setPaintProperty(
      "farm-line",
      "line-color",
      view === "field" ? "#496a48" : "#e7f5ad",
    );
    map.current.setPaintProperty(
      "farm-fill",
      "fill-opacity",
      view === "field" ? 0.08 : 0.015,
    );
  }, [selectedId, view, showCrowns, showLabels]);

  useEffect(() => {
    if (map.current) syncScreening(map.current);
    const pin = container.current?.querySelector(".farm-center-pin");
    const label = pin?.querySelector(".farm-center-label");
    if (pin && label) {
      pin.setAttribute(
        "aria-label",
        t("User-provided farm location: 23.078278 north, 54.107833 east"),
      );
      label.textContent = t("Farm location");
    }
  }, [screening, visiblePalmIds, t]);

  if (mapFailed)
    return (
      <CompatibilityFarmMap
        ref={compatibleMap}
        farm={farm}
        palms={palms}
        selectedId={selectedId}
        onSelect={onSelect}
        view={view}
        showCrowns={showCrowns}
        showLabels={showLabels}
        onReady={onReady}
        onSatelliteError={onSatelliteError}
        screening={screening}
        visiblePalmIds={visiblePalmIds}
      />
    );

  return (
    <div className={`map-canvas-wrap ${view}-active`}>
      <div
        ref={container}
        className="map-canvas"
        role="region"
        aria-label={t(
          "Interactive farm map. Use arrow keys to pan, plus or minus to zoom, or select a palm from the directory.",
        )}
      />
    </div>
  );
});
