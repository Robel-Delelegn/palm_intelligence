"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Check,
  ChevronDown,
  ClipboardList,
  Compass,
  FlaskConical,
  HelpCircle,
  Layers2,
  Leaf,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Minus,
  Plus,
  Pencil,
  RefreshCw,
  ScanLine,
  SquareDashed,
  Sprout,
  TreePalm,
  WifiOff,
  X,
} from "lucide-react";
import { PalmMark } from "@/components/palm-art";
import { PalmPanel } from "@/features/palms/palm-panel";
import {
  getFarmMap,
  getPalms,
  listFarms,
  type Farm,
  type FarmMapData,
  type Palm,
} from "@/lib/api/client";
import {
  farmArea,
  farmTitle,
  LIWA_DEMO_ID,
  PROVIDED_FARM_ID,
  farmImageryPreview,
} from "@/lib/maps/geometry";
import { FarmRegistration } from "./farm-registration";
import type { MapHandle, MapView } from "./farm-map";
import { useScreening } from "@/features/screening/use-screening";
import { useCases } from "@/features/investigations/use-cases";
import {
  priorityLabel,
  type PriorityFilter,
} from "@/features/screening/screening-ui";

const FarmMap = dynamic(
  () => import("./farm-map").then((module) => module.FarmMap),
  {
    ssr: false,
    loading: () => (
      <div className="map-loading">
        <span className="loading-ring" />
        Preparing your map
      </div>
    ),
  },
);

type LoadState = "loading" | "ready" | "empty" | "error";

/** `/?farm=<id>&palm=<id>` reopens a farm and palm, e.g. from an investigation. Read once. */
function linkedContext() {
  if (typeof window === "undefined") return { farm: "", palm: "" };
  const params = new URLSearchParams(window.location.search);
  return { farm: params.get("farm") || "", palm: params.get("palm") || "" };
}

export function FarmWorkspace() {
  const [farms, setFarms] = useState<Farm[]>([]);
  const [farmId, setFarmId] = useState("");
  const [data, setData] = useState<FarmMapData | null>(null);
  const [status, setStatus] = useState<LoadState>("loading");
  const [refresh, setRefresh] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<MapView>("satellite");
  const [showCrowns, setShowCrowns] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [layersOpen, setLayersOpen] = useState(false);
  const [mobilePanel, setMobilePanel] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [registration, setRegistration] = useState<"new" | "edit" | null>(null);
  const map = useRef<MapHandle>(null);
  const linked = useRef<{ farm: string; palm: string } | null>(null);
  const help = useRef<HTMLDialogElement>(null);
  const layers = useRef<HTMLDivElement>(null);
  const farm = farms.find((item) => item.farm_id === farmId) || null;
  const palms = useMemo(() => (data ? getPalms(data) : []), [data]);
  const selected = palms.find((palm) => palm.palm_id === selectedId) || null;
  const screening = useScreening(farmId, farm?.revision || 0);
  // Screening runs deliver flags to investigations, so reload cases after each run.
  const cases = useCases(farmId, screening.data?.run_id || "");
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("all");
  const visiblePalmIds = useMemo(
    () =>
      new Set(
        palms
          .filter(
            (palm) =>
              priorityFilter === "all" ||
              screening.byPalm[palm.palm_id]?.status === priorityFilter,
          )
          .map((palm) => palm.palm_id),
      ),
    [palms, priorityFilter, screening.byPalm],
  );
  const changePriority = (filter: PriorityFilter) => {
    setPriorityFilter(filter);
    setSelectedId(null);
  };

  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    setData(null);
    linked.current ??= linkedContext();
    listFarms(controller.signal)
      .then((result) => {
        const registered = result.filter((item) => !item.is_synthetic);
        // Examples never substitute for a farmer's registration.
        setFarms(registered);
        if (!registered.length) {
          setStatus("empty");
          setFarmId("");
        } else
          setFarmId((current) => {
            let remembered = "";
            try {
              remembered = localStorage.getItem("palm.active-farm") || "";
            } catch {
              /* Storage can be disabled. */
            }
            const requested = linked.current?.farm;
            return (
              registered.find((item) => item.farm_id === current) ||
              registered.find((item) => item.farm_id === requested) ||
              registered.find((item) => item.farm_id === remembered) ||
              registered[0]
            ).farm_id;
          });
      })
      .catch((error) => {
        if (error.name !== "AbortError") setStatus("error");
      });
    return () => controller.abort();
  }, [refresh]);

  useEffect(() => {
    if (!farmId || !farms.length) return;
    try {
      localStorage.setItem("palm.active-farm", farmId);
    } catch {
      /* Records use the database, not browser storage. */
    }
    const controller = new AbortController();
    setStatus("loading");
    setData(null);
    setSelectedId(null);
    setPriorityFilter("all");
    setMobilePanel(false);
    setView("satellite");
    getFarmMap(farmId, controller.signal)
      .then((result) => {
        setData(result);
        setStatus("ready");
        const link = linked.current;
        if (link?.farm === farmId) {
          linked.current = { farm: "", palm: "" };
          if (getPalms(result).some((item) => item.palm_id === link.palm)) {
            setSelectedId(link.palm);
            setMobilePanel(true);
          }
          // The farm is remembered from here on; a clean address bar keeps a later
          // reload from overriding the farmer's next choice.
          window.history.replaceState(null, "", window.location.pathname);
        }
      })
      .catch((error) => {
        if (error.name !== "AbortError") setStatus("error");
      });
    return () => controller.abort();
  }, [farmId, farms]);

  useEffect(() => {
    if (helpOpen) help.current?.showModal();
    else help.current?.close();
  }, [helpOpen]);

  useEffect(() => {
    if (!layersOpen) return;
    const close = (event: PointerEvent) => {
      if (!layers.current?.contains(event.target as Node)) setLayersOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLayersOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [layersOpen]);

  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(""), 6000);
    return () => clearTimeout(timeout);
  }, [notice]);

  const selectPalm = useCallback((id: string | null) => {
    setSelectedId(id);
    setMobilePanel(true);
  }, []);
  const locate = (palm: Palm) => {
    map.current?.locate(palm);
    setMobilePanel(false);
  };
  const satelliteError = useCallback(() => {
    setView("field");
    setNotice(
      "Imagery is unavailable. Your field map and palm records are still here.",
    );
  }, []);

  function openDirectory() {
    setSelectedId(null);
    setMobilePanel(true);
    document
      .querySelector<HTMLInputElement>('input[aria-label="Search palms"]')
      ?.focus({ preventScroll: true });
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#farm-workspace">
        Skip to farm workspace
      </a>
      <nav className="side-rail" aria-label="Workspace navigation">
        <a className="brand-symbol" href="/" aria-label="PALM home">
          <PalmMark />
        </a>
        <div className="rail-main">
          <button
            className="rail-button active"
            onClick={() => {
              map.current?.fit();
              setMobilePanel(false);
            }}
            aria-label="Farm map"
          >
            <MapIcon size={22} />
            <span>Explore</span>
          </button>
          <button
            className="rail-button"
            onClick={openDirectory}
            aria-label="Open palm directory"
            disabled={status !== "ready"}
          >
            <TreePalm size={22} />
            <span>Palms</span>
          </button>
          {farmId && (
            <a
              className="rail-button"
              href={`/farms/${farmId}/cases`}
              aria-label={`Investigations${cases.openCount ? `, ${cases.openCount} open` : ""}`}
            >
              <ClipboardList size={22} />
              <span>Cases</span>
              {cases.openCount > 0 && (
                <i className="rail-count" aria-hidden="true">
                  {cases.openCount}
                </i>
              )}
            </a>
          )}
        </div>
        <div className="rail-bottom">
          <button
            className="rail-button"
            onClick={() => setHelpOpen(true)}
            aria-label="About this workspace"
          >
            <HelpCircle size={22} />
            <span>Guide</span>
          </button>
          <div className="rail-avatar" aria-label="PALM workspace">
            P
          </div>
        </div>
      </nav>
      <div className="main-shell">
        <header className="topbar">
          <a className="wordmark" href="/">
            PALM<span>INTELLIGENCE</span>
          </a>
          <div className="topbar-breadcrumb">
            <span>Workspace</span>
            <span className="breadcrumb-slash">/</span>
            <strong>Farm explorer</strong>
          </div>
          <div className="topbar-actions">
            {farm?.is_synthetic && (
              <button className="demo-pill" onClick={() => setHelpOpen(true)}>
                <FlaskConical size={14} /> Demo layout
              </button>
            )}
            <button
              className="icon-button"
              onClick={() => setHelpOpen(true)}
              aria-label="Workspace guide"
            >
              <HelpCircle size={20} />
            </button>
          </div>
        </header>
        <main id="farm-workspace" className="workspace">
          <section className="workspace-heading">
            <div>
              <span className="eyebrow">A CLOSER CONNECTION TO YOUR LAND</span>
              <h1>
                Your farm, <em>in focus.</em>
              </h1>
            </div>
            <div className="workspace-heading-actions">
              <div className="farm-selector-wrap">
                <MapPin size={17} />
                <label className="sr-only" htmlFor="farm-select">
                  Choose farm
                </label>
                <select
                  id="farm-select"
                  value={farmId}
                  onChange={(e) => setFarmId(e.target.value)}
                  disabled={!farms.length}
                >
                  {!farms.length && <option value="">Your farm</option>}
                  {farms.map((item) => (
                    <option key={item.farm_id} value={item.farm_id}>
                      {farmTitle(item)}
                    </option>
                  ))}
                </select>
                <ChevronDown size={16} />
              </div>
              {farm && !farm.is_synthetic && (
                <button
                  className="button compact-button"
                  onClick={() => setRegistration("edit")}
                  disabled={status !== "ready"}
                >
                  <Pencil size={16} /> Edit palms
                </button>
              )}
              {farm && cases.cases.length > 0 && (
                <a
                  className="button compact-button cases-heading-link"
                  href={`/farms/${farm.farm_id}/cases`}
                >
                  <ClipboardList size={16} /> Cases
                  {cases.openCount > 0 && (
                    <span className="button-count">{cases.openCount}</span>
                  )}
                </a>
              )}
              <button
                className="button primary compact-button"
                onClick={() => setRegistration("new")}
              >
                <Plus size={16} /> Register farm
              </button>
              <button
                className="button compact-button fit-farm-heading"
                onClick={() => map.current?.fit()}
                disabled={status !== "ready"}
              >
                <Maximize2 size={16} />
                Fit farm
              </button>
            </div>
          </section>
          {status === "ready" && farm && data ? (
            <section className="map-workspace" aria-label="Farm exploration">
              <div className={`map-card view-${view}`}>
                <div className="map-stage">
                  <FarmMap
                    ref={map}
                    farm={farm}
                    palms={palms}
                    selectedId={selectedId}
                    onSelect={selectPalm}
                    view={view}
                    showCrowns={showCrowns}
                    showLabels={showLabels}
                    onSatelliteError={satelliteError}
                    screening={screening.byPalm}
                    visiblePalmIds={visiblePalmIds}
                  />
                  {screening.data?.run_id && (
                    <div className="map-screening-key">
                      <ScanLine size={15} />
                      <span>
                        {priorityFilter === "all"
                          ? "Inspection priorities"
                          : priorityLabel[priorityFilter]}
                      </span>
                      <strong>{visiblePalmIds.size} palms</strong>
                      {priorityFilter !== "all" && (
                        <button
                          onClick={() => changePriority("all")}
                          aria-label="Clear map priority filter"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                  )}
                  <div className="map-top-controls">
                    <div className="map-location-card">
                      <span className="location-card-icon">
                        <MapPin size={18} />
                      </span>
                      <div>
                        <strong>{farmTitle(farm)}</strong>
                        <span>
                          {farm.farm_id === PROVIDED_FARM_ID
                            ? "23.078278° N · 54.107833° E"
                            : farm.farm_id === LIWA_DEMO_ID
                              ? "Liwa · Al Dhafra, Abu Dhabi"
                              : "Registered farm boundary"}
                        </span>
                      </div>
                    </div>
                    <button
                      className="map-square compass"
                      onClick={() => map.current?.north()}
                      aria-label="Reset map north"
                    >
                      <span>N</span>
                      <Compass size={22} />
                    </button>
                  </div>
                  <div className="map-right-controls">
                    <div className="zoom-group">
                      <button
                        className="map-square"
                        onClick={() => map.current?.zoom(1)}
                        aria-label="Zoom in"
                      >
                        <Plus size={19} />
                      </button>
                      <button
                        className="map-square"
                        onClick={() => map.current?.zoom(-1)}
                        aria-label="Zoom out"
                      >
                        <Minus size={19} />
                      </button>
                    </div>
                    <button
                      className="map-square"
                      onClick={() => map.current?.fit()}
                      aria-label="Fit farm to map"
                    >
                      <Maximize2 size={18} />
                    </button>
                    <div className="layer-control" ref={layers}>
                      <button
                        className={`map-square ${layersOpen ? "pressed" : ""}`}
                        onClick={() => setLayersOpen((v) => !v)}
                        aria-expanded={layersOpen}
                        aria-controls="map-layers"
                        aria-label="Map layers"
                      >
                        <Layers2 size={19} />
                      </button>
                      {layersOpen && (
                        <div id="map-layers" className="layer-popover">
                          <div>
                            <strong>Map layers</strong>
                            <button
                              className="icon-button"
                              onClick={() => setLayersOpen(false)}
                              aria-label="Close map layers"
                            >
                              <X size={16} />
                            </button>
                          </div>
                          <label>
                            <span>Palm labels</span>
                            <input
                              type="checkbox"
                              checked={showLabels}
                              onChange={(e) => setShowLabels(e.target.checked)}
                            />
                          </label>
                          <label>
                            <span>Crown outlines</span>
                            <input
                              type="checkbox"
                              checked={showCrowns}
                              onChange={(e) => setShowCrowns(e.target.checked)}
                            />
                          </label>
                          <p>
                            Outlines use recorded radii. Estimated dimensions
                            remain estimates.
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="map-bottom-dock">
                    <div className="view-switch" aria-label="Map view">
                      <button
                        className="view-tile field-tile"
                        aria-pressed={view === "field"}
                        onClick={() => setView("field")}
                      >
                        <span className="view-thumbnail">
                          <MapIcon size={22} />
                        </span>
                        <span>Field</span>
                      </button>
                      <button
                        className="view-tile satellite-tile"
                        aria-pressed={view === "satellite"}
                        onClick={() => setView("satellite")}
                      >
                        <span
                          className="view-thumbnail"
                          style={{
                            backgroundImage: `url(${farmImageryPreview(farm)})`,
                            backgroundSize: "cover",
                          }}
                        />
                        <span>Satellite</span>
                      </button>
                    </div>
                    <div className="map-legend">
                      <span>
                        <i className="legend-palm" />
                        {farm.is_synthetic ? "Demo palm" : "Registered palm"}
                      </span>
                      <span>
                        <i className="legend-boundary" />
                        {farm.is_synthetic ? "Demo boundary" : "Farm boundary"}
                      </span>
                    </div>
                  </div>
                  <button
                    className="mobile-directory-button"
                    onClick={openDirectory}
                  >
                    <TreePalm size={18} />
                    Explore {palms.length} palms
                    <span>{selected?.label || "View records"}</span>
                  </button>
                  <div className="imagery-label">
                    <span className="imagery-symbol">
                      <Layers2 size={13} />
                    </span>
                    {view === "satellite"
                      ? "Esri satellite imagery · date unknown"
                      : "Field view · registered coordinates"}
                  </div>
                </div>
                <div className="farm-summary" aria-label="Farm summary">
                  <div>
                    <TreePalm size={19} />
                    <strong>{palms.length.toString().padStart(2, "0")}</strong>
                    <span>
                      {farm.is_synthetic ? "demo palms" : "mapped palms"}
                    </span>
                  </div>
                  <div>
                    <SquareDashed size={18} />
                    <strong>
                      {farmArea(farm)} <small>ha</small>
                    </strong>
                    <span>{farm.is_synthetic ? "demo area" : "farm area"}</span>
                  </div>
                  <div className="screening-summary">
                    <ScanLine size={18} />
                    <span>
                      {screening.running
                        ? "Screening palms…"
                        : screening.data?.run_id
                          ? `${screening.data.palms?.length || 0} palms screened${screening.data.stale ? " · update needed" : ""}`
                          : "Ready to screen"}
                    </span>
                  </div>
                  <button
                    className="icon-button"
                    onClick={() => {
                      setRefresh((v) => v + 1);
                      screening.refresh();
                    }}
                    aria-label="Refresh farm records"
                  >
                    <RefreshCw size={16} />
                  </button>
                </div>
              </div>
              {mobilePanel && (
                <button
                  className="sheet-backdrop"
                  aria-label="Close palm panel"
                  onClick={() => setMobilePanel(false)}
                />
              )}
              <PalmPanel
                palms={palms}
                selected={selected}
                onSelect={selectPalm}
                onLocate={locate}
                mobileOpen={mobilePanel}
                onCloseMobile={() => setMobilePanel(false)}
                farmName={farmTitle(farm)}
                screening={screening}
                farmId={farm.farm_id}
                caseFor={(palmId) => cases.byPalm[palmId]}
                priorityFilter={priorityFilter}
                onPriorityFilter={changePriority}
              />
            </section>
          ) : (
            <div
              className={`workspace-state ${status}`}
              role="status"
              aria-live="polite"
            >
              {status === "loading" ? (
                <>
                  <span className="loading-ring" />
                  <h2>Bringing your farm into view.</h2>
                  <p>Loading your farm and palm records…</p>
                </>
              ) : status === "error" ? (
                <>
                  <WifiOff size={36} />
                  <h2>Your farm will be right here.</h2>
                  <p>
                    We couldn’t reach your farm records. Check your connection
                    and try again.
                  </p>
                  <button
                    className="button primary"
                    onClick={() => setRefresh((v) => v + 1)}
                  >
                    <RefreshCw size={17} />
                    Try again
                  </button>
                </>
              ) : (
                <>
                  <Sprout size={36} />
                  <span className="eyebrow">YOUR LAND. YOUR PALMS.</span>
                  <h2>Bring your farm into focus.</h2>
                  <p>
                    Choose your farm’s location, set its monitoring area, and
                    circle your palms. This map will show exactly what you
                    register.
                  </p>
                  <button
                    className="button primary"
                    onClick={() => setRegistration("new")}
                  >
                    <Plus size={17} /> Register your first farm
                  </button>
                  <div className="registration-empty-steps">
                    <span>
                      <MapPin size={18} /> Locate your farm
                    </span>
                    <span>
                      <SquareDashed size={18} /> Choose an area
                    </span>
                    <span>
                      <TreePalm size={18} /> Mark your palms
                    </span>
                  </div>
                </>
              )}
            </div>
          )}
          <footer className="workspace-footer">
            <span>
              <FlaskConical size={13} />
              {farm?.farm_id === PROVIDED_FARM_ID
                ? "Farm center supplied · boundary & palms are demo records"
                : farm?.is_synthetic
                  ? "Demonstration workspace · synthetic records"
                  : "Farmer workspace"}
            </span>
            <button className="text-button" onClick={() => setHelpOpen(true)}>
              About this view
              <HelpCircle size={13} />
            </button>
          </footer>
        </main>
      </div>
      {notice && (
        <div className="toast" role="status">
          <HelpCircle size={18} />
          <p>{notice}</p>
          <button
            className="icon-button"
            onClick={() => setNotice("")}
            aria-label="Dismiss notice"
          >
            <X size={16} />
          </button>
        </div>
      )}
      {registration && (
        <FarmRegistration
          farm={registration === "edit" && farm ? farm : undefined}
          palms={registration === "edit" ? palms : undefined}
          onClose={() => setRegistration(null)}
          onSaved={(saved) => {
            setRegistration(null);
            setFarms((current) => [
              ...current.filter((item) => item.farm_id !== saved.farm_id),
              saved,
            ]);
            setFarmId(saved.farm_id);
            setNotice(
              "Your farm and palm markings are saved. This view now uses your registered records.",
            );
          }}
        />
      )}
      <dialog
        ref={help}
        className="guide-dialog"
        aria-labelledby="guide-title"
        onClose={() => setHelpOpen(false)}
        onClick={(e) => {
          if (e.target === help.current) setHelpOpen(false);
        }}
      >
        <div className="guide-inner">
          <div className="guide-top">
            <span className="eyebrow">YOUR FARM EXPLORER</span>
            <button
              className="icon-button"
              onClick={() => setHelpOpen(false)}
              aria-label="Close workspace guide"
            >
              <X size={20} />
            </button>
          </div>
          <h2 id="guide-title">
            A clear view.
            <br />
            <em>An honest picture.</em>
          </h2>
          <p>
            Explore the farm boundary and the permanent record of every mapped
            palm.
          </p>
          <div className="guide-item">
            <MapPin />
            <div>
              <h3>Your farm’s location</h3>
              <p>
                Register a farm using decimal or degrees/minutes/seconds
                coordinates. Choose a monitoring area, then mark each palm’s
                center and crown. Saved boundaries, positions, radii and IDs are
                loaded from your farm records. Use Edit palms to continue
                marking or adjust a circle.
              </p>
            </div>
          </div>
          <div className="guide-item">
            <MapIcon />
            <div>
              <h3>Choose your perspective</h3>
              <p>
                Field view shows stored geometry. Satellite view uses Esri World
                Imagery, not Google Earth. Its date is unknown; it is separate
                from the multispectral acquisition for analysis.
              </p>
            </div>
          </div>
          <div className="guide-item">
            <Leaf />
            <div>
              <h3>Mapped doesn’t mean healthy</h3>
              <p>
                Markers show registered locations. Crown outlines use recorded
                radii. Health findings will appear only after analysis. Demo
                coordinates and dimensions are synthetic.
              </p>
            </div>
          </div>
          <div className="guide-shortcuts">
            <BookOpen size={18} />
            <span>
              Use the directory to find a palm, or select a marker. Arrow keys
              pan the map; + / − zoom.
            </span>
          </div>
          <button className="button primary" onClick={() => setHelpOpen(false)}>
            <Check size={17} />
            Back to my farm
          </button>
        </div>
      </dialog>
    </div>
  );
}
