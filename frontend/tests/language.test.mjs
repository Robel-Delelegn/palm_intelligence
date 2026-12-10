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
