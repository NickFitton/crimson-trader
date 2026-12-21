import assert from "node:assert/strict";
import test from "node:test";
import missions from "./missions.json" with { type: "json" };
import { optimize, plan, resources, repeatPlan, supportFor } from "./plan.ts";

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

test("maximizes net provisions after paying support costs, then minimizes time", () => {
  const food = optimize("Food", 168, missions);
  assert.equal(food.optimal, true);
  assert.equal(food.gain, 29760);
  assert.equal(food.hour, 166);
  assert.ok(food.points.at(-1).gross[3] > food.gain);
  assert.equal(optimize("Money", 72, missions).gain, 15500);
});

test("every provision plan stays funded and restores its starting stock", () => {
  for (const [target, provision] of resources.entries()) {
    for (const budget of [24, 72, 168, 336, 720]) {
      const { steps, hour, stock, gain } = optimize(provision, budget, missions);
      assert.ok(hour <= budget);
      if (budget === 24) assert.equal(steps.length, 0);
      else assert.ok(gain > 0, provision);
      const balance = stock.slice();
      for (const { mission, support } of steps) {
        assert.equal(support, mission.reward[target] === 0);
        resources.forEach((r, i) => {
          balance[i] -= mission.cost[i];
          assert.ok(balance[i] >= 0, provision + " needs more " + r);
          balance[i] += mission.reward[i];
        });
      }
      assert.equal(gain, balance[target] - stock[target]);
      assert.ok(
        balance.every((v, i) => v >= stock[i]),
        provision,
      );
    }
  }
});

test("support covers recurring deficits while respecting crew and occupied sites", () => {
  const guard = missions.find((m) => m.name === "Food Storage Security");
  assert.equal(repeatPlan([guard]).rows[3].reserve, null);
  assert.deepEqual(supportFor([guard], missions, 5), []);
  const support = supportFor([guard], missions, 7);
  assert.equal(support.length, 1);
  assert.equal(repeatPlan([guard, ...support]).balanced, true);
  assert.deepEqual(supportFor([guard], [{ ...support[0], site: guard.site }], 7), []);
});

test("starting stock covers restarts before a slower producer returns", () => {
  const selected = missions.filter(
    (m) =>
      m.name === "Food Storage Security" ||
      (m.site === "Nas River Fishing Dock" && m.name === "Freshwater Fishing"),
  );
  const { rows, crew, balanced } = repeatPlan(selected);
  assert.equal(crew, 7);
  assert.equal(balanced, true);
  assert.equal(rows[4].daily, 6300);
  assert.equal(rows[4].launch, 600);
  assert.equal(rows[4].reserve, 1200);
  for (let t = 0; t <= 1000; t++) {
    rows.forEach(({ reserve }, i) => {
      const left = selected.reduce(
        (n, m) => n - m.cost[i] + Math.floor(t / m.hours) * (m.reward[i] - m.cost[i]),
        reserve,
      );
      assert.ok(left >= 0);
    });
  }
});
