"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  HeartPulse,
  Check,
  ChevronDown,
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
  ScanSearch,
  SquareDashed,
  Sprout,
  TreePalm,
  WifiOff,
  X,
} from "lucide-react";
import { PalmMark } from "@/components/palm-art";
import { CareWorkspace } from "@/features/investigations/care-workspace";
import { useCare } from "@/features/investigations/use-care";
import { NotificationCenter } from "@/features/notifications/notification-center";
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
import type { MapWindow } from "@/lib/maps/map-scan";
import { FarmRegistration } from "./farm-registration";
import type { MapHandle, MapView } from "./farm-map";
import { useScreening } from "@/features/screening/use-screening";
import {
  priorityLabel,
  type PriorityFilter,
} from "@/features/screening/screening-ui";
import { LanguageToggle, useT } from "@/lib/i18n/language";

const FarmMap = dynamic(
  () => import("./farm-map").then((module) => module.FarmMap),
  {
    ssr: false,
    loading: () => <MapLoading />,
  },
);

function MapLoading() {
  const t = useT();
  return (
    <div className="map-loading">
      <span className="loading-ring" />
      {t("Preparing your map")}
    </div>
  );
}

type LoadState = "loading" | "ready" | "empty" | "error";

export function FarmWorkspace() {
  const t = useT();
  const [section, setSection] = useState<"map" | "care">("map");
  const [caseNavigation, setCaseNavigation] = useState({ section: "overview" });
  const [selectedCase, setSelectedCase] = useState<string | null>(null);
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
  const [registration, setRegistration] = useState<
    "new" | "edit" | MapWindow | null
  >(null);
  const map = useRef<MapHandle>(null);
  const [mapMounted, setMapMounted] = useState(false);
  const linkedPalm = useRef<{ farm: string; palm: string } | null>(null);
  const help = useRef<HTMLDialogElement>(null);
  const layers = useRef<HTMLDivElement>(null);
  const farm = farms.find((item) => item.farm_id === farmId) || null;
  const palms = useMemo(() => (data ? getPalms(data) : []), [data]);
  const selected = palms.find((palm) => palm.palm_id === selectedId) || null;
  const screening = useScreening(farmId, farm?.revision || 0, palms);
  const care = useCare(farmId, screening.data?.run_id);
  const previousCareFarm = useRef("");
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("view") === "care") setSection("care");
    setSelectedCase(params.get("case"));
    linkedPalm.current = {
      farm: params.get("farm") || "",
      palm: params.get("palm") || "",
    };
  }, []);
  useEffect(() => {
    if (!farmId) return;
    if (previousCareFarm.current && previousCareFarm.current !== farmId)
      setSelectedCase(null);
    previousCareFarm.current = farmId;
  }, [farmId]);
  useEffect(() => {
    if (!farmId) return;
    const url = new URL(window.location.href);
    url.searchParams.set("farm", farmId);
    if (section === "care") url.searchParams.set("view", "care");
    else url.searchParams.delete("view");
    if (section === "care" && selectedCase)
      url.searchParams.set("case", selectedCase);
    else url.searchParams.delete("case");
    window.history.replaceState(null, "", url);
  }, [farmId, section, selectedCase]);
  function openCase(id: string, panel = "overview") {
    setCaseNavigation({ section: panel });
    setSelectedCase(id);
    setSection("care");
    setMobilePanel(false);
  }
  function openPalmCare(palmId: string) {
    setCaseNavigation({ section: "overview" });
    const cases = care.cases.filter((item) => item.palm_id === palmId);
    setSelectedCase(
      cases.find((item) => item.state !== "resolved")?.case_id ||
        cases[0]?.case_id ||
        null,
    );
    setSection("care");
    setMobilePanel(false);
  }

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
              remembered =
                new URLSearchParams(window.location.search).get("farm") ||
                localStorage.getItem("palm.active-farm") ||
                "";
            } catch {
              /* Storage can be disabled. */
            }
            return (
              registered.find((item) => item.farm_id === current) ||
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
        const link = linkedPalm.current;
        if (link?.farm === farmId) {
          linkedPalm.current = null;
          if (getPalms(result).some((palm) => palm.palm_id === link.palm)) {
            setSelectedId(link.palm);
            setMobilePanel(true);
          }
          const url = new URL(window.location.href);
          url.searchParams.delete("palm");
          window.history.replaceState(null, "", url);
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
      t(
        "Imagery is unavailable. Your field map and palm records are still here.",
      ),
    );
  }, []);

  function openDirectory() {
    setSection("map");
    setSelectedId(null);
    setMobilePanel(true);
    document
      .querySelector<HTMLInputElement>("input[data-palm-search]")
      ?.focus({ preventScroll: true });
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#farm-workspace">
        {t("Skip to farm workspace")}
      </a>
      <nav className="side-rail" aria-label={t("Workspace navigation")}>
        <a className="brand-symbol" href="/" aria-label={t("PALM home")}>
          <PalmMark />
        </a>
        <div className="rail-main">
          <button
            className={`rail-button ${section === "map" ? "active" : ""}`}
            onClick={() => {
              setSection("map");
              map.current?.fit();
              setMobilePanel(false);
            }}
            aria-label={t("Farm map")}
          >
            <MapIcon size={22} />
            <span>{t("Explore")}</span>
          </button>
          <button
            className="rail-button"
            onClick={openDirectory}
            aria-label={t("Open palm directory")}
            disabled={status !== "ready"}
          >
            <TreePalm size={22} />
            <span>{t("Palms")}</span>
          </button>
          <button
            className={`rail-button ${section === "care" ? "active" : ""}`}
            onClick={() => {
              setSection("care");
              setMobilePanel(false);
            }}
            disabled={!farmId}
            aria-label={t("Palm care")}
          >
            <HeartPulse size={22} />
            <span>{t("Care")}</span>
          </button>
        </div>
        <div className="rail-bottom">
          <button
            className="rail-button"
            onClick={() => setHelpOpen(true)}
            aria-label={t("About this workspace")}
          >
            <HelpCircle size={22} />
            <span>{t("Guide")}</span>
          </button>
          <div className="rail-avatar" aria-label={t("PALM workspace")}>
            P
          </div>
        </div>
      </nav>
      <div className="main-shell">
        <header className="topbar">
          <a className="wordmark" href="/">
            {t("PALM")}
            <span>{t("INTELLIGENCE")}</span>
          </a>
          <div className="topbar-breadcrumb">
            <span>{t("Workspace")}</span>
            <span className="breadcrumb-slash">/</span>
            <strong>
              {section === "map" ? t("Farm explorer") : t("Palm care")}
            </strong>
          </div>
          <div className="topbar-actions">
            <LanguageToggle />
            <NotificationCenter farmId={farmId} care={care} onOpen={openCase} />
            {farm?.is_synthetic && (
              <button className="demo-pill" onClick={() => setHelpOpen(true)}>
                <FlaskConical size={14} /> {t("Demo layout")}
              </button>
            )}
            <button
              className="icon-button"
              onClick={() => setHelpOpen(true)}
              aria-label={t("Workspace guide")}
            >
              <HelpCircle size={20} />
            </button>
          </div>
        </header>
        <main id="farm-workspace" className="workspace">
          <section className="workspace-heading">
            <div>
              <span className="eyebrow">
                {section === "map"
                  ? t("A CLOSER CONNECTION TO YOUR LAND")
                  : t("OBSERVE. UNDERSTAND. CARE.")}
              </span>
              <h1>
                {section === "map" ? (
                  <>
                    {t("Your farm,")} <em>{t("in focus.")}</em>
                  </>
                ) : (
                  <>
                    {t("A little closer.")} <em>{t("A little clearer.")}</em>
                  </>
                )}
              </h1>
            </div>
            <div className="workspace-heading-actions">
              <div className="farm-selector-wrap">
                <MapPin size={17} />
                <label className="sr-only" htmlFor="farm-select">
                  {t("Choose farm")}
                </label>
                <select
                  id="farm-select"
                  value={farmId}
                  onChange={(e) => setFarmId(e.target.value)}
                  disabled={!farms.length}
                >
                  {!farms.length && <option value="">{t("Your farm")}</option>}
                  {farms.map((item) => (
                    <option key={item.farm_id} value={item.farm_id}>
                      {farmTitle(item, t)}
                    </option>
                  ))}
                </select>
                <ChevronDown size={16} />
              </div>
              {farm && !farm.is_synthetic && section === "map" && (
                <button
                  className="button compact-button detect-map"
                  disabled={status !== "ready" || !mapMounted}
                  title={t("Scan the part of the farm visible on the map.")}
                  onClick={() => {
                    const visible = map.current?.visibleArea();
                    if (visible) setRegistration(visible);
                    else
                      setNotice(t("Wait for the map to load, then try again."));
                  }}
                >
                  <ScanSearch size={17} />
                  {t("Detect palms")}
                </button>
              )}
              {farm && !farm.is_synthetic && (
                <button
                  className="button compact-button"
                  onClick={() => setRegistration("edit")}
                  disabled={status !== "ready"}
                >
                  <Pencil size={16} /> {t("Edit palms")}
                </button>
              )}
              <button
                className="button primary compact-button"
                onClick={() => setRegistration("new")}
              >
                <Plus size={16} /> {t("Register farm")}
              </button>
              <button
                className="button compact-button fit-farm-heading"
                onClick={() => map.current?.fit()}
                disabled={status !== "ready"}
              >
                <Maximize2 size={16} />
                {t("Fit farm")}
              </button>
            </div>
          </section>
          <div
            className="workspace-switch"
            role="group"
            aria-label={t("Workspace view")}
          >
            <button
              aria-pressed={section === "map"}
              onClick={() => setSection("map")}
            >
              <MapIcon size={16} />
              {t("Farm explorer")}
            </button>
            <button
              aria-pressed={section === "care"}
              disabled={!farmId}
              onClick={() => {
                setSection("care");
                setMobilePanel(false);
              }}
            >
              <HeartPulse size={16} />
              {t("Palm care")}
              {care.cases.filter((c) => c.open_request_count > 0).length >
                0 && (
                <b>
                  {care.cases.filter((c) => c.open_request_count > 0).length}
                </b>
              )}
            </button>
          </div>
          {status === "ready" && farm && data && section === "care" ? (
            <CareWorkspace
              key={farmId}
              farmId={farmId}
              care={care}
              selectedCase={selectedCase}
              navigation={caseNavigation}
              onSelect={(id) => {
                setCaseNavigation({ section: "overview" });
                setSelectedCase(id);
              }}
              onExplore={() => setSection("map")}
              onMap={(id) => {
                setSection("map");
                setSelectedId(id);
                setMobilePanel(true);
              }}
            />
          ) : status === "ready" && farm && data ? (
            <section
              className="map-workspace"
              aria-label={t("Farm exploration")}
            >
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
                    onReady={setMapMounted}
                    onSatelliteError={satelliteError}
                    screening={screening.byPalm}
                    visiblePalmIds={visiblePalmIds}
                  />
                  {screening.data?.run_id && (
                    <div className="map-screening-key">
                      <ScanLine size={15} />
                      <span>
                        {priorityFilter === "all"
                          ? t("Inspection priorities")
                          : t(priorityLabel[priorityFilter])}
                      </span>
                      <strong>
                        {visiblePalmIds.size} {t("palms")}
                      </strong>
                      {priorityFilter !== "all" && (
                        <button
                          onClick={() => changePriority("all")}
                          aria-label={t("Clear map priority filter")}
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
                        <strong>{farmTitle(farm, t)}</strong>
                        <span>
                          {farm.farm_id === PROVIDED_FARM_ID
                            ? "23.078278° N · 54.107833° E"
                            : farm.farm_id === LIWA_DEMO_ID
                              ? t("Liwa · Al Dhafra, Abu Dhabi")
                              : t("Registered farm boundary")}
                        </span>
                      </div>
                    </div>
                    <button
                      className="map-square compass"
                      onClick={() => map.current?.north()}
                      aria-label={t("Reset map north")}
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
                        aria-label={t("Zoom in")}
                      >
                        <Plus size={19} />
                      </button>
                      <button
                        className="map-square"
                        onClick={() => map.current?.zoom(-1)}
                        aria-label={t("Zoom out")}
                      >
                        <Minus size={19} />
                      </button>
                    </div>
                    <button
                      className="map-square"
                      onClick={() => map.current?.fit()}
                      aria-label={t("Fit farm to map")}
                    >
                      <Maximize2 size={18} />
                    </button>
                    <div className="layer-control" ref={layers}>
                      <button
                        className={`map-square ${layersOpen ? "pressed" : ""}`}
                        onClick={() => setLayersOpen((v) => !v)}
                        aria-expanded={layersOpen}
                        aria-controls="map-layers"
                        aria-label={t("Map layers")}
                      >
                        <Layers2 size={19} />
                      </button>
                      {layersOpen && (
                        <div id="map-layers" className="layer-popover">
                          <div>
                            <strong>{t("Map layers")}</strong>
                            <button
                              className="icon-button"
                              onClick={() => setLayersOpen(false)}
                              aria-label={t("Close map layers")}
                            >
                              <X size={16} />
                            </button>
                          </div>
                          <label>
                            <span>{t("Palm labels")}</span>
                            <input
                              type="checkbox"
                              checked={showLabels}
                              onChange={(e) => setShowLabels(e.target.checked)}
                            />
                          </label>
                          <label>
                            <span>{t("Crown outlines")}</span>
                            <input
                              type="checkbox"
                              checked={showCrowns}
                              onChange={(e) => setShowCrowns(e.target.checked)}
                            />
                          </label>
                          <p>
                            {t(
                              "Outlines use recorded radii. Estimated dimensions remain estimates.",
                            )}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="map-bottom-dock">
                    <div className="view-switch" aria-label={t("Map view")}>
                      <button
                        className="view-tile field-tile"
                        aria-pressed={view === "field"}
                        onClick={() => setView("field")}
                      >
                        <span className="view-thumbnail">
                          <MapIcon size={22} />
                        </span>
                        <span>{t("Field")}</span>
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
                        <span>{t("Satellite")}</span>
                      </button>
                    </div>
                    <div className="map-legend">
                      <span>
                        <i className="legend-palm" />
                        {farm.is_synthetic
                          ? t("Demo palm")
                          : t("Registered palm")}
                      </span>
                      <span>
                        <i className="legend-boundary" />
                        {farm.is_synthetic
                          ? t("Demo boundary")
                          : t("Farm boundary")}
                      </span>
                    </div>
                  </div>
                  <button
                    className="mobile-directory-button"
                    onClick={openDirectory}
                  >
                    <TreePalm size={18} />
                    {t("Explore")} {palms.length} {t("palms")}
                    <span>{selected?.label || t("View records")}</span>
                  </button>
                  <div className="imagery-label">
                    <span className="imagery-symbol">
                      <Layers2 size={13} />
                    </span>
                    {view === "satellite"
                      ? t("Esri satellite imagery · date unknown")
                      : t("Field view · registered coordinates")}
                  </div>
                </div>
                <div className="farm-summary" aria-label={t("Farm summary")}>
                  <div>
                    <TreePalm size={19} />
                    <strong>{palms.length.toString().padStart(2, "0")}</strong>
                    <span>
                      {farm.is_synthetic ? t("demo palms") : t("mapped palms")}
                    </span>
                  </div>
                  <div>
                    <SquareDashed size={18} />
                    <strong>
                      {farmArea(farm)} <small>{t("ha")}</small>
                    </strong>
                    <span>
                      {farm.is_synthetic ? t("demo area") : t("farm area")}
                    </span>
                  </div>
                  <div className="screening-summary">
                    <ScanLine size={18} />
                    <span>
                      {screening.running
                        ? t("Screening palms…")
                        : screening.data?.run_id
                          ? `${t("{count} palms screened", { count: screening.assessed })}${screening.data.stale ? t(" · update needed") : ""}`
                          : t("Ready to screen")}
                    </span>
                  </div>
                  <button
                    className="icon-button"
                    onClick={() => {
                      setRefresh((v) => v + 1);
                      screening.refresh();
                    }}
                    aria-label={t("Refresh farm records")}
                  >
                    <RefreshCw size={16} />
                  </button>
                </div>
              </div>
              {mobilePanel && (
                <button
                  className="sheet-backdrop"
                  aria-label={t("Close palm panel")}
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
                farmName={farmTitle(farm, t)}
                screening={screening}
                priorityFilter={priorityFilter}
                onPriorityFilter={changePriority}
                onOpenCare={openPalmCare}
                careCases={care.cases}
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
                  <h2>{t("Bringing your farm into view.")}</h2>
                  <p>{t("Loading your farm and palm records…")}</p>
                </>
              ) : status === "error" ? (
                <>
                  <WifiOff size={36} />
                  <h2>{t("Your farm will be right here.")}</h2>
                  <p>
                    {t(
                      "We couldn’t reach your farm records. Check your connection and try again.",
                    )}
                  </p>
                  <button
                    className="button primary"
                    onClick={() => setRefresh((v) => v + 1)}
                  >
                    <RefreshCw size={17} />
                    {t("Try again")}
                  </button>
                </>
              ) : (
                <>
                  <Sprout size={36} />
                  <span className="eyebrow">{t("YOUR LAND. YOUR PALMS.")}</span>
                  <h2>{t("Bring your farm into focus.")}</h2>
                  <p>
                    {t(
                      "Choose your farm’s location, set its monitoring area, and circle your palms. This map will show exactly what you register.",
                    )}
                  </p>
                  <button
                    className="button primary"
                    onClick={() => setRegistration("new")}
                  >
                    <Plus size={17} /> {t("Register your first farm")}
                  </button>
                  <div className="registration-empty-steps">
                    <span>
                      <MapPin size={18} /> {t("Locate your farm")}
                    </span>
                    <span>
                      <SquareDashed size={18} /> {t("Choose an area")}
                    </span>
                    <span>
                      <TreePalm size={18} /> {t("Mark your palms")}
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
                ? t("Farm center supplied · boundary & palms are demo records")
                : farm?.is_synthetic
                  ? t("Demonstration workspace · synthetic records")
                  : t("Farmer workspace")}
            </span>
            <button className="text-button" onClick={() => setHelpOpen(true)}>
              {t("About this view")}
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
            aria-label={t("Dismiss notice")}
          >
            <X size={16} />
          </button>
        </div>
      )}
      {registration && (
        <FarmRegistration
          initialScan={Array.isArray(registration) ? registration : undefined}
          farm={registration !== "new" && farm ? farm : undefined}
          palms={registration !== "new" ? palms : undefined}
          onClose={() => setRegistration(null)}
          onSaved={(saved) => {
            setRegistration(null);
            setFarms((current) => [
              ...current.filter((item) => item.farm_id !== saved.farm_id),
              saved,
            ]);
            setFarmId(saved.farm_id);
            setNotice(
              t(
                "Your farm and palm markings are saved. This view now uses your registered records.",
              ),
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
            <span className="eyebrow">{t("YOUR FARM EXPLORER")}</span>
            <button
              className="icon-button"
              onClick={() => setHelpOpen(false)}
              aria-label={t("Close workspace guide")}
            >
              <X size={20} />
            </button>
          </div>
          <h2 id="guide-title">
            {t("A clear view.")}
            <br />
            <em>{t("An honest picture.")}</em>
          </h2>
          <p>
            {t(
              "Explore the farm boundary and the permanent record of every mapped palm.",
            )}
          </p>
          <div className="guide-item">
            <MapPin />
            <div>
              <h3>{t("Your farm’s location")}</h3>
              <p>
                {t(
                  "Choose Detect palms to scan the visible part of your farm. Review the orange circles, correct their size and add any missed palms by hand. Save to update your farm.",
                )}
              </p>
            </div>
          </div>
          <div className="guide-item">
            <MapIcon />
            <div>
              <h3>{t("Choose your perspective")}</h3>
              <p>
                {t(
                  "Field view shows stored geometry. Satellite view uses Esri World Imagery, not Google Earth. Its date is unknown; it is separate from the multispectral acquisition for analysis.",
                )}
              </p>
            </div>
          </div>
          <div className="guide-item">
            <Leaf />
            <div>
              <h3>{t("Mapped doesn’t mean healthy")}</h3>
              <p>
                {t(
                  "Markers show registered locations. Crown outlines use recorded radii. Health findings will appear only after analysis. Demo coordinates and dimensions are synthetic.",
                )}
              </p>
            </div>
          </div>
          <div className="guide-shortcuts">
            <BookOpen size={18} />
            <span>
              {t(
                "Use the directory to find a palm, or select a marker. Arrow keys pan the map; + / − zoom.",
              )}
            </span>
          </div>
          <button className="button primary" onClick={() => setHelpOpen(false)}>
            <Check size={17} />
            {t("Back to my farm")}
          </button>
        </div>
      </dialog>
    </div>
  );
}
