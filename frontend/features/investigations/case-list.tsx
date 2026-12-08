"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight,
  ClipboardList,
  Map as MapIcon,
  RefreshCw,
} from "lucide-react";
import { listCases, type CaseSummary } from "@/lib/api/client";
import { CaseLoadState, CaseShell } from "./case-shell";
import { CaseStateBadge, caseDate, caseRank, presentCase } from "./case-ui";
import { useFarmName } from "./use-farm-name";

type Filter = "open" | "resolved";

export function CaseList({ farmId }: { farmId: string }) {
  const [cases, setCases] = useState<CaseSummary[] | null>(null);
  const [error, setError] = useState<{
    missing: boolean;
    message: string;
  } | null>(null);
  const [reload, setReload] = useState(0);
  const [filter, setFilter] = useState<Filter>("open");
  const farmName = useFarmName(farmId);

  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    listCases(farmId, controller.signal)
      .then(setCases)
      .catch((reason: Error) => {
        if (controller.signal.aborted) return;
        setError({
          missing: reason.name === "NotFound",
          message:
            reason.name === "NotFound"
              ? "This farm isn’t registered, so it has no investigations."
              : reason.message,
        });
      });
    return () => controller.abort();
  }, [farmId, reload]);

  const open = (cases || []).filter((item) => item.state !== "resolved");
  const shown = (
    filter === "open"
      ? open
      : (cases || []).filter((item) => item.state === "resolved")
  )
    .slice()
    .sort(
      (a, b) =>
        caseRank(a) - caseRank(b) || b.updated_at.localeCompare(a.updated_at),
    );
  const needsInput = open.filter((item) => presentCase(item).tone === "input");

  return (
    <CaseShell farmId={farmId} crumb="Investigations">
      <section className="workspace-heading">
        <div>
          <span className="eyebrow">{farmName || "YOUR FARM"}</span>
          <h1>
            Investigations, <em>palm by palm.</em>
          </h1>
        </div>
        <div className="workspace-heading-actions">
          <a className="button compact-button" href={`/?farm=${farmId}`}>
            <MapIcon size={16} /> Back to map
          </a>
          <button
            className="button compact-button"
            onClick={() => setReload((value) => value + 1)}
          >
            <RefreshCw size={16} /> Refresh
          </button>
        </div>
      </section>

      {error ? (
        <CaseLoadState
          state={error.missing ? "missing" : "error"}
          message={error.message}
          onRetry={() => setReload((value) => value + 1)}
          backHref="/"
          backLabel="Back to my farm"
        />
      ) : !cases ? (
        <CaseLoadState state="loading" backHref="/" backLabel="Back" />
      ) : !cases.length ? (
        <div className="workspace-state empty">
          <ClipboardList size={36} />
          <span className="eyebrow">NOTHING TO INVESTIGATE YET</span>
          <h2>No investigations for this farm.</h2>
          <p>
            When screening marks a palm “Inspect first” or “Watch”, an
            investigation opens here and tells you what to check.
          </p>
          <a className="button primary" href={`/?farm=${farmId}`}>
            <MapIcon size={17} /> Go to the farm map
          </a>
        </div>
      ) : (
        <section className="case-list-card" aria-label="Investigations">
          <div className="case-list-top">
            <p className="case-list-summary" role="status">
              {needsInput.length
                ? `${needsInput.length} ${needsInput.length === 1 ? "palm needs" : "palms need"} your input`
                : open.length
                  ? "Nothing needs your input right now"
                  : "All investigations are resolved"}
            </p>
            <div className="case-filter" role="group" aria-label="Show cases">
              <button
                aria-pressed={filter === "open"}
                onClick={() => setFilter("open")}
              >
                Open <span>{open.length}</span>
              </button>
              <button
                aria-pressed={filter === "resolved"}
                onClick={() => setFilter("resolved")}
              >
                Resolved <span>{cases.length - open.length}</span>
              </button>
            </div>
          </div>
          {shown.length ? (
            <ul className="case-rows">
              {shown.map((item) => (
                <li key={item.case_id}>
                  <a
                    className={`case-row tone-${presentCase(item).tone}`}
                    href={`/farms/${farmId}/cases/${item.case_id}`}
                  >
                    <span className="case-row-main">
                      <strong>Palm {item.palm_label || "(unlabelled)"}</strong>
                      <span>
                        {item.open_request_count
                          ? `${item.open_request_count} open ${item.open_request_count === 1 ? "request" : "requests"}`
                          : item.latest_next_action ||
                            presentCase(item).explanation}
                      </span>
                    </span>
                    <CaseStateBadge record={item} />
                    <span className="case-row-date">
                      Updated {caseDate(item.updated_at)}
                    </span>
                    <ArrowRight className="case-row-arrow" size={17} />
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="case-list-empty">
              {filter === "open"
                ? "No open investigations."
                : "No resolved investigations yet."}
            </p>
          )}
          <p className="case-list-footnote">
            Investigations start from experimental screening. Their guidance
            helps you decide what to inspect; it is not a diagnosis.
          </p>
        </section>
      )}
    </CaseShell>
  );
}
