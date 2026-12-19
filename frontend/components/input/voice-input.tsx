"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle, Mic, Square, X } from "lucide-react";
import { careRequest } from "@/lib/api/care";
import { useRecordText, useT } from "@/lib/i18n/language";

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_SECONDS = 90;
type Phase = "idle" | "permission" | "recording" | "transcribing";

export function VoiceInput({
  farmId,
  caseId,
  disabled,
  remaining,
  onTranscript,
  onBusyChange,
}: {
  farmId: string;
  caseId: string;
  disabled: boolean;
  remaining: number;
  onTranscript: (text: string) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const t = useT();
  const tr = useRecordText();
  const [phase, setPhase] = useState<Phase>("idle");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [retry, setRetry] = useState<Blob | null>(null);
  const [overflow, setOverflow] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const abort = useRef<AbortController | null>(null);
  const generation = useRef(0);
  const active = useRef(false);
  const latest = useRef({ remaining, onTranscript, onBusyChange });
  latest.current = { remaining, onTranscript, onBusyChange };

  function release() {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    if (recorder.current?.state === "recording") recorder.current.stop();
    recorder.current = null;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  }
  function change(next: Phase) {
    active.current = next !== "idle";
    setPhase(next);
    latest.current.onBusyChange(active.current);
  }
  function cancel() {
    generation.current++;
    abort.current?.abort();
    release();
    change("idle");
    setRetry(null);
    setOverflow("");
    setError("");
    setNotice("");
  }
  useEffect(
    () => () => {
      generation.current++;
      abort.current?.abort();
      release();
    },
    [],
  );

  async function transcribe(blob: Blob, token: number) {
    change("transcribing");
    setRetry(blob);
    setError("");
    const controller = new AbortController();
    abort.current = controller;
    const timeout = setTimeout(() => controller.abort(), 65000);
    try {
      const result = await careRequest<{ text: string }>(
        farmId,
        `cases/${caseId}/transcription`,
        {
          method: "POST",
          headers: { "Content-Type": blob.type },
          body: blob,
          signal: controller.signal,
        },
      );
      if (token !== generation.current) return;
      if (!result.text?.trim())
        throw new Error(t("No speech was detected. Please record again."));
      setRetry(null);
      if (result.text.length > latest.current.remaining) {
        setOverflow(result.text);
        setNotice(
          t(
            "Your recording is longer than the space left. Shorten the text below, then add it.",
          ),
        );
      } else {
        latest.current.onTranscript(result.text);
        setNotice(t("Added to your text. Check it before sending."));
      }
    } catch (e) {
      if (token === generation.current)
        setError(
          e instanceof Error && e.name !== "AbortError"
            ? e.message
            : t("Transcription timed out. Your recording is ready to retry."),
        );
    } finally {
      clearTimeout(timeout);
      if (token === generation.current) change("idle");
    }
  }
  async function start() {
    if (disabled || active.current) return;
    if (!window.isSecureContext) {
      setError(
        "Voice recording needs HTTPS. This local HTTP address supports typed answers and photo uploads, but your browser blocks microphone access here.",
      );
      return;
    }
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setError(
        "Recording is not available here. Open this site in a browser with microphone access (HTTPS or localhost), or type your answer.",
      );
      return;
    }
    const token = ++generation.current;
    setError("");
    setNotice("");
    setSeconds(0);
    setRetry(null);
    setOverflow("");
    change("permission");
    try {
      const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (token !== generation.current) {
        mic.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = mic;
      const mimeType = [
        "audio/webm;codecs=opus",
        "audio/mp4",
        "audio/ogg;codecs=opus",
      ].find((type) => MediaRecorder.isTypeSupported(type));
      if (!mimeType)
        throw new Error(
          t(
            "This browser cannot record a supported audio format. Try another browser or type your answer.",
          ),
        );
      const current = new MediaRecorder(mic, { mimeType });
      recorder.current = current;
      let size = 0;
      const chunks: Blob[] = [];
      current.ondataavailable = (event) => {
        if (token !== generation.current) return;
        size += event.data.size;
        if (size > MAX_BYTES) {
          cancel();
          setError(
            "That recording was too large. Please record a shorter answer.",
          );
          return;
        }
        if (event.data.size) chunks.push(event.data);
      };
      current.onerror = () => {
        if (token !== generation.current) return;
        cancel();
        setError(
          "The microphone stopped working. Please record again or type your answer.",
        );
      };
      current.onstop = () => {
        if (token !== generation.current) return;
        release();
        const blob = new Blob(chunks, { type: mimeType.split(";")[0] });
        if (!blob.size) {
          change("idle");
          setError("The recording was empty. Please try again.");
          return;
        }
        void transcribe(blob, token);
      };
      current.start(1000);
      change("recording");
      const started = Date.now();
      timer.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - started) / 1000);
        setSeconds(elapsed);
        if (elapsed >= MAX_SECONDS) release();
      }, 250);
    } catch (e) {
      if (token !== generation.current) return;
      release();
      change("idle");
      setError(
        e instanceof DOMException && e.name === "NotAllowedError"
          ? t(
              "Microphone access was blocked. Allow it in your browser’s site settings, then try again.",
            )
          : e instanceof DOMException && e.name === "NotFoundError"
            ? t("No microphone was found. Connect one or type your answer.")
            : e instanceof Error
              ? e.message
              : t(
                  "Could not open the microphone. You can still type your answer.",
                ),
      );
    }
  }
  return (
    <section
      className={`voice-input ${phase === "recording" ? "is-recording" : ""}`}
      aria-label={t("Voice typing")}
    >
      <div className="voice-actions">
        {phase === "idle" ? (
          <button
            type="button"
            className="button voice-button"
            aria-label={t("Record voice")}
            title={t("Record voice")}
            disabled={disabled || remaining <= 0}
            onClick={() => void start()}
          >
            <Mic size={16} aria-hidden="true" />
          </button>
        ) : phase === "recording" ? (
          <button
            type="button"
            className="button voice-button"
            onClick={release}
          >
            <Square size={14} fill="currentColor" />
            {t("Stop & transcribe")}
          </button>
        ) : (
          <span className="voice-progress">
            <LoaderCircle size={16} className="voice-spinner" />
            {phase === "permission"
              ? t("Allow microphone access…")
              : t("Turning speech into text…")}
          </span>
        )}
        {phase !== "idle" && (
          <button
            type="button"
            className="button"
            onClick={cancel}
            aria-label={t("Cancel recording")}
          >
            <X size={15} />
            {t("Cancel")}
          </button>
        )}
        {phase === "recording" && (
          <span className="voice-time">
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")} /
            1:30
          </span>
        )}
        {retry && phase === "idle" && (
          <>
            <button
              type="button"
              className="button"
              disabled={disabled}
              onClick={() => void transcribe(retry, ++generation.current)}
            >
              {t("Retry transcription")}
            </button>
            <button type="button" className="button" onClick={cancel}>
              {t("Discard recording")}
            </button>
          </>
        )}
      </div>
      <p className="voice-hint">
        {phase === "recording"
          ? t("Listening. Say what you’ve noticed.")
          : t(
              "Voice is sent to OpenAI to write your words. Review before sending.",
            )}
      </p>
      {notice && (
        <p className="voice-notice" role="status">
          {notice}
        </p>
      )}
      {overflow && (
        <div className="voice-overflow">
          <label>
            {t("Shorten your transcript")}
            <textarea
              aria-label={t("Shorten your transcript")}
              value={overflow}
              onChange={(e) => setOverflow(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="button"
            disabled={
              disabled || !overflow.trim() || overflow.length > remaining
            }
            onClick={() => {
              onTranscript(overflow.trim());
              setOverflow("");
              setNotice(t("Added to your text. Check it before sending."));
            }}
          >
            {t("Add to answer")}
          </button>
          <span>
            {overflow.length} {t("characters ·")} {remaining} {t("available")}
          </span>
          <button
            type="button"
            className="button"
            onClick={() => {
              setOverflow("");
              setNotice("");
            }}
          >
            {t("Discard transcript")}
          </button>
        </div>
      )}
      {error && (
        <p className="care-error" role="alert">
          {tr(error)}
        </p>
      )}
    </section>
  );
}
