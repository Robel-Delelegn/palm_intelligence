import { Miniflare, Response } from "miniflare";
import assert from "node:assert/strict";
const site = "https://example.com";
const jpeg =
  "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAgACADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAb/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCKATSPAAAAAAf/2Q==";
let calls = 0;
const box = { x: 16, y: 16, width: 8, height: 8 };
const mf = new Miniflare({
  modules: true,
  scriptPath: "dist/index.js",
  compatibilityDate: "2026-04-01",
  durableObjects: { PALM: { className: "Palm", useSQLite: true } },
  bindings: {
    SITE: site,
    DAILY_LIMIT: "4",
    OPENAI_API_KEY: "mock",
    DETECTOR_MODEL: "gpt-6.3-astra",
  },
  outboundService: async (req) => {
    calls++;
    assert.equal(req.url, "https://api.openai.com/v1/responses");
    const input = await req.json();
    assert.equal(input.store, false);
    assert.equal(input.reasoning.effort, "low");
    assert.equal(input.model, "gpt-6.3-astra");
    assert.equal(
      input.input[0].content[1].image_url,
      "data:image/jpeg;base64," + jpeg,
    );
    const text = JSON.stringify({ detections: [box, { ...box, x: 50 }] });
    return Response.json({
      status: "completed",
      output: [{ type: "message", content: [{ type: "output_text", text }] }],
    });
  },
});
function request(tiles, provider = "") {
  const body = tiles && JSON.stringify({ tiles });
  return mf.dispatchFetch(
    "https://example.com/api/farms/palm-suggestions" +
      (provider ? "?provider=" + provider : ""),
    {
      method: body ? "POST" : "GET",
      body,
      headers: {
        Origin: site,
        Authorization: "Bearer " + crypto.randomUUID(),
        "Content-Type": "application/json",
        ...(body && { "Content-Length": String(Buffer.byteLength(body)) }),
      },
    },
  );
}
try {
  const options = await (await request()).json();
  assert.ok(options.configured);
  assert.equal(options.openai_model_id, "gpt-6.3-astra");
  for (const tiles of [[], ["bogus"], Array(5).fill(jpeg)])
    assert.equal((await request(tiles)).status, 422);
  assert.equal((await request([jpeg], "unknown")).status, 422);
  assert.equal(calls, 0);
  assert.deepEqual((await (await request([jpeg])).json()).boxes, [
    [{ ...box, confidence: null }],
  ]);
  assert.deepEqual((await (await request([jpeg], "openai")).json()).boxes, [
    [{ ...box, confidence: null }],
  ]);
  assert.equal((await request([jpeg, jpeg, jpeg])).status, 429);
  assert.equal(calls, 2);
  const outcomes = await Promise.all([
    request([jpeg, jpeg]),
    request([jpeg, jpeg]),
  ]);
  assert.deepEqual(outcomes.map((r) => r.status).sort(), [200, 429]);
  assert.equal(calls, 4);
  console.log(
    "Passed tile validation, OpenAI detection, box filtering and shared quota tests",
  );
} finally {
  await mf.dispose();
}
