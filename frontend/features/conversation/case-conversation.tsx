"use client";
import { createId } from "@/lib/uuid";
import { VoiceInput } from "@/components/input/voice-input";
import { enterToSend } from "@/components/input/enter-to-send";
import { useEffect, useRef, useState } from "react";
import { MessageCircle, Send } from "lucide-react";
import {
  carePost,
  dateLabel,
  readDraft,
  saveDraft,
  type Message,
} from "@/lib/api/care";
import { useRecordText, useT } from "@/lib/i18n/language";
export function CaseConversation({
  farmId,
  caseId,
  messages,
  closed,
  onSaved,
}: {
  farmId: string;
  caseId: string;
  messages: Message[];
  closed: boolean;
  onSaved: () => void;
}) {
  const t = useT();
  const tr = useRecordText();
  const key = `palm.message.${farmId}.${caseId}`;
  const [body, setBody] = useState(() => readDraft<string>(key, ""));
  const [attempt, setAttempt] = useState<{
    message_id: string;
    body: string;
  } | null>(() => readDraft(`${key}.attempt`, null));
  const [voiceBusy, setVoiceBusy] = useState(false);
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    saveDraft(key, body);
  }, [key, body]);
  async function send() {
    if (sending.current || voiceBusy || (!body.trim() && !attempt)) return;
    sending.current = true;
    setBusy(true);
    setError("");
    setSent(false);
    try {
      const payload = attempt || {
        message_id: createId(),
        body: body.trim(),
      };
      setAttempt(payload);
      saveDraft(`${key}.attempt`, payload);
      await carePost(farmId, `cases/${caseId}/messages`, payload);
      saveDraft(`${key}.attempt`, null);
      saveDraft(key, null);
      if (alive.current) {
        setAttempt(null);
        setBody("");
        setSent(true);
        onSaved();
      }
    } catch (e) {
      if (alive.current)
        setError(
          e instanceof Error
            ? e.message
            : t("Message not confirmed. Retry to check and save it safely."),
        );
    } finally {
      sending.current = false;
      if (alive.current) setBusy(false);
    }
  }
  return (
    <section className="case-conversation" aria-label={t("Case conversation")}>
      <div className="care-section-title">
        <span>
          <MessageCircle size={18} />
          {t("Conversation")}
        </span>
        <small>
          {messages.length} {t("messages")}
        </small>
      </div>
      <p className="care-muted">
        {t(
          "Tell us what changed, answer a question, or ask about this palm. The investigator can check its records and update the next step.",
        )}
      </p>
      <div className="conversation-history">
        {messages.length === 0 ? (
          <div className="conversation-empty">
            <MessageCircle size={24} />
            <p>{t("A little context can make a difference.")}</p>
            <span>{t("Share what you’ve noticed in the field.")}</span>
          </div>
        ) : (
          messages.map((message) => (
            <article
              key={message.message_id}
              className={`case-message ${message.sender_role}`}
            >
              <div>
                <strong>
                  {message.sender_role === "farmer"
                    ? t("You")
                    : t("Investigator")}
                </strong>
                <time>{dateLabel(message.created_at)}</time>
              </div>
              <p>{message.body}</p>
            </article>
          ))
        )}
      </div>
      {closed ? (
        <p className="care-muted">
          {t("This case is resolved. Its conversation is kept in the record.")}
        </p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
          className="conversation-composer"
        >
          <label className="sr-only" htmlFor="case-message">
            {t("Message for this case")}
          </label>
          <textarea
            onKeyDown={(e) =>
              enterToSend(
                e,
                !busy && !voiceBusy && (!!attempt || !!body.trim()),
              )
            }
            id="case-message"
            rows={3}
            maxLength={2000}
            placeholder={t("Add a note or ask a question…")}
            value={body}
            disabled={busy || voiceBusy || !!attempt}
            onChange={(e) => {
              setBody(e.target.value);
              setSent(false);
            }}
          />
          <VoiceInput
            farmId={farmId}
            caseId={caseId}
            disabled={busy || !!attempt}
            remaining={2000 - body.length - (body ? 1 : 0)}
            onBusyChange={setVoiceBusy}
            onTranscript={(text) => {
              setBody((previous) => (previous ? `${previous}\n${text}` : text));
              setSent(false);
            }}
          />
          <p className="composer-shortcut">
            {t("Enter to send · Shift+Enter for a new line")}
          </p>
          <div>
            <span>{body.length}/2000</span>
            <button
              className="button primary"
              disabled={busy || voiceBusy || (!body.trim() && !attempt)}
            >
              <Send size={15} />
              {busy
                ? "Investigating…"
                : attempt
                  ? t("Retry message")
                  : t("Send message")}
            </button>
          </div>
        </form>
      )}
      {error && (
        <p className="care-error" role="alert">
          {tr(error)}
        </p>
      )}
      {sent && (
        <p className="care-success" role="status">
          {t(
            "Message saved. The investigation and any reply appear in this case.",
          )}
        </p>
      )}
    </section>
  );
}
