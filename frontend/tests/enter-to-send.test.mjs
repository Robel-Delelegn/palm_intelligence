import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
const source = fs.readFileSync(
  new URL("../components/input/enter-to-send.ts", import.meta.url),
  "utf8",
);
const output = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext },
}).outputText;
const { enterToSend } = await import(
  `data:text/javascript;base64,${Buffer.from(output).toString("base64")}`
);
function press(overrides = {}, enabled = true) {
  let sent = 0,
    prevented = 0;
  enterToSend(
    {
      key: "Enter",
      nativeEvent: {},
      currentTarget: { form: { requestSubmit: () => sent++ } },
      preventDefault: () => prevented++,
      ...overrides,
    },
    enabled,
  );
  return { sent, prevented };
}
test("Enter submits through the form; empty or busy composers cannot submit", () => {
  assert.deepEqual(press(), { sent: 1, prevented: 1 });
  assert.deepEqual(press({}, false), { sent: 0, prevented: 1 });
});
test("Shift+Enter and IME confirmation preserve normal text input", () => {
  for (const event of [
    { shiftKey: true },
    { nativeEvent: { isComposing: true } },
    { keyCode: 229 },
    { key: "a" },
  ])
    assert.deepEqual(press(event), { sent: 0, prevented: 0 });
});
test("held Enter and modifier shortcuts do not submit", () => {
  for (const event of [
    { repeat: true },
    { ctrlKey: true },
    { altKey: true },
    { metaKey: true },
  ])
    assert.equal(press(event).sent, 0);
});
