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
    ROBOFLOW_API_KEY: "mock",
    DETECTOR_MODEL: "test",
    ROBOFLOW_MODEL: "test/1",
  },
  outboundService: async (req) => {
    calls++;
    if (req.url === "https://serverless.roboflow.com/test/1") {
      assert.equal(await req.text(), jpeg);
      return Response.json({
        predictions: [
          { ...box, confidence: 0.9 },
          { ...box, confidence: 0.1 },
        ],
      });
    }
    assert.equal(req.url, "https://api.openai.com/v1/responses");
    const input = await req.json();
    assert.equal(input.store, false);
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
function request(tiles, provider = "openai") {
  const body = tiles && JSON.stringify({ tiles });
  return mf.dispatchFetch(
    "https://example.com/api/farms/palm-suggestions?provider=" + provider,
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
  assert.ok(options.openai_configured && options.roboflow_configured);
  for (const tiles of [[], ["bogus"], Array(5).fill(jpeg)])
    assert.equal((await request(tiles)).status, 422);
  assert.equal((await request([jpeg], "unknown")).status, 422);
  assert.equal(calls, 0);
  assert.deepEqual((await (await request([jpeg])).json()).boxes, [
    [{ ...box, confidence: null }],
  ]);
  assert.deepEqual((await (await request([jpeg], "roboflow")).json()).boxes, [
    [{ ...box, confidence: 0.9 }],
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
    "Passed tile validation, provider switching, box filtering and shared quota tests",
  );
} finally {
  await mf.dispose();
}
