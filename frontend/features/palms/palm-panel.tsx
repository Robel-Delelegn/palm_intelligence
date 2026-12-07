"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  Crosshair,
  Grid2X2,
  Info,
  MapPin,
  Ruler,
  ScanLine,
  Search,
  X,
} from "lucide-react";
import { PalmMark } from "@/components/palm-art";
import type { Palm } from "@/lib/api/client";
import { coordinates } from "@/lib/maps/geometry";

interface Props {
  palms: Palm[];
  selected: Palm | null;
  onSelect: (id: string | null) => void;
  onLocate: (palm: Palm) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  imageryPreview: string;
  farmName: string;
}

export function PalmPanel({
  palms,
  selected,
  onSelect,
  onLocate,
  mobileOpen,
  onCloseMobile,
  imageryPreview,
  farmName,
}: Props) {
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
          'button:not([disabled]), input, [tabindex="0"]',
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
  const filtered = palms.filter((p) =>
    p.label.toLowerCase().includes(search.toLowerCase().trim()),
  );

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

  return (
    <aside
      ref={panel}
      className={`palm-panel ${mobileOpen ? "mobile-open" : ""}`}
      role={compact && mobileOpen ? "dialog" : "complementary"}
      aria-modal={compact && mobileOpen ? true : undefined}
      aria-label="Palm records"
    >
      <div className="sheet-handle" aria-hidden="true" />
      <div className="panel-topline">
        {selected ? (
          <button className="text-button" onClick={() => onSelect(null)}>
            <Grid2X2 size={15} />
            All palms
          </button>
        ) : (
          <span className="eyebrow">PALM DIRECTORY</span>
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
          <div className="palm-illustration">
            <img
              src={imageryPreview}
              alt="Esri satellite reference imagery around the farm"
            />
            <span className="illustration-tag">ESRI REFERENCE IMAGERY</span>
            <span className="illustration-note">
              Farm overview · acquisition date unknown
            </span>
          </div>
          <div className="detail-title">
            <div>
              <p className="eyebrow">INDIVIDUAL PALM</p>
              <h2 ref={heading} tabIndex={-1}>
                Palm {selected.label}
              </h2>
            </div>
            <span className="registration-tag">
              <Check size={12} />
              {selected.is_synthetic ? "Demo palm" : "Mapped"}
            </span>
          </div>
          <p className="detail-intro">
            {selected.is_synthetic
              ? "Illustrative record · not a surveyed palm."
              : "Your palm’s permanent record."}
          </p>

          <div className="crown-stat">
            <span className="stat-icon">
              <Ruler size={20} />
            </span>
            <div>
              <span className="field-label">Crown radius</span>
              <div className="crown-value">
                {selected.crown_radius_m == null ? (
                  <span className="unknown-value">Not recorded</span>
                ) : (
                  <>
                    {selected.crown_radius_m.toFixed(1)}
                    <span>m</span>
                  </>
                )}
              </div>
            </div>
            {selected.crown_radius_source && (
              <span className="subtle-tag">{selected.crown_radius_source}</span>
            )}
          </div>
          <dl className="record-facts">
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

          <div className="location-block">
            <div className="location-heading">
              <span>
                <MapPin size={14} />
                Location
              </span>
              <button
                className="icon-button copy-button"
                onClick={copyCoordinates}
                aria-label={copied ? "Coordinates copied" : "Copy coordinates"}
              >
                {copied ? <Check size={16} /> : <Copy size={15} />}
              </button>
            </div>
            <p className="coordinate-text">{coordinates(selected)}</p>
            <span className="copy-status" role="status">
              {copied
                ? "Coordinates copied"
                : copyError
                  ? "Copy unavailable. You can select the coordinates above."
                  : "WGS84 · GPS coordinates"}
            </span>
          </div>

          <button
            className="button primary locate-button"
            onClick={() => onLocate(selected)}
          >
            <Crosshair size={17} />
            Locate on map
          </button>
          <div className="screening-note">
            <ScanLine size={19} />
            <div>
              <strong>Health screening hasn’t run</strong>
              <p>Satellite results will appear here after analysis.</p>
            </div>
          </div>
          <div className="palm-switcher">
            <span>Explore another palm</span>
            <div>
              {palms.map((palm) => (
                <button
                  key={palm.palm_id}
                  onClick={() => onSelect(palm.palm_id)}
                  aria-label={`View ${palm.label}`}
                  aria-pressed={palm.palm_id === selected.palm_id}
                >
                  {palm.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="directory-view">
          <div className="directory-cover">
            <img
              src={imageryPreview}
              alt="Esri satellite reference imagery around the farm"
            />
            <span className="cover-provenance">Esri · date unknown</span>
            <div>
              <span>YOUR FARM</span>
              <strong>{farmName}</strong>
            </div>
          </div>
          <div className="directory-heading">
            <h2 ref={heading} tabIndex={-1}>
              A place for every palm.
            </h2>
            <p>Select a marker or find a record below.</p>
          </div>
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
          <div className="directory-list" aria-label="Registered palms">
            {filtered.map((palm, index) => (
              <button
                className="palm-row"
                key={palm.palm_id}
                onClick={() => onSelect(palm.palm_id)}
                style={{ animationDelay: `${index * 40}ms` }}
              >
                <span className="row-palm-icon">
                  <PalmMark />
                </span>
                <span className="row-palm-text">
                  <strong>{palm.label}</strong>
                  <span>
                    {palm.crown_radius_m == null
                      ? "Crown size not recorded"
                      : `${palm.crown_radius_m.toFixed(1)} m crown · ${palm.crown_radius_source}`}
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
                    ? "Try a different palm label."
                    : "Registered palms will appear here."}
                </p>
                {search && (
                  <button className="text-button" onClick={() => setSearch("")}>
                    Clear search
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
                : "Mapped means a location is recorded. It doesn’t indicate palm health."}
            </p>
          </div>
        </div>
      )}
    </aside>
  );
}
