"use client";
import { createId } from "@/lib/uuid";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import area from "@turf/area";
import {
  Check,
  CirclePlus,
  Crosshair,
  MapPin,
  Maximize2,
  Minus,
  MousePointer2,
  Plus,
  Save,
  SquareDashed,
  Trash2,
  TreePalm,
  ScanSearch,
  LoaderCircle,
  X,
} from "lucide-react";
import {
  findPalmSuggestions,
  saveRegistration,
  type DraftPalm,
  type Farm,
  type Palm,
  type PalmSuggestion,
  type PalmSuggestionResult,
  type Registration,
} from "@/lib/api/client";
import {
  coordinates,
  farmBounds,
  PROVIDED_FARM_CENTER,
} from "@/lib/maps/geometry";
import {
  distanceMeters,
  insideBoundary,
  parseCoordinates,
  squareBoundary,
  type Coordinate,
} from "@/lib/maps/registration-geometry";
import type { RegistrationMapHandle } from "./registration-map";
import { mapImage, type MapWindow } from "@/lib/maps/map-scan";
import { useT } from "@/lib/i18n/language";

const publicDemo = process.env.NEXT_PUBLIC_PALM_DEMO === "true";
const palmLimit = publicDemo ? 300 : 10000;

const RegistrationMap = dynamic(
  () => import("./registration-map").then((m) => m.RegistrationMap),
  { ssr: false },
);

type Props = {
  initialScan?: MapWindow;
  farm?: Farm;
  palms?: Palm[];
  onClose: () => void;
  onSaved: (farm: Farm) => void;
};

export function FarmRegistration({
  initialScan,
  farm,
  palms: existingPalms = [],
  onClose,
  onSaved,
}: Props) {
  const t = useT();
  const [farmId] = useState(() => farm?.farm_id || createId());
  const [name, setName] = useState(farm?.name || "");
  const [center, setCenter] = useState<Coordinate>(() => {
    if (!farm) return PROVIDED_FARM_CENTER;
    const [[w, s], [e, n]] = farmBounds(farm);
    return [(w + e) / 2, (s + n) / 2];
  });
  const [coordinateInput, setCoordinateInput] = useState(
    () => `${center[1].toFixed(7)}, ${center[0].toFixed(7)}`,
  );
  const [areaKm2, setAreaKm2] = useState(farm ? area(farm.boundary) / 1e6 : 1);
  const [boundary, setBoundary] = useState(
    farm?.boundary || squareBoundary(center, 1),
  );
  const [palms, setPalms] = useState<DraftPalm[]>(() =>
    existingPalms.map(
      ({
        palm_id,
        label,
        longitude,
        latitude,
        crown_radius_m,
        crown_radius_source,
        variety,
        age_years,
      }) => ({
        palm_id,
        label,
        longitude,
        latitude,
        crown_radius_m,
        crown_radius_source,
        variety,
        age_years,
      }),
    ),
  );
  const [step, setStep] = useState<"area" | "palms">(farm ? "palms" : "area");
  const [drawing, setDrawing] = useState(!farm);
  const [pending, setPending] = useState<{
    center: Coordinate;
    radius: number;
  } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const activeScan = useRef<AbortController | null>(null);
  const requestedView = useRef(initialScan);
  const [scanStatus, setScanStatus] = useState("");
  const [mapReady, setMapReady] = useState(false);
  const [reviewReady, setReviewReady] = useState(false);
  const [imagePreview, setImagePreview] = useState<
    PalmSuggestionResult["preview"] | null
  >(null);
  const [suggestions, setSuggestions] = useState<PalmSuggestion[]>([]);
  const [selectedSuggestionId, setSelectedSuggestionId] = useState<
    string | null
  >(null);
  const [finding, setFinding] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const map = useRef<RegistrationMapHandle>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const sequence = useRef(
    Math.max(
      0,
      ...existingPalms.map((p) => Number(p.label.replace(/^P/, "")) || 0),
    ),
  );
  const selected = palms.find((p) => p.palm_id === selectedId);
  const selectedSuggestion = suggestions.find(
    (item) => item.suggestion_id === selectedSuggestionId,
  );

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialog.current?.showModal();
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = oldOverflow;
      previous?.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [step]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(
    () => () => {
      activeScan.current?.abort();
    },
    [],
  );

  useEffect(() => {
    const view = requestedView.current;
    if (!mapReady || !view || !map.current) return;
    requestedView.current = undefined;
    map.current.focusScan(view);
    void findSuggestions(view);
  }, [mapReady]);

  function resetDetection() {
    setImagePreview(null);
    setReviewReady(false);
    setSuggestions([]);
    setSelectedSuggestionId(null);
    setScanStatus("");
    setError("");
  }

  function cancelScan() {
    activeScan.current?.abort();
    activeScan.current = null;
    setFinding(false);
    setScanStatus("");
  }

  function close() {
    if (saving || finding) return;
    if (dirty || pending || suggestions.length) setConfirmClose(true);
    else onClose();
  }
  function changeArea(nextCenter: Coordinate, nextArea: number) {
    try {
      const next = squareBoundary(nextCenter, nextArea);
      if (palms.some((p) => !insideBoundary([p.longitude, p.latitude], next)))
        throw new Error(
          t(
            "This area would leave a marked palm outside. Keep all palms inside the boundary, or remove those markings first.",
          ),
        );
      setCenter(nextCenter);
      setAreaKm2(nextArea);
      setBoundary(next);
      resetDetection();
      setCoordinateInput(
        `${nextCenter[1].toFixed(7)}, ${nextCenter[0].toFixed(7)}`,
      );
      setDirty(true);
      setError("");
      return true;
    } catch (err) {
      setError((err as Error).message);
      return false;
    }
  }
  function findLocation() {
    try {
      return changeArea(parseCoordinates(coordinateInput), areaKm2);
    } catch (err) {
      setError((err as Error).message);
      return false;
    }
  }
  function nextStep() {
    if (!name.trim()) {
      setError("Give your farm a name before continuing.");
      return;
    }
    // Preserve exact saved geometry unless the coordinate field has actually changed.
    const currentText = `${center[1].toFixed(7)}, ${center[0].toFixed(7)}`;
    if (coordinateInput !== currentText && !findLocation()) return;
    setStep("palms");
    setError("");
  }
  function commitPalm(point: Coordinate, radius: number) {
    if (!insideBoundary(point, boundary)) {
      setError("Mark the palm inside your chosen farm area.");
      return;
    }
    if (!Number.isFinite(radius) || radius < 0.5 || radius > 20) {
      setError(
        "Choose a crown radius between 0.5 and 20 metres. Zoom in to mark the edge accurately.",
      );
      return;
    }
    if (
      palms.some((p) => distanceMeters(point, [p.longitude, p.latitude]) < 0.5)
    ) {
      setError(
        "There is already a palm at this center. Select its marker to adjust the radius.",
      );
      return;
    }
    if (palms.length >= palmLimit) {
      setError(
        publicDemo
          ? "The demo supports up to 300 palms per farm."
          : "A farm can contain up to 10,000 marked palms.",
      );
      return;
    }
    sequence.current += 1;
    const palm: DraftPalm = {
      palm_id: createId(),
      label: `P${String(sequence.current).padStart(3, "0")}`,
      longitude: point[0],
      latitude: point[1],
      crown_radius_m: Math.round(radius * 10) / 10,
      crown_radius_source: "estimated",
    };
    setPalms((current) => [...current, palm]);
    setSelectedId(palm.palm_id);
    setPending(null);
    setDirty(true);
    setError("");
  }
  function markPoint(point: Coordinate) {
    if (saving || finding) return;
    if (step === "area") {
      changeArea(point, areaKm2);
      return;
    }
    if (!drawing) return;
    if (pending)
      commitPalm(pending.center, distanceMeters(pending.center, point));
    else if (!insideBoundary(point, boundary))
      setError("Choose a palm inside the outlined farm area.");
    else {
      setPending({ center: point, radius: 3 });
      setSelectedId(null);
      setSelectedSuggestionId(null);
      setError("");
    }
  }
  function changeRadius(radius: number) {
    if (!Number.isFinite(radius) || radius < 0.5 || radius > 20) return;
    if (pending) setPending({ ...pending, radius });
    else if (selectedSuggestion) {
      setSuggestions((current) =>
        current.map((item) =>
          item.suggestion_id === selectedSuggestionId
            ? { ...item, crown_radius_m: radius }
            : item,
        ),
      );
    } else if (selected) {
      setPalms((current) =>
        current.map((p) =>
          p.palm_id === selectedId
            ? { ...p, crown_radius_m: radius, crown_radius_source: "estimated" }
            : p,
        ),
      );
      setDirty(true);
    }
  }
  function selectPalm(id: string) {
    setSelectedId(id);
    setSelectedSuggestionId(null);
    setPending(null);
    setDrawing(false);
    setError("");
    const palm = palms.find((p) => p.palm_id === id);
    if (palm) map.current?.locate([palm.longitude, palm.latitude]);
  }
  function selectSuggestion(id: string) {
    setSelectedSuggestionId(id);
    setSelectedId(null);
    setPending(null);
    setDrawing(false);
    setError("");
    const item = suggestions.find(
      (candidate) => candidate.suggestion_id === id,
    );
    if (item) map.current?.locate([item.longitude, item.latitude]);
  }
  async function findSuggestions(view = map.current?.visibleArea()) {
    if (activeScan.current || pending || suggestions.length || saving) return;
    if (!view || !mapReady) {
      setError("Wait for the map to load, then try again.");
      return;
    }
    if (palms.length >= palmLimit) {
      setScanStatus("failed");
      setError(
        publicDemo
          ? "The demo supports up to 300 palms per farm."
          : "A farm can contain up to 10,000 marked palms.",
      );
      return;
    }
    const controller = new AbortController();
    activeScan.current = controller;
    const { signal } = controller;
    setFinding(true);
    setSelectedId(null);
    resetDetection();
    let preparing = true;
    try {
      const image = await mapImage(boundary, view, signal);
      signal.throwIfAborted();
      preparing = false;
      const result = await findPalmSuggestions(image, boundary, signal);
      signal.throwIfAborted();
      const fresh = result.suggestions.filter(
        (item) =>
          !palms.some(
            (palm) =>
              distanceMeters(
                [item.longitude, item.latitude],
                [palm.longitude, palm.latitude],
              ) <
              Math.max(
                1,
                Math.min(item.crown_radius_m, palm.crown_radius_m ?? 3),
              ),
          ),
      );
      setReviewReady(false);
      setSuggestions(fresh);
      setSelectedSuggestionId(null);
      setSelectedId(null);
      setPending(null);
      setDrawing(!fresh.length && !palms.length);
      setImagePreview(result.preview);
      setScanStatus(
        fresh.length
          ? "review"
          : result.suggestions.length
            ? "marked"
            : "empty",
      );
    } catch (err) {
      if (signal.aborted) return;
      const detail = err instanceof Error ? err.message : "";
      const messages = [
        "Move the map over the farm and try again.",
        "Zoom out to include more of the farm.",
        "Zoom in on a smaller part of the farm.",
      ];
      setScanStatus("failed");
      setError(
        messages.includes(detail)
          ? detail
          : preparing
            ? "Satellite imagery couldn’t load. Try again or mark palms manually."
            : /today|daily|not enough|الحصة|اليومي/i.test(detail)
              ? "Today’s scan limit has been reached. Mark palms manually."
              : "Scan failed. Zoom in and try again or mark palms manually.",
      );
    } finally {
      if (activeScan.current === controller) {
        activeScan.current = null;
        setFinding(false);
      }
    }
  }
  function acceptSuggestions(id?: string) {
    if (!mapReady || !reviewReady || pending) return;
    const visible = map.current?.visibleSuggestions() ?? new Set<string>();
    if (!visible.size || (id && !visible.has(id))) {
      setError(
        "Bring the suggestions into view and wait for the image to load.",
      );
      return;
    }
    const requested = id ? new Set([id]) : visible;
    const chosen = suggestions.filter((item) =>
      requested.has(item.suggestion_id),
    );
    const next = [...palms];
    const added: DraftPalm[] = [];
    const processed = new Set<string>();
    let limitReached = false;
    for (const item of chosen) {
      if (next.length >= palmLimit) {
        limitReached = true;
        break;
      }
      if (
        next.some(
          (palm) =>
            distanceMeters(
              [item.longitude, item.latitude],
              [palm.longitude, palm.latitude],
            ) <
            Math.max(
              1,
              Math.min(item.crown_radius_m, palm.crown_radius_m ?? 3),
            ),
        )
      ) {
        processed.add(item.suggestion_id);
        continue;
      }
      sequence.current += 1;
      const palm: DraftPalm = {
        palm_id: createId(),
        label: `P${String(sequence.current).padStart(3, "0")}`,
        longitude: item.longitude,
        latitude: item.latitude,
        crown_radius_m: item.crown_radius_m,
        crown_radius_source: "estimated",
      };
      next.push(palm);
      added.push(palm);
      processed.add(item.suggestion_id);
    }
    setPalms(next);
    setSuggestions((current) =>
      current.filter((item) => !processed.has(item.suggestion_id)),
    );
    setSelectedSuggestionId(null);
    if (added.length) {
      setSelectedId(added[0].palm_id);
      setDirty(true);
    }
    if (limitReached)
      setError(
        publicDemo
          ? "The demo supports up to 300 palms per farm."
          : "A farm can contain up to 10,000 palms. Review the remaining suggestions.",
      );
    else if (!added.length)
      setError("These suggestions overlap existing palms or the farm is full.");
    else setError("");
  }
  async function save() {
    if (!name.trim()) {
      setError("Give your farm a name.");
      setStep("area");
      return;
    }
    if (pending) {
      setError("Finish or cancel the current circle before saving.");
      return;
    }
    if (suggestions.length) {
      setError(
        "Accept, reject, or dismiss the remaining suggestions before saving.",
      );
      return;
    }
    setSaving(true);
    setError("");
    const payload: Registration = {
      schema_version: "1.0",
      farm: {
        farm_id: farmId,
        name: name.trim(),
        is_synthetic: false,
        boundary,
      },
      palms,
    };
    try {
      const saved = await saveRegistration(payload, farm?.revision);
      setDirty(false);
      onSaved(saved);
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }
  const currentRadius =
    pending?.radius ??
    selectedSuggestion?.crown_radius_m ??
    selected?.crown_radius_m ??
    3;

  return (
    <dialog
      className="registration-dialog"
      ref={dialog}
      aria-labelledby="registration-title"
      onCancel={(e) => {
        e.preventDefault();
        if (confirmClose) setConfirmClose(false);
        else close();
      }}
    >
      <div className="registration-shell">
        <header className="registration-header" inert={confirmClose}>
          <div className="registration-brand">
            <TreePalm size={24} />
            <span>
              {t("PALM")} <small>{t("FARM REGISTRATION")}</small>
            </span>
          </div>
          <div
            className="registration-progress"
            aria-label={t("Registration progress")}
          >
            <button
              aria-current={step === "area" ? "step" : undefined}
              onClick={() => {
                setStep("area");
                setPending(null);
              }}
              disabled={saving || finding}
            >
              <span>{step === "palms" ? <Check size={14} /> : "1"}</span>{" "}
              {t("Farm area")}
            </button>
            <i />
            <button
              aria-current={step === "palms" ? "step" : undefined}
              onClick={nextStep}
              disabled={saving || finding}
            >
              <span>2</span> {t("Mark palms")}
            </button>
          </div>
          <button
            className="icon-button"
            aria-label={t("Close registration")}
            onClick={close}
            disabled={saving || finding}
          >
            <X size={21} />
          </button>
        </header>
        <div className="registration-body" inert={confirmClose}>
          <aside className="registration-sidebar">
            <div className="registration-copy">
              <span className="eyebrow">
                {farm ? t("YOUR FARM RECORDS") : t("MAKE THIS LAND YOURS")}
              </span>
              <h2 id="registration-title" ref={heading} tabIndex={-1}>
                {step === "area" ? (
                  <>
                    {t("Start with")} <em>{t("your land.")}</em>
                  </>
                ) : (
                  <>
                    {t("Every palm,")} <em>{t("in its place.")}</em>
                  </>
                )}
              </h2>
              <p>
                {step === "area"
                  ? t(
                      "Locate your farm and choose the area you want to monitor.",
                    )
                  : t(
                      "Scan the visible part of your farm or mark palms by hand.",
                    )}
              </p>
            </div>
            <fieldset className="registration-fields" disabled={saving}>
              {step === "area" ? (
                <>
                  <label
                    className="registration-label"
                    htmlFor="registration-name"
                  >
                    {t("Farm name")}
                  </label>
                  <input
                    id="registration-name"
                    value={name}
                    maxLength={160}
                    placeholder={t("e.g. Al Dhafra date farm")}
                    onChange={(e) => {
                      setName(e.target.value);
                      setDirty(true);
                    }}
                  />
                  <label
                    className="registration-label"
                    htmlFor="registration-coordinates"
                  >
                    {t("Farm coordinates")}
                  </label>
                  <input
                    id="registration-coordinates"
                    dir="ltr"
                    value={coordinateInput}
                    onChange={(e) => {
                      setCoordinateInput(e.target.value);
                      setDirty(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        findLocation();
                      }
                    }}
                    spellCheck={false}
                  />
                  <p className="field-hint">
                    {t(
                      "Latitude, longitude · decimal or degrees/minutes/seconds",
                    )}
                  </p>
                  <button
                    className="button registration-find"
                    onClick={findLocation}
                  >
                    <MapPin size={17} /> {t("Find on map")}
                  </button>
                  <div className="area-control">
                    <label
                      className="registration-label"
                      htmlFor="registration-area"
                    >
                      {t("Monitoring area")}{" "}
                      <strong>
                        {areaKm2.toFixed(2)} {t("km²")}
                      </strong>
                    </label>
                    <input
                      id="registration-area"
                      type="range"
                      min="0.05"
                      max="4"
                      step="0.05"
                      value={areaKm2}
                      onChange={(e) =>
                        changeArea(center, Number(e.target.value))
                      }
                    />
                    <div className="area-presets">
                      {[0.25, 0.5, 1, 2].map((value) => (
                        <button
                          key={value}
                          aria-pressed={Math.abs(areaKm2 - value) < 0.001}
                          onClick={() => changeArea(center, value)}
                        >
                          {value} {t("km²")}
                        </button>
                      ))}
                    </div>
                    <p className="field-hint">
                      {t("About")}{" "}
                      {Math.round(Math.sqrt(areaKm2) * 1000).toLocaleString()} ×{" "}
                      {Math.round(Math.sqrt(areaKm2) * 1000).toLocaleString()}{" "}
                      {t(
                        "metres. Click the map or drag the center to move the square.",
                      )}
                    </p>
                  </div>
                </>
              ) : (
                <>
                  {suggestions.length === 0 && (
                    <button
                      type="button"
                      className="button detect-map scan-visible"
                      disabled={!!pending || !mapReady}
                      onClick={() => {
                        if (finding) cancelScan();
                        else void findSuggestions();
                      }}
                    >
                      {finding ? (
                        <LoaderCircle size={18} className="scan-spinner" />
                      ) : (
                        <ScanSearch size={19} />
                      )}
                      {finding
                        ? t("Cancel scan")
                        : t("Detect palms automatically")}
                    </button>
                  )}
                  {scanStatus &&
                    scanStatus !== "failed" &&
                    !suggestions.length && (
                      <p role="status" className="scan-result">
                        {t(
                          scanStatus === "marked"
                            ? "All detected palms are already marked."
                            : scanStatus === "empty"
                              ? "No new palms found. Zoom in or mark them by hand."
                              : "Review complete. Save to keep your changes.",
                        )}
                      </p>
                    )}
                  {scanStatus === "failed" && error && (
                    <p className="registration-error" role="alert">
                      {t(error)}
                    </p>
                  )}
                  <div inert={finding}>
                    <div className="registration-tools">
                      <button
                        className={drawing ? "active" : ""}
                        aria-pressed={drawing}
                        onClick={() => {
                          setDrawing(true);
                          setPending(null);
                          setSelectedId(null);
                          setSelectedSuggestionId(null);
                        }}
                      >
                        <CirclePlus size={18} /> {t("Mark manually")}
                      </button>
                      <button
                        className={!drawing ? "active" : ""}
                        aria-pressed={!drawing}
                        onClick={() => {
                          setDrawing(false);
                          setPending(null);
                        }}
                      >
                        <MousePointer2 size={18} /> {t("Inspect")}
                      </button>
                    </div>
                    <div className="registration-instruction" role="status">
                      <span>
                        {pending ? (
                          "2"
                        ) : drawing ? (
                          "1"
                        ) : (
                          <MousePointer2 size={16} />
                        )}
                      </span>
                      <p>
                        {pending
                          ? t(
                              "Center placed. Click the crown’s edge, or set a radius below.",
                            )
                          : drawing
                            ? t(
                                "Click a palm’s center on the map. Drag to pan; scroll or pinch to zoom.",
                              )
                            : suggestions.length
                              ? t(
                                  "Select a suggestion to check its radius, accept it or reject it.",
                                )
                              : t(
                                  "Select a marked palm to adjust its radius or remove it.",
                                )}
                      </p>
                    </div>
                    {(pending || selected || selectedSuggestion) && (
                      <div className="radius-card">
                        <div className="radius-title">
                          <strong>
                            {pending
                              ? t("New palm")
                              : selectedSuggestion
                                ? t("Suggested palm")
                                : selected?.label}
                          </strong>
                          <span>
                            {pending
                              ? t("Circle in progress")
                              : selectedSuggestion
                                ? selectedSuggestion.confidence === null
                                  ? t("Review visually")
                                  : `${Math.round(selectedSuggestion.confidence * 100)}% ${t("model confidence")}`
                                : t("Palm marking")}
                          </span>
                        </div>
                        <label htmlFor="palm-radius">
                          {t("Crown radius")}{" "}
                          <strong>{currentRadius.toFixed(1)} m</strong>
                        </label>
                        <input
                          id="palm-radius"
                          type="range"
                          min="0.5"
                          max="20"
                          step="0.1"
                          value={currentRadius}
                          onChange={(e) => changeRadius(Number(e.target.value))}
                        />
                        <div className="radius-actions">
                          <button
                            aria-label={t("Decrease crown radius")}
                            onClick={() =>
                              changeRadius(
                                Math.max(
                                  0.5,
                                  Math.round((currentRadius - 0.5) * 10) / 10,
                                ),
                              )
                            }
                          >
                            <Minus size={16} />
                          </button>
                          <span>
                            {(currentRadius * 2).toFixed(1)} {t("m diameter")}
                          </span>
                          <button
                            aria-label={t("Increase crown radius")}
                            onClick={() =>
                              changeRadius(
                                Math.min(
                                  20,
                                  Math.round((currentRadius + 0.5) * 10) / 10,
                                ),
                              )
                            }
                          >
                            <Plus size={16} />
                          </button>
                        </div>
                        <p className="field-hint">
                          {t(
                            "Estimated from imagery · not a field measurement",
                          )}
                        </p>
                        {pending ? (
                          <div className="pending-actions">
                            <button
                              className="button primary"
                              onClick={() =>
                                commitPalm(pending.center, pending.radius)
                              }
                            >
                              <Check size={16} /> {t("Add palm")}
                            </button>
                            <button
                              className="text-button"
                              onClick={() => setPending(null)}
                            >
                              {t("Cancel circle")}
                            </button>
                          </div>
                        ) : selectedSuggestion ? (
                          <div className="pending-actions">
                            <button
                              className="button primary"
                              disabled={!mapReady || !reviewReady}
                              onClick={() =>
                                acceptSuggestions(
                                  selectedSuggestion.suggestion_id,
                                )
                              }
                            >
                              <Check size={16} /> {t("Accept palm")}
                            </button>
                            <button
                              className="text-button"
                              onClick={() => {
                                setSuggestions((current) =>
                                  current.filter(
                                    (item) =>
                                      item.suggestion_id !==
                                      selectedSuggestionId,
                                  ),
                                );
                                setSelectedSuggestionId(null);
                              }}
                            >
                              {t("Reject")}
                            </button>
                          </div>
                        ) : (
                          selected && (
                            <>
                              <p className="palm-coordinate">
                                {coordinates(selected)}
                              </p>
                              <button
                                className="remove-palm"
                                onClick={() => {
                                  setPalms((current) =>
                                    current.filter(
                                      (p) => p.palm_id !== selectedId,
                                    ),
                                  );
                                  setSelectedId(null);
                                  setDirty(true);
                                }}
                              >
                                <Trash2 size={15} /> {t("Remove marking")}
                              </button>
                            </>
                          )
                        )}
                      </div>
                    )}
                    {!!suggestions.length && (
                      <div className="registration-suggestions">
                        <strong role="status">
                          {t("Review suggestions ({count})", {
                            count: suggestions.length,
                          })}
                        </strong>
                        <p className="field-hint">
                          {t("Check the orange circles before accepting them.")}
                        </p>
                        <div className="suggestion-actions">
                          <button
                            disabled={!mapReady || !reviewReady || !!pending}
                            onClick={() => acceptSuggestions()}
                          >
                            <Check size={15} /> {t("Accept all visible")}
                          </button>
                          <button
                            onClick={() => {
                              setSuggestions([]);
                              setSelectedSuggestionId(null);
                            }}
                          >
                            {t("Dismiss remaining")}
                          </button>
                        </div>
                        <div className="registration-records suggestion-records">
                          {suggestions.map((item, index) => (
                            <button
                              disabled={!!pending}
                              key={item.suggestion_id}
                              className={
                                selectedSuggestionId === item.suggestion_id
                                  ? "selected"
                                  : ""
                              }
                              onClick={() =>
                                selectSuggestion(item.suggestion_id)
                              }
                            >
                              <TreePalm size={16} />
                              <strong>
                                {t("Suggestion {number}", {
                                  number: index + 1,
                                })}
                              </strong>
                              <span>
                                {item.confidence === null
                                  ? t("Review visually")
                                  : `${Math.round(item.confidence * 100)}%`}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    <div className="registration-palm-list">
                      <div className="registration-list-heading">
                        <strong>{t("Your marked palms")}</strong>
                        <span>{palms.length}</span>
                      </div>
                      {!palms.length ? (
                        <div className="registration-empty">
                          <TreePalm size={28} />
                          <p>{t("Your first palm starts on the map.")}</p>
                          <span>
                            {t("Only trees you mark will appear here.")}
                          </span>
                        </div>
                      ) : (
                        <div className="registration-records">
                          {palms.map((p) => (
                            <button
                              key={p.palm_id}
                              className={
                                selectedId === p.palm_id ? "selected" : ""
                              }
                              onClick={() => selectPalm(p.palm_id)}
                              aria-label={t("Review {label}", {
                                label: p.label,
                              })}
                            >
                              <TreePalm size={17} />
                              <strong>{p.label}</strong>
                              <span>
                                {p.crown_radius_m?.toFixed(1) ?? "—"} m
                              </span>
                              {selectedId === p.palm_id && <Check size={14} />}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </fieldset>

            {error && scanStatus !== "failed" && (
              <p className="registration-error" role="alert">
                {t(error)}
              </p>
            )}
            <footer className="registration-sidebar-footer">
              {step === "area" ? (
                <button
                  className="button primary registration-next"
                  onClick={nextStep}
                  disabled={saving || finding}
                >
                  {t("Continue to palms")} <TreePalm size={18} />
                </button>
              ) : (
                <>
                  <button
                    className="button primary registration-next"
                    onClick={save}
                    disabled={saving || finding || !!pending}
                  >
                    <Save size={17} />
                    {saving
                      ? t("Saving your farm…")
                      : farm
                        ? t("Save changes")
                        : palms.length === 0
                          ? t("Save farm")
                          : palms.length === 1
                            ? t("Save farm & 1 palm")
                            : t("Save farm & {count} palms", {
                                count: palms.length,
                              })}
                  </button>
                  <p>
                    {palms.length
                      ? t(
                          "Coordinates, circles and permanent IDs are saved together.",
                        )
                      : t("You can save the area now and add palms later.")}
                  </p>
                </>
              )}
            </footer>
          </aside>
          <section
            className="registration-map-panel"
            inert={saving || finding}
            aria-label={t("Choose your farm and palms")}
          >
            {finding && (
              <div className="scan-overlay" role="status">
                <span>
                  <LoaderCircle className="scan-spinner" size={17} />
                  {t("Scanning map…")}
                </span>
              </div>
            )}
            <RegistrationMap
              ref={map}
              onMapReady={setMapReady}
              onReviewReady={setReviewReady}
              boundary={boundary}
              center={center}
              step={step}
              palms={palms}
              suggestions={suggestions}
              selectedSuggestionId={selectedSuggestionId}
              imagePreview={imagePreview}
              selectedId={selectedId}
              drawing={drawing}
              pending={pending}
              onPoint={markPoint}
              onMove={(point) => {
                if (pending && drawing && !saving) {
                  const radius = distanceMeters(pending.center, point);
                  setPending({
                    ...pending,
                    radius: Math.max(0.5, Math.min(20, radius)),
                  });
                }
              }}
              onSelect={selectPalm}
              onSelectSuggestion={selectSuggestion}
              onCenter={(point) => changeArea(point, areaKm2)}
            />
            <div className="registration-map-badge">
              <SquareDashed size={17} />
              <span>
                {areaKm2 < 0.01
                  ? Math.round(areaKm2 * 1e6)
                  : areaKm2.toFixed(2)}{" "}
                {t(areaKm2 < 0.01 ? "m²" : "km²")}{" "}
                <small>
                  {step === "area"
                    ? t("Selected monitoring area")
                    : palms.length === 1
                      ? t("1 palm marked")
                      : t("{count} palms marked", { count: palms.length })}
                </small>
              </span>
            </div>
            <div className="registration-map-controls">
              <button
                aria-label={t("Zoom registration map in")}
                onClick={() => map.current?.zoom(1)}
              >
                <Plus size={19} />
              </button>
              <button
                aria-label={t("Zoom registration map out")}
                onClick={() => map.current?.zoom(-1)}
              >
                <Minus size={19} />
              </button>
              <button
                aria-label={t("Fit selected farm area")}
                onClick={() => map.current?.fit()}
              >
                <Maximize2 size={18} />
              </button>
            </div>
            <div className="registration-map-bottom">
              {step === "palms" && drawing && !pending && (
                <button
                  onClick={() => {
                    const point = map.current?.center();
                    if (point) markPoint(point);
                  }}
                >
                  <Crosshair size={18} /> {t("Mark palm at map center")}
                </button>
              )}
              <span>
                {t("Esri satellite imagery · acquisition date unknown")}
              </span>
            </div>
          </section>
        </div>
        {confirmClose && (
          <div
            className="registration-discard"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="discard-title"
          >
            <div>
              <h3 id="discard-title">{t("Keep working on your farm?")}</h3>
              <p>
                {t("Your unsaved markings will be discarded if you leave.")}
              </p>
              <button
                className="button primary"
                autoFocus
                onClick={() => setConfirmClose(false)}
              >
                {t("Keep editing")}
              </button>
              <button className="button" onClick={onClose}>
                {t("Discard changes")}
              </button>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
