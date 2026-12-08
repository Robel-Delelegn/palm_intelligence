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
      setError(e instanceof Error ? e.message : "Could not refresh cases.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className={`care-workspace ${selectedCase ? "has-selection" : ""}`}
      aria-label="Palm care"
    >
      <aside className="care-queue">
        <div className="care-queue-heading">
          <span className="eyebrow">FROM SIGNAL TO ACTION</span>
          <div>
            <h2>
              Palm care<span>.</span>
            </h2>
            <button
              className="icon-button"
              aria-label="Sync cases and retry pending deliveries"
              title="Sync cases and retry pending deliveries"
              onClick={() => void sync()}
              disabled={busy}
            >
              <RefreshCw size={17} className={busy ? "care-spin" : ""} />
            </button>
          </div>
          <p>A closer look. A clearer next step.</p>
        </div>
        <div className="care-queue-stats">
          <div>
            <strong>{String(active.length).padStart(2, "0")}</strong>
            <span>Active cases</span>
          </div>
          <div>
            <strong>{String(needsYou.length).padStart(2, "0")}</strong>
            <span>Need your input</span>
          </div>
        </div>
        <label className="care-search">
          <Search size={16} />
          <input
            aria-label="Search care cases by palm"
            placeholder="Find a palm…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="care-filter">
          <button
            aria-pressed={filter === "active"}
            onClick={() => setFilter("active")}
          >
            Active
          </button>
          <button
            aria-pressed={filter === "input"}
            onClick={() => setFilter("input")}
          >
            Needs you
          </button>
          <button
            aria-pressed={filter === "resolved"}
            onClick={() => setFilter("resolved")}
          >
            Resolved
          </button>
          <button
            aria-pressed={filter === "all"}
            onClick={() => setFilter("all")}
          >
            All
          </button>
        </div>
        {(error || care.error) && (
          <p className="care-error" role="alert">
            {error || care.error}
            <button onClick={care.refresh}>Retry</button>
          </p>
        )}
        <div className="care-case-list" aria-label="Investigation cases">
          {care.loading && care.cases.length === 0 ? (
            <div className="care-empty small" role="status">
              <span className="loading-ring" />
              <p>Loading care records…</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="care-empty small">
              <Sprout size={28} />
              <h3>{query ? "No matching palms." : "No cases here yet."}</h3>
              <p>
                {query
                  ? "Try another palm label."
                  : "Cases open when screening flags a palm for investigation."}
              </p>
              {!query && (
                <button className="care-text-button" onClick={onExplore}>
                  Explore the farm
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
                    <strong>Palm {item.palm_label || "record"}</strong>
                    <ChevronRight size={16} />
                  </span>
                  <small>{stateLabel[item.state]}</small>
                  <p>
                    {item.open_request_count
                      ? "A field response will help move this forward."
                      : item.latest_next_action ||
                        "An investigation has been opened for this palm."}
                  </p>
                  <time>{dateLabel(item.updated_at)}</time>
                </span>
              </button>
            ))
          )}
        </div>
        <div className="care-queue-footer">
          <span className="care-live-dot" />
          Saved farm records<span>{care.cases.length} cases</span>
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
          <span className="eyebrow">EVERY PALM HAS A STORY</span>
          <h2>
            From a signal
            <br />
            to <em>better care.</em>
          </h2>
          <p>
            Your measurements start the conversation.
            <br />
            What you see in the field helps complete it.
          </p>
          {needsYou.length > 0 ? (
            <button
              className="button primary"
              onClick={() => onSelect(needsYou[0].case_id)}
            >
              Review a palm that needs you
              <ArrowUpRight size={17} />
            </button>
          ) : active.length > 0 ? (
            <button
              className="button primary"
              onClick={() => onSelect(active[0].case_id)}
            >
              Open latest case
              <ArrowUpRight size={17} />
            </button>
          ) : (
            <button className="button primary" onClick={onExplore}>
              Return to the farm
              <ArrowUpRight size={17} />
            </button>
          )}
          <div className="care-welcome-summary">
            <div>
              <HeartPulse size={18} />
              <strong>{active.length}</strong>
              <span>in progress</span>
            </div>
            <div>
              <CheckCircle2 size={18} />
              <strong>{resolved}</strong>
              <span>resolved</span>
            </div>
          </div>
          <div className="care-welcome-note">
            <span>01 &nbsp; Detect</span>
            <i />
            <span>02 &nbsp; Investigate</span>
            <i />
            <span>03 &nbsp; Act</span>
          </div>
        </div>
      )}
    </section>
  );
}
