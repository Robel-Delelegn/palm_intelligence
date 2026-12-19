import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("../", import.meta.url));
const nativeRequire = createRequire(import.meta.url);
function load(relative, fetch = globalThis.fetch) {
  const filename = path.resolve(root, relative);
  const exports = {};
  const output = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  vm.runInNewContext(
    output,
    {
      exports,
      process,
      console,
      URL,
      Response,
      TextEncoder,
      TextDecoder,
      Uint8Array,
      AbortSignal,
      fetch,
      require(specifier) {
        if (specifier.startsWith("@/"))
          return load(`${specifier.slice(2)}.ts`, fetch);
        if (specifier.startsWith("."))
          return load(
            path.resolve(path.dirname(filename), `${specifier}.ts`),
            fetch,
          );
        return nativeRequire(specifier);
      },
    },
    { filename },
  );
  return exports;
}

const { resolveLanguage } = load("lib/i18n/languages.ts");
const { translateRecord, translate } = load("lib/i18n/translate.ts");

test("new visitors use English and explicit Arabic preferences are preserved", () => {
  for (const value of [undefined, null, "", "fr", "AR"])
    assert.equal(resolveLanguage(value), "en");
  assert.equal(resolveLanguage("en"), "en");
  assert.equal(resolveLanguage("ar"), "ar");
});

test("notification translations preserve palm IDs and unread counts", () => {
  assert.equal(
    translateRecord("ar", "Evidence needed for palm P005"),
    "مطلوب دليل للنخلة P005",
  );
  assert.equal(
    translateRecord("ar", "Next step for a palm"),
    "الخطوة التالية لإحدى النخيل",
  );
  assert.equal(
    translate("ar", "Notifications, {count} unread", { count: 12 }),
    "الإشعارات، 12 غير مقروءة",
  );
  assert.equal(
    translateRecord("en", "Evidence needed for palm P005"),
    "Evidence needed for palm P005",
  );
  assert.equal(
    translateRecord("ar", "I checked P005 yesterday."),
    "I checked P005 yesterday.",
  );
});

for (const [route, segments] of [
  [
    "app/api/care/[...path]/route.ts",
    ["00000000-0000-4000-8000-000000000001", "cases", "sync"],
  ],
  [
    "app/api/farms/[[...path]]/route.ts",
    ["00000000-0000-4000-8000-000000000001", "screening"],
  ],
]) {
  test(`${route} forwards the display language to the investigator`, async () => {
    const { NextRequest } = nativeRequire("next/server");
    for (const [cookie, expected] of [
      [null, "en"],
      ["ar", "ar"],
      ["en", "en"],
      ["invalid", "en"],
    ]) {
      const calls = [];
      const { POST } = load(route, async (url, options) => {
        calls.push(options);
        return Response.json({});
      });
      const headers = { "content-type": "application/json" };
      if (cookie) headers.cookie = `palm-language=${cookie}`;
      const result = await POST(
        new NextRequest("http://localhost/api/test", {
          method: "POST",
          headers,
          body: "{}",
        }),
        { params: Promise.resolve({ path: segments }) },
      );
      assert.equal(result.status, 200);
      assert.equal(calls.length, 1);
      assert.equal(
        new Headers(calls[0].headers).get("X-Palm-Language"),
        expected,
      );
    }
  });
}

test("Arabic covers the demo case instructions, history, alerts and screening records", () => {
  const sample = JSON.parse(
    fs.readFileSync(path.join(root, "../cloudflare/src/sample.json"), "utf8"),
  );
  function check(text) {
    assert.match(translateRecord("ar", text), /[\u0621-\u064a]/u, text);
    assert.equal(translateRecord("en", text), text);
  }
  assert.ok(Object.keys(sample.details).length > 0);
  for (const { record } of Object.values(sample.details)) {
    for (const request of record.requests) {
      check(request.instructions);
      check(request.reason);
    }
    for (const event of record.history) {
      check(event.kind.replaceAll("_", " "));
      check(event.summary);
    }
    for (const flag of record.flags) {
      check(flag.status.replaceAll("_", " "));
      check(flag.context.source_kind.replaceAll("_", " "));
    }
  }
  for (const item of sample.notifications.items) {
    check(item.title);
    check(item.body);
  }
  check(sample.screening.profile.name);
  check(sample.screening.profile.description);
  for (const palm of sample.screening.palms) {
    check(palm.summary);
    check(palm.next_action);
  }
  for (const palm of sample.analysis.palms) {
    for (const warning of palm.observation.quality.warnings) check(warning);
  }
});

test("Arabic UI translations retain interpolation fields and measurement values", () => {
  for (const entries of [
    load("lib/i18n/arabic.ts").arabic,
    load("lib/i18n/arabic-records.ts").arabicRecords,
  ]) {
    const fields = (text) => (text.match(/\{\w+\}/g) || []).sort();
    for (const [en, ar] of Object.entries(entries))
      assert.deepEqual(fields(ar), fields(en), en);
  }
  assert.match(
    translateRecord(
      "ar",
      "NDVI -0.713 < -0.550 — high priority rule triggered.",
    ),
    /NDVI -0\.713 < -0\.550/,
  );
  assert.equal(
    translate("ar", "{radius} m crown radius", { radius: "2.9" }),
    "نصف قطر التاج 2.9 م",
  );
});
