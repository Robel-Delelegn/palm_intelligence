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
import { activeLocale, useRecordText, useT } from "@/lib/i18n/language";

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
  new Date(value).toLocaleString(activeLocale(), {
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
  const t = useT();
  const tr = useRecordText();
  const { data, running, loading, error } = screening;
  const complete = !!data?.run_id;
  const priority = data?.counts?.high_priority || 0;
  const missing = Math.max(0, count - screening.assessed);
  return (
    <div className="screening-overview">
      <div className="screening-hero">
        <div className="screening-hero-top">
          <span>
            <ScanLine size={15} /> {t("PALM SCREENING")}
          </span>
          <span>{t("{count} mapped", { count })}</span>
        </div>
        <h2>
          {running
            ? t("Screening palms…")
            : complete
              ? t("{done} of {total} screened", {
                  done: screening.assessed,
                  total: count,
                })
              : t("Check your palms")}
        </h2>
        <div className="screening-hero-count">
          <strong>
            {complete && screening.assessed
              ? String(priority).padStart(2, "0")
              : "—"}
          </strong>
          <div>
            <span>{t("inspect first")}</span>
            <p>
              {complete
                ? missing
                  ? t("Missing readings for {count}.", { count: missing })
                  : priority
                    ? t("Start where attention matters.")
                    : t("No high-priority rules triggered.")
                : t("Find which palms to check first.")}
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
                      `${data.counts?.[status] || 0} ${t(priorityLabel[status])}`,
                  )
                  .join(", ")
              : t("Screening not yet run")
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
            ? t("Screening palms…")
            : loading
              ? t("Loading screening…")
              : complete
                ? t("Run screening again")
                : t("Screen my palms")}
        </button>
        <div className="screening-run-meta" role="status">
          <span>
            {complete
              ? data.profile?.source_kind === "rgb_proxy"
                ? t("RGB estimates")
                : tr(data.profile?.name)
              : t("Uses saved readings or satellite imagery")}
          </span>
          {data?.evaluated_at && <span>{shortDate(data.evaluated_at)}</span>}
        </div>
      </div>
      {error && (
        <div className="screening-error" role="alert">
          <p>{tr(error)}</p>
          <button onClick={screening.run} disabled={running || loading}>
            {t("Retry screening")}
          </button>
        </div>
      )}
      {data?.stale && (
        <p className="screening-stale" role="status">
          {t("Some palms changed. Run screening again.")}
        </p>
      )}
      {complete && (
        <>
          <div className="priority-filter-heading">
            <span>
              <SlidersHorizontal size={14} /> {t("Inspection queue")}
            </span>
            <button
              aria-pressed={filter === "all"}
              onClick={() => onFilter("all")}
            >
              {t("All")} {count}
            </button>
          </div>
          <div
            className="priority-filters"
            role="group"
            aria-label={t("Filter palms by screening priority")}
          >
            {priorityOrder.map((status) => (
              <button
                key={status}
                className={`priority-filter priority-${status}`}
                aria-pressed={filter === status}
                onClick={() => onFilter(filter === status ? "all" : status)}
              >
                <PriorityIcon status={status} size={15} />
                <span>{t(priorityLabel[status])}</span>
                <strong>{data.counts?.[status] || 0}</strong>
              </button>
            ))}
          </div>
          <details className="screening-profile">
            <summary>
              {data.profile?.validation === "experimental"
                ? t("Experimental rules")
                : t("Screening rules")}
              <span>{t("About this screening")}</span>
            </summary>
            <p>{tr(data.profile?.description)}</p>
            <p>
              {t(
                "Highest triggered priority wins. Insufficient data is never counted as passing.",
              )}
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
  const t = useT();
  const tr = useRecordText();
  if (!result)
    return (
      <div className="screening-unassessed">
        <ScanLine size={19} />
        <div>
          <strong>{t("Ready for screening")}</strong>
          <p>{t("Find out where this palm sits in the inspection queue.")}</p>
        </div>
        <button onClick={onRun} disabled={running}>
          {running ? t("Screening palms…") : t("Run")}
        </button>
      </div>
    );
  const evidence = result.evidence || [];
  const reasons = result.reasons || [];
  const matching = evidence.filter((rule) => rule.triggered);
  return (
    <section
      className={`screening-finding priority-${result.status}`}
      aria-label={t("Palm screening result")}
    >
      <div className="screening-finding-caption">
        <span>{t("INSPECTION PRIORITY")}</span>
        <span>
          {data?.profile?.source_kind === "rgb_proxy"
            ? t("RGB estimates")
            : t("Screening rules")}
        </span>
      </div>
      <div className="screening-finding-title">
        <span className="priority-seal">
          <PriorityIcon status={result.status} size={22} />
        </span>
        <h3>{t(priorityLabel[result.status])}</h3>
      </div>
      <p className="screening-finding-reason">{tr(result.summary)}</p>
      <details className="screening-evidence">
        <summary>
          {evidence.length
            ? `${t("Why this result")}${matching.length ? ` · ${t("{count} rules triggered", { count: matching.length })}` : ""}`
            : t("What’s missing")}
        </summary>
        {evidence.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>{t("Index")}</th>
                <th>{t("Value / rule")}</th>
                <th>{t("Result")}</th>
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
                    <small>{t(priorityLabel[rule.priority])}</small>
                  </th>
                  <td>
                    {comparisonNumbers(rule.value, rule.threshold)[0]}
                    <small>
                      {symbols[rule.operator]}{" "}
                      {comparisonNumbers(rule.value, rule.threshold)[1]}
                    </small>
                  </td>
                  <td>
                    {rule.triggered ? t("Triggered") : t("Not triggered")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {!!reasons.length && (
          <ul>
            {reasons.map((reason) => (
              <li key={reason}>{tr(reason)}</li>
            ))}
          </ul>
        )}
        <div className="screening-evidence-foot">
          <span>
            {tr(data?.profile?.name)} · v{data?.profile?.version}
          </span>
          <span>{data?.evaluated_at && shortDate(data.evaluated_at)}</span>
        </div>
        <p>{tr(data?.profile?.description)}</p>
      </details>
      <div className="screening-next-action">
        <span>{t("NEXT STEP")}</span>
        {result.status === "insufficient_data" &&
        data?.profile?.source_kind === "rgb_proxy" ? (
          <>
            <p>{t("Check the crown outline and try screening again.")}</p>
            <button onClick={onRun} disabled={running}>
              {running ? t("Screening palms…") : t("Run screening again")}
            </button>
          </>
        ) : (
          <p>
            {result.status === "warning" &&
            result.next_action === "Calculate measurements first."
              ? t("Watch this palm for changes in leaf colour.")
              : tr(result.next_action)}
          </p>
        )}
        {(result.status === "high_priority" || result.status === "warning") && (
          <button onClick={onLocate}>
            <Crosshair size={15} /> {t("Locate this palm")}
          </button>
        )}
      </div>
    </section>
  );
}
