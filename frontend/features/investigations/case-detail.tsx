"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Camera,
  ChevronDown,
  MessageCircle,
  Check,
  CheckCircle2,
  Clock3,
  FileText,
  History,
  MapPin,
  RefreshCw,
  Sprout,
  X,
} from "lucide-react";
import {
  carePost,
  careRequest,
  dateLabel,
  getMessages,
  mediaUrl,
  stateLabel,
  type Case,
  type Message,
  type Submission,
} from "@/lib/api/care";
import { sentEvidence } from "./sent-evidence";
import { EvidenceForm } from "@/features/evidence/evidence-form";
import { CaseConversation } from "@/features/conversation/case-conversation";
import { useRecordText, useT } from "@/lib/i18n/language";

export function CaseDetail({
  farmId,
  caseId,
  navigation,
  onBack,
  onMap,
  onChanged,
}: {
  farmId: string;
  caseId: string;
  navigation: { section: string };
  onBack: () => void;
  onMap: (palmId: string) => void;
  onChanged: () => void;
}) {
  const t = useT();
  const tr = useRecordText();
  const [record, setRecord] = useState<Case | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [error, setError] = useState("");
  const [submissionsError, setSubmissionsError] = useState("");
  const [messagesError, setMessagesError] = useState("");
  const [actionError, setActionError] = useState("");
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [tab, setTab] = useState(navigation.section);
  useEffect(() => {
    setTab(navigation.section);
  }, [navigation]);
  const [busy, setBusy] = useState("");
  const [resolveOpen, setResolveOpen] = useState(false);
  const [resolution, setResolution] = useState("");
  const [resolveRevision, setResolveRevision] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;

    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (record) {
      heading.current?.focus({ preventScroll: true });
      if (window.matchMedia("(max-width: 760px)").matches)
        heading.current
          ?.closest(".case-detail")
          ?.scrollIntoView({ block: "start" });
    }
  }, [record?.case_id]);
  const refresh = useCallback(() => {
    setRevision((v) => v + 1);
    onChanged();
  }, [onChanged]);
  useEffect(() => {
    const controller = new AbortController();
    let fetching = false;
    async function load() {
      if (fetching || controller.signal.aborted) return;
      fetching = true;
      try {
        const options = { signal: controller.signal };
        const [detail, evidence, conversation] = await Promise.allSettled([
          careRequest<Case>(farmId, `cases/${caseId}`, options),
          careRequest<Submission[]>(
            farmId,
            `cases/${caseId}/submissions`,
            options,
          ),
          getMessages(farmId, caseId, controller.signal),
        ]);
        if (!controller.signal.aborted) {
          if (detail.status === "rejected") throw detail.reason;
          setRecord(detail.value);
          if (evidence.status === "fulfilled") {
            setSubmissions(evidence.value);
            setSubmissionsError("");
          } else {
            setSubmissionsError(
              "We couldn’t load your saved photos and answers. Some may be missing below. Please try again.",
            );
          }
          if (conversation.status === "fulfilled") {
            setMessages(conversation.value);
            setMessagesError("");
          } else {
            setMessagesError(
              "We couldn’t load the conversation. Please try again.",
            );
          }
          setError("");
        }
      } catch (e) {
        if (!controller.signal.aborted)
          setError(
            e instanceof Error ? e.message : t("Could not load this case."),
          );
      } finally {
        fetching = false;
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, 15000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [farmId, caseId, revision]);
  useEffect(() => {
    if (resolveOpen) dialog.current?.showModal();
    else dialog.current?.close();
  }, [resolveOpen]);
  async function action(path: string, value: unknown = {}) {
    if (busy) return;
    setBusy(path);
    setActionError("");
    try {
      await carePost(farmId, path, value);
      if (alive.current) {
        setResolveOpen(false);
        refresh();
      }
    } catch (e) {
      if (alive.current) {
        setActionError(
          e instanceof Error ? e.message : t("Could not complete this action."),
        );
        refresh();
      }
    } finally {
      if (alive.current) setBusy("");
    }
  }
  const canAddEvidence =
    !!record && record.state !== "resolved" && !record.evaluation_pending;
  async function addEvidence() {
    await action(`cases/${caseId}/requests`);
    if (alive.current) setTab("overview");
  }
  if (!record)
    return (
      <div className="case-detail care-empty" aria-live="polite">
        <button className="care-back" onClick={onBack}>
          <ArrowLeft size={16} />
          {t("All cases")}
        </button>
        {loading ? (
          <>
            <span className="loading-ring" />
            <h3>{t("Opening the palm’s story.")}</h3>
          </>
        ) : (
          <>
            <h3>{t("This case couldn’t be opened.")}</h3>
            <p className="care-error" role="alert">
              {tr(error)}
            </p>
            <button className="button" onClick={refresh}>
              {t("Try again")}
            </button>
          </>
        )}
      </div>
    );
  const flag = record.flags.at(-1);
  const context = flag?.context;
  const openRequests = (record.requests || []).filter(
    (item) => item.status === "open",
  );
  const latestAgentRun = record.agent_runs?.at(-1);
  const findings = [...(record.findings || [])].reverse();
  const sent = sentEvidence(record.evidence || [], submissions);
  const closed = record.state === "resolved";
  const latestFinding = findings.find(
    (item) => item.flag_event_id === flag?.event_id,
  );
  return (
    <article className="case-detail">
      <div className="case-detail-top">
        <button className="care-back" onClick={onBack}>
          <ArrowLeft size={16} />
          {t("All cases")}
        </button>
        <button
          className="care-text-button"
          onClick={() => onMap(record.palm_id)}
        >
          <MapPin size={15} />
          {t("Locate palm")}
          <ArrowUpRight size={14} />
        </button>
      </div>
      <header className="case-header">
        <div>
          <span className="eyebrow">{t("INVESTIGATION")}</span>
          <h2 ref={heading} tabIndex={-1}>
            {t("Palm")} <em>{context?.palm_label || t("record")}</em>
          </h2>
          <p>
            {t("Started")} {dateLabel(record.created_at)}
          </p>
        </div>
        <span className={`care-status ${record.state}`}>
          <i />
          {t(stateLabel[record.state])}
        </span>
      </header>
      <div className="case-tabs" role="group" aria-label={t("Case sections")}>
        {[
          ["overview", t("Overview")],
          ["evidence", `${t("Evidence")} · ${sent.length}`],
          ["conversation", `${t("Conversation")} · ${messages.length}`],
          ["history", t("History")],
        ].map(([id, label]) => (
          <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      {(error || actionError) && (
        <p className="care-error" role="alert">
          {tr(error || actionError)}
          <button onClick={refresh}>{t("Refresh case")}</button>
        </p>
      )}
      {record.evaluation_pending && (
        <div className="care-pending">
          <Clock3 size={20} />
          <div>
            <strong>{t("Your update is saved. Review is pending.")}</strong>
            <p>
              {record.last_failure === "OpenAIKeyMissing"
                ? t(
                    "AI review is waiting for the server’s OpenAI API key. Your evidence is saved.",
                  )
                : record.last_failure
                  ? t(
                      "The last review could not finish. You can safely try again.",
                    )
                  : t(
                      "The investigation will continue when its review completes.",
                    )}
            </p>
          </div>
          <button
            className="button"
            disabled={!!busy}
            onClick={() => void action(`cases/${caseId}/resume`)}
          >
            {busy ? "Retrying…" : t("Retry review")}
          </button>
        </div>
      )}
      {tab === "overview" && (
        <div className="case-content">
          {closed && (
            <section className="case-resolution">
              <CheckCircle2 size={28} />
              <div>
                <span className="eyebrow">{t("CASE COMPLETE")}</span>
                <h3>{t("Case resolved")}</h3>
                <p>
                  {record.resolution_note ||
                    t("This investigation has been marked as handled.")}
                </p>
              </div>
            </section>
          )}
          {!closed &&
            openRequests.map((request) => (
              <section className="case-request" key={request.request_id}>
                <div className="request-heading">
                  <span className="request-icon">
                    {request.accepted_kinds[0] === "photo" ? (
                      <Camera size={21} />
                    ) : (
                      <MessageCircle size={21} />
                    )}
                  </span>
                  <div>
                    <h3>{t("One thing to check")}</h3>
                  </div>
                </div>
                <p className="request-instructions">
                  {tr(request.instructions)}
                </p>
                <details className="care-disclosure request-reason">
                  <summary>{t("Why this helps")}</summary>
                  <p>{tr(request.reason)}</p>
                </details>
                <EvidenceForm
                  farmId={farmId}
                  caseId={caseId}
                  request={request}
                  onSaved={refresh}
                />
              </section>
            ))}
          {!closed &&
            !openRequests.length &&
            !latestFinding &&
            !record.evaluation_pending && (
              <section className="case-request">
                <Sprout size={26} />
                <h3>{t(stateLabel[record.state])}</h3>
                <p>
                  {t("The case is saved. Refresh to check for its next step.")}
                </p>
                <button className="button" onClick={refresh}>
                  <RefreshCw size={15} />
                  {t("Refresh")}
                </button>
              </section>
            )}
          {latestFinding &&
            !closed &&
            !record.evaluation_pending &&
            !openRequests.length && (
              <section className="case-next-step">
                <span className="eyebrow">{t("NEXT STEP")}</span>
                <p className="case-advice">{tr(latestFinding.next_action)}</p>
              </section>
            )}
          {canAddEvidence && !openRequests.length && (
            <button
              className="button case-continue"
              disabled={!!busy}
              onClick={() => void addEvidence()}
            >
              <Camera size={17} /> {t("Add a photo or note")}
            </button>
          )}
          {!closed && (
            <button
              className="button case-continue"
              onClick={() => setTab("conversation")}
            >
              <MessageCircle size={17} /> {t("Continue conversation")}{" "}
              <ArrowUpRight size={15} />
            </button>
          )}
          {findings.length > 0 && (
            <details className="case-findings case-fold">
              <summary className="care-section-title">
                <span>
                  <FileText size={18} />
                  {t("Findings & earlier advice")}
                </span>
                <ChevronDown size={16} className="fold-chevron" />
              </summary>
              {findings.map((finding, index) => (
                <article
                  className="finding-record"
                  key={`${finding.flag_event_id}-${finding.created_at}-${index}`}
                >
                  <div className="finding-meta">
                    <time>{dateLabel(finding.created_at)}</time>
                    <span>
                      {finding.flag_event_id === flag?.event_id
                        ? t("Latest alert")
                        : t("Earlier alert")}
                    </span>
                    <b>{t("Unconfirmed")}</b>
                  </div>
                  {(finding.observations || []).length > 0 && (
                    <>
                      <h4>{t("What we know")}</h4>
                      <ul>
                        {finding.observations?.map((item, i) => (
                          <li key={i}>{tr(item)}</li>
                        ))}
                      </ul>
                    </>
                  )}
                  {(finding.hypotheses || []).length > 0 && (
                    <>
                      <h4>{t("Possible explanations")}</h4>
                      <ul>
                        {finding.hypotheses?.map((item, i) => (
                          <li key={i}>{tr(item)}</li>
                        ))}
                      </ul>
                    </>
                  )}
                  {(finding !== latestFinding ||
                    closed ||
                    openRequests.length > 0 ||
                    record.evaluation_pending) && (
                    <p className="finding-action">
                      <ArrowUpRight size={17} />
                      {tr(finding.next_action)}
                    </p>
                  )}
                  {!!finding.limitations?.length && (
                    <details className="care-disclosure">
                      <summary>
                        {t("What this finding can and can’t tell us")}
                      </summary>
                      <ul>
                        {finding.limitations.map((item, i) => (
                          <li key={i}>{tr(item)}</li>
                        ))}
                      </ul>
                    </details>
                  )}
                </article>
              ))}
            </details>
          )}
          {latestAgentRun?.steps?.length ? (
            <details
              className="care-agent-activity case-fold"
              aria-label={t("Investigation activity")}
            >
              <summary className="care-section-title">
                <span>
                  <CheckCircle2 size={17} />
                  {t("What I checked")}
                </span>
                <ChevronDown size={16} className="fold-chevron" />
              </summary>
              <ul>
                {latestAgentRun.steps.map((step, index) => (
                  <li key={index}>
                    <Check size={14} />
                    {tr(step.summary)}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
          {!closed && (
            <div className="case-close-row">
              <span>{t("All taken care of?")}</span>
              <button
                className="button"
                disabled={
                  !!busy ||
                  record.evaluation_pending ||
                  record.state === "evaluating"
                }
                onClick={() => {
                  setResolveRevision(record.revision);
                  setActionError("");
                  setResolveOpen(true);
                }}
              >
                <CheckCircle2 size={16} />
                {t("Resolve case")}
              </button>
            </div>
          )}
        </div>
      )}
      {tab === "evidence" && (
        <section className="case-evidence">
          <div className="care-section-title">
            <span>
              <Camera size={18} />
              {t("Field evidence")}
            </span>
            <small>{t("Saved with this palm")}</small>
          </div>
          {submissionsError && (
            <p className="care-error" role="alert">
              {tr(submissionsError)}{" "}
              <button onClick={refresh}>{t("Try again")}</button>
            </p>
          )}
          {sent.length === 0 && !submissionsError ? (
            <div className="care-empty small">
              <Camera size={30} />
              <h3>{t("The field story starts here.")}</h3>
              <p>
                {t(
                  "Answer the request in Overview to add a photo or observation.",
                )}
              </p>
              <button className="button" onClick={() => setTab("overview")}>
                {t("View request")}
              </button>
            </div>
          ) : (
            sent.map((item) => {
              const saved = submissions.find(
                (entry) => entry.submission_id === item.submissionId,
              );
              return (
                <article key={item.submissionId} className="evidence-record">
                  {item.media?.media_id && (
                    <a
                      href={mediaUrl(farmId, item.media?.media_id)}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={t("Open original evidence photo")}
                    >
                      <img
                        src={mediaUrl(farmId, item.media?.media_id)}
                        alt={t("Palm evidence submitted {date}", {
                          date: dateLabel(item.submittedAt),
                        })}
                        loading="lazy"
                      />
                    </a>
                  )}
                  <div>
                    <div className="finding-meta">
                      <strong>
                        {item.kind === "photo"
                          ? t("Field photo")
                          : item.kind === "observation"
                            ? t("Field observation")
                            : t("Unable to provide")}
                      </strong>
                      <span
                        className={`delivery-${item.status === "received" ? "delivered" : item.status === "sending" ? "pending_delivery" : "rejected"}`}
                      >
                        {item.status === "received"
                          ? t("Delivered")
                          : item.status === "sending"
                            ? t("Saved · delivery pending")
                            : t("Not accepted")}
                      </span>
                    </div>
                    <p>{item.note || t("Photo submitted without a note.")}</p>
                    <time>{dateLabel(item.submittedAt)}</time>
                    {item.status !== "received" && (
                      <p className="care-muted">
                        {item.status === "rejected"
                          ? tr(item.rejectionReason)
                          : t(
                              "Your response is saved. Retry delivery when the service is available.",
                            )}
                      </p>
                    )}
                    {item.status === "sending" && saved && (
                      <button
                        className="button"
                        disabled={!!busy}
                        onClick={() =>
                          void action(`cases/${caseId}/submissions`, {
                            submission_id: saved.submission_id,
                            request_id: saved.request_id,
                            kind: saved.kind,
                            media_id: saved.media_id,
                            note: saved.note,
                            captured_at: saved.captured_at,
                          })
                        }
                      >
                        <RefreshCw size={14} />
                        {t("Retry delivery")}
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </section>
      )}
      {tab === "conversation" && messagesError && (
        <p className="care-error" role="alert">
          {tr(messagesError)}{" "}
          <button onClick={refresh}>{t("Try again")}</button>
        </p>
      )}
      {tab === "conversation" && !messagesError && canAddEvidence && (
        <button
          className="button case-add-photo"
          disabled={!!busy}
          onClick={() =>
            openRequests.length ? setTab("overview") : void addEvidence()
          }
        >
          <Camera size={17} /> {t("Add a photo or note")}
        </button>
      )}
      {tab === "conversation" && !messagesError && (
        <CaseConversation
          farmId={farmId}
          caseId={caseId}
          messages={messages}
          closed={closed}
          onSaved={refresh}
        />
      )}
      {tab === "history" && (
        <section className="case-timeline">
          {flag && (
            <details className="case-snapshot case-fold">
              <summary className="care-section-title">
                <span>{t("Original measurements")}</span>
                <ChevronDown size={16} className="fold-chevron" />
              </summary>
              <p className="care-muted">
                {t("Recorded")} {dateLabel(flag.flagged_at)}
              </p>
              <p className="care-muted">
                {tr(flag.status.replaceAll("_", " "))} ·{" "}
                {tr(context?.source_kind?.replaceAll("_", " ")) ||
                  t("Source not recorded")}
                {context?.measurement_stale
                  ? t(" · Measurements need updating")
                  : ""}
              </p>
              <div className="case-indices">
                {Object.entries(context?.indices || {}).map(([name, value]) => (
                  <div key={name}>
                    <span>{name.toUpperCase()}</span>
                    <strong>
                      {typeof value === "number" ? value.toFixed(3) : "—"}
                    </strong>
                  </div>
                ))}
              </div>
              {!!flag.rule_evidence?.some((rule) => rule.triggered) && (
                <div className="case-rule-reasons">
                  <strong>{t("Why it was flagged")}</strong>
                  <ul>
                    {flag.rule_evidence
                      .filter((rule) => rule.triggered)
                      .map((rule, index) => (
                        <li key={index}>
                          {t(
                            "{index} {value} crossed the {priority} threshold ({threshold}).",
                            {
                              index: String(
                                rule.index || t("Index"),
                              ).toUpperCase(),
                              value:
                                typeof rule.value === "number"
                                  ? rule.value.toFixed(3)
                                  : "—",
                              priority: t(
                                String(rule.priority || "screening").replaceAll(
                                  "_",
                                  " ",
                                ),
                              ),
                              threshold:
                                typeof rule.threshold === "number"
                                  ? rule.threshold.toFixed(3)
                                  : "—",
                            },
                          )}
                        </li>
                      ))}
                  </ul>
                </div>
              )}
              <p className="care-muted">
                {t(
                  "These measurements belong to this flag and stay unchanged when the farm is processed again.",
                )}
              </p>
            </details>
          )}

          <div className="care-section-title">
            <span>
              <History size={18} />
              {t("Case history")}
            </span>
            <small>{t("Newest first")}</small>
          </div>
          {[...(record.history || [])].reverse().map((item, index) => (
            <article key={`${item.at}-${index}`}>
              <span className="timeline-dot" />
              <div>
                <time>{dateLabel(item.at)}</time>
                <h4>{tr(item.kind.replaceAll("_", " "))}</h4>
                <p>
                  {item.summary === record.resolution_note
                    ? item.summary
                    : tr(item.summary)}
                </p>
              </div>
            </article>
          ))}
          <details className="care-disclosure">
            <summary>
              {t("Screening flag snapshots ·")} {record.flags.length}
            </summary>
            {[...record.flags].reverse().map((item) => (
              <div className="flag-history" key={item.event_id}>
                <strong>
                  {dateLabel(item.flagged_at)} ·{" "}
                  {tr(item.status.replaceAll("_", " "))}
                </strong>
                <p>
                  {Object.entries(item.context?.indices || {})
                    .map(
                      ([name, value]) =>
                        `${name.toUpperCase()} ${typeof value === "number" ? value.toFixed(3) : "—"}`,
                    )
                    .join(" · ") || t("Measurements unavailable")}
                </p>
                <small>
                  {item.profile_id === "rgb-screening"
                    ? tr("RGB screening")
                    : item.profile_id}{" "}
                  {t("· version")} {item.profile_version}
                </small>
              </div>
            ))}
          </details>
        </section>
      )}
      <dialog
        className="care-resolve-dialog"
        ref={dialog}
        onCancel={() => setResolveOpen(false)}
        onClose={() => setResolveOpen(false)}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void action(`cases/${caseId}/resolve`, {
              expected_revision: resolveRevision,
              note: resolution.trim() || null,
            });
          }}
        >
          <button
            type="button"
            className="icon-button"
            aria-label={t("Cancel resolution")}
            disabled={!!busy}
            onClick={() => setResolveOpen(false)}
          >
            <X size={20} />
          </button>
          <CheckCircle2 size={32} />
          <h2>{t("Close the loop.")}</h2>
          <p>
            {t("Mark Palm")} {context?.palm_label || t("record")}
            {t(
              "’s case as handled. Its findings and evidence will stay in the record. Open evidence requests will close.",
            )}
          </p>
          <label className="care-field">
            {t("What was done?")} <small>{t("(optional)")}</small>
            <textarea
              rows={4}
              maxLength={2000}
              value={resolution}
              onChange={(e) => setResolution(e.target.value)}
              placeholder={t("Record the action taken in the field…")}
              disabled={!!busy}
            />
          </label>
          {actionError && (
            <p className="care-error" role="alert">
              {tr(actionError)}{" "}
              {t(
                "Close this dialog and review the updated case before retrying.",
              )}
            </p>
          )}
          <button className="button primary" disabled={!!busy || !!actionError}>
            {busy ? "Saving…" : t("Mark as resolved")}
          </button>
        </form>
      </dialog>
    </article>
  );
}
