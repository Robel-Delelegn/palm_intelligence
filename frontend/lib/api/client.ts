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

export type PalmSuggestion = {
  suggestion_id: string;
  longitude: number;
  latitude: number;
  crown_radius_m: number;
  confidence: number | null;
};

export type PalmReviewTile = {
  data_url: string;
  corners: [
    [number, number],
    [number, number],
    [number, number],
    [number, number],
  ];
};

export type PalmSuggestionResult = {
  suggestions: PalmSuggestion[];
  preview: PalmReviewTile & { review_tiles: PalmReviewTile[] };
  model_id: string;
  coverage_percent: number;
  tile_count: number;
};

export type DetectionOptions = components["schemas"]["DetectionOptions"];

export function detectionOptions(signal: AbortSignal) {
  return request<DetectionOptions>("/palm-suggestions", signal);
}

export async function findPalmSuggestions(
  file: Blob | string,
  boundary: Farm["boundary"],
  signal?: AbortSignal,
): Promise<PalmSuggestionResult> {
  const imported = typeof file === "string";
  if (!imported && file.size > 40_000_000)
    throw new Error("Choose a GeoTIFF up to 40 MB.");
  const path = imported ? "/" + encodeURIComponent(file) : "";
  const response = await fetch(`/api/farms/palm-suggestions${path}`, {
    method: "POST",
    headers: imported
      ? { "Content-Type": "application/json" }
      : {
          "Content-Type": "image/tiff",
          "X-Palm-Boundary": JSON.stringify(boundary),
        },
    body: imported ? JSON.stringify(boundary) : file,
    signal,
  }).catch(() => null);
  if (!response)
    throw new Error(
      "Detection is unavailable. Try again or mark palms manually.",
    );
  const result = await response.json().catch(() => null);
  if (!response.ok)
    throw new Error(
      typeof result?.detail === "string"
        ? result.detail
        : response.status >= 500
          ? "Detection is unavailable. Try again or mark palms manually."
          : "Palm suggestions could not be generated. Try again.",
    );
  return result as PalmSuggestionResult;
}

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

export type FarmAnalysis = components["schemas"]["FarmAnalysis"];
export type FarmScreening = components["schemas"]["FarmScreening"];
export type ScreeningResult = components["schemas"]["ScreeningResult"];
export type ScreeningStatus = ScreeningResult["status"];
export const getFarmScreening = (id: string, signal?: AbortSignal) =>
  request<FarmScreening>(`/${id}/screening`, signal);

// A screening evaluates saved observations. Prepare them first, including on
// farms where only some crowns have changed since the last measurement.
function needsRgbAnalysis(analysis: FarmAnalysis, palms: Palm[]) {
  const source = analysis.acquisition?.source_kind;
  if (source && source !== "rgb_proxy") return false;
  const records = new Map(analysis.palms?.map((p) => [p.palm_id, p]));
  return palms.some((palm) => {
    if (!palm.crown_radius_m) return false;
    const record = records.get(palm.palm_id);
    if (!source || !record || record.stale) return true;
    const { geometry, quality } = record.observation;
    return (
      geometry.longitude !== palm.longitude ||
      geometry.latitude !== palm.latitude ||
      geometry.radius_m !== palm.crown_radius_m ||
      quality.status !== "usable" ||
      !["ndvi", "ndre", "gndvi", "savi"].every((name) =>
        record.calculation.indices.some(
          (index) =>
            index.name === name && Number.isFinite(index.statistics?.median),
        ),
      )
    );
  });
}

export async function screenFarm(
  id: string,
  palms: Palm[],
  profile?: FarmScreening["profile"],
  signal?: AbortSignal,
  onMeasured?: () => void,
): Promise<FarmScreening> {
  let analysis = await getFarmAnalysis(id, signal);
  if (needsRgbAnalysis(analysis, palms)) {
    analysis = await calculateFarmPreview(id, signal);
    signal?.throwIfAborted();
    onMeasured?.();
  }
  // Never apply a previous acquisition's thresholds to a different source.
  const source = analysis.acquisition?.source_kind;
  if (source && source !== profile?.source_kind) profile = undefined;
  const response = await fetch(`/api/farms/${id}/screening`, {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(
      profile
        ? { profile_id: profile.profile_id, profile_version: profile.version }
        : {},
    ),
  });
  const result = await response.json();
  if (!response.ok)
    throw new Error(
      typeof result.detail === "string"
        ? result.detail
        : "Screening could not finish. Please retry.",
    );
  return result;
}
export const getFarmAnalysis = (id: string, signal?: AbortSignal) =>
  request<FarmAnalysis>(`/${id}/analysis`, signal);

export async function calculateFarmPreview(
  id: string,
  signal?: AbortSignal,
): Promise<FarmAnalysis> {
  const response = await fetch(`/api/farms/${id}/analysis`, {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ source: "rgb_preview" }),
  });
  const result = await response.json();
  if (!response.ok)
    throw new Error(
      typeof result.detail === "string"
        ? result.detail
        : "The measurements could not be calculated. Please retry.",
    );
  return result;
}

// ---- investigations (Module 5) and saved evidence (Module 6) ----

type Schemas = components["schemas"];
export type CaseSummary = Schemas["CaseSummary"];
export type EvidenceRequest = Schemas["EvidenceRequest"];
export type EvidenceRecord = Schemas["EvidenceRecord"];
export type Finding = Required<
  Pick<Schemas["Finding"], "observations" | "hypotheses" | "limitations">
> &
  Schemas["Finding"];
export type CaseHistoryEntry = Schemas["HistoryEntry"];
export type PalmContext = Schemas["PalmContext"] &
  Required<Pick<Schemas["PalmContext"], "indices" | "missing">>;
export type FlagSnapshot = Omit<Schemas["FlagSnapshot"], "context"> & {
  context: PalmContext;
  rule_evidence: Record<string, unknown>[];
};
export type SavedEvidence = Schemas["SubmissionRecord"];
/** A case with the backend's defaults filled in, so views never meet missing lists. */
export type InvestigationCase = Omit<
  Schemas["InvestigationCase"],
  "flags" | "requests" | "evidence" | "findings" | "history"
> & {
  flags: FlagSnapshot[];
  requests: EvidenceRequest[];
  evidence: EvidenceRecord[];
  findings: Finding[];
  history: CaseHistoryEntry[];
};
export type CaseState = InvestigationCase["state"];

export function normalizeCase(
  raw: Schemas["InvestigationCase"],
): InvestigationCase {
  return {
    ...raw,
    flags: raw.flags.map((flag) => ({
      ...flag,
      rule_evidence: flag.rule_evidence ?? [],
      context: {
        ...flag.context,
        indices: flag.context?.indices ?? {},
        missing: flag.context?.missing ?? [],
      } as PalmContext,
    })),
    requests: raw.requests ?? [],
    evidence: raw.evidence ?? [],
    findings: (raw.findings ?? []).map((finding) => ({
      ...finding,
      observations: finding.observations ?? [],
      hypotheses: finding.hypotheses ?? [],
      limitations: finding.limitations ?? [],
    })),
    history: raw.history ?? [],
  };
}

async function readCaseData<T>(path: string, signal?: AbortSignal) {
  const response = await fetch(`/api/farms${path}`, {
    signal,
    cache: "no-store",
  });
  if (!response.ok) {
    const error = new Error(
      response.status === 404
        ? "This investigation could not be found for this farm."
        : "We couldn’t load the investigation. Check your connection and try again.",
    );
    error.name = response.status === 404 ? "NotFound" : "LoadError";
    throw error;
  }
  return response.json() as Promise<T>;
}

export const listCases = (farmId: string, signal?: AbortSignal) =>
  readCaseData<CaseSummary[]>(`/${farmId}/cases`, signal);

export const getCase = (farmId: string, caseId: string, signal?: AbortSignal) =>
  readCaseData<Schemas["InvestigationCase"]>(
    `/${farmId}/cases/${caseId}`,
    signal,
  ).then(normalizeCase);

export const listSavedEvidence = (
  farmId: string,
  caseId: string,
  signal?: AbortSignal,
) =>
  readCaseData<SavedEvidence[]>(
    `/${farmId}/cases/${caseId}/submissions`,
    signal,
  );

export const mediaUrl = (farmId: string, mediaId: string) =>
  `/api/farms/${farmId}/media/${mediaId}`;

async function caseAction(
  farmId: string,
  caseId: string,
  action: "resolve" | "resume",
  body: object,
): Promise<InvestigationCase> {
  const response = await fetch(
    `/api/farms/${farmId}/cases/${caseId}/${action}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );
  const result = await response.json().catch(() => null);
  if (!response.ok)
    throw new Error(
      response.status === 409
        ? "This case changed while you were viewing it. It has been reloaded; please check it and try again."
        : typeof result?.detail === "string"
          ? result.detail
          : "The case couldn’t be updated. Please try again.",
    );
  return normalizeCase(result);
}

export const resolveCase = (
  farmId: string,
  caseId: string,
  expectedRevision: number,
  note?: string,
) =>
  caseAction(farmId, caseId, "resolve", {
    expected_revision: expectedRevision,
    ...(note?.trim() ? { note: note.trim() } : {}),
  });

export const resumeCase = (farmId: string, caseId: string) =>
  caseAction(farmId, caseId, "resume", {});
