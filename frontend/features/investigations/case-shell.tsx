"use client";

import { ClipboardList, Map as MapIcon } from "lucide-react";
import { PalmMark } from "@/components/palm-art";

/** The app frame for investigation pages: same rail and top bar as the farm explorer,
 * with links instead of map controls so every case has its own reloadable URL. */
export function CaseShell({
  farmId,
  crumb,
  children,
}: {
  farmId: string;
  crumb: string;
  children: React.ReactNode;
}) {
  return (
    <div className="app-shell">
      <a className="skip-link" href="#case-workspace">
        Skip to investigation
      </a>
      <nav className="side-rail" aria-label="Workspace navigation">
        <a className="brand-symbol" href="/" aria-label="PALM home">
          <PalmMark />
        </a>
        <div className="rail-main">
          <a className="rail-button" href={`/?farm=${farmId}`}>
            <MapIcon size={22} />
            <span>Explore</span>
          </a>
          <a
            className="rail-button active"
            href={`/farms/${farmId}/cases`}
            aria-current="page"
          >
            <ClipboardList size={22} />
            <span>Cases</span>
          </a>
        </div>
      </nav>
      <div className="main-shell">
        <header className="topbar">
          <a className="wordmark" href="/">
            PALM<span>INTELLIGENCE</span>
          </a>
          <div className="topbar-breadcrumb">
            <span>Workspace</span>
            <span className="breadcrumb-slash">/</span>
            <strong>{crumb}</strong>
          </div>
        </header>
        <main id="case-workspace" className="workspace case-workspace">
          {children}
        </main>
      </div>
    </div>
  );
}

export function CaseLoadState({
  state,
  message,
  onRetry,
  backHref,
  backLabel,
}: {
  state: "loading" | "error" | "missing";
  message?: string;
  onRetry?: () => void;
  backHref: string;
  backLabel: string;
}) {
  return (
    <div
      className={`workspace-state ${state === "loading" ? "loading" : "error"}`}
      role={state === "loading" ? "status" : "alert"}
      aria-live="polite"
    >
      {state === "loading" ? (
        <>
          <span className="loading-ring" />
          <h2>Opening the investigation.</h2>
          <p>Loading the case and what has been recorded so far…</p>
        </>
      ) : (
        <>
          <ClipboardList size={36} />
          <h2>
            {state === "missing"
              ? "We couldn’t find this case."
              : "The case is saved; we just can’t reach it."}
          </h2>
          <p>{message}</p>
          <div className="case-state-actions">
            {onRetry && state === "error" && (
              <button className="button primary" onClick={onRetry}>
                Try again
              </button>
            )}
            <a className="button" href={backHref}>
              {backLabel}
            </a>
          </div>
        </>
      )}
    </div>
  );
}
