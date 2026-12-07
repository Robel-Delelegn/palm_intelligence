"use client";

import {
  CircleCheck,
  CircleDashed,
  Crosshair,
  LoaderCircle,
  ScanLine,
  SlidersHorizontal,
  TriangleAlert,
} from "lucide-react";
import type {
  FarmScreening,
  ScreeningResult,
  ScreeningStatus,
} from "@/lib/api/client";
import type { ScreeningState } from "./use-screening";

export type PriorityFilter = "all" | ScreeningStatus;
export const priorityOrder: ScreeningStatus[] = [
  "high_priority",
  "warning",
  "no_anomaly",
  "insufficient_data",
];
export const priorityLabel = {
  high_priority: "Inspect first",
  warning: "Watch",
  no_anomaly: "No flag",
  insufficient_data: "Needs data",
};
export const priorityColor = {
  high_priority: "#eb795b",
  warning: "#e7b65b",
  no_anomaly: "#8eb5a0",
  insufficient_data: "#a6adbc",
};
export const shortDate = (value: string) =>
  new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
const symbols = { lt: "<", lte: "≤", gt: ">", gte: "≥" };
function comparisonNumbers(value: number, threshold: number) {
  for (let digits = 3; digits <= 12; digits++) {
    const actual = value.toFixed(digits),
      cutoff = threshold.toFixed(digits);
    if (
      Number(cutoff) === threshold &&
      (value === threshold || actual !== cutoff)
    )
      return [actual, cutoff];
  }
  return [String(value), String(threshold)];
}

export function PriorityIcon({
  status,
  size = 18,
}: {
  status?: ScreeningStatus;
  size?: number;
}) {
  const Icon =
    status === "high_priority"
      ? Crosshair
      : status === "warning"
        ? TriangleAlert
        : status === "no_anomaly"
          ? CircleCheck
          : CircleDashed;
  return <Icon size={size} />;
}

export function ScreeningOverview({
  screening,
  count,
  filter,
  onFilter,
}: {
  screening: ScreeningState;
  count: number;
  filter: PriorityFilter;
  onFilter: (filter: PriorityFilter) => void;
}) {
  const { data, running, loading, error } = screening;
  const complete = !!data?.run_id;
  const priority = data?.counts?.high_priority || 0;
  return (
    <div className="screening-overview">
      <div className="screening-hero">
        <div className="screening-hero-top">
          <span>
            <ScanLine size={15} /> PALM SCREENING
          </span>
          <span>
            {complete ? `${data.palms?.length || 0} palms` : `${count} mapped`}
          </span>
        </div>
        <h2>
          Your next
          <br />
          <em>closer look.</em>
        </h2>
        <div className="screening-hero-count">
          <strong>{complete ? String(priority).padStart(2, "0") : "—"}</strong>
          <div>
            <span>inspect first</span>
            <p>
              {complete
                ? priority
                  ? "Start where attention matters."
                  : "No high-priority rules triggered."
                : "Turn measurements into priorities."}
            </p>
          </div>
        </div>
        <div
          className="screening-distribution"
          role="img"
          aria-label={
            complete
              ? priorityOrder
                  .map(
                    (status) =>
                      `${data.counts?.[status] || 0} ${priorityLabel[status]}`,
                  )
                  .join(", ")
              : "Screening not yet run"
          }
        >
          {complete &&
            priorityOrder.map((status) => (
              <span
                key={status}
                style={{
                  flex: data.counts?.[status] || 0,
                  background: priorityColor[status],
                }}
              />
            ))}
        </div>
        <button
          className="screening-run"
          onClick={screening.run}
          disabled={running || loading || !count}
        >
          {running || loading ? (
            <LoaderCircle size={17} className="spin" />
          ) : (
            <ScanLine size={17} />
          )}
          {running
            ? "Screening palms…"
            : loading
              ? "Loading screening…"
              : complete
                ? "Run screening again"
                : "Screen my palms"}
        </button>
        <div className="screening-run-meta" role="status">
          <span>
            {complete
              ? `${data.profile?.name} · v${data.profile?.version}`
              : "Uses your saved measurements"}
          </span>
          {data?.evaluated_at && <span>{shortDate(data.evaluated_at)}</span>}
        </div>
      </div>
      {error && (
        <div className="screening-error" role="alert">
          <p>{error}</p>
          <button onClick={screening.refresh}>Retry loading</button>
        </div>
      )}
      {data?.stale && (
        <p className="screening-stale" role="status">
          Some palms changed. Update their measurements, then run screening
          again.
        </p>
      )}
      {complete && (
        <>
          <div className="priority-filter-heading">
            <span>
              <SlidersHorizontal size={14} /> Inspection queue
            </span>
            <button
              aria-pressed={filter === "all"}
              onClick={() => onFilter("all")}
            >
              All {count}
            </button>
          </div>
          <div
            className="priority-filters"
            role="group"
            aria-label="Filter palms by screening priority"
          >
            {priorityOrder.map((status) => (
              <button
                key={status}
                className={`priority-filter priority-${status}`}
                aria-pressed={filter === status}
                onClick={() => onFilter(filter === status ? "all" : status)}
              >
                <PriorityIcon status={status} size={15} />
                <span>{priorityLabel[status]}</span>
                <strong>{data.counts?.[status] || 0}</strong>
              </button>
            ))}
          </div>
          <details className="screening-profile">
            <summary>
              {data.profile?.validation === "experimental"
                ? "Experimental rules"
                : "Screening rules"}
              <span>About this screening</span>
            </summary>
            <p>{data.profile?.description}</p>
            <p>
              Highest triggered priority wins. Insufficient data is never
              counted as passing.
            </p>
          </details>
        </>
      )}
    </div>
  );
}

export function ScreeningFinding({
  result,
  data,
  onRun,
  running,
  onLocate,
}: {
  result?: ScreeningResult;
  data: FarmScreening | null;
  onRun: () => void;
  running: boolean;
  onLocate: () => void;
}) {
  if (!result)
    return (
      <div className="screening-unassessed">
        <ScanLine size={19} />
        <div>
          <strong>Ready for screening</strong>
          <p>Find out where this palm sits in the inspection queue.</p>
        </div>
        <button onClick={onRun} disabled={running}>
          {running ? "Running…" : "Run"}
        </button>
      </div>
    );
  const evidence = result.evidence || [];
  const reasons = result.reasons || [];
  const matching = evidence.filter((rule) => rule.triggered);
  return (
    <section
      className={`screening-finding priority-${result.status}`}
      aria-label="Palm screening result"
    >
      <div className="screening-finding-caption">
        <span>INSPECTION PRIORITY</span>
        <span>
          {data?.profile?.source_kind === "rgb_proxy"
            ? "RGB rules"
            : "Screening rules"}
        </span>
      </div>
      <div className="screening-finding-title">
        <span className="priority-seal">
          <PriorityIcon status={result.status} size={22} />
        </span>
        <h3>{priorityLabel[result.status]}</h3>
      </div>
      <p className="screening-finding-reason">{result.summary}</p>
      <details className="screening-evidence">
        <summary>
          {evidence.length
            ? `Why this result${matching.length ? ` · ${matching.length} rules triggered` : ""}`
            : "What’s missing"}
        </summary>
        {evidence.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>Index</th>
                <th>Value / rule</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              {evidence.map((rule) => (
                <tr
                  key={rule.rule_id}
                  className={rule.triggered ? "triggered" : ""}
                >
                  <th>
                    {rule.index.toUpperCase()}
                    <small>{priorityLabel[rule.priority]}</small>
                  </th>
                  <td>
                    {comparisonNumbers(rule.value, rule.threshold)[0]}
                    <small>
                      {symbols[rule.operator]}{" "}
                      {comparisonNumbers(rule.value, rule.threshold)[1]}
                    </small>
                  </td>
                  <td>{rule.triggered ? "Triggered" : "Not triggered"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {!!reasons.length && (
          <ul>
            {reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        )}
        <div className="screening-evidence-foot">
          <span>
            {data?.profile?.name} · v{data?.profile?.version}
          </span>
          <span>{data?.evaluated_at && shortDate(data.evaluated_at)}</span>
        </div>
        <p>{data?.profile?.description}</p>
      </details>
      <div className="screening-next-action">
        <span>NEXT STEP</span>
        <p>{result.next_action}</p>
        {(result.status === "high_priority" || result.status === "warning") && (
          <button onClick={onLocate}>
            <Crosshair size={15} /> Locate this palm
          </button>
        )}
      </div>
    </section>
  );
}
