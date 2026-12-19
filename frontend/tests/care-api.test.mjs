import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import test from "node:test";

// Deliberately require an isolated seed directory: these tests submit evidence and resolve cases.
if (!process.env.PALM_CARE_FIXTURE)
  throw new Error(
    "Set PALM_CARE_FIXTURE to the fixture.json from tests/seed-care.py. Never run against your farm database.",
  );
const fixture = JSON.parse(
  await readFile(process.env.PALM_CARE_FIXTURE, "utf8"),
);
const base = process.env.PALM_TEST_URL || "http://127.0.0.1:3001";
const farm = fixture.farm_id;
const root = `${base}/api/care/${farm}`;
const foreign = "00000000-0000-4000-8000-000000000001";
const photo = await readFile(
  new URL("evidence.jpg", `file://${process.env.PALM_CARE_FIXTURE}`),
);
const post = (path, body = {}, origin = new URL(base).origin) =>
  fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify(body),
  });
const get = async (path) => {
  const response = await fetch(path);
  assert.equal(response.status, 200);
  return response.json();
};

test("care proxy restricts routes, methods, JSON, cross-origin writes and farm ownership", async () => {
  const id = fixture.cases[0].case_id;
  for (const path of [
    "invalid/cases",
    `${farm}/private`,
    `${farm}/cases/${id}/evidence`,
    `${farm}/media/nope`,
  ])
    assert.equal((await fetch(`${base}/api/care/${path}`)).status, 404);
  assert.equal(
    (await post(`${root}/cases/${id}/resolve`, {}, "https://other.example"))
      .status,
    403,
  );
  assert.equal((await post(`${root}/cases/sync`, {}, "null")).status, 403);
  assert.equal(
    (await fetch(`${root}/cases/sync`, { method: "POST" })).status,
    415,
  );
  assert.equal(
    (
      await fetch(`${root}/cases/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{",
      })
    ).status,
    400,
  );
  assert.equal(
    (await fetch(`${base}/api/care/${foreign}/cases/${id}`)).status,
    404,
  );
  assert.equal(
    (
      await post(`${base}/api/care/${foreign}/cases/${id}/resolve`, {
        expected_revision: 1,
      })
    ).status,
    404,
  );
  assert.equal(
    (await fetch(`${root}/cases/${id}`, { method: "DELETE" })).status,
    405,
  );
});

test("photo upload → safe retry → finding → persisted conversation → resolution", async () => {
  const id = fixture.cases[0].case_id;
  const casePath = `${root}/cases/${id}`;
  const before = await get(casePath);
  const request = before.requests.find((item) => item.status === "open");
  assert.ok(request, "Use freshly seeded cases for this test");
  const upload = (data, type = "image/jpeg") =>
    fetch(`${casePath}/requests/${request.request_id}/photos`, {
      method: "POST",
      headers: { "Content-Type": type },
      body: data,
    });
  assert.equal((await upload(photo, "image/gif")).status, 415);
  assert.equal((await upload(Buffer.from("not an image"))).status, 422);
  assert.equal((await upload(Buffer.alloc(15 * 1024 * 1024 + 1))).status, 413);
  const response = await upload(photo);
  assert.ok([200, 201].includes(response.status));
  const media = await response.json();
  const duplicate = await upload(photo);
  assert.equal(duplicate.status, 200);
  assert.equal((await duplicate.json()).media_id, media.media_id);
  const bytes = await fetch(`${root}/media/${media.media_id}`);
  assert.equal(bytes.headers.get("content-type"), "image/jpeg");
  assert.equal(bytes.headers.get("x-content-type-options"), "nosniff");
  assert.deepEqual(Buffer.from(await bytes.arrayBuffer()), photo);
  assert.equal(
    (await fetch(`${base}/api/care/${foreign}/media/${media.media_id}`)).status,
    404,
  );
  const submission = {
    submission_id: randomUUID(),
    request_id: request.request_id,
    kind: "photo",
    media_id: media.media_id,
    note: "Integration test observation",
  };
  const saved = await post(`${casePath}/submissions`, submission);
  assert.equal(saved.status, 200);
  assert.equal((await saved.json()).status, "delivered");
  assert.equal((await post(`${casePath}/submissions`, submission)).status, 200);
  assert.equal(
    (await post(`${casePath}/submissions`, { ...submission, note: "changed" }))
      .status,
    409,
  );
  assert.equal((await get(`${casePath}/submissions`)).length, 1);
  const current = await get(casePath);
  assert.equal(current.state, "recommendation_ready");
  assert.equal(current.findings.at(-1).confirmed, false);
  const message = {
    message_id: randomUUID(),
    body: "I checked the irrigation today.",
  };
  assert.equal((await post(`${casePath}/messages`, message)).status, 200);
  assert.equal((await post(`${casePath}/messages`, message)).status, 200);
  assert.equal(
    (await post(`${casePath}/messages`, { ...message, body: "changed" }))
      .status,
    409,
  );
  const messages = await get(`${casePath}/messages?limit=1&after=0`);
  assert.equal(messages.length, 1);
  assert.equal(messages[0].sender_role, "farmer");
  assert.equal(
    (await get(`${casePath}/messages?after=${messages[0].sequence}`)).length,
    0,
  );
  assert.equal(
    (await post(`${casePath}/resolve`, { expected_revision: before.revision }))
      .status,
    409,
  );
  assert.equal(
    (
      await post(`${casePath}/resolve`, {
        expected_revision: current.revision,
        note: "Field visit completed.",
      })
    ).status,
    200,
  );
  assert.equal((await get(casePath)).state, "resolved");
  assert.equal((await post(`${casePath}/requests`)).status, 422);
  assert.equal(
    (
      await post(`${casePath}/messages`, {
        message_id: randomUUID(),
        body: "closed",
      })
    ).status,
    422,
  );
});

test("saved flags sync idempotently and notifications retain their read state", async () => {
  const before = await get(`${root}/cases`);
  assert.equal((await post(`${root}/cases/sync`)).status, 200);
  assert.equal((await get(`${root}/cases`)).length, before.length);
  const notes = await get(`${root}/notifications?unread_only=true&limit=200`);
  assert.ok(notes.items.length > 0);
  const note = notes.items[0];
  const first = await (
    await post(`${root}/notifications/${note.notification_id}/read`)
  ).json();
  const again = await (
    await post(`${root}/notifications/${note.notification_id}/read`)
  ).json();
  assert.ok(first.read_at);
  assert.equal(first.read_at, again.read_at);
  const after = await get(`${root}/notifications?unread_only=true&limit=200`);
  assert.equal(
    after.items.some((item) => item.notification_id === note.notification_id),
    false,
  );
  assert.equal(after.unread_count, notes.unread_count - 1);
});

test("farmer can attach a photo after a finding without duplicating requests", async () => {
  const id = fixture.cases[1].case_id;
  const path = `${root}/cases/${id}`;
  const open = (record) => record.requests.filter((r) => r.status === "open");
  const submitPhoto = async (request) => {
    const uploaded = await fetch(
      `${path}/requests/${request.request_id}/photos`,
      {
        method: "POST",
        headers: { "Content-Type": "image/jpeg" },
        body: photo,
      },
    );
    assert.ok(uploaded.ok);
    const response = await post(`${path}/submissions`, {
      submission_id: randomUUID(),
      request_id: request.request_id,
      kind: "photo",
      media_id: (await uploaded.json()).media_id,
      note: "Close-up of the crown",
    });
    assert.equal(response.status, 200);
  };
  await submitPhoto(open(await get(path))[0]);
  const finding = await get(path);
  assert.equal(open(finding).length, 0);
  assert.equal(
    (await post(`${base}/api/care/${foreign}/cases/${id}/requests`)).status,
    404,
  );
  for (let i = 0; i < 2; i++)
    assert.equal((await post(`${path}/requests`)).status, 200);
  const updated = await get(path);
  assert.equal(updated.revision, finding.revision + 1);
  assert.equal(open(updated).length, 1);
  await submitPhoto(open(updated)[0]);
  assert.equal((await get(`${path}/submissions`)).length, 2);
});
