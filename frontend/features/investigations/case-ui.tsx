"use client";

import {
  CircleCheck,
  ClipboardList,
  HelpCircle,
  LoaderCircle,
  PauseCircle,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";
import type { CaseState, CaseSummary } from "@/lib/api/client";

type Tone = "input" | "progress" | "ready" | "attention" | "done" | "paused";

interface StatePresentation {
  label: string;
  tone: Tone;
  icon: LucideIcon;
  // Plain-language explanation for the farmer; never claims a diagnosis.
  explanation: string;
}

export const casePresentation: Record<CaseState, StatePresentation> = {
  opened: {
    label: "Being reviewed",
    tone: "progress",
    icon: LoaderCircle,
    explanation:
      "Screening flagged this palm. The investigation is deciding what to check first.",
  },
  evaluating: {
    label: "Being reviewed",
    tone: "progress",
    icon: LoaderCircle,
    explanation:
      "The investigation is reviewing what it knows about this palm.",
  },
  awaiting_farmer: {
    label: "Your input needed",
    tone: "input",
    icon: ClipboardList,
    explanation:
      "The investigation needs information from you before it can continue.",
  },
  recommendation_ready: {
    label: "Next step ready",
    tone: "ready",
    icon: CircleCheck,
    explanation:
      "There is a suggested next step for this palm. It is guidance, not a diagnosis.",
  },
  inconclusive: {
    label: "Inconclusive",
    tone: "attention",
    icon: HelpCircle,
    explanation:
      "The evidence so far doesn’t point to a clear cause. An on-site check is the safest next step.",
  },
  specialist_needed: {
    label: "Specialist needed",
    tone: "attention",
    icon: Stethoscope,
    explanation:
      "This palm should be inspected in person by an agronomist or extension officer.",
  },
  resolved: {
    label: "Resolved",
    tone: "done",
    icon: CircleCheck,
    explanation: "This investigation is closed.",
  },
};

const pausedPresentation: StatePresentation = {
  label: "Review paused",
  tone: "paused",
  icon: PauseCircle,
  explanation:
    "The review couldn’t finish. Your information is saved; you can try the review again.",
};

/** The backend evaluates inside the request that saved the evidence, so an evaluation
 * still owed when a case is read was interrupted (provider failure or crash). */
export function presentCase(
  record: Pick<CaseSummary, "state" | "evaluation_pending">,
): StatePresentation {
  if (record.state !== "resolved" && record.evaluation_pending)
    return pausedPresentation;
  return casePresentation[record.state];
}

export function CaseStateBadge({
  record,
}: {
  record: Parameters<typeof presentCase>[0];
}) {
  const presentation = presentCase(record);
  const Icon = presentation.icon;
  return (
    <span className={`case-badge tone-${presentation.tone}`}>
      <Icon size={14} aria-hidden="true" />
      {presentation.label}
    </span>
  );
}

export const caseDate = (value: string) =>
  new Date(value).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export const caseDateTime = (value: string) =>
  new Date(value).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

export const evidenceKindLabel = {
  photo: "Photo",
  observation: "Written observation",
  unable_to_provide: "Can’t provide this",
};

/** Ordering for lists: what needs the farmer first, closed cases last. */
export function caseRank(summary: CaseSummary) {
  const tone = presentCase(summary).tone;
  return ["input", "paused", "attention", "ready", "progress", "done"].indexOf(
    tone,
  );
}
