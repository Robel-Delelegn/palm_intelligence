"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  getFarmScreening,
  screenFarm,
  type FarmScreening,
} from "@/lib/api/client";

export function useScreening(farmId: string, revision: number) {
  const [data, setData] = useState<FarmScreening | null>(null);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const generation = useRef(0);
  const refresh = useCallback(() => setReload((value) => value + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    const current = ++generation.current;
    setData(null);
    setRunning(false);
    setError("");
    if (!farmId) return;
    setLoading(true);
    getFarmScreening(farmId, controller.signal)
      .then((result) => {
        if (generation.current === current) setData(result);
      })
      .catch((reason) => {
        if (!controller.signal.aborted) setError(reason.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => {
      controller.abort();
      generation.current++;
    };
  }, [farmId, revision, reload]);

  async function run() {
    if (!farmId || running) return;
    const current = ++generation.current;
    setRunning(true);
    setError("");
    try {
      const result = await screenFarm(farmId, data?.profile);
      if (current === generation.current) setData(result);
    } catch (reason) {
      if (current === generation.current)
        setError(
          reason instanceof Error ? reason.message : "Screening unavailable.",
        );
    } finally {
      if (current === generation.current) setRunning(false);
    }
  }
  const byPalm = useMemo(
    () =>
      Object.fromEntries(
        (data?.palms || []).map((palm) => [palm.palm_id, palm]),
      ),
    [data],
  );
  return { data, byPalm, loading, running, error, run, refresh };
}

export type ScreeningState = ReturnType<typeof useScreening>;
