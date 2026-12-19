"use client";
import { useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  Clock3,
  HeartPulse,
  Search,
  Sprout,
  RefreshCw,
} from "lucide-react";
import { carePost, dateLabel, stateLabel } from "@/lib/api/care";
import type { CareState } from "./use-care";
import { CaseDetail } from "./case-detail";
import { useRecordText, useT } from "@/lib/i18n/language";
export function CareWorkspace({
  farmId,
  care,
  selectedCase,
  navigation,
  onSelect,
  onMap,
  onExplore,
}: {
  farmId: string;
  care: CareState;
  selectedCase: string | null;
  navigation: { section: string };
  onSelect: (id: string | null) => void;
  onMap: (id: string) => void;
  onExplore: () => void;
}) {
  const t = useT();
  const tr = useRecordText();
  const [filter, setFilter] = useState("active");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = care.cases.filter((c) => c.state !== "resolved");
  const needsYou = active.filter((c) => c.open_request_count > 0);
  const resolved = care.cases.length - active.length;
  const filtered = care.cases.filter(
    (c) =>
      (filter === "all" ||
        (filter === "active"
          ? c.state !== "resolved"
          : filter === "input"
            ? c.open_request_count > 0
            : c.state === "resolved")) &&
      (c.palm_label || "").toLowerCase().includes(query.toLowerCase().trim()),
  );
  async function sync() {
    setBusy(true);
    setError("");
    try {
      await carePost(farmId, "cases/sync");
      care.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Could not refresh cases."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className={`care-workspace ${selectedCase ? "has-selection" : ""}`}
      aria-label={t("Palm care")}
    >
      <aside className="care-queue">
        <div className="care-queue-heading">
          <span className="eyebrow">{t("FROM SIGNAL TO ACTION")}</span>
          <div>
            <h2>
              {t("Palm care")}
              <span>.</span>
            </h2>
            <button
              className="icon-button"
              aria-label={t("Sync cases and retry pending deliveries")}
              title={t("Sync cases and retry pending deliveries")}
              onClick={() => void sync()}
              disabled={busy}
            >
              <RefreshCw size={17} className={busy ? "care-spin" : ""} />
            </button>
          </div>
          <p>{t("A closer look. A clearer next step.")}</p>
        </div>
        <div className="care-queue-stats">
          <div>
            <strong>{String(active.length).padStart(2, "0")}</strong>
            <span>{t("Active cases")}</span>
          </div>
          <div>
            <strong>{String(needsYou.length).padStart(2, "0")}</strong>
            <span>{t("Need your input")}</span>
          </div>
        </div>
        <label className="care-search">
          <Search size={16} />
          <input
            aria-label={t("Search care cases by palm")}
            placeholder={t("Find a palm…")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="care-filter">
          <button
            aria-pressed={filter === "active"}
            onClick={() => setFilter("active")}
          >
            {t("Active")}
          </button>
          <button
            aria-pressed={filter === "input"}
            onClick={() => setFilter("input")}
          >
            {t("Needs you")}
          </button>
          <button
            aria-pressed={filter === "resolved"}
            onClick={() => setFilter("resolved")}
          >
            {t("Resolved")}
          </button>
          <button
            aria-pressed={filter === "all"}
            onClick={() => setFilter("all")}
          >
            {t("All")}
          </button>
        </div>
        {(error || care.error) && (
          <p className="care-error" role="alert">
            {tr(error || care.error)}
            <button onClick={care.refresh}>{t("Retry")}</button>
          </p>
        )}
        <div className="care-case-list" aria-label={t("Investigation cases")}>
          {care.loading && care.cases.length === 0 ? (
            <div className="care-empty small" role="status">
              <span className="loading-ring" />
              <p>{t("Loading care records…")}</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="care-empty small">
              <Sprout size={28} />
              <h3>
                {query ? t("No matching palms.") : t("No cases here yet.")}
              </h3>
              <p>
                {query
                  ? t("Try another palm label.")
                  : t(
                      "Cases open when screening flags a palm for investigation.",
                    )}
              </p>
              {!query && (
                <button className="care-text-button" onClick={onExplore}>
                  {t("Explore the farm")}
                  <ArrowUpRight size={14} />
                </button>
              )}
            </div>
          ) : (
            filtered.map((item) => (
              <button
                className={`care-case-row ${selectedCase === item.case_id ? "selected" : ""}`}
                aria-current={
                  selectedCase === item.case_id ? "true" : undefined
                }
                key={item.case_id}
                onClick={() => onSelect(item.case_id)}
              >
                <span
                  className={`care-row-icon ${item.state === "resolved" ? "resolved" : item.open_request_count ? "attention" : ""}`}
                >
                  {item.state === "resolved" ? (
                    <CheckCircle2 size={19} />
                  ) : item.open_request_count ? (
                    <HeartPulse size={19} />
                  ) : (
                    <Clock3 size={19} />
                  )}
                </span>
                <span className="care-row-copy">
                  <span>
                    <strong>
                      {t("Palm")} {item.palm_label || t("record")}
                    </strong>
                    <ChevronRight size={16} />
                  </span>
                  <small>{t(stateLabel[item.state])}</small>
                  <p>
                    {item.open_request_count
                      ? t("A field response will help move this forward.")
                      : tr(item.latest_next_action) ||
                        t("An investigation has been opened for this palm.")}
                  </p>
                  <time>{dateLabel(item.updated_at)}</time>
                </span>
              </button>
            ))
          )}
        </div>
        <div className="care-queue-footer">
          <span className="care-live-dot" />
          {t("Saved farm records")}
          <span>
            {care.cases.length} {t("cases")}
          </span>
        </div>
      </aside>
      {selectedCase ? (
        <CaseDetail
          key={`${farmId}-${selectedCase}`}
          farmId={farmId}
          caseId={selectedCase}
          navigation={navigation}
          onBack={() => onSelect(null)}
          onMap={onMap}
          onChanged={care.refresh}
        />
      ) : (
        <div className="care-welcome">
          <div className="care-welcome-ornament" aria-hidden="true">
            <span />
            <span />
            <span />
            <Sprout size={64} strokeWidth={1} />
          </div>
          <span className="eyebrow">{t("EVERY PALM HAS A STORY")}</span>
          <h2>
            {t("From a signal")}
            <br />
            {t("to")} <em>{t("better care.")}</em>
          </h2>
          <p>
            {t("Your measurements start the conversation.")}
            <br />
            {t("What you see in the field helps complete it.")}
          </p>
          {needsYou.length > 0 ? (
            <button
              className="button primary"
              onClick={() => onSelect(needsYou[0].case_id)}
            >
              {t("Review a palm that needs you")}
              <ArrowUpRight size={17} />
            </button>
          ) : active.length > 0 ? (
            <button
              className="button primary"
              onClick={() => onSelect(active[0].case_id)}
            >
              {t("Open latest case")}
              <ArrowUpRight size={17} />
            </button>
          ) : (
            <button className="button primary" onClick={onExplore}>
              {t("Return to the farm")}
              <ArrowUpRight size={17} />
            </button>
          )}
          <div className="care-welcome-summary">
            <div>
              <HeartPulse size={18} />
              <strong>{active.length}</strong>
              <span>{t("in progress")}</span>
            </div>
            <div>
              <CheckCircle2 size={18} />
              <strong>{resolved}</strong>
              <span>{t("resolved")}</span>
            </div>
          </div>
          <div className="care-welcome-note">
            <span>{t("01   Detect")}</span>
            <i />
            <span>{t("02   Investigate")}</span>
            <i />
            <span>{t("03   Act")}</span>
          </div>
        </div>
      )}
    </section>
  );
}
