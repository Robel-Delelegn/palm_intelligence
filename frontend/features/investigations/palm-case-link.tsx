"use client";

import { ArrowRight } from "lucide-react";
import type { CaseSummary } from "@/lib/api/client";
import { CaseStateBadge, presentCase } from "./case-ui";

/** Shown on a palm's details when it has an investigation. Palms without one show
 * nothing: cases are opened by screening, not from here. */
export function PalmCaseLink({
  farmId,
  summary,
}: {
  farmId: string;
  summary?: CaseSummary;
}) {
  if (!summary) return null;
  const presentation = presentCase(summary);
  return (
    <a
      className={`palm-case-link tone-${presentation.tone}`}
      href={`/farms/${farmId}/cases/${summary.case_id}`}
    >
      <span className="palm-case-link-top">
        <span>INVESTIGATION</span>
        <CaseStateBadge record={summary} />
      </span>
      <span className="palm-case-link-body">
        {summary.open_request_count
          ? `${summary.open_request_count} ${summary.open_request_count === 1 ? "request needs" : "requests need"} your answer`
          : summary.latest_next_action || presentation.explanation}
      </span>
      <span className="palm-case-link-action">
        Open investigation <ArrowRight size={15} />
      </span>
    </a>
  );
}
