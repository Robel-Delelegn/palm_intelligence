"use client";

import { useEffect, useState } from "react";
import type { Farm } from "@/lib/api/client";
import { farmTitle } from "@/lib/maps/geometry";

/** The farm's display name for headings; empty until loaded or if it can't be read. */
export function useFarmName(farmId: string) {
  const [name, setName] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/farms/${farmId}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((farm: Farm | null) => setName(farm ? farmTitle(farm) : ""))
      .catch(() => undefined);
    return () => controller.abort();
  }, [farmId]);
  return name;
}
