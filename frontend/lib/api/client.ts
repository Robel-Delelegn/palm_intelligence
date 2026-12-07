import type { components } from "@/types/api.generated";

export type Farm = components["schemas"]["FarmRecord"];
export type Palm = components["schemas"]["PalmRecord"];
export type FarmMapData = components["schemas"]["FarmMap"];

async function request<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`/api/farms${path}`, {
    signal,
    cache: "no-store",
  });
  if (!response.ok)
    throw new Error(
      response.status === 404
        ? "This farm could not be found."
        : "We couldn’t connect to your farm records.",
    );
  return response.json() as Promise<T>;
}

export async function listFarms(signal?: AbortSignal): Promise<Farm[]> {
  const farms: Farm[] = [];
  // Fetch all pages so the farm selector never silently omits another registered farm.
  for (let offset = 0; ; offset += 1000) {
    const page = await request<Farm[]>(`?limit=1000&offset=${offset}`, signal);
    farms.push(...page);
    if (page.length < 1000) return farms;
  }
}

export const getFarmMap = (id: string, signal?: AbortSignal) =>
  request<FarmMapData>(`/${id}/map`, signal);

export function getPalms(data: FarmMapData): Palm[] {
  return data.features.flatMap((feature) =>
    feature.geometry.type === "Point" ? [feature.properties as Palm] : [],
  );
}

export type Registration = components["schemas"]["FarmImport"];
export type DraftPalm = Registration["palms"][number];

export async function saveRegistration(
  data: Registration,
  revision?: number,
): Promise<Farm> {
  const response = await fetch(
    `/api/farms${revision ? `/${data.farm.farm_id}/registration` : ""}`,
    {
      method: revision ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        revision ? { expected_revision: revision, registration: data } : data,
      ),
    },
  );
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = body?.detail;
    throw new Error(
      typeof detail === "string"
        ? detail
        : Array.isArray(detail)
          ? detail.map((e: { msg: string }) => e.msg).join(" · ")
          : "Your farm couldn’t be saved. Your markings are still here; please try again.",
    );
  }
  return response.json();
}
