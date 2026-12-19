import sample from "./sample.json";
import { review, transcribe } from "./ai";
import type { Env } from "./index";
export type Row = Record<string, any>;
const template: Row = sample;
export const seed = (): Row => ({
  [template.farm.farm_id]: structuredClone(template),
});
const now = () => new Date().toISOString();
const createId = () => crypto.randomUUID();
const json = (data: unknown, status = 200) => Response.json(data, { status });
const fail = (detail: string, code = 422) => json({ detail }, code);
const isId = (value: unknown) =>
  typeof value === "string" && /^[a-f0-9-]{36}$/i.test(value);

function register(db: Row, body: Row) {
  const input = body.registration || body;
  const id = input.farm.farm_id;
  if (
    !isId(id) ||
    !Array.isArray(input.palms) ||
    input.palms.length > 300 ||
    input.palms.some(
      (p: Row) =>
        !isId(p.palm_id) ||
        typeof p.label !== "string" ||
        p.label.length > 80 ||
        ![p.latitude, p.longitude, p.crown_radius_m].every(Number.isFinite),
    )
  )
    return fail("Use up to 300 marked palms in the demo.");
  const prev = db[id];
  if (!prev && Object.keys(db).length >= 5)
    return fail("Reset the demo before adding another farm.");
  if (prev && prev.farm.revision !== body.expected_revision)
    return fail("Reload your farm before editing.", 409);
  const farm = {
    ...input.farm,
    registered_at: prev?.farm.registered_at || now(),
    revision: (prev?.farm.revision || 0) + 1,
  };
  const palms = input.palms.map((p: Row) => ({
    ...p,
    farm_id: id,
    registered_at: now(),
    is_synthetic: false,
  }));
  const map = {
    type: "FeatureCollection",
    features: [
      { type: "Feature", id, geometry: farm.boundary, properties: farm },
      ...palms.map((p: Row) => ({
        type: "Feature",
        id: p.palm_id,
        geometry: { type: "Point", coordinates: [p.longitude, p.latitude] },
        properties: p,
      })),
    ],
  };
  const ids = new Set(palms.map((p: Row) => p.palm_id));
  const cases = (prev?.cases || []).filter((c: Row) => ids.has(c.palm_id));
  const details = Object.fromEntries(
    cases.map((c: Row) => [c.case_id, prev.details[c.case_id]]),
  );
  const items = (prev?.notifications.items || []).filter((n: Row) =>
    ids.has(n.destination.palm_id),
  );
  const current =
    prev?.analysis.palms.filter((a: Row) =>
      palms.some((p: Row) => {
        const g = a.observation.geometry;
        return (
          p.palm_id === a.palm_id &&
          g.longitude === p.longitude &&
          g.latitude === p.latitude &&
          g.radius_m === p.crown_radius_m
        );
      }),
    ) || [];
  db[id] = {
    farm,
    map,
    cases,
    details,
    notifications: {
      items,
      unread_count: items.filter((n: Row) => !n.read_at).length,
    },
    analysis: { ...prev?.analysis, farm_id: id, palms: current },
    screening: { farm_id: id, run_id: null, counts: {}, palms: [] },
  };

  return json(farm);
}

function openCase(d: Row, p: Row, result: Row, indices: Row) {
  if (
    d.cases.some((c: Row) => c.palm_id === p.palm_id && c.state !== "resolved")
  )
    return;
  const case_id = createId(),
    request_id = createId(),
    created_at = now();
  const ids = { case_id, palm_id: p.palm_id, farm_id: p.farm_id };
  const initial = template.details[template.cases[0].case_id].record;
  const flag = {
    ...structuredClone(initial.flags[0]),
    event_id: createId(),
    observation_id: result.observation_id,
    flagged_at: created_at,
    attached_at: created_at,
    screening_run_id: d.screening.run_id,
    rule_evidence: result.evidence,
    context: {
      ...initial.flags[0].context,
      observation_id: result.observation_id,
      palm_label: p.label,
      longitude: p.longitude,
      latitude: p.latitude,
      crown_radius_m: p.crown_radius_m,
      indices,
      processed_at: d.analysis.processed_at,
    },
  };
  const request = { ...initial.requests[0], request_id, case_id, created_at };
  const record = {
    ...structuredClone(initial),
    ...ids,
    created_at,
    updated_at: created_at,
    flags: [flag],
    requests: [request],
    history: initial.history.map((h: Row) => ({ ...h, at: created_at })),
  };
  d.cases.unshift({
    ...template.cases[0],
    ...ids,
    palm_label: p.label,
    created_at,
    updated_at: created_at,
  });
  d.details[case_id] = { record, messages: [], submissions: [] };
  d.notifications.items.unshift({
    notification_id: createId(),
    kind: "evidence_requested",
    title: "Evidence needed for palm " + p.label,
    body: request.instructions,
    destination: { ...ids, request_id },
    created_at,
    read_at: null,
  });
}
function screen(d: Row) {
  const profile = template.screening.profile;
  const counts: Row = {};
  d.screening = {
    ...template.screening,
    run_id: createId(),
    evaluated_at: now(),
    farm_id: d.farm.farm_id,
    counts,
    palms: [],
  };
  for (const { properties: p } of d.map.features.slice(1)) {
    const measure = d.analysis.palms.find((a: Row) => a.palm_id === p.palm_id);
    const indices = Object.fromEntries(
      (measure?.calculation.indices || []).map((i: Row) => [
        i.name,
        i.statistics?.median,
      ]),
    );
    const valid =
      measure?.observation.quality.status === "usable" &&
      profile.rules.every((r: Row) => Number.isFinite(indices[r.index]));
    const evidence = valid
      ? profile.rules.map((r: Row) => ({
          ...r,
          value: indices[r.index],
          triggered: indices[r.index] < r.threshold,
        }))
      : [];
    const hit = evidence.find((r: Row) => r.triggered);
    const status = valid ? hit?.priority || "no_anomaly" : "insufficient_data";
    const example = template.screening.palms.find(
      (r: Row) => r.status === status,
    );
    const result = {
      palm_id: p.palm_id,
      observation_id: measure?.observation.observation_id,
      status,
      stale: false,
      evidence,
      reasons: [],
      summary: hit
        ? hit.index.toUpperCase() +
          " " +
          hit.value.toFixed(3) +
          " < " +
          hit.threshold
        : example?.summary || "Calculate measurements first.",
      next_action: example?.next_action || "Calculate measurements first.",
      investigation_eligible: status === "high_priority",
    };
    d.screening.palms.push(result);
    counts[status] = (counts[status] || 0) + 1;
    if (result.investigation_eligible) openCase(d, p, result, indices);
  }
}

export async function route(req: Request, db: Row, env: Env) {
  const url = new URL(req.url);
  const [, , kind, id, resource, key, action, extra] = url.pathname.split("/");
  const ar = req.headers.get("X-Palm-Language") === "ar";
  const write = req.method === "POST" || req.method === "PUT";
  const audio = action === "transcription";
  if (extra || !["farms", "care"].includes(kind))
    return fail("Unknown route.", 404);
  if (
    req.body &&
    !audio &&
    !req.headers.get("Content-Type")?.startsWith("application/json")
  )
    return fail("JSON required.", 415);
  const body = write && !audio && req.body ? await req.json<Row>() : {};
  if (kind === "farms" && write && (!id || resource === "registration")) {
    if (id && body.registration?.farm?.farm_id !== id)
      return fail("Farm ID mismatch.");
    return register(db, body);
  }
  if (!id)
    return json(
      Object.values(db)
        .map((d) => d.farm)
        .slice(Number(url.searchParams.get("offset") || 0)),
    );
  if (!Object.hasOwn(db, id)) return fail("Farm not found.", 404);
  const d = db[id];
  if (!resource) return json(d.farm);
  if (resource === "map") return json(d.map);
  if (resource === "analysis" || resource === "screening") {
    if (write && resource === "analysis") {
      const a = body.analysis;
      if (body.revision !== d.farm.revision)
        return fail("Farm changed. Reload and try again.", 409);
      if (
        a.farm_id !== id ||
        a.acquisition.source_kind !== "rgb_proxy" ||
        !Array.isArray(a.palms) ||
        a.palms.length > d.map.features.length - 1 ||
        a.palms.some(
          (p: Row) =>
            !isId(p.palm_id) ||
            !isId(p.observation.observation_id) ||
            p.calculation.indices.length !== 4 ||
            p.calculation.indices.some(
              (v: Row) => !["ndvi", "ndre", "gndvi", "savi"].includes(v.name),
            ),
        )
      )
        return fail("Invalid measurements.");
      d.analysis = a;
      d.screening = { farm_id: id, run_id: null, counts: {}, palms: [] };
    }
    if (write && resource === "screening") screen(d);
    return json(d[resource]);
  }
  if (resource === "notifications") {
    const items = d.notifications.items;
    if (write && action === "read") {
      const item = items.find((n: Row) => n.notification_id === key);
      if (item) item.read_at = now();
    }
    const unread = items.filter((i: Row) => !i.read_at);
    return json({
      unread_count: unread.length,
      items: url.searchParams.has("unread_only") ? unread : items,
    });
  }
  if (resource !== "cases") return fail("Unknown route.", 404);
  if (!key || key === "sync") return json(d.cases);
  if (!Object.hasOwn(d.details, key)) return fail("Case not found.", 404);
  const detail = d.details[key],
    record = detail.record;
  if (!write) {
    if (!action) return json(record);
    if (action === "submissions") return json(detail.submissions);
    if (action === "messages")
      return json(
        detail.messages.slice(
          Number(url.searchParams.get("after") || 0),
          Number(url.searchParams.get("after") || 0) + 500,
        ),
      );
    return fail("Unknown route.", 404);
  }
  if (record.state === "resolved")
    return fail("This case has already been resolved.", 409);
  if (audio) return transcribe(env, ar, req);
  const summary = d.cases.find((c: Row) => c.case_id === key);
  const event = (state: string, kind: string, text: string) => {
    const at = now();
    record.history.push({
      kind,
      summary: text,
      at,
      from_state: record.state,
      to_state: state,
    });
    record.state = state;
    record.revision++;
    record.updated_at = at;
    Object.assign(summary, {
      revision: record.revision,
      state,
      open_request_count: record.requests.filter(
        (r: Row) => r.status === "open",
      ).length,
      updated_at: at,
    });
  };
  if (action === "resolve") {
    if (body.expected_revision && body.expected_revision !== record.revision)
      return fail("Case changed.", 409);
    record.resolution_note = String(body.note || "").slice(0, 2000);
    for (const r of record.requests)
      if (r.status === "open") r.status = "cancelled";
    event(
      "resolved",
      "case_resolved",
      record.resolution_note || "Case resolved.",
    );
    return json(record);
  }
  if (action === "requests") {
    // The farmer can add a photo or note at any time, for example after the
    // investigator asks for a photo in a reply. An open request is reused.
    if (!record.requests.some((r: Row) => r.status === "open")) {
      record.requests.push({
        request_id: createId(),
        case_id: key,
        accepted_kinds: ["photo", "observation"],
        instructions:
          "Send a clear photo of this palm, or a short note on what you see. Add a note to say which part of the palm the photo shows.",
        reason:
          "You chose to add a photo or note. The investigator reviews it with the case.",
        status: "open",
        created_at: now(),
        fulfilled_at: null,
      });
      // Voluntary evidence doesn't replace the investigator's current finding.
      event(
        record.state,
        "request_created",
        "Farmer chose to add a photo or note.",
      );
    }
    return json(record);
  }
  if (action === "messages") {
    if (
      !isId(body.message_id) ||
      typeof body.body !== "string" ||
      !body.body.trim() ||
      body.body.length > 2000
    )
      return fail("Enter a message up to 2000 characters.");
    const prior = detail.messages.find(
      (m: Row) => m.message_id === body.message_id,
    );
    if (prior)
      return prior.body === body.body
        ? json(prior)
        : fail("Message ID already used.", 409);
    const outcome = await review(env, ar, detail, body.body);
    if (outcome instanceof Response) return outcome;
    const message = (sender_role: string, text: string, message_id: string) => {
      const value = {
        body: text,
        message_id,
        sender_role,
        sequence: detail.messages.length + 1,
        case_id: key,
        created_at: now(),
      };
      detail.messages.push(value);
      return value;
    };
    const user = message("farmer", body.body, body.message_id);
    message("investigator", outcome.reply, createId());
    return json(user);
  }
  if (action !== "submissions") return fail("Unknown route.", 404);
  const { submission_id, request_id, kind: form, note, media_id, photo } = body;
  if (
    !isId(submission_id) ||
    !isId(request_id) ||
    !["photo", "observation", "unable_to_provide"].includes(form) ||
    (note !== null && (typeof note !== "string" || note.length > 2000)) ||
    (form !== "photo" && !note?.trim())
  )
    return fail("Enter a field note or choose a photo.");
  if (
    form === "photo"
      ? !isId(media_id) ||
        typeof photo !== "string" ||
        photo.length > 1_600_000 ||
        !/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(photo)
      : photo || media_id
  )
    return fail("Choose a readable JPEG photo.");
  const fingerprint = Array.from(
    new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(
          JSON.stringify([request_id, form, note, media_id, photo]),
        ),
      ),
    ),
  ).join("-");
  const prior = detail.submissions.find(
    (s: Row) => s.submission_id === submission_id,
  );
  if (prior)
    return detail.hashes?.[submission_id] === fingerprint
      ? json(prior)
      : fail("Submission ID already used.", 409);
  const request = record.requests.find(
    (r: Row) => r.request_id === request_id && r.status === "open",
  );
  if (!request) return fail("This request is closed.", 409);
  const result = await review(
    env,
    ar,
    detail,
    (form === "unable_to_provide" ? "Unable to provide: " : "") + (note || ""),
    photo,
  );
  if (result instanceof Response) return result;
  const time = now();
  Object.assign(request, { status: "fulfilled", fulfilled_at: time });
  const response = {
    submission_id,
    request_id,
    kind: form,
    note,
    media_id,
    case_id: key,
    status: "delivered",
    submitted_at: time,
    media: media_id ? { media_id } : null,
  };
  (detail.hashes ??= {})[submission_id] = fingerprint;
  detail.submissions.push(response);
  record.evidence.push(response);
  record.findings.push({
    flag_event_id: record.flags.at(-1).event_id,
    created_at: time,
    observations: [result.observation].filter(Boolean),
    hypotheses: [result.possibleCause].filter(Boolean),
    limitations: [result.uncertainty].filter(Boolean),
    next_action: result.reply,
  });
  summary.latest_next_action = result.reply;
  if (
    result.ask &&
    record.evidence.length < 3 &&
    form !== "unable_to_provide"
  ) {
    record.requests.push({
      ...request,
      request_id: createId(),
      status: "open",
      instructions: result.reply,
      reason: result.uncertainty || result.observation,
      created_at: time,
      fulfilled_at: null,
    });
    event("awaiting_farmer", "evidence_requested", result.reply);
  } else event("recommendation_ready", "finding_recorded", result.reply);
  return json(response);
}
