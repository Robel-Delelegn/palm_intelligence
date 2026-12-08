import type { EvidenceRecord, SavedEvidence } from "@/lib/api/client";

/** How a piece of evidence stands from the farmer's point of view. */
export type SentStatus = "received" | "sending" | "rejected";

export interface SentItem {
  submissionId: string;
  kind: EvidenceRecord["kind"];
  note: string | null;
  capturedAt: string | null;
  submittedAt: string;
  media: SavedEvidence["media"] | null;
  status: SentStatus;
  rejectionReason: string | null;
}

/**
 * Everything sent for a case, once each, newest first.
 *
 * Two sources describe evidence. Module 6 saves every submission (with its photo) and
 * tracks whether delivery to the case finished. Module 5 lists only what the case
 * accepted, which also covers evidence recorded directly on the case. A submission
 * accepted by the case counts as received even if Module 6 has not yet marked its
 * delivery finished, so it never shows as still sending after it arrived.
 */
export function sentEvidence(
  caseEvidence: EvidenceRecord[],
  saved: SavedEvidence[],
): SentItem[] {
  const accepted = new Map(
    caseEvidence.map((item) => [item.submission_id, item]),
  );
  const items = new Map<string, SentItem>();
  for (const item of saved) {
    const received =
      accepted.has(item.submission_id) || item.status === "delivered";
    items.set(item.submission_id, {
      submissionId: item.submission_id,
      kind: item.kind,
      note: item.note ?? null,
      capturedAt: item.captured_at ?? null,
      submittedAt: item.submitted_at,
      media: item.media ?? null,
      status: received
        ? "received"
        : item.status === "rejected"
          ? "rejected"
          : "sending",
      rejectionReason:
        !received && item.status === "rejected"
          ? item.rejection_reason || "The investigation couldn’t use this."
          : null,
    });
  }
  for (const item of caseEvidence) {
    if (items.has(item.submission_id)) continue;
    items.set(item.submission_id, {
      submissionId: item.submission_id,
      kind: item.kind,
      note: item.note ?? null,
      capturedAt: item.captured_at ?? null,
      submittedAt: item.submitted_at,
      media: null,
      status: "received",
      rejectionReason: null,
    });
  }
  return [...items.values()].sort(
    (a, b) =>
      b.submittedAt.localeCompare(a.submittedAt) ||
      a.submissionId.localeCompare(b.submissionId),
  );
}
