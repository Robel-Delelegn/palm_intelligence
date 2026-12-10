import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
if (!process.env.PALM_CARE_FIXTURE) throw new Error("Use an isolated fixture.");
const fixture = JSON.parse(
  await readFile(process.env.PALM_CARE_FIXTURE, "utf8"),
);
const base = process.env.PALM_TEST_URL || "http://127.0.0.1:3001";
const path = `${base}/api/care/${fixture.farm_id}/cases/${fixture.cases[2].case_id}/transcription`;
const post = (body, type = "audio/webm", origin = new URL(base).origin) =>
  fetch(path, {
    method: "POST",
    headers: { "Content-Type": type, Origin: origin },
    body,
  });
test("voice proxy guards origin, type and size; valid audio reaches keyless test backend", async () => {
  assert.equal(
    (await post("audio", "audio/webm", "https://other.example")).status,
    403,
  );
  assert.equal((await post("{}", "application/json")).status, 415);
  assert.equal((await post(Buffer.alloc(8 * 1024 * 1024 + 1))).status, 413);
  assert.equal((await post("invalid recording")).status, 400);
  const result = await post(Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0, 0]));
  assert.equal(result.status, 503);
  assert.match((await result.json()).detail, /API key/);
  assert.equal((await fetch(path)).status, 404);
});
