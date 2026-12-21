import { solve } from "yalps";
export const resources = ["Weapons", "Stone", "Wood", "Food", "Money"];
export type Mission = {
  site: string;
  name: string;
  cost: number[];
  reward: number[];
  hours: number;
  crew: number;
  bonus: string;
  skill: string;
};
const zeros = () => resources.map(() => 0);

// Work backwards so earlier payouts can pay for later departures.
function reserve(route: Mission[]) {
  const need = zeros();
  for (const mission of route.toReversed()) {
    resources.forEach(
      (_, i) => (need[i] = mission.cost[i] + Math.max(0, need[i] - mission.reward[i])),
    );
  }
  return need;
}

export function plan(intended: Mission[], catalog: Mission[]) {
  const need = reserve(intended);
  const producers = resources.map((_, i) =>
    catalog.reduce((best, m) => (m.reward[i] / m.hours > best.reward[i] / best.hours ? m : best)),
  );
  const counts = zeros();
  // Weapons consume stone. All three materials consume food and money,
  // which consume each other. Iterate until both costs are covered.
  for (let pass = 0; need.some((v) => v > 0); pass++) {
    if (pass >= 100) throw new Error("Dispatch costs cannot be covered by this catalog");
    for (const [i, m] of producers.entries()) {
      if (need[i] <= 0) continue;
      if (!m.reward[i]) throw new Error("Missing producer for " + resources[i]);
      const runs = Math.ceil(need[i] / m.reward[i]);
      counts[i] += runs;
      resources.forEach((_, j) => (need[j] += runs * (m.cost[j] - m.reward[j])));
    }
  }
  const support: Mission[] = [];
  // Start with food for one guard shift, then fund farms from guard payouts.
  let money = 0;
  while (counts[4] || counts[3]) {
    const i = !counts[4] || (counts[3] && money >= producers[3].cost[4]) ? 3 : 4;
    const m = producers[i];
    support.push(m);
    counts[i]--;
    money += m.reward[4] - m.cost[4];
  }
  for (const i of [1, 2, 0]) support.push(...Array<Mission>(counts[i]).fill(producers[i]));
  return forecast([...support, ...intended], (_, index) => index < support.length);
}

function forecast(route: Mission[], isSupport: (mission: Mission, index: number) => boolean) {
  const stock = reserve(route);
  let hour = 0;
  const gross = zeros(),
    net = zeros();
  const points = [{ hour, gross: [...gross], net: [...net] }];
  const steps = route.map((mission, index) => {
    const start = hour;
    resources.forEach((_, i) => (net[i] -= mission.cost[i]));
    points[points.length - 1].net = [...net];
    hour += mission.hours;
    resources.forEach((_, i) => {
      gross[i] += mission.reward[i];
      net[i] += mission.reward[i];
    });
    points.push({ hour, gross: [...gross], net: [...net] });
    return { mission, start, end: hour, support: isSupport(mission, index) };
  });
  return { steps, points, hour, stock, support: route.filter(isSupport) };
}

export function output(m: Mission) {
  const match = /^(.+) x(\d+)$/.exec(m.bonus);
  return match ? { good: match[1], units: Number(match[2]) } : null;
}

export function optimize(good: string, hours: number, catalog: Mission[]) {
  const target = (m: Mission) => output(m)?.good === good;
  // Only include producers of inputs the target or its suppliers need.
  const candidates = new Set(catalog.filter(target));
  for (const m of candidates) {
    for (const producer of catalog) {
      if (m.cost.some((cost, i) => cost && producer.reward[i])) candidates.add(producer);
    }
  }
  const variables = new Map<Mission, Record<string, number>>();
  for (const m of candidates) {
    const item = output(m);
    const units = item?.good === good ? item.units : 0;

    // One extra unit outweighs even the entire time budget.
    const coefficients: Record<string, number> = {
      hours: m.hours,
      score: units * (hours + 1) - m.hours,
    };
    resources.forEach((r, i) => (coefficients[r] = m.reward[i] - m.cost[i]));
    if (
      !Array.from(variables.values()).some((other) =>
        Object.keys(coefficients).every((k) => other[k] === coefficients[k]),
      )
    )
      variables.set(m, coefficients);
  }
  const result = solve<Mission, string>(
    {
      objective: "score",
      integers: true,
      variables,
      constraints: {
        hours: { max: hours },
        ...Object.fromEntries(resources.map((r) => [r, { min: 0 }])),
      },
    },
    { timeout: 250 },
  );
  const runs = result.variables.flatMap(([m, n]) => Array<Mission>(Math.round(n)).fill(m));
  const units = runs.reduce((sum, m) => sum + (target(m) ? output(m)!.units : 0), 0);
  // Fund food producers with guard shifts, then make materials before crafting.
  const farms = runs.filter((m) => m.reward[3]);
  const guards = runs.filter((m) => m.reward[4]);
  const route: Mission[] = [];
  let money = 0;
  while (farms.length || guards.length) {
    const farm = farms.findIndex((m) => m.cost[4] <= money);
    const m = farm >= 0 ? farms.splice(farm, 1)[0] : (guards.pop() ?? farms.pop()!);
    route.push(m);
    money += m.reward[4] - m.cost[4];
  }
  for (const i of [1, 2, 0]) route.push(...runs.filter((m) => m.reward[i]));
  route.push(...runs.filter((m) => !m.reward.some(Boolean)));
  return { ...forecast(route, (m) => !target(m)), units, optimal: result.status === "optimal" };
}
