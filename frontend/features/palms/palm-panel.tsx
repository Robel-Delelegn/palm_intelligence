"use client";

import { PalmMeasurements } from "./palm-measurements";
import { useEffect, useId, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crosshair,
  Info,
  HeartPulse,
  Search,
  X,
} from "lucide-react";
import { stateLabel, type CaseSummary } from "@/lib/api/care";
import type { Palm } from "@/lib/api/client";
import {
  ScreeningOverview,
  PriorityIcon,
  priorityLabel,
  priorityOrder,
  type PriorityFilter,
} from "@/features/screening/screening-ui";
import type { ScreeningState } from "@/features/screening/use-screening";

interface Props {
  onOpenCare: (palmId: string) => void;
  careCases: CaseSummary[];
  palms: Palm[];
  selected: Palm | null;
  onSelect: (id: string | null) => void;
  onLocate: (palm: Palm) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  farmName: string;
  screening: ScreeningState;
  priorityFilter: PriorityFilter;
  onPriorityFilter: (filter: PriorityFilter) => void;
}

export function PalmPanel({
  onOpenCare,
  careCases,
  palms,
  selected,
  onSelect,
  onLocate,
  mobileOpen,
  onCloseMobile,
  farmName,
  screening,
  priorityFilter,
  onPriorityFilter,
}: Props) {
  const [view, setView] = useState<"overview" | "record" | "method">(
    "overview",
  );
  const tabsId = useId();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [search, setSearch] = useState("");
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [compact, setCompact] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const closeMobile = useRef(onCloseMobile);
  closeMobile.current = onCloseMobile;
  useEffect(() => {
    const query = window.matchMedia("(max-width: 760px)");
    const update = () => setCompact(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    setCopied(false);
    setCopyError(false);
  }, [selected?.palm_id]);
  useEffect(() => {
    panel.current?.scrollTo({ top: 0 });
    if (mobileOpen && compact) heading.current?.focus({ preventScroll: true });
  }, [selected?.palm_id, mobileOpen, compact]);
  useEffect(() => {
    if (!mobileOpen || !compact) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    heading.current?.focus({ preventScroll: true });
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeMobile.current();
        return;
      }
      if (event.key !== "Tab") return;
      const elements = Array.from(
        panel.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input, select, summary, a[href], [tabindex="0"]',
        ) || [],
      ).filter((element) => element.getClientRects().length);
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (!panel.current?.contains(document.activeElement)) {
        event.preventDefault();
        first?.focus();
        return;
      }
      if (
        event.shiftKey &&
        (document.activeElement === first ||
          document.activeElement === heading.current)
      ) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", trapFocus);
    return () => {
      document.removeEventListener("keydown", trapFocus);
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected)
        previousFocus.focus({ preventScroll: true });
    };
  }, [mobileOpen, compact]);
  const filtered = palms
    .filter(
      (p) =>
        p.label.toLowerCase().includes(search.toLowerCase().trim()) &&
        (priorityFilter === "all" ||
          screening.byPalm[p.palm_id]?.status === priorityFilter),
    )
    .sort((a, b) => {
      const rank = (id: string) =>
        priorityOrder.indexOf(
          screening.byPalm[id]?.status || "insufficient_data",
        );
      return (
        rank(a.palm_id) - rank(b.palm_id) ||
        a.label.localeCompare(b.label, undefined, { numeric: true })
      );
    });

  async function copyCoordinates() {
    if (!selected) return;
    try {
      await navigator.clipboard.writeText(
        `${selected.latitude.toFixed(6)}, ${selected.longitude.toFixed(6)}`,
      );
      setCopied(true);
      setCopyError(false);
    } catch {
      setCopyError(true);
    }
  }

  const navigation = palms.filter(
    (palm) =>
      priorityFilter === "all" ||
      screening.byPalm[palm.palm_id]?.status === priorityFilter,
  );
  const selectedIndex = selected
    ? navigation.findIndex((palm) => palm.palm_id === selected.palm_id)
    : -1;

  return (
    <aside
      ref={panel}
      className={`palm-panel ${selected ? "is-detail" : ""} ${mobileOpen ? "mobile-open" : ""}`}
      role={compact && mobileOpen ? "dialog" : "complementary"}
      aria-modal={compact && mobileOpen ? true : undefined}
      aria-label="Palm records"
    >
      <div className="sheet-handle" aria-hidden="true" />
      <div className="panel-topline">
        {selected ? (
          <button className="text-button" onClick={() => onSelect(null)}>
            <ArrowLeft size={14} />
            All palms
          </button>
        ) : (
          <span className="eyebrow">YOUR FARM AT A GLANCE</span>
        )}
        {selected && (
          <div className="inspector-pagination" aria-label="Palm navigation">
            <span>
              {String(selectedIndex + 1).padStart(2, "0")} <i>/</i>{" "}
              {String(navigation.length).padStart(2, "0")}
            </span>
            <button
              className="icon-button"
              aria-label="Previous palm"
              disabled={selectedIndex <= 0}
              onClick={() => onSelect(navigation[selectedIndex - 1].palm_id)}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              className="icon-button"
              aria-label="Next palm"
              disabled={
                selectedIndex < 0 || selectedIndex >= navigation.length - 1
              }
              onClick={() => onSelect(navigation[selectedIndex + 1].palm_id)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}
        <button
          className="icon-button mobile-close"
          onClick={onCloseMobile}
          aria-label="Close palm records"
        >
          <X size={19} />
        </button>
        {!selected && (
          <span className="count-badge">
            {palms.length.toString().padStart(2, "0")}
          </span>
        )}
      </div>

      {selected ? (
        <div className="palm-detail" key={selected.palm_id}>
          <header className="inspector-heading">
            <p className="inspector-farm" title={farmName}>
              {farmName}
            </p>
            <div className="inspector-identity">
              <h2 ref={heading} tabIndex={-1}>
                <span>Palm</span> {selected.label}
              </h2>
              <button
                className="inspector-locate"
                onClick={() => onLocate(selected)}
                aria-label="Locate on map"
                title="Locate on map"
              >
                <Crosshair size={17} />
                <span>Locate</span>
              </button>
            </div>
            <p className="inspector-subline">
              {selected.is_synthetic ? "Sample record" : "Registered palm"}
              <span />
              {selected.crown_radius_m == null
                ? "Crown not measured"
                : `${selected.crown_radius_m.toFixed(1)} m crown radius`}
            </p>
          </header>

          <div
            className="inspector-tabs"
            role="tablist"
            aria-label="Palm detail sections"
          >
            {(["overview", "record", "method"] as const).map((tab, index) => (
              <button
                key={tab}
                ref={(element) => {
                  tabRefs.current[index] = element;
                }}
                role="tab"
                id={`${tabsId}-${tab}`}
                aria-controls={`${tabsId}-${tab}-panel`}
                aria-selected={view === tab}
                tabIndex={view === tab ? 0 : -1}
                onClick={() => setView(tab)}
                onKeyDown={(event) => {
                  const target =
                    event.key === "ArrowRight"
                      ? (index + 1) % 3
                      : event.key === "ArrowLeft"
                        ? (index + 2) % 3
                        : event.key === "Home"
                          ? 0
                          : event.key === "End"
                            ? 2
                            : null;
                  if (target !== null) {
                    event.preventDefault();
                    setView(
                      (["overview", "record", "method"] as const)[target],
                    );
                    tabRefs.current[target]?.focus();
                  }
                }}
              >
                {tab === "overview"
                  ? "Overview"
                  : tab === "record"
                    ? "Palm record"
                    : "Method"}
              </button>
            ))}
          </div>

          <button
            className="palm-care-link"
            onClick={() => onOpenCare(selected.palm_id)}
          >
            <span>
              <HeartPulse size={18} />
              <strong>Palm care</strong>
            </span>
            <small>
              {(() => {
                const cases = careCases.filter(
                  (item) => item.palm_id === selected.palm_id,
                );
                const current =
                  cases.find((item) => item.state !== "resolved") || cases[0];
                return current
                  ? stateLabel[current.state]
                  : "View investigations";
              })()}
            </small>
            <ArrowUpRight size={17} />
          </button>
          <PalmMeasurements
            palm={selected}
            view={view}
            tabsId={tabsId}
            palmCount={palms.length}
            onMethod={() => setView("method")}
            screening={screening}
            onLocate={() => onLocate(selected)}
          />

          <section
            hidden={view !== "record"}
            id={`${tabsId}-record-panel`}
            aria-labelledby={`${tabsId}-record`}
            role="tabpanel"
            className="inspector-record"
            tabIndex={0}
          >
            <div className="inspector-section-label">
              LOCATION <span>WGS84</span>
            </div>
            <div className="inspector-coordinates">
              <div>
                <span>
                  {Math.abs(selected.latitude).toFixed(6)}°{" "}
                  {selected.latitude < 0 ? "S" : "N"}
                </span>
                <span>
                  {Math.abs(selected.longitude).toFixed(6)}°{" "}
                  {selected.longitude < 0 ? "W" : "E"}
                </span>
              </div>
              <button
                className="icon-button"
                onClick={copyCoordinates}
                aria-label={copied ? "Coordinates copied" : "Copy coordinates"}
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
              </button>
            </div>
            <span className="inspector-copy-status" role="status">
              {copied
                ? "Copied to clipboard"
                : copyError
                  ? "Select the coordinates to copy them."
                  : ""}
            </span>
            <dl className="inspector-facts">
              <div>
                <dt>Crown radius</dt>
                <dd>
                  {selected.crown_radius_m == null
                    ? "Not recorded"
                    : `${selected.crown_radius_m.toFixed(1)} m`}
                </dd>
              </div>
              <div>
                <dt>Mapped crown area</dt>
                <dd>
                  {selected.crown_radius_m == null
                    ? "Not recorded"
                    : `${(Math.PI * selected.crown_radius_m ** 2).toFixed(1)} m²`}
                </dd>
              </div>
              <div>
                <dt>Measurement</dt>
                <dd className="capitalize">
                  {selected.crown_radius_source || "Not recorded"}
                </dd>
              </div>
              <div>
                <dt>Variety</dt>
                <dd>{selected.variety || "Not recorded"}</dd>
              </div>
              <div>
                <dt>Age</dt>
                <dd>
                  {selected.age_years == null
                    ? "Not recorded"
                    : `${selected.age_years} years`}
                </dd>
              </div>
            </dl>
            <div className="inspector-record-id">
              <span>RECORD ID</span>
              <code>{selected.palm_id}</code>
            </div>
            <button
              className="inspector-map-link"
              onClick={() => onLocate(selected)}
            >
              Find this palm on the map <ArrowUpRight size={15} />
            </button>
          </section>
        </div>
      ) : (
        <div className="directory-view">
          <h2 ref={heading} tabIndex={-1} className="sr-only">
            Palm inspection queue
          </h2>
          <ScreeningOverview
            screening={screening}
            count={palms.length}
            filter={priorityFilter}
            onFilter={onPriorityFilter}
          />
          <label className="search-field">
            <Search size={17} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Find a palm…"
              aria-label="Search palms"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                aria-label="Clear palm search"
              >
                <X size={15} />
              </button>
            )}
          </label>
          <div className="queue-list-heading">
            <span>
              {priorityFilter === "all"
                ? "All palms · priority order"
                : priorityLabel[priorityFilter]}
            </span>
            <span>{filtered.length} results</span>
          </div>
          <div
            className="directory-list screening-queue"
            aria-label="Registered palms"
          >
            {filtered.map((palm, index) => (
              <button
                className={`palm-row priority-${screening.byPalm[palm.palm_id]?.status || "unassessed"}`}
                key={palm.palm_id}
                onClick={() => onSelect(palm.palm_id)}
                style={{ animationDelay: `${index * 40}ms` }}
              >
                <span className="row-palm-icon">
                  <PriorityIcon
                    status={screening.byPalm[palm.palm_id]?.status}
                  />
                </span>
                <span className="row-palm-text">
                  <strong>
                    {palm.label}
                    <span className="queue-priority-label">
                      {screening.byPalm[palm.palm_id]
                        ? priorityLabel[screening.byPalm[palm.palm_id].status]
                        : "Not screened"}
                    </span>
                  </strong>
                  <span>
                    {screening.byPalm[palm.palm_id]?.summary ||
                      (palm.crown_radius_m == null
                        ? "Crown size not recorded"
                        : `${palm.crown_radius_m.toFixed(1)} m crown`)}
                  </span>
                </span>
                <Crosshair className="row-action" size={17} />
              </button>
            ))}
            {!filtered.length && (
              <div className="empty-search">
                <Search size={24} />
                <strong>
                  {palms.length
                    ? "No matching palms"
                    : "No palms registered yet"}
                </strong>
                <p>
                  {palms.length
                    ? "Try another label or priority filter."
                    : "Registered palms will appear here."}
                </p>
                {search && (
                  <button className="text-button" onClick={() => setSearch("")}>
                    Clear search
                  </button>
                )}
                {priorityFilter !== "all" && (
                  <button
                    className="text-button"
                    onClick={() => onPriorityFilter("all")}
                  >
                    Show all palms
                  </button>
                )}
              </div>
            )}
          </div>
          <div className="directory-footer">
            <Info size={16} />
            <p>
              {palms.length > 0 && palms.every((palm) => palm.is_synthetic)
                ? "These are sample records, not detected or surveyed trees."
                : "Priorities guide inspection. Record field observations before deciding on treatment."}
            </p>
          </div>
        </div>
      )}
    </aside>
  );
}
