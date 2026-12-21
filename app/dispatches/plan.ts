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
  const route = [...support, ...intended];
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
    return { mission, start, end: hour, support: index < support.length };
  });
  return { steps, points, hour, stock, support };
}
