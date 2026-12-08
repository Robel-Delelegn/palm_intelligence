"use client";
import { useCallback, useEffect, useState } from "react";
import {
  careRequest,
  type CaseSummary,
  type NotificationList,
} from "@/lib/api/care";

export function useCare(farmId: string, screeningRun?: string | null) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{
    farmId: string;
    cases: CaseSummary[];
    notifications: NotificationList;
  } | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    if (!farmId) return;
    const controller = new AbortController();
    let inFlight = false;
    setError("");
    async function load() {
      if (inFlight || controller.signal.aborted) return;
      inFlight = true;
      setLoading(true);
      try {
        const [cases, notifications] = await Promise.all([
          careRequest<CaseSummary[]>(farmId, "cases", {
            signal: controller.signal,
          }),
          careRequest<NotificationList>(farmId, "notifications?limit=200", {
            signal: controller.signal,
          }),
        ]);
        if (!controller.signal.aborted) {
          setResult({ farmId, cases, notifications });
          setError("");
        }
      } catch (e) {
        if (!controller.signal.aborted)
          setError(
            e instanceof Error
              ? e.message
              : "Care records could not be loaded.",
          );
      } finally {
        inFlight = false;
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    const timer = window.setInterval(() => {
      if (!document.hidden) void load();
    }, 20000);
    const focus = () => void load();
    window.addEventListener("focus", focus);
    return () => {
      controller.abort();
      clearInterval(timer);
      window.removeEventListener("focus", focus);
    };
  }, [farmId, screeningRun, version]);
  return {
    cases: result?.farmId === farmId ? result.cases : [],
    notifications: result?.farmId === farmId ? result.notifications : null,
    loading,
    error,
    refresh,
  };
}
export type CareState = ReturnType<typeof useCare>;
