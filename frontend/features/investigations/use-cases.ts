"use client";

import { useEffect, useMemo, useState } from "react";
import { listCases, type CaseSummary } from "@/lib/api/client";

/** The farm's cases, plus the one to show for each palm: its open case if it has one,
 * otherwise its most recent. `key` reloads them (screening runs can open cases). */
export function useCases(farmId: string, key: unknown) {
  const [cases, setCases] = useState<CaseSummary[]>([]);
  useEffect(() => {
    setCases([]);
    if (!farmId) return;
    const controller = new AbortController();
    listCases(farmId, controller.signal)
      .then(setCases)
      .catch(() => {
        /* Cases are optional context on the map; the case pages report errors. */
      });
    return () => controller.abort();
  }, [farmId, key]);
  const byPalm = useMemo(() => {
    const result: Record<string, CaseSummary> = {};
    for (const item of cases) {
      const current = result[item.palm_id];
      const better =
        !current ||
        (current.state === "resolved" && item.state !== "resolved") ||
        ((current.state === "resolved") === (item.state === "resolved") &&
          item.updated_at > current.updated_at);
      if (better) result[item.palm_id] = item;
    }
    return result;
  }, [cases]);
  const open = cases.filter((item) => item.state !== "resolved");
  return { cases, byPalm, openCount: open.length };
}

export type CasesState = ReturnType<typeof useCases>;
