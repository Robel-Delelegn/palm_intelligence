"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, X } from "lucide-react";
import { useRecordText, useT } from "@/lib/i18n/language";

export function CameraCapture({
  onCapture,
  onClose,
}: {
  onCapture: (file: File) => void;
  onClose: () => void;
}) {
  const t = useT();
  const tr = useRecordText();
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const nativeCamera = useRef<HTMLInputElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [capturing, setCapturing] = useState(false);
  const active = useRef(true);

  useEffect(() => {
    active.current = true;
    dialog.current?.showModal();
    let stream: MediaStream | undefined;
    let cancelled = false;
    const stop = () => stream?.getTracks().forEach((track) => track.stop());
    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError(
          "Live camera needs HTTPS or localhost. You can use your phone’s camera picker below, or upload a photo.",
        );
        return;
      }
      try {
        const next = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1920 },
            height: { ideal: 1440 },
          },
        });
        if (cancelled) {
          next.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = next;
        if (video.current) {
          video.current.srcObject = stream;
          await video.current.play();
        }
      } catch (cause) {
        stop();
        if (cancelled) return;
        const name = cause instanceof DOMException ? cause.name : "";
        setError(
          name === "NotAllowedError"
            ? t(
                "Camera access wasn’t allowed. Allow camera access in your browser, use your phone’s camera picker, or upload a photo.",
              )
            : t(
                "No camera is available right now. Try your phone’s camera picker, or close this and upload a photo.",
              ),
        );
      }
    }
    void start();
    return () => {
      cancelled = true;
      active.current = false;
      stop();
    };
  }, []);

  function capture() {
    const source = video.current;
    if (!ready || capturing || !source?.videoWidth) return;
    setCapturing(true);
    const canvas = document.createElement("canvas");
    canvas.width = source.videoWidth;
    canvas.height = source.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      setError("Could not capture this photo. Try uploading instead.");
      setCapturing(false);
      return;
    }
    context.drawImage(source, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!active.current) return;
        if (!blob) {
          setError("Could not capture this photo. Please try again.");
          setCapturing(false);
          return;
        }
        onCapture(
          new File([blob], `palm-${Date.now()}.jpg`, { type: "image/jpeg" }),
        );
        onClose();
      },
      "image/jpeg",
      0.92,
    );
  }

  return (
    <dialog
      ref={dialog}
      className="camera-dialog"
      aria-labelledby="camera-title"
      onCancel={onClose}
    >
      <header>
        <div>
          <span className="eyebrow">{t("A closer look")}</span>
          <h2 id="camera-title">{t("Photograph your palm.")}</h2>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label={t("Close camera")}
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </header>
      <div className="camera-viewfinder">
        <video
          ref={video}
          autoPlay
          muted
          playsInline
          aria-label={t("Live camera view")}
          onCanPlay={() => setReady(true)}
        />
        {!ready && !error && (
          <p role="status">{t("Allow camera access to see your palm here.")}</p>
        )}
      </div>
      {error && (
        <p className="care-error" role="alert">
          {tr(error)}
        </p>
      )}
      <p className="care-muted">
        {t(
          "Keep the whole crown in frame. You can review or retake the photo before sending.",
        )}
      </p>
      <footer>
        <input
          ref={nativeCamera}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          className="sr-only"
          aria-label={t("Phone camera photo")}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onCapture(file);
              onClose();
            }
          }}
        />
        <button
          type="button"
          className="button"
          onClick={() => nativeCamera.current?.click()}
        >
          {t("Use phone camera")}
        </button>
        <button
          type="button"
          className="button primary"
          disabled={!ready || capturing || !!error}
          onClick={capture}
        >
          <Camera size={18} />
          {capturing ? "Capturing…" : t("Capture photo")}
        </button>
      </footer>
    </dialog>
  );
}
