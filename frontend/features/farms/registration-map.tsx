"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import maplibregl, {
  type GeoJSONSource,
  type Map as LibreMap,
  type Marker,
} from "maplibre-gl";
import circle from "@turf/circle";
import type { FeatureCollection } from "geojson";
import type {
  DraftPalm,
  Farm,
  PalmSuggestion,
  PalmSuggestionResult,
} from "@/lib/api/client";
import type { Coordinate } from "@/lib/maps/registration-geometry";
import { farmBounds } from "@/lib/maps/geometry";
import { activeLanguage, translate, useT } from "@/lib/i18n/language";

export interface RegistrationMapHandle {
  fit: () => void;
  zoom: (delta: number) => void;
  center: () => Coordinate | null;
  locate: (point: Coordinate) => void;
}
interface Props {
  boundary: Farm["boundary"];
  center: Coordinate;
  step: "area" | "palms";
  palms: DraftPalm[];
  suggestions: PalmSuggestion[];
  selectedSuggestionId: string | null;
  imagePreview: PalmSuggestionResult["preview"] | null;
  selectedId: string | null;
  drawing: boolean;
  pending: { center: Coordinate; radius: number } | null;
  onPoint: (point: Coordinate) => void;
  onMove: (point: Coordinate) => void;
  onSelect: (id: string) => void;
  onSelectSuggestion: (id: string) => void;
  onCenter: (point: Coordinate) => void;
}

export const RegistrationMap = forwardRef<RegistrationMapHandle, Props>(
  function RegistrationMap(props, ref) {
    const t = useT();
    const container = useRef<HTMLDivElement>(null);
    const map = useRef<LibreMap | null>(null);
    const centerMarker = useRef<Marker | null>(null);
    const markers = useRef<Marker[]>([]);
    const suggestionMarkers = useRef<Marker[]>([]);
    const latest = useRef(props);
    latest.current = props;
    const [ready, setReady] = useState(false);
    const [failed, setFailed] = useState(false);
    const [imageryFailed, setImageryFailed] = useState(false);
    const bounds = () =>
      farmBounds({ boundary: latest.current.boundary } as Farm);
    const fit = () =>
      map.current?.fitBounds(bounds(), {
        padding: 64,
        duration: 400,
        maxZoom: 19,
      });
    useImperativeHandle(ref, () => ({
      fit,
      zoom: (delta) =>
        map.current?.zoomTo(map.current.getZoom() + delta, { duration: 200 }),
      center: () => {
        const point = map.current?.getCenter();
        return point ? [point.lng, point.lat] : null;
      },
      locate: (point) =>
        map.current?.easeTo({ center: point, zoom: 20, duration: 400 }),
    }));

    useEffect(() => {
      if (!container.current) return;
      let instance: LibreMap;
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
                maxzoom: 18,
                attribution:
                  'Imagery © <a href="https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9" target="_blank" rel="noopener noreferrer">Esri, Vantor, Earthstar Geographics & GIS User Community</a>',
              },
              boundary: {
                type: "geojson",
                data: {
                  type: "Feature",
                  geometry: latest.current.boundary,
                  properties: {},
                },
              },
              crowns: {
                type: "geojson",
                data: { type: "FeatureCollection", features: [] },
              },
              suggestions: {
                type: "geojson",
                data: { type: "FeatureCollection", features: [] },
              },
              pending: {
                type: "geojson",
                data: { type: "FeatureCollection", features: [] },
              },
            },
            layers: [
              {
                id: "background",
                type: "background",
                paint: { "background-color": "#34483d" },
              },
              { id: "satellite", type: "raster", source: "imagery" },
              {
                id: "area-fill",
                type: "fill",
                source: "boundary",
                paint: { "fill-color": "#e3f3ac", "fill-opacity": 0.04 },
              },
              {
                id: "area-line",
                type: "line",
                source: "boundary",
                paint: {
                  "line-color": "#e3f3ac",
                  "line-width": 2,
                  "line-dasharray": [5, 3],
                },
              },
              {
                id: "crown-fill",
                type: "fill",
                source: "crowns",
                paint: { "fill-color": "#d9f69a", "fill-opacity": 0.16 },
              },
              {
                id: "crown-line",
                type: "line",
                source: "crowns",
                paint: {
                  "line-color": [
                    "case",
                    ["==", ["get", "selected"], true],
                    "#ffffff",
                    "#e3f3ac",
                  ],
                  "line-width": [
                    "case",
                    ["==", ["get", "selected"], true],
                    3,
                    1.8,
                  ],
                },
              },
              {
                id: "suggestion-fill",
                type: "fill",
                source: "suggestions",
                paint: { "fill-color": "#ffbc5b", "fill-opacity": 0.18 },
              },
              {
                id: "suggestion-line",
                type: "line",
                source: "suggestions",
                paint: {
                  "line-color": [
                    "case",
                    ["==", ["get", "selected"], true],
                    "#ffffff",
                    "#ffbc5b",
                  ],
                  "line-width": [
                    "case",
                    ["==", ["get", "selected"], true],
                    3,
                    2,
                  ],
                  "line-dasharray": [3, 2],
                },
              },
              {
                id: "pending-fill",
                type: "fill",
                source: "pending",
                paint: { "fill-color": "#ffffff", "fill-opacity": 0.12 },
              },
              {
                id: "pending-line",
                type: "line",
                source: "pending",
                paint: {
                  "line-color": "#ffffff",
                  "line-width": 2,
                  "line-dasharray": [3, 2],
                },
              },
            ],
          },
          bounds: bounds(),
          fitBoundsOptions: { padding: 64 },
          maxZoom: 22,
          minZoom: 3,
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
          attributionControl: false,
        });
      } catch {
        setFailed(true);
        return;
      }
      map.current = instance;
      instance.addControl(
        new maplibregl.ScaleControl({ maxWidth: 90 }),
        "bottom-left",
      );
      instance.addControl(
        new maplibregl.AttributionControl({ compact: true }),
        "bottom-right",
      );
      instance.on("load", () => setReady(true));
      instance.on("error", (e) => {
        if (
          ("sourceId" in e && e.sourceId === "imagery") ||
          e.error.message.includes("arcgisonline")
        )
          setImageryFailed(true);
      });
      instance.on("click", (e) =>
        latest.current.onPoint([e.lngLat.lng, e.lngLat.lat]),
      );
      instance.on("mousemove", (e) =>
        latest.current.onMove([e.lngLat.lng, e.lngLat.lat]),
      );
      const pin = document.createElement("button");
      pin.type = "button";
      pin.className = "registration-center";
      pin.setAttribute(
        "aria-label",
        t("Farm center. Drag to move the selected area."),
      );
      pin.textContent = "+";
      pin.addEventListener("click", (event) => event.stopPropagation());
      const marker = new maplibregl.Marker({ element: pin, draggable: true })
        .setLngLat(latest.current.center)
        .addTo(instance);
      marker.on("dragend", () => {
        const point = marker.getLngLat();
        latest.current.onCenter([point.lng, point.lat]);
        marker.setLngLat(latest.current.center);
      });
      centerMarker.current = marker;
      const observer = new ResizeObserver(() => instance.resize());
      observer.observe(container.current);
      return () => {
        observer.disconnect();
        markers.current.forEach((m) => m.remove());
        markers.current = [];
        suggestionMarkers.current.forEach((m) => m.remove());
        suggestionMarkers.current = [];
        marker.remove();
        instance.remove();
        map.current = null;
      };
    }, []);

    useEffect(() => {
      if (!ready || !map.current) return;
      (map.current.getSource("boundary") as GeoJSONSource).setData({
        type: "Feature",
        geometry: props.boundary,
        properties: {},
      });
      centerMarker.current?.setLngLat(props.center);
      if (props.step === "area") fit();
    }, [ready, props.boundary, props.center]);

    useEffect(() => {
      if (!ready || !map.current) return;
      const area = props.step === "area";
      if (centerMarker.current)
        centerMarker.current.getElement().hidden = !area;
      if (area) fit();
      else
        map.current.easeTo({
          center: latest.current.center,
          zoom: 19,
          duration: 600,
        });
    }, [ready, props.step]);

    useEffect(() => {
      if (!ready || !map.current) return;
      map.current.getCanvas().style.cursor =
        props.drawing || props.step === "area" ? "crosshair" : "grab";
      const data: FeatureCollection = {
        type: "FeatureCollection",
        features: props.palms.flatMap((p) =>
          p.crown_radius_m == null
            ? []
            : [
                circle([p.longitude, p.latitude], p.crown_radius_m / 1000, {
                  steps: 64,
                  properties: { selected: p.palm_id === props.selectedId },
                }),
              ],
        ),
      };
      (map.current.getSource("crowns") as GeoJSONSource).setData(data);
      markers.current.forEach((marker) => marker.remove());
      markers.current = props.palms.map((p) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = `registration-palm${p.palm_id === props.selectedId ? " selected" : ""}`;
        button.setAttribute(
          "aria-label",
          translate(activeLanguage(), "Edit palm {label}", { label: p.label }),
        );
        button.textContent = p.label;
        button.addEventListener("click", (e) => {
          e.stopPropagation();
          latest.current.onSelect(p.palm_id);
        });
        return new maplibregl.Marker({ element: button, anchor: "center" })
          .setLngLat([p.longitude, p.latitude])
          .addTo(map.current!);
      });
    }, [ready, props.palms, props.selectedId, props.drawing, props.step, t]);

    useEffect(() => {
      if (!ready || !map.current) return;
      const instance = map.current;
      if (instance.getLayer("uploaded-preview"))
        instance.removeLayer("uploaded-preview");
      if (instance.getSource("uploaded-preview"))
        instance.removeSource("uploaded-preview");
      if (props.imagePreview && props.step === "palms") {
        instance.addSource("uploaded-preview", {
          type: "image",
          url: props.imagePreview.data_url,
          coordinates: props.imagePreview.corners,
        });
        instance.addLayer(
          {
            id: "uploaded-preview",
            type: "raster",
            source: "uploaded-preview",
            paint: { "raster-opacity": 0.95 },
          },
          "area-fill",
        );
      }
    }, [ready, props.imagePreview, props.step]);

    useEffect(() => {
      if (!ready || !map.current) return;
      const data: FeatureCollection = {
        type: "FeatureCollection",
        features: props.suggestions.map((item) =>
          circle([item.longitude, item.latitude], item.crown_radius_m / 1000, {
            steps: 64,
            properties: {
              selected: item.suggestion_id === props.selectedSuggestionId,
            },
          }),
        ),
      };
      (map.current.getSource("suggestions") as GeoJSONSource).setData(data);
      suggestionMarkers.current.forEach((marker) => marker.remove());
      suggestionMarkers.current = props.suggestions.map((item, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = `registration-suggestion${item.suggestion_id === props.selectedSuggestionId ? " selected" : ""}`;
        button.textContent = String(index + 1);
        button.setAttribute(
          "aria-label",
          translate(activeLanguage(), "Review suggestion {number}", {
            number: index + 1,
          }),
        );
        button.addEventListener("click", (event) => {
          event.stopPropagation();
          latest.current.onSelectSuggestion(item.suggestion_id);
        });
        return new maplibregl.Marker({ element: button, anchor: "center" })
          .setLngLat([item.longitude, item.latitude])
          .addTo(map.current!);
      });
    }, [ready, props.suggestions, props.selectedSuggestionId]);

    useEffect(() => {
      if (!ready || !map.current) return;
      (map.current.getSource("pending") as GeoJSONSource).setData({
        type: "FeatureCollection",
        features: props.pending
          ? [
              circle(props.pending.center, props.pending.radius / 1000, {
                steps: 64,
              }),
            ]
          : [],
      });
    }, [ready, props.pending]);

    return (
      <div className="registration-map-wrap">
        <div
          ref={container}
          className="registration-map"
          role="region"
          aria-label={t(
            "Registration map. Use arrow keys to pan and plus or minus to zoom. Use the map center button to place a palm with the keyboard.",
          )}
        />
        {props.step === "palms" && props.drawing && (
          <div className="registration-crosshair" aria-hidden="true" />
        )}
        {(failed || imageryFailed) && (
          <div className="registration-map-error" role="alert">
            {failed
              ? t(
                  "The map needs WebGL to start. Reopen this page in a browser with WebGL enabled.",
                )
              : t(
                  "Satellite imagery could not load. Check your connection before marking palms.",
                )}
          </div>
        )}
      </div>
    );
  },
);
