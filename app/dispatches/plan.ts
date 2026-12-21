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

export function optimize(provision: string, hours: number, catalog: Mission[]) {
  const index = resources.indexOf(provision);
  if (index < 0) throw new Error("Unknown provision");
  const target = (m: Mission) => m.reward[index] > m.cost[index];
  // Only include producers of inputs the target or its suppliers need.
  const candidates = new Set(catalog.filter(target));
  for (const m of candidates) {
    for (const producer of catalog) {
      if (m.cost.some((cost, i) => cost && producer.reward[i])) candidates.add(producer);
    }
  }
  const variables = new Map<Mission, Record<string, number>>();
  for (const m of candidates) {
    const gain = m.reward[index] - m.cost[index];

    // One extra unit outweighs even the entire time budget.
    const coefficients: Record<string, number> = {
      hours: m.hours,
      score: gain * (hours + 1) - m.hours,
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
  const resultPlan = forecast(route, (m) => !target(m));
  const gain = resultPlan.points.at(-1)!.net[index];
  return { ...resultPlan, gain, optimal: result.status === "optimal" };
}

// All crews depart together and immediately restart after each payout.
export function repeatPlan(selected: Mission[]) {
  const crew = selected.reduce((sum, m) => sum + m.crew, 0);
  const rows = resources.map((name, i) => {
    const launch = selected.reduce((sum, m) => sum + m.cost[i], 0);
    const flows = selected
      .map((m) => ({ hours: m.hours, net: m.reward[i] - m.cost[i] }))
      .filter((f) => f.net);
    const rate = flows.reduce((sum, f) => sum + f.net / f.hours, 0);
    const daily = Math.abs(rate) < 1e-9 ? 0 : rate * 24;
    if (daily < 0) return { name, daily, launch, reserve: null };
    // After t hours the balance changes by sum(net * floor(t / hours)).
    // Beyond the first week, rounding down can lose at most one positive
    // payout per producer relative to continuous production.
    let buffer = 0;
    for (let t = 1; t <= 168; t++) {
      const change = flows.reduce((sum, f) => sum + f.net * Math.floor(t / f.hours), 0);
      buffer = Math.max(buffer, -change);
    }
    const rounding = flows.reduce((sum, f) => sum + Math.max(0, f.net), 0);
    if (flows.some((f) => f.net < 0)) buffer = Math.max(buffer, Math.ceil(rounding - daily * 7));
    return { name, daily, launch, reserve: launch + buffer };
  });
  return { crew, rows, balanced: rows.every((r) => r.reserve !== null) };
}

export function supportFor(selected: Mission[], catalog: Mission[], capacity: number) {
  const { crew, rows } = repeatPlan(selected);
  const variables = new Map<Mission, Record<string, number>>();
  for (const m of catalog) {
    if (!m.reward.some(Boolean) || selected.some((s) => s.site === m.site)) continue;
    const coefficients: Record<string, number> = {
      crew: m.crew,
      score: m.crew * (catalog.length + 1) + 1,
      ["site:" + m.site]: 1,
    };
    resources.forEach((r, i) => (coefficients[r] = (24 * (m.reward[i] - m.cost[i])) / m.hours));
    variables.set(m, coefficients);
  }
  const result = solve<Mission, string>(
    {
      direction: "minimize",
      objective: "score",
      binaries: true,
      variables,
      constraints: {
        crew: { max: capacity - crew },
        ...Object.fromEntries(rows.map((r) => [r.name, { min: -r.daily }])),
        ...Object.fromEntries([...variables.keys()].map((m) => ["site:" + m.site, { max: 1 }])),
      },
    },
    { timeout: 300 },
  );
  const extra = result.variables.filter(([, x]) => x > 0.5).map(([m]) => m);
  const check = repeatPlan([...selected, ...extra]);
  return check.balanced && check.crew <= capacity ? extra : [];
}
