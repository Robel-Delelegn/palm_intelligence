import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(
  new URL("../features/investigations/sent-evidence.ts", import.meta.url),
  "utf8",
);
const output = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const { sentEvidence } = await import(
  `data:text/javascript;base64,${Buffer.from(output).toString("base64")}`
);

// Records shaped like GET …/cases/{id} (`evidence`) and GET …/submissions.
const CASE = "c0000000-0000-4000-8000-000000000001";
const REQUEST = "r0000000-0000-4000-8000-000000000001";
const PHOTO = "s0000000-0000-4000-8000-000000000001";
const media = {
  media_id: "m0000000-0000-4000-8000-000000000001",
  farm_id: "f0000000-0000-4000-8000-000000000001",
  palm_id: "p0000000-0000-4000-8000-000000000001",
  case_id: CASE,
  request_id: REQUEST,
  content_type: "image/jpeg",
  size_bytes: 2048,
  width: 640,
  height: 480,
  sha256: "a".repeat(64),
  uploaded_at: "2026-12-08T08:00:00Z",
};
const submission = (overrides = {}) => ({
  submission_id: PHOTO,
  request_id: REQUEST,
  kind: "photo",
  media_id: media.media_id,
  note: "Lower fronds are yellow.",
  captured_at: "2026-12-08T07:30:00Z",
  farm_id: media.farm_id,
  palm_id: media.palm_id,
  case_id: CASE,
  media,
  status: "pending_delivery",
  submitted_at: "2026-12-08T08:01:00Z",
  delivered_at: null,
  delivery_attempts: 1,
  last_delivery_error: "CaseBusy",
  rejection_reason: null,
  ...overrides,
});
const accepted = (overrides = {}) => ({
  submission_id: PHOTO,
  request_id: REQUEST,
  kind: "photo",
  note: "Lower fronds are yellow.",
  media_reference: `media:${media.media_id}`,
  captured_at: "2026-12-08T07:30:00Z",
  case_id: CASE,
  submitted_at: "2026-12-08T08:05:00Z",
  ...overrides,
});

test("a photo whose delivery failed stays visible, then appears once when delivered", () => {
  // Saved by Module 6, delivery failed before the case accepted it.
  const pending = sentEvidence([], [submission()]);
  assert.equal(pending.length, 1);
  assert.equal(pending[0].status, "sending");
  assert.equal(pending[0].media.media_id, media.media_id);
  assert.equal(pending[0].rejectionReason, null);

  // A retry delivers it: both sources now describe the same submission.
  const delivered = sentEvidence(
    [accepted()],
    [submission({ status: "delivered", delivered_at: "2026-12-08T08:05:00Z" })],
  );
  assert.equal(delivered.length, 1);
  assert.equal(delivered[0].status, "received");
  assert.equal(
    delivered[0].media.media_id,
    media.media_id,
    "the photo is kept",
  );
  assert.equal(delivered[0].submittedAt, "2026-12-08T08:01:00Z");
});

test("evidence the case accepted counts as received before delivery is marked done", () => {
  // Accepted by the case, but saving the investigation result failed afterwards.
  const items = sentEvidence([accepted()], [submission()]);
  assert.equal(items.length, 1);
  assert.equal(items[0].status, "received");
});

test("rejected submissions stay visible with their reason", () => {
  const [item] = sentEvidence(
    [],
    [
      submission({
        status: "rejected",
        rejection_reason: "This evidence request is no longer open.",
      }),
    ],
  );
  assert.equal(item.status, "rejected");
  assert.equal(
    item.rejectionReason,
    "This evidence request is no longer open.",
  );
  assert.equal(item.media.media_id, media.media_id);

  const [unexplained] = sentEvidence(
    [],
    [submission({ status: "rejected", rejection_reason: null })],
  );
  assert.equal(unexplained.status, "rejected");
  assert.ok(unexplained.rejectionReason, "a fallback reason is shown");
});

test("evidence recorded directly on the case stays visible, newest first", () => {
  const direct = accepted({
    submission_id: "s0000000-0000-4000-8000-000000000002",
    kind: "observation",
    media_reference: null,
    note: "Recorded by the extension officer.",
    captured_at: null,
    submitted_at: "2026-12-08T09:00:00Z",
  });
  const items = sentEvidence([direct], [submission()]);
  assert.deepEqual(
    items.map((item) => [item.kind, item.status]),
    [
      ["observation", "received"],
      ["photo", "sending"],
    ],
  );
  assert.equal(items[0].media, null);
  assert.equal(items[0].capturedAt, null);
});

test("when saved submissions can't be read, accepted evidence still shows", () => {
  const items = sentEvidence([accepted()], []);
  assert.equal(items.length, 1);
  assert.equal(items[0].status, "received");
  assert.equal(items[0].media, null);
});
