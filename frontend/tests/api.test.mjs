import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const base = process.env.PALM_TEST_URL || "http://127.0.0.1:3000";
const fixture = JSON.parse(
  await readFile(
    new URL("../../contracts/examples/synthetic-farm.json", import.meta.url),
    "utf8",
  ),
);
const farmId = fixture.farm.farm_id;

test("the frontend serves the farmer workspace", async () => {
  const response = await fetch(base);
  assert.equal(response.status, 200);
  const page = await response.text();
  assert.match(page, /Your farm,/);
  assert.match(page, /Farm explorer/);
});

test("the same-origin proxy returns the real backend farm records", async () => {
  const response = await fetch(`${base}/api/farms`);
  assert.equal(response.status, 200);
  const farms = await response.json();
  assert.equal(
    farms.find((farm) => farm.farm_id === farmId)?.is_synthetic,
    true,
  );
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("map features retain exact palm coordinates and unknown crown dimensions", async () => {
  const response = await fetch(`${base}/api/farms/${farmId}/map`);
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.type, "FeatureCollection");
  assert.deepEqual(data.features[0].geometry, fixture.farm.boundary);
  for (const palm of fixture.palms) {
    const feature = data.features.find((item) => item.id === palm.palm_id);
    assert.deepEqual(feature.geometry.coordinates, [
      palm.longitude,
      palm.latitude,
    ]);
    assert.equal(feature.properties.is_synthetic, true);
    assert.equal(
      feature.properties.crown_radius_m,
      palm.crown_radius_m ?? null,
    );
    assert.equal("health_status" in feature.properties, false);
  }
});

test("unsupported routes and non-JSON writes are rejected", async () => {
  assert.equal((await fetch(`${base}/api/farms/unknown`)).status, 404);
  assert.equal(
    (await fetch(`${base}/api/farms/${farmId}/private`)).status,
    404,
  );
  assert.equal(
    (await fetch(`${base}/api/farms`, { method: "POST" })).status,
    415,
  );
});

test("backend validation and missing-farm statuses are preserved", async () => {
  assert.equal((await fetch(`${base}/api/farms?limit=-1`)).status, 422);
  assert.equal(
    (await fetch(`${base}/api/farms/10000000-0000-4000-8000-000000000009/map`))
      .status,
    404,
  );
});

test("the supplied farm coordinate anchors a clearly synthetic layout", async () => {
  const response = await fetch(
    `${base}/api/farms/00000000-0000-4000-8000-000000000002/map`,
  );
  assert.equal(response.status, 200);
  const data = await response.json();
  const boundary = data.features.find(
    (feature) => feature.geometry.type === "Polygon",
  );
  const ring = boundary.geometry.coordinates[0];
  const longs = ring.map((position) => position[0]);
  const lats = ring.map((position) => position[1]);
  assert.ok(
    Math.abs(
      (Math.min(...longs) + Math.max(...longs)) / 2 -
        (54 + 6 / 60 + 28.2 / 3600),
    ) < 1e-8,
  );
  assert.ok(
    Math.abs(
      (Math.min(...lats) + Math.max(...lats)) / 2 - (23 + 4 / 60 + 41.8 / 3600),
    ) < 1e-8,
  );
  for (const feature of data.features)
    assert.equal(feature.properties.is_synthetic, true);
  assert.equal(
    data.features.filter((feature) => feature.geometry.type === "Point").length,
    5,
  );
});

test("registration validates JSON and rejects cross-origin writes without saving records", async () => {
  const before = await (await fetch(`${base}/api/farms`)).json();
  const write = (body, headers = {}) =>
    fetch(`${base}/api/farms`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body,
    });
  assert.equal(
    (await write("{}", { Origin: new URL(base).origin })).status,
    422,
  );
  assert.equal((await write("not-json")).status, 400);
  assert.equal(
    (await write("{}", { Origin: "https://unrelated.example" })).status,
    403,
  );
  assert.equal((await write("{}", { Origin: "null" })).status, 403);
  const after = await (await fetch(`${base}/api/farms`)).json();
  assert.deepEqual(after, before);
});

test("analysis reads persist and writes enforce validation and same origin", async () => {
  const path = `${base}/api/farms/${farmId}/analysis`;
  const response = await fetch(path);
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.farm_id, farmId);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const post = (body, origin = new URL(base).origin) =>
    fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify(body),
    });
  assert.equal((await post({ source: "acquisition" })).status, 422);
  assert.equal(
    (await post({ source: "rgb_preview" }, "https://unrelated.example")).status,
    403,
  );
  assert.equal(
    (await post({ source: "rgb_preview", raster_path: "/etc/passwd" })).status,
    422,
  );
  assert.deepEqual(await (await fetch(path)).json(), result);
});

test("screening reads and safe validation use the same-origin proxy", async () => {
  const path = `${base}/api/farms/${farmId}/screening`;
  const response = await fetch(path);
  assert.equal(response.status, 200);
  const before = await response.json();
  assert.equal(before.farm_id, farmId);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const post = (body, origin = new URL(base).origin) =>
    fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify(body),
    });
  assert.equal((await post({ threshold: 0.2 })).status, 422);
  assert.equal((await post({ profile_id: "does-not-exist" })).status, 422);
  assert.equal((await post({}, "https://unrelated.example")).status, 403);
  assert.deepEqual(await (await fetch(path)).json(), before);
});
