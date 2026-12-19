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
  type ImageSource,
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
import {
  visibleSuggestionIds,
  type Coordinate,
} from "@/lib/maps/registration-geometry";
import {
  visibleWindow,
  satelliteTiles,
  type MapWindow,
} from "@/lib/maps/map-scan";
import { farmBounds } from "@/lib/maps/geometry";
import { useT } from "@/lib/i18n/language";

export interface RegistrationMapHandle {
  visibleArea: () => MapWindow | null;
  focusScan: (view: MapWindow) => void;
  visibleSuggestions: () => Set<string>;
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
  onMapReady: (value: boolean) => void;
  onReviewReady: (value: boolean) => void;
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
    const reviewTileCount = useRef(0);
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
      visibleArea: () => (map.current ? visibleWindow(map.current) : null),
      focusScan: (view) => {
        const [sw, ne] = bounds();
        const xs = view.map((p) => p[0]),
          ys = view.map((p) => p[1]);
        const w = Math.max(sw[0], Math.min(...xs)),
          e = Math.min(ne[0], Math.max(...xs));
        const s = Math.max(sw[1], Math.min(...ys)),
          n = Math.min(ne[1], Math.max(...ys));
        if (w < e && s < n)
          map.current?.fitBounds(
            [
              [w, s],
              [e, n],
            ],
            { padding: 40, duration: 0, maxZoom: 21 },
          );
      },
      visibleSuggestions: () => {
        const instance = map.current;
        if (
          !instance ||
          !ready ||
          failed ||
          instance.isMoving() ||
          !instance.getLayer("suggestion-markers") ||
          !instance.isSourceLoaded("suggestion-points")
        )
          return new Set<string>();
        const canvas = instance.getCanvas();
        return visibleSuggestionIds(
          instance
            .queryRenderedFeatures({ layers: ["suggestion-markers"] })
            .map((f) => f.properties?.id),
          latest.current.suggestions,
          (point) => instance.project(point),
          canvas.clientWidth,
          canvas.clientHeight,
        );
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
                tiles: [satelliteTiles],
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
              "palm-points": {
                type: "geojson",
                data: { type: "FeatureCollection", features: [] },
              },
              "suggestion-points": {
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
              {
                id: "palm-markers",
                type: "circle",
                source: "palm-points",
                paint: {
                  "circle-radius": ["case", ["get", "selected"], 6, 4],
                  "circle-color": [
                    "case",
                    ["get", "selected"],
                    "#ffffff",
                    "#e3f3ac",
                  ],
                  "circle-stroke-color": "#284d39",
                  "circle-stroke-width": 1.5,
                },
              },
              {
                id: "suggestion-markers",
                type: "circle",
                source: "suggestion-points",
                paint: {
                  "circle-radius": [
                    "interpolate",
                    ["linear"],
                    ["zoom"],
                    17,
                    5,
                    20,
                    13,
                  ],
                  "circle-color": [
                    "case",
                    ["get", "selected"],
                    "#663808",
                    "#bd6b20",
                  ],
                  "circle-stroke-color": [
                    "case",
                    ["get", "selected"],
                    "#ffcf81",
                    "#ffffff",
                  ],
                  "circle-stroke-width": ["case", ["get", "selected"], 3, 2],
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
      // Style layers are usable before reference imagery finishes loading.
      instance.on("style.load", () => setReady(true));
      if (instance.getSource("boundary")) setReady(true);
      instance.on("webglcontextlost", () => setFailed(true));
      instance.on("webglcontextrestored", () => setFailed(false));
      instance.on("error", (e) => {
        if (
          ("sourceId" in e && e.sourceId === "imagery") ||
          e.error.message.includes("arcgisonline")
        )
          setImageryFailed(true);
      });
      instance.on("click", (e) => {
        if (latest.current.step === "area" || latest.current.pending) {
          latest.current.onPoint([e.lngLat.lng, e.lngLat.lat]);
          return;
        }
        const layers = ["suggestion-markers", "palm-markers"].filter((id) =>
          instance.getLayer(id),
        );
        const feature = instance.queryRenderedFeatures(e.point, { layers })[0];
        const id = feature?.properties?.id;
        if (typeof id === "string") {
          if (feature.source === "suggestion-points")
            latest.current.onSelectSuggestion(id);
          else latest.current.onSelect(id);
          return;
        }
        latest.current.onPoint([e.lngLat.lng, e.lngLat.lat]);
      });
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
        map.current.fitBounds(bounds(), {
          padding: 48,
          duration: 0,
          maxZoom: 20,
        });
    }, [ready, props.step]);

    useEffect(() => {
      if (!ready || !map.current) return;
      props.onMapReady(!failed);
      map.current.getCanvas().style.cursor =
        props.drawing || props.step === "area" ? "crosshair" : "grab";
    }, [ready, failed, props.drawing, props.step, props.onMapReady]);

    useEffect(() => {
      if (!ready || !map.current) return;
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
      (map.current.getSource("palm-points") as GeoJSONSource).setData({
        type: "FeatureCollection",
        features: props.palms.map((p) => ({
          type: "Feature",
          geometry: { type: "Point", coordinates: [p.longitude, p.latitude] },
          properties: {
            id: p.palm_id,
            selected: p.palm_id === props.selectedId,
          },
        })),
      });
    }, [ready, props.palms, props.selectedId]);

    useEffect(() => {
      if (!ready || !map.current) return;
      const instance = map.current;
      props.onReviewReady(false);
      if (failed) return;
      for (let index = 0; index < reviewTileCount.current; index++) {
        const id = `uploaded-review-${index}`;
        if (instance.getLayer(id)) instance.removeLayer(id);
        if (instance.getSource(id)) instance.removeSource(id);
      }
      reviewTileCount.current = 0;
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
            maxzoom: 19,
            paint: { "raster-opacity": imageryFailed ? 1 : 0 },
          },
          "area-fill",
        );
        props.imagePreview.review_tiles.forEach((tile, index) => {
          const id = `uploaded-review-${index}`;
          instance.addSource(id, {
            type: "image",
            url: tile.data_url,
            coordinates: tile.corners,
          });
          instance.addLayer(
            {
              id,
              type: "raster",
              source: id,
              minzoom: 19,
              paint: { "raster-opacity": imageryFailed ? 1 : 0 },
            },
            "area-fill",
          );
        });
        reviewTileCount.current = props.imagePreview.review_tiles.length;
        const sources = [
          "uploaded-preview",
          ...props.imagePreview.review_tiles.map(
            (_, i) => "uploaded-review-" + i,
          ),
        ];
        const moving = () => props.onReviewReady(false);
        const checkImages = () => {
          if (
            !instance.isMoving() &&
            instance.isSourceLoaded("suggestion-points") &&
            sources.every(
              (id) =>
                instance.isSourceLoaded(id) &&
                instance.getSource<ImageSource>(id)?.image,
            )
          ) {
            props.onReviewReady(true);
          }
        };
        instance.on("movestart", moving);
        instance.on("render", checkImages);
        return () => {
          instance.off("movestart", moving);
          instance.off("render", checkImages);
        };
      }
    }, [ready, failed, props.imagePreview, props.step, props.onReviewReady]);

    useEffect(() => {
      if (!ready || !map.current) return;
      const instance = map.current;
      if (instance.getLayer("uploaded-preview"))
        instance.setPaintProperty(
          "uploaded-preview",
          "raster-opacity",
          imageryFailed ? 1 : 0,
        );
      for (let index = 0; index < reviewTileCount.current; index++) {
        const id = `uploaded-review-${index}`;
        if (instance.getLayer(id))
          instance.setPaintProperty(
            id,
            "raster-opacity",
            imageryFailed ? 1 : 0,
          );
      }
    }, [ready, imageryFailed, props.imagePreview, props.step]);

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
      (map.current.getSource("suggestion-points") as GeoJSONSource).setData({
        type: "FeatureCollection",
        features: props.suggestions.map((item) => ({
          type: "Feature",
          geometry: {
            type: "Point",
            coordinates: [item.longitude, item.latitude],
          },
          properties: {
            id: item.suggestion_id,
            selected: item.suggestion_id === props.selectedSuggestionId,
          },
        })),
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
                  props.imagePreview
                    ? "The reference map could not load. You can still review your image."
                    : "Satellite imagery could not load. Check your connection before marking palms.",
                )}
          </div>
        )}
      </div>
    );
  },
);
