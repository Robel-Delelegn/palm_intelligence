import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const sample = JSON.parse(
  readFileSync(new URL("./src/sample.json", import.meta.url)),
);
const api = process.argv[2] || "http://127.0.0.1:8787";
const Origin = api.startsWith("http://127.")
  ? "http://127.0.0.1:13222"
  : "https://robel-delelegn.github.io";
const a = crypto.randomUUID(),
  b = crypto.randomUUID();
function call(path, method = "GET", body, session = a) {
  return fetch(api + "/api/" + path, {
    method,
    headers: {
      Origin,
      Authorization: "Bearer " + session,
      "content-type": "application/json",
    },
    body: body && JSON.stringify(body),
  });
}
async function ok(...args) {
  const r = await call(...args);
  if (!r.ok)
    throw Error(
      args[0] + " " + r.status + " " + (await r.text()).slice(0, 180),
    );
  return r.json();
}
assert.equal(
  (await fetch(api + "/api/farms", { headers: { Origin } })).status,
  401,
);
assert.equal(
  (
    await fetch(api + "/api/farms", {
      headers: { Origin: "https://example.com" },
    })
  ).status,
  403,
);
assert.equal(
  (await call("farms", "OPTIONS")).headers.get("access-control-allow-origin"),
  Origin,
);
const [farm] = await ok("farms");
const base = "farms/" + farm.farm_id,
  care = "care/" + farm.farm_id + "/";
assert.equal(farm.farm_id, sample.farm.farm_id);
assert.deepEqual(await ok(base + "/map"), sample.map);
const added = crypto.randomUUID();
const saved = await ok("farms", "POST", {
  schema_version: "1.0",
  farm: {
    farm_id: added,
    name: "Temporary registration check",
    is_synthetic: false,
    boundary: farm.boundary,
  },
  palms: [],
});
assert.equal(saved.farm_id, added);
assert.equal((await ok("farms")).length, 2);
assert.equal((await ok("farms", "GET", null, b)).length, 1);
assert.equal((await ok("farms/" + added + "/map")).features.length, 1);
assert.deepEqual(await ok(base + "/map"), sample.map);
console.log(
  "Verified all 43 default positions and independent new-farm registration",
);
const [item] = await ok(care + "cases");
const path = care + "cases/" + item.case_id;
const record = await ok(path);
const screen = await ok(base + "/screening", "POST", {});
assert.equal(screen.palms.length, 43);
assert.equal(screen.counts.high_priority, 22);
assert.equal((await call(path + "/submissions", "POST", {})).status, 422);
assert.equal((await call(path + "/transcription", "POST", {})).status, 415);
const open = (r) => r.requests.filter((q) => q.status === "open").length;
assert.equal(open(await ok(path + "/requests", "POST", {})), open(record));
assert.equal(
  (await ok(path + "/resolve", "POST", { note: "Test only" })).state,
  "resolved",
);
assert.equal((await ok(path)).state, "resolved");
assert.equal((await call(path + "/requests", "POST", {})).status, 409);
assert.equal((await ok(path, "GET", null, b)).state, record.state);
await ok("session", "DELETE");
assert.equal((await ok(path)).state, record.state);
console.log(
  "Passed origin, session, screening, invalid evidence/audio, case isolation and reset checks",
);
