"use client";
import { createId } from "@/lib/uuid";
import { VoiceInput } from "@/components/input/voice-input";
import { enterToSend } from "@/components/input/enter-to-send";
import { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, FileText, Send, Upload, X } from "lucide-react";
import { CameraCapture } from "./camera-capture";
import {
  carePost,
  careRequest,
  readDraft,
  saveDraft,
  type EvidenceRequest,
  type Media,
  type Submission,
  type SubmissionInput,
} from "@/lib/api/care";
import { useRecordText, useT } from "@/lib/i18n/language";

type Kind = SubmissionInput["kind"];
export function EvidenceForm({
  farmId,
  caseId,
  request,
  onSaved,
}: {
  farmId: string;
  caseId: string;
  request: EvidenceRequest;
  onSaved: () => void;
}) {
  const t = useT();
  const tr = useRecordText();
  const key = `palm.evidence.${farmId}.${caseId}.${request.request_id}`;
  const [draft, setDraft] = useState(() => {
    const kind: Kind = request.accepted_kinds[0] || "observation";
    const saved = readDraft(key, { kind, note: "" });
    return request.accepted_kinds.includes(saved.kind)
      ? saved
      : { ...saved, kind };
  });
  const [attempt, setAttempt] = useState<SubmissionInput | null>(() =>
    readDraft(`${key}.attempt`, null),
  );
  const [file, setFile] = useState<File | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [voiceBusy, setVoiceBusy] = useState(false);
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const alive = useRef(true);
  const input = useRef<HTMLInputElement>(null);
  const noteOnly =
    draft.kind === "photo" &&
    !file &&
    !!draft.note.trim() &&
    request.accepted_kinds.includes("observation");
  const submissionKind: Kind = noteOnly ? "observation" : draft.kind;
  const canSend =
    request.accepted_kinds.includes(submissionKind) &&
    (submissionKind === "photo" ? !!file : !!draft.note.trim());
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    saveDraft(key, draft);
  }, [key, draft]);
  useEffect(() => {
    if (!file) {
      setUrl("");
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  function choose(next?: File) {
    setError("");
    if (!next) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(next.type)) {
      setError("Choose a JPEG, PNG or WebP photo.");
      return;
    }
    if (next.size > 15 * 1024 * 1024) {
      setError("Choose a photo smaller than 15 MB.");
      return;
    }
    setFile(next);
  }
  async function send() {
    if (sending.current || voiceBusy || (!attempt && !canSend)) return;
    sending.current = true;
    setError("");
    setBusy(true);
    try {
      let payload = attempt;
      if (!payload) {
        if (!request.accepted_kinds.includes(submissionKind))
          throw new Error(t("Choose one of the accepted response types."));
        let media: Media | undefined;
        if (submissionKind === "photo") {
          if (!file) throw new Error(t("Choose a photo of this palm first."));
          setPhase(t("Saving photo…"));
          media = await careRequest<Media>(
            farmId,
            `cases/${caseId}/requests/${request.request_id}/photos`,
            {
              method: "POST",
              headers: { "Content-Type": file.type },
              body: file,
            },
          );
        } else if (!draft.note.trim())
          throw new Error(t("Add a short note before sending."));
        payload = {
          submission_id: createId(),
          request_id: request.request_id,
          kind: submissionKind,
          note: draft.note.trim() || null,
          ...(media && { media_id: media.media_id }),
        };
        saveDraft(`${key}.attempt`, payload);
        if (alive.current) setAttempt(payload);
      }
      if (alive.current) setPhase(t("Sending response…"));
      const result = await carePost<Submission>(
        farmId,
        `cases/${caseId}/submissions`,
        payload,
      );
      saveDraft(`${key}.attempt`, null);
      if (!alive.current) return;
      setAttempt(null);
      if (result.status === "rejected")
        setError(
          result.rejection_reason ||
            t(
              "This response was not accepted. Check the current request and send a corrected response.",
            ),
        );
      else {
        saveDraft(key, null);
        setSaved(true);
      }
      onSaved();
    } catch (e) {
      if (alive.current)
        setError(
          e instanceof Error
            ? e.message
            : t(
                "Could not send. Your response is kept here; retry when connected.",
              ),
        );
    } finally {
      sending.current = false;
      if (alive.current) {
        setBusy(false);
        setPhase("");
      }
    }
  }
  if (saved)
    return (
      <div className="care-response-saved" role="status">
        <CheckCircle2 size={24} />
        <div>
          <strong>{t("Your response is saved.")}</strong>
          <p>{t("Open Evidence to check its delivery status.")}</p>
        </div>
      </div>
    );
  return (
    <form
      className="evidence-form"
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <div
        className="evidence-kind"
        role="group"
        aria-label={t("Response type")}
      >
        {(
          [
            ["photo", t("Photo"), Camera],
            ["observation", t("Written answer"), FileText],
            ["unable_to_provide", t("Can’t provide"), X],
          ] as const
        )
          .filter(([kind]) => request.accepted_kinds.includes(kind))
          .map(([kind, label, Icon]) => (
            <button
              type="button"
              key={kind}
              disabled={busy || voiceBusy || !!attempt}
              aria-pressed={draft.kind === kind}
              onClick={() => setDraft({ ...draft, kind })}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
      </div>
      {draft.kind === "photo" && (
        <>
          <input
            ref={input}
            id={`photo-${request.request_id}`}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            disabled={busy || voiceBusy || !!attempt}
            aria-label={t("Upload palm photo")}
            onChange={(e) => {
              choose(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <div className="evidence-photo-actions">
            <button
              type="button"
              className="button primary"
              disabled={busy || voiceBusy || !!attempt}
              onClick={() => setCameraOpen(true)}
            >
              <Camera size={18} />
              {file ? t("Retake photo") : t("Take photo")}
            </button>
            <button
              type="button"
              className="button"
              disabled={busy || voiceBusy || !!attempt}
              onClick={() => input.current?.click()}
            >
              <Upload size={18} />
              {t("Upload photo")}
            </button>
          </div>
          {cameraOpen && (
            <CameraCapture
              onCapture={choose}
              onClose={() => setCameraOpen(false)}
            />
          )}
          <button
            type="button"
            className={`evidence-drop ${file ? "has-photo" : ""}`}
            disabled={busy || voiceBusy || !!attempt}
            onClick={() => input.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (!busy && !attempt) choose(e.dataTransfer.files[0]);
            }}
          >
            {url ? (
              <img src={url} alt={t("Selected palm evidence")} />
            ) : (
              <span className="upload-orbit">
                <Upload size={25} />
              </span>
            )}
            <span>
              <strong>
                {file?.name ||
                  (attempt?.media_id
                    ? t("Your photo is saved")
                    : t("Bring us closer to your palm"))}
              </strong>
              <small>
                {file
                  ? t("Click to choose a different photo")
                  : attempt
                    ? t("Retry to complete this response")
                    : t("Choose a photo or drop it here")}
              </small>
              <em>{t("JPEG, PNG or WebP · up to 15 MB")}</em>
            </span>
          </button>
        </>
      )}
      <label className="care-field">
        {draft.kind === "unable_to_provide"
          ? t("What’s stopping you?")
          : draft.kind === "observation"
            ? t("Your answer")
            : t("What have you noticed?")}
        <textarea
          onKeyDown={(e) =>
            enterToSend(e, !busy && !voiceBusy && (!!attempt || canSend))
          }
          maxLength={2000}
          rows={3}
          value={draft.note}
          disabled={busy || voiceBusy || !!attempt}
          required={submissionKind !== "photo"}
          onChange={(e) => setDraft({ ...draft, note: e.target.value })}
          placeholder={
            draft.kind === "unable_to_provide"
              ? t("For example, I can’t reach this palm today…")
              : draft.kind === "observation"
                ? t("Answer in your own words. A short reply is fine.")
                : t("Leaf colour, trunk damage, recent watering…")
          }
        />
      </label>
      <VoiceInput
        farmId={farmId}
        caseId={caseId}
        disabled={busy || !!attempt}
        remaining={2000 - draft.note.length - (draft.note ? 1 : 0)}
        onBusyChange={setVoiceBusy}
        onTranscript={(text) =>
          setDraft((previous) => ({
            ...previous,
            note: previous.note ? `${previous.note}\n${text}` : text,
          }))
        }
      />
      <p className="composer-shortcut">
        {t("Enter to send · Shift+Enter for a new line")}
      </p>
      <div className="care-form-footer">
        <span>
          {attempt
            ? t("Your original response is kept for a safe retry.")
            : noteOnly
              ? t("Your note will be sent as an observation. No photo needed.")
              : draft.kind === "photo" &&
                  !file &&
                  !request.accepted_kinds.includes("observation")
                ? t(
                    "This request needs a photo. If you can’t take one, choose Can’t provide.",
                  )
                : t("Saved to this case, alongside its measurements.")}
        </span>
        <button
          className="button primary"
          disabled={busy || voiceBusy || (!attempt && !canSend)}
        >
          <Send size={15} />
          {busy
            ? phase
            : attempt
              ? t("Retry response")
              : noteOnly
                ? t("Send observation")
                : t("Send response")}
        </button>
      </div>
      {error && (
        <p className="care-error" role="alert">
          {tr(error)}
        </p>
      )}
    </form>
  );
}
