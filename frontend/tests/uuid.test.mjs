import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { webcrypto } from "node:crypto";
import ts from "typescript";

const source = fs.readFileSync(
  new URL("../lib/uuid.ts", import.meta.url),
  "utf8",
);
const output = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
function inBrowser(crypto) {
  const context = { exports: {}, crypto };
  vm.runInNewContext(output, context);
  return context.exports.createId;
}

test("HTTP browser without randomUUID can generate valid distinct record IDs", () => {
  const createId = inBrowser({
    getRandomValues: webcrypto.getRandomValues.bind(webcrypto),
  });
  const ids = new Set();
  for (let i = 0; i < 1000; i++) {
    const id = createId();
    assert.match(
      id,
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    ids.add(id);
  }
  assert.equal(ids.size, 1000);
});

test("HTTPS browser uses native UUID generation with its receiver", () => {
  assert.match(inBrowser(webcrypto)(), /^[0-9a-f-]{36}$/);
});

test("missing browser crypto produces a useful error, not weak IDs", () => {
  assert.throws(inBrowser(undefined), /Please update your browser/);
});
