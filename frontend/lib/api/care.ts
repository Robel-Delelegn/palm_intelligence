import type { components } from "@/types/api.generated";
import { activeLocale } from "@/lib/i18n/translate";
type Schema = components["schemas"];
export type Case = Schema["InvestigationCase"];
export type CaseSummary = Schema["CaseSummary"];
export type EvidenceRequest = Schema["EvidenceRequest"];
export type Submission = Schema["SubmissionRecord"];
export type SubmissionInput = Schema["SubmissionCreate"];
export type Message = Schema["Message"];
export type Notification = Schema["Notification"];
export type NotificationList = Schema["NotificationList"];
export type Media = Schema["MediaRecord"];
export class CareError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function careRequest<T>(
  farmId: string,
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`/api/care/${farmId}/${path}`, {
    cache: "no-store",
    ...options,
  });
  const data = await response.json();
  if (!response.ok) {
    const detail = data.detail;
    throw new CareError(
      typeof detail === "string"
        ? detail
        : Array.isArray(detail)
          ? detail.map((item: { msg: string }) => item.msg).join(". ")
          : "This request could not be completed.",
      response.status,
    );
  }
  return data as T;
}
export function carePost<T>(
  farmId: string,
  path: string,
  value: unknown = {},
): Promise<T> {
  return careRequest<T>(farmId, path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(value),
  });
}
export async function getMessages(
  farmId: string,
  caseId: string,
  signal?: AbortSignal,
) {
  const all: Message[] = [];
  let after = 0;
  while (true) {
    const page = await careRequest<Message[]>(
      farmId,
      `cases/${caseId}/messages?limit=500&after=${after}`,
      { signal },
    );
    all.push(...page);
    if (page.length < 500) return all;
    after = page[page.length - 1].sequence;
  }
}
export const mediaUrl = (farmId: string, mediaId: string) =>
  `/api/care/${farmId}/media/${mediaId}`;
export const stateLabel: Record<Case["state"], string> = {
  opened: "Case opened",
  evaluating: "Reviewing evidence",
  awaiting_farmer: "Needs your input",
  recommendation_ready: "Findings ready",
  inconclusive: "More investigation needed",
  specialist_needed: "Specialist recommended",
  resolved: "Resolved",
};
export function dateLabel(date: string) {
  return new Date(date).toLocaleString(activeLocale(), {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
export function readDraft<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(sessionStorage.getItem(key) || "null") ?? fallback;
  } catch {
    return fallback;
  }
}
export function saveDraft(key: string, value: unknown) {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* Saving to the server remains available if browser storage is disabled. */
  }
}
