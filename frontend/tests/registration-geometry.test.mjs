import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";
import area from "@turf/area";

const source = await readFile(
  new URL("../lib/maps/registration-geometry.ts", import.meta.url),
  "utf8",
);
const output = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const {
  visibleSuggestionIds,
  parseCoordinates,
  squareBoundary,
  distanceMeters,
  insideBoundary,
} = await import(
  `data:text/javascript;base64,${Buffer.from(output).toString("base64")}`
);

test("the supplied DMS location and decimal input map to longitude, latitude without swapping axes", () => {
  const expected = [54 + 6 / 60 + 28.2 / 3600, 23 + 4 / 60 + 41.8 / 3600];
  assert.deepEqual(parseCoordinates("23°04'41.8\"N 54°06'28.2\"E"), expected);
  assert.deepEqual(parseCoordinates("23°04′41.8″N, 54°06′28.2″E"), expected);
  assert.deepEqual(
    parseCoordinates("23.078278, 54.107833"),
    [54.107833, 23.078278],
  );
  assert.deepEqual(parseCoordinates("23.5S 54.25W"), [-54.25, -23.5]);
  for (const invalid of [
    "",
    "23,",
    "23 54 55",
    "23°60′N 54°00′E",
    "23N 54N",
    "85,54",
    "23,181",
    "23foo,54",
    "23.3.3N 54E",
  ])
    assert.throws(() => parseCoordinates(invalid), undefined, invalid);
});

test("one square kilometre has 1,000 metre sides and stays centered at the chosen farm", () => {
  const center = [54.10783333333333, 23.078277777777778];
  const boundary = squareBoundary(center, 1);
  const ring = boundary.coordinates[0];
  assert.ok(Math.abs(area(boundary) - 1_000_000) < 1);
  assert.ok(Math.abs(distanceMeters(ring[0], ring[1]) - 1000) < 0.1);
  assert.ok(Math.abs(distanceMeters(ring[1], ring[2]) - 1000) < 0.1);
  assert.deepEqual(ring[0], ring[4]);
  assert.ok(insideBoundary(center, boundary));
  assert.equal(insideBoundary([center[0] + 0.02, center[1]], boundary), false);
  assert.ok(Math.abs((ring[0][0] + ring[2][0]) / 2 - center[0]) < 1e-10);
  assert.ok(Math.abs((ring[0][1] + ring[2][1]) / 2 - center[1]) < 1e-10);
  for (const invalid of [0, -1, 5, NaN])
    assert.throws(() => squareBoundary(center, invalid));
  assert.throws(() => squareBoundary([180, 23], 1));
});

test("crown distance is measured in metres and holes are excluded from a farm", () => {
  const center = [54, 23];
  assert.equal(distanceMeters(center, center), 0);
  assert.ok(Math.abs(distanceMeters(center, [54, 23.000045]) - 5) < 0.01);
  const outer = squareBoundary(center, 1);
  const inner = squareBoundary(center, 0.05);
  outer.coordinates.push(inner.coordinates[0]);
  assert.equal(insideBoundary(center, outer), false);
  assert.equal(insideBoundary([54, 23.003], outer), true);
});

test("bulk review includes only rendered palm centers inside the viewport", () => {
  const suggestions = [
    { suggestion_id: "in", longitude: 10, latitude: 10 },
    { suggestion_id: "hidden", longitude: 30, latitude: 40 },
    { suggestion_id: "edge", longitude: -1, latitude: 50 },
    { suggestion_id: "off", longitude: 30, latitude: 100 },
  ];
  const project = ([x, y]) => ({ x, y });
  assert.deepEqual(
    [
      ...visibleSuggestionIds(
        ["in", "in", "edge", "off", "stale"],
        suggestions,
        project,
        100,
        100,
      ),
    ],
    ["in"],
  );
  assert.equal(
    visibleSuggestionIds([], suggestions, project, 100, 100).size,
    0,
  );
});

const scanSource = await readFile(
  new URL("../lib/maps/map-scan.ts", import.meta.url),
  "utf8",
);
const { scanPlan, visibleWindow } = await import(
  "data:text/javascript;base64," +
    Buffer.from(
      ts.transpileModule(scanSource, {
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
        },
      }).outputText,
    ).toString("base64")
);
test("map scans clip the visible region to the farm and retain holes", () => {
  const farm = squareBoundary([54.1078333, 23.0782778], 1);
  const [sw, se, ne, nw] = farm.coordinates[0];
  const plan = scanPlan(farm, [nw, ne, se, sw]);
  assert.ok(plan.tiles.length > 0 && plan.tiles.length <= 64);
  assert.ok(plan.width <= 1184 && plan.height <= 1184);
  assert.ok(plan.tiles.every((t) => t.url.includes("MapServer/tile/")));
  const center = [54.1078333, 23.0782778];
  const quarter = scanPlan(
    {
      ...farm,
      coordinates: [
        farm.coordinates[0],
        squareBoundary(center, 0.05).coordinates[0],
      ],
    },
    [
      [center[0], ne[1] + 1],
      [ne[0] + 1, ne[1] + 1],
      [ne[0] + 1, center[1]],
      center,
    ],
  );
  assert.ok(
    Math.abs(quarter.west - (plan.west + (plan.width * plan.sx) / 2)) < 0.01,
  );
  assert.equal(quarter.north, plan.north);
  assert.ok(
    Math.abs(
      quarter.west +
        quarter.width * quarter.sx -
        (plan.west + plan.sx * plan.width),
    ) < 0.01,
  );
  assert.equal(quarter.farm.length, 2);
  assert.ok(quarter.tiles.every((t) => t.url.includes("/tile/18/")));
  assert.ok(quarter.width * quarter.sx < plan.width * plan.sx);
  assert.throws(
    () =>
      scanPlan(farm, [
        [50, 23],
        [51, 23],
        [51, 22],
        [50, 22],
      ]),
    /Move the map/,
  );
});
test("map capture uses the four screen corners, including a rotated viewport", () => {
  const visible = visibleWindow({
    getCanvas: () => ({ clientWidth: 4, clientHeight: 3 }),
    unproject: ([x, y]) => ({
      lng: 54 + 0.001 * (x - y),
      lat: 23 - 0.001 * (x + y),
    }),
  });
  assert.deepEqual(visible, [
    [54, 23],
    [54.004, 22.996],
    [54.001, 22.993],
    [53.997, 22.997],
  ]);
});
