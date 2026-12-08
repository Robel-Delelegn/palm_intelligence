"use client";

import { useCallback, useEffect, useId, useState } from "react";
import {
  ArrowLeft,
  Camera,
  CircleAlert,
  Crosshair,
  FileText,
  FlaskConical,
  History,
  Lightbulb,
  ListChecks,
  RotateCcw,
  ScanLine,
} from "lucide-react";
import {
  getCase,
  listSavedEvidence,
  mediaUrl,
  resolveCase,
  resumeCase,
  type EvidenceRequest,
  type Finding,
  type InvestigationCase,
  type SavedEvidence,
} from "@/lib/api/client";
import { priorityLabel } from "@/features/screening/screening-ui";
import { CaseLoadState, CaseShell } from "./case-shell";
import {
  CaseStateBadge,
  caseDate,
  caseDateTime,
  evidenceKindLabel,
  presentCase,
} from "./case-ui";

type Load =
  | { status: "loading" }
  | { status: "ready"; record: InvestigationCase }
  | { status: "error" | "missing"; message: string };

export function CaseDetail({
  farmId,
  caseId,
}: {
  farmId: string;
  caseId: string;
}) {
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [saved, setSaved] = useState<SavedEvidence[]>([]);
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState<"" | "resolve" | "resume">("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const refresh = useCallback(() => setReload((value) => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    getCase(farmId, caseId, controller.signal)
      .then((record) => {
        setLoad({ status: "ready", record });
        // Saved photos are optional detail; the case still renders without them.
        listSavedEvidence(farmId, caseId, controller.signal)
          .then(setSaved)
          .catch(() => setSaved([]));
      })
      .catch((reason: Error) => {
        if (controller.signal.aborted) return;
        setLoad({
          status: reason.name === "NotFound" ? "missing" : "error",
          message:
            reason.name === "NotFound"
              ? "It may belong to another farm, or the link is incomplete."
              : reason.message,
        });
      });
    return () => controller.abort();
  }, [farmId, caseId, reload]);

  async function act(action: "resolve" | "resume", note?: string) {
    if (load.status !== "ready" || busy) return;
    setBusy(action);
    setActionError("");
    setNotice("");
    try {
      const record =
        action === "resolve"
          ? await resolveCase(farmId, caseId, load.record.revision, note)
          : await resumeCase(farmId, caseId);
      setLoad({ status: "ready", record });
      setNotice(
        action === "resolve"
          ? "The investigation is closed. You can still read everything here."
          : record.evaluation_pending
            ? "The review still couldn’t finish. Your information is saved; try again later."
            : "The review finished.",
      );
    } catch (reason) {
      setActionError(
        reason instanceof Error
          ? reason.message
          : "The case couldn’t be updated.",
      );
      refresh();
    } finally {
      setBusy("");
    }
  }

  const casesHref = `/farms/${farmId}/cases`;
  if (load.status !== "ready")
    return (
      <CaseShell farmId={farmId} crumb="Investigation">
        <CaseLoadState
          state={load.status}
          message={load.status === "loading" ? undefined : load.message}
          onRetry={refresh}
          backHref={casesHref}
          backLabel="All investigations"
        />
      </CaseShell>
    );

  const record = load.record;
  const flag = record.flags[record.flags.length - 1];
  const label = flag.context.palm_label;
  const presentation = presentCase(record);
  const openRequests = record.requests.filter((r) => r.status === "open");
  const findings = [...record.findings].reverse();
  const mediaById = new Map(
    saved.flatMap((item) =>
      item.media ? [[item.submission_id, item.media]] : [],
    ),
  );

  return (
    <CaseShell farmId={farmId} crumb="Investigation">
      <nav className="case-backbar" aria-label="Investigation navigation">
        <a className="text-button" href={casesHref}>
          <ArrowLeft size={14} /> All investigations
        </a>
        <a
          className="text-button"
          href={`/?farm=${farmId}&palm=${record.palm_id}`}
        >
          <Crosshair size={14} /> Show palm on map
        </a>
      </nav>

      <header className={`case-hero tone-${presentation.tone}`}>
        <div className="case-hero-identity">
          <span className="eyebrow">INVESTIGATION</span>
          <h1>
            Palm <em>{label || "(unlabelled)"}</em>
          </h1>
          <p className="case-hero-meta">
            Opened {caseDate(record.created_at)}
            <span aria-hidden="true">·</span>
            Flagged “{flagLabel(flag.status)}”
            {record.flags.length > 1 && (
              <>
                <span aria-hidden="true">·</span>
                {record.flags.length} screening flags
              </>
            )}
          </p>
        </div>
        <div className="case-hero-state">
          <CaseStateBadge record={record} />
          <p>{presentation.explanation}</p>
          {flag.experimental && (
            <span className="case-experimental">
              <FlaskConical size={13} /> Experimental screening
            </span>
          )}
        </div>
      </header>

      <div className="case-messages" aria-live="polite">
        {notice && (
          <p className="case-notice" role="status">
            {notice}
          </p>
        )}
        {actionError && (
          <p className="case-error" role="alert">
            {actionError}
          </p>
        )}
      </div>

      <div className="case-layout">
        <div className="case-main">
          {record.state !== "resolved" && record.evaluation_pending && (
            <section
              className="case-card case-paused"
              aria-labelledby="paused-title"
            >
              <h2 id="paused-title">
                <RotateCcw size={18} /> The review didn’t finish
              </h2>
              <p>
                Everything you sent is saved. Trying again asks the
                investigation to review it once more.
              </p>
              <button
                className="button primary"
                onClick={() => act("resume")}
                disabled={!!busy}
              >
                {busy === "resume" ? "Reviewing…" : "Try the review again"}
              </button>
            </section>
          )}

          {openRequests.length > 0 && (
            <section
              className="case-card case-requests"
              aria-labelledby="requests-title"
            >
              <h2 id="requests-title">
                <ListChecks size={18} /> What we need from you
              </h2>
              {openRequests.map((request) => (
                <RequestCard key={request.request_id} request={request} />
              ))}
            </section>
          )}

          <section className="case-card" aria-labelledby="guidance-title">
            <h2 id="guidance-title">
              <Lightbulb size={18} /> Guidance
            </h2>
            {findings.length ? (
              findings.map((finding, index) => (
                <FindingCard
                  key={finding.created_at}
                  finding={finding}
                  latest={index === 0}
                />
              ))
            ) : (
              <p className="case-muted">
                {openRequests.length
                  ? "Guidance will appear here after the investigation reviews your answer."
                  : "No guidance has been recorded yet."}
              </p>
            )}
          </section>

          <section className="case-card" aria-labelledby="evidence-title">
            <h2 id="evidence-title">
              <Camera size={18} /> What you’ve sent
            </h2>
            {record.evidence.length ? (
              <ul className="case-evidence">
                {[...record.evidence].reverse().map((item) => {
                  const media = mediaById.get(item.submission_id);
                  return (
                    <li key={item.submission_id}>
                      {media ? (
                        <a
                          href={mediaUrl(farmId, media.media_id)}
                          target="_blank"
                          rel="noreferrer"
                          className="case-photo"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element -- proxied private media */}
                          <img
                            src={mediaUrl(farmId, media.media_id)}
                            alt={`Photo sent for palm ${label || ""}`.trim()}
                            width={media.width}
                            height={media.height}
                            loading="lazy"
                          />
                        </a>
                      ) : (
                        <span className="case-evidence-icon" aria-hidden="true">
                          {item.kind === "photo" ? (
                            <Camera size={18} />
                          ) : (
                            <FileText size={18} />
                          )}
                        </span>
                      )}
                      <div>
                        <strong>{evidenceKindLabel[item.kind]}</strong>
                        {item.note && <p>{item.note}</p>}
                        <span>
                          Sent {caseDateTime(item.submitted_at)}
                          {item.captured_at &&
                            ` · taken ${caseDateTime(item.captured_at)}`}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="case-muted">
                Nothing has been sent for this case yet.
              </p>
            )}
          </section>
        </div>

        <aside className="case-side">
          <FlagCard record={record} />
          <section className="case-card" aria-labelledby="history-title">
            <details className="case-history">
              <summary>
                <h2 id="history-title">
                  <History size={18} /> History
                </h2>
                <span>{record.history.length} entries</span>
              </summary>
              <ol>
                {[...record.history].reverse().map((entry, index) => (
                  <li key={`${entry.at}-${index}`}>
                    <time dateTime={entry.at}>{caseDateTime(entry.at)}</time>
                    <p>{entry.summary}</p>
                  </li>
                ))}
              </ol>
            </details>
          </section>
          {record.state === "resolved" ? (
            <section className="case-card case-resolved">
              <h2>Closed {caseDate(record.updated_at)}</h2>
              {record.resolution_note && <p>“{record.resolution_note}”</p>}
            </section>
          ) : (
            <ResolveForm
              busy={busy === "resolve"}
              onResolve={(note) => act("resolve", note)}
            />
          )}
        </aside>
      </div>
    </CaseShell>
  );
}

const comparison = { lt: "<", lte: "≤", gt: ">", gte: "≥" };

const flagLabel = (status: string) =>
  status in priorityLabel
    ? priorityLabel[status as keyof typeof priorityLabel]
    : status.replace(/_/g, " ");

function RequestCard({ request }: { request: EvidenceRequest }) {
  return (
    <article className="case-request">
      <p className="case-request-instructions">{request.instructions}</p>
      <p className="case-request-reason">
        <span>Why:</span> {request.reason}
      </p>
      <div className="case-request-foot">
        <span className="case-kinds" aria-label="Accepted answers">
          {request.accepted_kinds.map((kind) => (
            <span key={kind}>{evidenceKindLabel[kind]}</span>
          ))}
        </span>
        <span>Asked {caseDate(request.created_at)}</span>
      </div>
      <p className="case-request-pending">
        Sending photos and observations from the app is coming next. Until then,
        share them with your extension officer.
      </p>
    </article>
  );
}

function FindingCard({
  finding,
  latest,
}: {
  finding: Finding;
  latest: boolean;
}) {
  const content = (
    <>
      <div className="case-next-action">
        <span>{latest ? "SUGGESTED NEXT STEP" : "EARLIER NEXT STEP"}</span>
        <p>{finding.next_action}</p>
      </div>
      {finding.observations.length > 0 && (
        <>
          <h3>What was noted</h3>
          <ul>
            {finding.observations.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </>
      )}
      {finding.hypotheses.length > 0 && (
        <>
          <h3>
            Possible causes <small>not confirmed</small>
          </h3>
          <ul className="case-hypotheses">
            {finding.hypotheses.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </>
      )}
      {finding.limitations.length > 0 && (
        <details className="case-limitations">
          <summary>Limits of this guidance</summary>
          <ul>
            {finding.limitations.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </details>
      )}
      <p className="case-finding-date">
        Recorded {caseDateTime(finding.created_at)}
      </p>
    </>
  );
  return latest ? (
    <article className="case-finding latest">{content}</article>
  ) : (
    <details className="case-finding earlier">
      <summary>Earlier guidance · {caseDate(finding.created_at)}</summary>
      {content}
    </details>
  );
}

function FlagCard({ record }: { record: InvestigationCase }) {
  const flag = record.flags[record.flags.length - 1];
  const context = flag.context;
  const rules = flag.rule_evidence as {
    rule_id?: string;
    index?: string;
    value?: number;
    threshold?: number;
    operator?: keyof typeof comparison;
    priority?: string;
    triggered?: boolean;
  }[];
  const triggered = rules.filter((rule) => rule.triggered);
  const indices = Object.entries(context.indices).filter(
    ([, value]) => value != null,
  );
  return (
    <section className="case-card case-flag" aria-labelledby="flag-title">
      <h2 id="flag-title">
        <ScanLine size={18} /> Why this palm was flagged
      </h2>
      <p>
        Screening rated it <strong>“{flagLabel(flag.status)}”</strong> on{" "}
        {caseDate(flag.flagged_at)}.
      </p>
      {triggered.length > 0 && (
        <ul className="case-rules">
          {triggered.map((rule, index) => (
            <li key={rule.rule_id || index}>
              <span>
                {rule.index?.toUpperCase()}
                {rule.priority && <small> · {flagLabel(rule.priority)}</small>}
              </span>
              <span>
                {rule.value?.toFixed(3)}{" "}
                <small>
                  {rule.operator ? comparison[rule.operator] : "vs"}{" "}
                  {rule.threshold?.toFixed(3)}
                </small>
              </span>
            </li>
          ))}
        </ul>
      )}
      {indices.length > 0 && (
        <dl className="case-indices">
          {indices.map(([name, value]) => (
            <div key={name}>
              <dt>{name.toUpperCase()}</dt>
              <dd>{(value as number).toFixed(3)}</dd>
            </div>
          ))}
        </dl>
      )}
      <ul className="case-caveats">
        {context.measurement_stale && (
          <li>
            <CircleAlert size={14} /> The palm was moved or resized after this
            measurement.
          </li>
        )}
        {context.missing.length > 0 && (
          <li>
            <CircleAlert size={14} /> Missing when the case opened:{" "}
            {context.missing.join(", ")}.
          </li>
        )}
        <li>
          <FlaskConical size={14} />
          {flag.experimental
            ? "Experimental rules on RGB imagery: a reason to look, not a diagnosis."
            : "Screening rules indicate where to look; they don’t confirm a cause."}
        </li>
        {context.acquired_at && (
          <li>Imagery from {caseDate(context.acquired_at)}.</li>
        )}
      </ul>
    </section>
  );
}

function ResolveForm({
  busy,
  onResolve,
}: {
  busy: boolean;
  onResolve: (note: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const noteId = useId();
  if (!open)
    return (
      <section className="case-card case-resolve">
        <p>Dealt with this palm, or it turned out fine?</p>
        <button className="button" onClick={() => setOpen(true)}>
          Close this investigation
        </button>
      </section>
    );
  return (
    <form
      className="case-card case-resolve"
      onSubmit={(event) => {
        event.preventDefault();
        onResolve(note);
      }}
    >
      <label htmlFor={noteId}>What happened? (optional)</label>
      <textarea
        id={noteId}
        value={note}
        maxLength={2000}
        rows={3}
        onChange={(event) => setNote(event.target.value)}
        placeholder="For example: irrigation line repaired, fronds recovering."
      />
      <div className="case-resolve-actions">
        <button type="submit" className="button primary" disabled={busy}>
          {busy ? "Closing…" : "Close investigation"}
        </button>
        <button
          type="button"
          className="text-button"
          onClick={() => setOpen(false)}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
