import { Miniflare, Response } from "miniflare";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const site = "https://example.com";
const limit = JSON.parse(readFileSync("wrangler.jsonc", "utf8")).vars
  .DAILY_LIMIT;
assert.equal(limit, "100");
let calls = 0;
const mf = new Miniflare({
  modules: true,
  scriptPath: "dist/index.js",
  compatibilityDate: "2026-04-01",
  durableObjects: { PALM: { className: "Palm", useSQLite: true } },
  bindings: {
    SITE: site,
    MODEL: "mock",
    DAILY_LIMIT: limit,
    OPENAI_API_KEY: "fake-for-local-tests",
  },
  outboundService: async (req) => {
    assert.equal(req.url, "https://api.openai.com/v1/responses");
    calls++;
    const decision = {
      observation: "Yellow fronds",
      possibleCause: "",
      uncertainty: "",
      reply: "When did this start?",
      ask: true,
    };
    return Response.json({
      output: [
        {
          type: "message",
          content: [{ type: "output_text", text: JSON.stringify(decision) }],
        },
      ],
    });
  },
});
const sample = JSON.parse(readFileSync("src/sample.json"));
const item = sample.cases[0];
const url =
  "https://worker.example.com/api/care/" +
  item.farm_id +
  "/cases/" +
  item.case_id;
const tab = crypto.randomUUID();
const initialBody = JSON.stringify({
  submission_id: crypto.randomUUID(),
  request_id: sample.details[item.case_id].record.requests[0].request_id,
  kind: "observation",
  note: "The crown is yellow.",
});
function send(session, body = initialBody, action = "submissions") {
  return mf.dispatchFetch(url + "/" + action, {
    headers: {
      Origin: site,
      Authorization: "Bearer " + session,
      "Content-Type": "application/json",
      "Content-Length": String(Buffer.byteLength(body)),
    },
    method: "POST",
    body,
  });
}
try {
  const pair = await Promise.all([send(tab), send(tab)]);
  assert.deepEqual(
    pair.map((r) => r.status),
    [200, 200],
  );
  assert.equal(calls, 1);
  const readCase = () =>
    mf
      .dispatchFetch(url, {
        headers: { Origin: site, Authorization: "Bearer " + tab },
      })
      .then((r) => r.json());
  let record = await readCase();
  assert.equal(record.requests.at(-1).instructions, "When did this start?");
  assert.equal(record.evidence.length, 1);
  // After three submissions automatic follow-ups stop, even if the reply asks
  // for more. A farmer must still be able to open and reuse the evidence form.
  for (let i = 2; i <= 3; i++) {
    const response = await send(
      tab,
      JSON.stringify({
        ...JSON.parse(initialBody),
        submission_id: crypto.randomUUID(),
        request_id: record.requests.at(-1).request_id,
      }),
    );
    assert.equal(response.status, 200);
    record = await readCase();
    assert.equal(record.evidence.length, i);
  }
  const open = (c) => c.requests.filter((r) => r.status === "open");
  assert.equal(open(record).length, 0);
  const request = () => send(tab, "{}", "requests").then((r) => r.json());
  const [first, retry] = await Promise.all([request(), request()]);
  assert.equal(open(first).length, 1);
  assert.deepEqual(open(first)[0].accepted_kinds, ["photo", "observation"]);
  assert.deepEqual(first, retry);
  assert.deepEqual(await readCase(), first);
  assert.equal(first.revision, record.revision + 1);
  assert.equal(first.state, record.state);
  assert.equal(calls, 3);
  // Fill all but the last slot, then race five independent visitors for it.
  for (let i = calls; i < Number(limit) - 1; i++) {
    const message = JSON.stringify({
      message_id: crypto.randomUUID(),
      body: "Are the lower leaves dry?",
    });
    const r = await mf.dispatchFetch(url + "/messages", {
      method: "POST",
      body: message,
      headers: {
        Origin: site,
        Authorization: "Bearer " + tab,
        "Content-Type": "application/json",
        "Content-Length": String(Buffer.byteLength(message)),
      },
    });
    assert.equal(r.status, 200);
    await r.text();
  }
  const many = await Promise.all(
    Array.from({ length: 5 }, () => send(crypto.randomUUID())),
  );
  assert.deepEqual(many.map((r) => r.status).sort(), [200, 429, 429, 429, 429]);
  assert.equal(calls, Number(limit));
  console.log(
    "Passed concurrent retry, follow-up and global quota tests with mocked AI",
  );
} finally {
  await mf.dispose();
}
