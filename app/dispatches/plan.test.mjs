import assert from "node:assert/strict";
import test from "node:test";
import missions from "./missions.json" with { type: "json" };
import { optimize, output, plan, resources } from "./plan.ts";

test("every mission and the combined plan can be funded from the quoted starting stock", () => {
  for (const selected of [...missions.map((m) => [m]), missions]) {
    const { steps, stock, points, hour } = plan(selected, missions);
    assert.deepEqual(
      steps.filter((s) => !s.support).map((s) => s.mission),
      selected,
    );
    const balance = stock.slice();
    const gained = resources.map(() => 0);
    let time = 0;
    for (const { mission, start, end } of steps) {
      assert.equal(start, time);
      time += mission.hours;
      assert.equal(end, time);
      resources.forEach((r, i) => {
        balance[i] -= mission.cost[i];
        assert.ok(balance[i] >= 0, mission.name + " needs more " + r);
        balance[i] += mission.reward[i];
        gained[i] += mission.reward[i];
      });
    }
    assert.equal(hour, time);
    assert.deepEqual(points.at(-1).gross, gained);
    assert.deepEqual(
      points.at(-1).net,
      balance.map((v, i) => v - stock[i]),
    );
    assert.ok(balance.every((v, i) => v >= stock[i]));
  }
});
test("a guard shift pays out on completion and spends food at departure", () => {
  const guard = missions.find((m) => m.name === "Food Storage Security");
  const { points } = plan([guard], missions);
  assert.deepEqual(points[0].net, [0, 0, 0, -210, 0]);
  assert.equal(points[1].hour, 17);
  assert.deepEqual(points[1].gross, [0, 0, 0, 0, 5100]);
});

test("maximizes output and breaks ties by shortest funded route", () => {
  const silk = optimize("Silk", 168, missions);
  assert.equal(silk.optimal, true);
  assert.equal(silk.units, 210);
  assert.equal(silk.hour, 165);
  assert.equal(optimize("Silk", 24, missions).steps.length, 0);
  assert.equal(optimize("Wine", 168, missions).units, 75);
});

test("all quantified goods can be repeated without drawing down stock", () => {
  const goods = new Set(missions.map((m) => output(m)?.good).filter(Boolean));
  for (const good of goods) {
    const { steps, hour, stock, units } = optimize(good, 168, missions);
    assert.ok(hour <= 168 && units > 0, good);
    let produced = 0;
    const balance = stock.slice();
    for (const { mission, support } of steps) {
      const item = output(mission);
      assert.equal(support, item?.good !== good);
      if (!support) produced += item.units;
      resources.forEach((r, i) => {
        balance[i] -= mission.cost[i];
        assert.ok(balance[i] >= 0, good + " needs more " + r);
        balance[i] += mission.reward[i];
      });
    }
    assert.equal(units, produced);
    assert.ok(
      balance.every((v, i) => v >= stock[i]),
      good,
    );
  }
});
