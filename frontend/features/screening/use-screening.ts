"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  getFarmScreening,
  screenFarm,
  type FarmScreening,
  type Palm,
} from "@/lib/api/client";

export function useScreening(farmId: string, revision: number, palms: Palm[]) {
  const [data, setData] = useState<FarmScreening | null>(null);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const generation = useRef(0);
  const activeRun = useRef<AbortController | null>(null);
  const [measurementVersion, setMeasurementVersion] = useState(0);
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
      activeRun.current?.abort();
      activeRun.current = null;
      generation.current++;
    };
  }, [farmId, revision, reload]);

  async function run() {
    if (!farmId || loading || running || activeRun.current || !palms.length)
      return;
    const controller = new AbortController();
    activeRun.current = controller;
    const current = ++generation.current;
    setRunning(true);
    setError("");
    try {
      const result = await screenFarm(
        farmId,
        palms,
        data?.profile,
        controller.signal,
        () => {
          // New measurements invalidate the old queue even if screening fails.
          setData(null);
          setMeasurementVersion((v) => v + 1);
        },
      );
      if (current === generation.current) setData(result);
    } catch (reason) {
      if (current === generation.current)
        setError(
          reason instanceof Error ? reason.message : "Screening unavailable.",
        );
    } finally {
      if (current === generation.current) {
        activeRun.current = null;
        setRunning(false);
      }
    }
  }
  const byPalm = useMemo(
    () =>
      Object.fromEntries(
        (data?.palms || []).map((palm) => [palm.palm_id, palm]),
      ),
    [data],
  );
  const assessed =
    data?.palms?.filter((p) => p.status !== "insufficient_data" && !p.stale)
      .length ?? 0;
  return {
    data,
    byPalm,
    assessed,
    measurementVersion,
    loading,
    running,
    error,
    run,
    refresh,
  };
}

export type ScreeningState = ReturnType<typeof useScreening>;
