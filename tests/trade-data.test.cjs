const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const ts = require("typescript");

// Load the actual data modules without adding another test runner dependency.
require.extensions[".ts"] = (module, filename) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
    fileName: filename,
  });
  module._compile(outputText, filename);
};

const { packagedGoods } = require("../app/data/packagedGoods.ts");
const { catalogTraders, createCatalogTrades } = require("../app/data/traderCatalog.ts");
const { locations, regionLabels, factionMap } = require("../app/locations.ts");
const { locationNodeEdges } = require("../app/data/locationNodeEdge.ts");
const { loadTradesFromStorage } = require("../app/data/tradeStorage.ts");
const storage = (records = {}) => ({ getItem: (key) => records[key] ?? null });
const ugmon = locations.find((location) => location.id === "2");
const coordinates = require("../app/data/traderCoordinates.json");

test("world coordinate references preserve source axes and raster alignment", () => {
  const {
    mapToWorldPosition,
    worldToMapPosition,
    getTraderWorldPosition,
  } = require("../app/data/traderPositions.ts");
  for (const pixel of [
    [0, 0],
    [2500, 2168],
    [795, 1745],
  ]) {
    assert.deepEqual(worldToMapPosition(mapToWorldPosition(pixel)), pixel);
  }
  for (const [id, source] of Object.entries(coordinates.traders)) {
    assert.deepEqual(getTraderWorldPosition(id), source.worldPosition);
    const world = mapToWorldPosition(worldToMapPosition(source.worldPosition));
    assert.ok(Math.abs(world[0] - source.worldPosition[0]) < 3);
    assert.ok(Math.abs(world[1] - source.worldPosition[1]) < 3);
  }
  const origin = worldToMapPosition([0, 0]);
  assert.ok(worldToMapPosition([100, 0])[0] > origin[0]);
  assert.ok(worldToMapPosition([0, 100])[1] < origin[1]);
  assert.equal(getTraderWorldPosition("missing"), null);
});

test("every catalog trader has a visible position on the image map", () => {
  const goods = new Map(packagedGoods.map((good) => [good.value, good.name]));
  const nodeIds = new Set();
  for (const location of locations.filter((location) => location.catalog)) {
    const source = coordinates.traders[location.catalog.sourceId];
    assert.ok(source, `${location.id} has no source coordinates`);
    assert.ok(!nodeIds.has(source.nodeId), `${location.id} reuses another trader's coordinates`);
    nodeIds.add(source.nodeId);
    assert.deepEqual(
      [...source.inventoryGoods].sort(),
      location.catalog.inventory.map((entry) => goods.get(entry.good)).sort(),
      `${location.id} does not match its source map inventory`,
    );
    assert.ok(location.position, `${location.id} is missing a map marker`);
    const [x, y] = location.position;
    assert.ok(
      Number.isFinite(x) && x >= 0 && x <= 2500,
      `${location.id} is off the map horizontally`,
    );
    assert.ok(
      Number.isFinite(y) && y >= 0 && y <= 2168,
      `${location.id} is off the map vertically`,
    );
  }
  // Known settlements also catch swapped axes or an inverted north/south direction.
  assert.ok(Math.abs(ugmon.position[0] - 795) < 15 && Math.abs(ugmon.position[1] - 1745) < 15);
  const esford = locations.find((location) => location.id === "15");
  assert.ok(Math.abs(esford.position[0] - 1810) < 15 && Math.abs(esford.position[1] - 467) < 15);
});

test("catalog references, source identities and mapped roads are consistent", () => {
  const goods = new Set(packagedGoods.map((good) => good.value));
  assert.equal(goods.size, packagedGoods.length);
  assert.equal(
    new Set(catalogTraders.map((trader) => trader.sourceId)).size,
    catalogTraders.length,
  );
  assert.equal(new Set(locations.map((location) => location.id)).size, locations.length);
  for (const good of packagedGoods) {
    assert.ok(Number.isInteger(good.stackSize) && good.stackSize > 0);
    assert.match(good.sourceUrl, /^https:\/\/crimsondesert\.gaming\.tools\/items\//);
  }
  for (const trader of catalogTraders) {
    assert.equal(
      locations.filter((location) => location.catalog?.sourceId === trader.sourceId).length,
      1,
    );
    assert.ok(trader.inventory.length > 0);
    assert.ok(trader.region in regionLabels && trader.faction in factionMap);
    for (const entry of trader.inventory) {
      assert.ok(goods.has(entry.good));
      assert.ok(Number.isFinite(entry.price) && entry.price > 0);
      assert.ok(
        entry.quantity === null || (Number.isInteger(entry.quantity) && entry.quantity > 0),
      );
    }
  }
  for (const id of locationNodeEdges.flat())
    assert.ok(locations.find((location) => location.id === id)?.position);
});

test("new traders use reported camp-fund prices and stock without inventing buy quotes", () => {
  const trades = loadTradesFromStorage(locations, storage());
  assert.deepEqual(trades["2"].buying, []);
  assert.ok(
    trades["2"].selling.some(
      (order) => order.good === "pepper" && order.price === 216 && order.quantity === 100,
    ),
  );
  assert.ok(!trades["2"].selling.some((order) => order.good === "wool"));
  assert.equal(locations.find((location) => location.id === "7").character, "Zargon");
  assert.equal(locations.find((location) => location.id === "12").character, "Herbert");
  assert.equal(locations.find((location) => location.id === "8").region, "demeniss");
});

test("saved versioned quotes and intentionally cleared orders survive the catalog refresh", () => {
  const saved = { buying: [{ id: "my-quote", good: "pepper", price: 999 }], selling: [] };
  const cleared = { buying: [], selling: [] };
  const records = {
    "trades:2": JSON.stringify({ version: 1, data: saved }),
    "trades:7": JSON.stringify({ version: 1, data: cleared }),
  };
  const loaded = loadTradesFromStorage(locations, storage(records));
  assert.deepEqual(loaded["2"], saved);
  assert.deepEqual(loaded["7"], cleared);
  assert.ok(loaded["12"].selling.length > 0);
  assert.equal(records["trades:2"], JSON.stringify({ version: 1, data: saved }));
});

test("legacy unversioned orders load and malformed storage does not crash", () => {
  const saved = {
    buying: [],
    selling: [{ id: "legacy", good: "clothArmor", price: 23, quantity: 7 }],
  };
  const loaded = loadTradesFromStorage(
    locations,
    storage({ "trades:2": JSON.stringify(saved), "trades:7": "{broken" }),
  );
  assert.deepEqual(loaded["2"], saved);
  assert.deepEqual(loaded["7"], { buying: [], selling: [] });
});

test("catalog defaults are independent from edits and respect commodity and rare-cargo stack sizes", () => {
  const first = createCatalogTrades(ugmon.catalog);
  first.selling[0].price = 999;
  assert.notEqual(createCatalogTrades(ugmon.catalog).selling[0].price, 999);
  assert.equal(packagedGoods.find((good) => good.value === "pepper").stackSize, 100);
  assert.equal(packagedGoods.find((good) => good.value === "clothArmor").stackSize, 100);
  assert.equal(packagedGoods.find((good) => good.value === "white-deer-hide").stackSize, 10);
  for (const key of [
    "arms",
    "provisions",
    "stone",
    "timber",
    "pepper",
    "fish",
    "ginseng",
    "chainmail",
    "clothArmor",
    "paintings",
    "lacquer",
    "sword",
    "armor",
  ]) {
    assert.ok(
      packagedGoods.some((good) => good.value === key),
      `Legacy key ${key} must survive`,
    );
  }
});
