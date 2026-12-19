import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import ts from "typescript";

const { outputText } = ts.transpileModule(
  await readFile(new URL("../lib/api/client.ts", import.meta.url), "utf8"),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  },
);
const palm = { palm_id: "a", longitude: 54, latitude: 23, crown_radius_m: 3 };
const record = {
  palm_id: "a",
  observation: {
    geometry: { longitude: 54, latitude: 23, radius_m: 3 },
    quality: { status: "usable" },
  },
  calculation: {
    indices: ["ndvi", "ndre", "gndvi", "savi"].map((name) => ({
      name,
      statistics: { median: 0 },
    })),
  },
};
const measured = { acquisition: { source_kind: "rgb_proxy" }, palms: [record] };
function setup(saved, fail = false) {
  const calls = [];
  const exports = {};
  vm.runInNewContext(outputText, {
    exports,
    fetch: async (url, options) => {
      const method = options.method || "GET";
      calls.push([
        method,
        url.split("/").at(-1),
        options.body && JSON.parse(options.body),
      ]);
      if (method === "GET") return Response.json(saved);
      if (url.endsWith("/analysis"))
        return fail
          ? Response.json(
              { detail: "Map pixels unavailable." },
              { status: 422 },
            )
          : Response.json(measured);
      return Response.json({ run_id: "screened" });
    },
  });
  return { run: exports.screenFarm, calls };
}

test("new and edited crowns get RGB measurements before screening", async () => {
  for (const saved of [
    { palms: [] },
    { ...measured, palms: [{ ...record, palm_id: "previous" }] },
    { ...measured, palms: [{ ...record, stale: true }] },
    {
      ...measured,
      palms: [
        {
          ...record,
          observation: {
            ...record.observation,
            geometry: { ...record.observation.geometry, radius_m: 1 },
          },
        },
      ],
    },
    { ...measured, palms: [{ ...record, calculation: { indices: [] } }] },
  ]) {
    const { run, calls } = setup(saved);
    await run("farm", [palm], {
      source_kind: "multispectral",
      profile_id: "other",
      version: 1,
    });
    assert.deepEqual(calls, [
      ["GET", "analysis", undefined],
      ["POST", "analysis", { source: "rgb_preview" }],
      ["POST", "screening", {}],
    ]);
  }
});

test("current RGB and existing multispectral readings retain their own profile", async () => {
  for (const source_kind of ["rgb_proxy", "multispectral"]) {
    const { run, calls } = setup({ ...measured, acquisition: { source_kind } });
    const profile = { source_kind, profile_id: "custom", version: 2 };
    await run("farm", [palm], profile);
    assert.deepEqual(calls, [
      ["GET", "analysis", undefined],
      ["POST", "screening", { profile_id: "custom", profile_version: 2 }],
    ]);
  }
  const { run, calls } = setup({
    acquisition: { source_kind: "multispectral" },
    palms: [],
  });
  await run("farm", [palm]);
  assert.equal(calls.length, 2);
  assert.equal(calls[1][1], "screening");
});

test("a failed image request never posts an empty screening", async () => {
  const { run, calls } = setup({ palms: [] }, true);
  await assert.rejects(run("farm", [palm]), /Map pixels unavailable/);
  assert.equal(calls.length, 2);
});
