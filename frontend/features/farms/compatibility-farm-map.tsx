"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import L from "leaflet";
import type { FarmMapProps, MapHandle } from "./farm-map";
import { farmBounds } from "@/lib/maps/geometry";
import {
  priorityColor,
  priorityLabel,
} from "@/features/screening/screening-ui";
import { activeLanguage, translate, useT } from "@/lib/i18n/language";

/** Same farm records and imagery, drawn with image tiles and SVG when WebGL is unavailable. */
export const CompatibilityFarmMap = forwardRef<MapHandle, FarmMapProps>(
  function CompatibilityFarmMap(props, ref) {
    const t = useT();
    const container = useRef<HTMLDivElement>(null);
    const map = useRef<L.Map | null>(null);
    const latest = useRef(props);
    latest.current = props;
    const layers = useRef<{
      imagery: L.TileLayer;
      boundary: L.GeoJSON;
      palms: Map<
        string,
        { marker: L.Marker; button: HTMLButtonElement; crown: L.Circle | null }
      >;
    } | null>(null);
    const bounds = () => {
      const [[west, south], [east, north]] = farmBounds(latest.current.farm);
      return L.latLngBounds([south, west], [north, east]);
    };
    function fit() {
      if (!map.current || !container.current) return;
      const narrow = container.current.clientWidth < 500;
      map.current.fitBounds(bounds(), {
        paddingTopLeft: [narrow ? 32 : 70, 90],
        paddingBottomRight: [narrow ? 44 : 85, narrow ? 180 : 120],
        maxZoom: 20,
        animate: false,
      });
    }
    function sync() {
      const instance = map.current;
      const current = latest.current;
      const records = layers.current;
      if (!instance || !records) return;
      if (current.view === "satellite") {
        if (!instance.hasLayer(records.imagery))
          records.imagery.addTo(instance);
      } else records.imagery.remove();
      records.boundary.setStyle({
        color: current.view === "field" ? "#496a48" : "#e7f5ad",
        fillOpacity: current.view === "field" ? 0.08 : 0.015,
      });
      for (const [id, item] of records.palms) {
        const visible = current.visiblePalmIds.has(id);
        const result = current.screening[id];
        const color = result ? priorityColor[result.status] : "#e7f5ad";
        item.button.classList.toggle("is-selected", current.selectedId === id);
        item.button.dataset.priority = result?.status || "unassessed";
        item.button.style.setProperty("--marker-color", color);
        item.button.setAttribute(
          "aria-pressed",
          String(current.selectedId === id),
        );
        const label = item.button.querySelector<HTMLElement>(".marker-label")!;
        label.hidden = !current.showLabels;
        item.button.setAttribute(
          "aria-label",
          `${translate(activeLanguage(), "Select palm {label}", { label: label.textContent ?? "" })}${result ? `, ${translate(activeLanguage(), priorityLabel[result.status])}` : ""}`,
        );
        if (visible && !instance.hasLayer(item.marker))
          item.marker.addTo(instance);
        if (!visible) item.marker.remove();
        if (item.crown) {
          item.crown.setStyle({ color, fillColor: color });
          if (visible && current.showCrowns && !instance.hasLayer(item.crown))
            item.crown.addTo(instance);
          if (!visible || !current.showCrowns) item.crown.remove();
        }
      }
    }
    useImperativeHandle(ref, () => ({
      fit,
      visibleArea() {
        const b = map.current?.getBounds();
        return b
          ? [
              [b.getWest(), b.getNorth()],
              [b.getEast(), b.getNorth()],
              [b.getEast(), b.getSouth()],
              [b.getWest(), b.getSouth()],
            ]
          : null;
      },
      locate(palm) {
        map.current?.setView(
          [palm.latitude, palm.longitude],
          Math.max(map.current.getZoom(), 19.4),
          { animate: false },
        );
      },
      zoom(delta) {
        if (map.current)
          map.current.setZoom(map.current.getZoom() + delta, {
            animate: false,
          });
      },
      north() {
        /* This renderer is always north-up. */
      },
    }));
    useEffect(() => {
      if (!container.current) return;
      const instance = L.map(container.current, {
        zoomControl: false,
        attributionControl: true,
        minZoom: 2,
        maxZoom: 22,
        zoomSnap: 0.1,
        zoomDelta: 0.5,
        zoomAnimation: false,
        fadeAnimation: false,
        markerZoomAnimation: false,
      });
      map.current = instance;
      const imagery = L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        {
          maxNativeZoom: 18,
          maxZoom: 22,
          attribution:
            'Imagery © <a href="https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9" target="_blank" rel="noopener noreferrer">Esri, Vantor, Earthstar Geographics & GIS User Community</a>',
        },
      );
      let reported = false;
      imagery.on("tileerror", () => {
        if (!reported && latest.current.view === "satellite") {
          reported = true;
          latest.current.onSatelliteError();
        }
      });
      const boundary = L.geoJSON(props.farm.boundary, {
        style: {
          color: "#e7f5ad",
          weight: 2,
          dashArray: "6 5",
          fillColor: "#6f9473",
          fillOpacity: 0.015,
        },
        interactive: false,
      }).addTo(instance);
      const palms = new Map<
        string,
        { marker: L.Marker; button: HTMLButtonElement; crown: L.Circle | null }
      >();
      for (const palm of props.palms) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "palm-marker";
        const center = document.createElement("span");
        center.className = "marker-center";
        const label = document.createElement("span");
        label.className = "marker-label";
        label.textContent = palm.label;
        button.append(center, label);
        L.DomEvent.disableClickPropagation(button);
        button.addEventListener("click", () =>
          latest.current.onSelect(palm.palm_id),
        );
        const marker = L.marker([palm.latitude, palm.longitude], {
          icon: L.divIcon({
            html: button,
            className: "compat-palm-icon",
            iconSize: [35, 35],
            iconAnchor: [17.5, 17.5],
          }),
          keyboard: false,
        });
        const crown =
          palm.crown_radius_m == null
            ? null
            : L.circle([palm.latitude, palm.longitude], {
                radius: palm.crown_radius_m,
                color: "#e7f5ad",
                weight: 1,
                fillOpacity: 0.12,
                interactive: false,
              });
        palms.set(palm.palm_id, { marker, button, crown });
      }
      layers.current = { imagery, boundary, palms };
      instance.attributionControl.setPrefix(false);
      L.control
        .scale({
          metric: true,
          imperial: false,
          maxWidth: 85,
          position: "bottomleft",
        })
        .addTo(instance);
      fit();
      latest.current.onReady(true);
      sync();
      let width = container.current.clientWidth;
      const observer = new ResizeObserver(() => {
        instance.invalidateSize({ pan: false });
        const next = container.current?.clientWidth || width;
        if (width < 500 !== next < 500) fit();
        width = next;
      });
      observer.observe(container.current);
      return () => {
        observer.disconnect();
        instance.remove();
        layers.current = null;
        map.current = null;
        latest.current.onReady(false);
      };
    }, [props.farm, props.palms]);
    useEffect(sync, [
      props.view,
      props.selectedId,
      props.showLabels,
      props.showCrowns,
      props.screening,
      props.visiblePalmIds,
      t,
    ]);
    return (
      <div className={`map-canvas-wrap ${props.view}-active`}>
        <div
          ref={container}
          className="map-canvas compatibility-map"
          role="region"
          aria-label={t(
            "Interactive farm map. Use arrow keys to pan, plus or minus to zoom, or select a palm from the directory.",
          )}
        />
      </div>
    );
  },
);
