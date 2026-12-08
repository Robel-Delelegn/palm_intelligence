"use client";
import { useEffect, useRef, useState } from "react";
import { MessageCircle, Send } from "lucide-react";
import {
  carePost,
  dateLabel,
  readDraft,
  saveDraft,
  type Message,
} from "@/lib/api/care";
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
  const key = `palm.message.${farmId}.${caseId}`;
  const [body, setBody] = useState(() => readDraft<string>(key, ""));
  const [attempt, setAttempt] = useState<{
    message_id: string;
    body: string;
  } | null>(() => readDraft(`${key}.attempt`, null));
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
    if (busy || (!body.trim() && !attempt)) return;
    setBusy(true);
    setError("");
    setSent(false);
    const payload = attempt || {
      message_id: crypto.randomUUID(),
      body: body.trim(),
    };
    setAttempt(payload);
    saveDraft(`${key}.attempt`, payload);
    try {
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
            : "Message not confirmed. Retry to check and save it safely.",
        );
    } finally {
      if (alive.current) setBusy(false);
    }
  }
  return (
    <section className="case-conversation" aria-label="Case conversation">
      <div className="care-section-title">
        <span>
          <MessageCircle size={18} />
          Conversation
        </span>
        <small>{messages.length} messages</small>
      </div>
      <p className="care-muted">
        Leave a note or question for this case. Replies appear here when
        available. To answer an evidence request, use its response form.
      </p>
      <div className="conversation-history">
        {messages.length === 0 ? (
          <div className="conversation-empty">
            <MessageCircle size={24} />
            <p>A little context can make a difference.</p>
            <span>Share what you’ve noticed in the field.</span>
          </div>
        ) : (
          messages.map((message) => (
            <article
              key={message.message_id}
              className={`case-message ${message.sender_role}`}
            >
              <div>
                <strong>
                  {message.sender_role === "farmer" ? "You" : "Investigator"}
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
          This case is resolved. Its conversation is kept in the record.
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
            Message for this case
          </label>
          <textarea
            id="case-message"
            rows={3}
            maxLength={2000}
            placeholder="Add a note or ask a question…"
            value={body}
            disabled={busy || !!attempt}
            onChange={(e) => {
              setBody(e.target.value);
              setSent(false);
            }}
          />
          <div>
            <span>{body.length}/2000</span>
            <button
              className="button primary"
              disabled={busy || (!body.trim() && !attempt)}
            >
              <Send size={15} />
              {busy ? "Saving…" : attempt ? "Retry message" : "Send message"}
            </button>
          </div>
        </form>
      )}
      {error && (
        <p className="care-error" role="alert">
          {error}
        </p>
      )}
      {sent && (
        <p className="care-success" role="status">
          Message saved to this case.
        </p>
      )}
    </section>
  );
}
