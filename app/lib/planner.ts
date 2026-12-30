import { goodsByKey, type GoodsKey } from "../data/goods";
import type { StoredGoods } from "../data/orders";
import { isWagonMaster, type TradeLine, traderById, traders } from "../data/traders";
import { getDistance, exceedsTimeLimit } from "./routing";

export type TradesByTrader = Record<string, StoredGoods>;

/** A trader sells `good` to the player. */
export type SupplyOffer = {
  good: GoodsKey;
  traderId: string;
  price: number;
  quantity: number;
  /** True when the price is a game-data estimate (range midpoint) rather than an entered price. */
  estimated: boolean;
};

/** A trader buys `good` from the player, up to `cap` units (null = unlimited). */
export type DemandOffer = {
  good: GoodsKey;
  traderId: string;
  price: number;
  cap: number | null;
  estimated: boolean;
};

export type Opportunity = {
  good: GoodsKey;
  supply: SupplyOffer;
  demand: DemandOffer;
  marginPerUnit: number;
  distance: number;
};

export type PlannedCargo = {
  good: GoodsKey;
  buyAt: string;
  sellAt: string;
  buyStep: number;
  sellStep: number;
  buyPrice: number;
  sellPrice: number;
  units: number;
  slots: number;
  profit: number;
  estimated: boolean;
};

export type PlannedRun = {
  stops: string[];
  cargo: PlannedCargo[];
  profit: number;
  distance: number;
};

export const MAX_TRADE_STOPS = 20;

export type PlannerSettings = {
  startId: string;
  wagonSlots: number;
  maxStops: number;
  objective: "profit" | "profitPerDistance";
  /** Optional cap on silver spent on purchases. 0 = unlimited. */
  budget: number;
  /** Real-world driving minutes for the entire run. Zero disables the limit. */
  maxMinutes: number;
  /** Fill traders/goods without entered prices with the game-data range midpoint. */
  useEstimates: boolean;
  /** Include the 1.16 high-value goods (10 per slot, tiny stock and buyer caps). */
  includeHighValue: boolean;
};

export const asGoodsKey = (value: string): GoodsKey | null => {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) {
    return null;
  }

  for (const good of goodsByKey.values()) {
    if (
      good.key.toLowerCase() === trimmed ||
      good.name.toLowerCase() === trimmed ||
      `packaged ${good.name.toLowerCase()}` === trimmed
    ) {
      return good.key;
    }
  }

  return null;
};

/** Estimates need a game-data range; unpriced goods and single captures have none. */
const hasRange = (line: TradeLine): line is TradeLine & { min: number; max: number } =>
  line.min !== null && line.max !== null && !line.observed;

const midpoint = (min: number, max: number) => Math.round((min + max) / 2);

export const collectOffers = (
  trades: TradesByTrader,
  options: Pick<PlannerSettings, "useEstimates" | "includeHighValue"> = {
    useEstimates: false,
    includeHighValue: true,
  },
) => {
  const supply: SupplyOffer[] = [];
  const demand: DemandOffer[] = [];
  const enteredSupply = new Set<string>();
  const enteredDemand = new Set<string>();

  const allowed = (good: GoodsKey) =>
    options.includeHighValue || goodsByKey.get(good)?.tier !== "high-value";

  for (const [traderId, goods] of Object.entries(trades)) {
    for (const entry of goods.selling) {
      const good = asGoodsKey(entry.good);
      if (!good) {
        continue;
      }
      enteredSupply.add(`${traderId}|${good}`);
      if (
        allowed(good) &&
        entry.price !== null &&
        entry.price > 0 &&
        entry.quantity !== null &&
        entry.quantity > 0
      ) {
        supply.push({
          good,
          traderId,
          price: entry.price,
          quantity: entry.quantity,
          estimated: false,
        });
      }
    }

    for (const entry of goods.buying) {
      const good = asGoodsKey(entry.good);
      if (!good) {
        continue;
      }
      enteredDemand.add(`${traderId}|${good}`);
      if (allowed(good) && entry.price !== null && entry.price > 0) {
        demand.push({
          good,
          traderId,
          price: entry.price,
          cap: traderById.get(traderId)?.buys.find((line) => line.good === good)?.quantity ?? null,
          estimated: false,
        });
      }
    }
  }

  if (options.useEstimates) {
    for (const trader of traders) {
      for (const line of trader.sells) {
        if (
          allowed(line.good) &&
          !enteredSupply.has(`${trader.id}|${line.good}`) &&
          hasRange(line) &&
          line.quantity
        ) {
          supply.push({
            good: line.good,
            traderId: trader.id,
            price: midpoint(line.min, line.max),
            quantity: line.quantity,
            estimated: true,
          });
        }
      }
      for (const line of trader.buys) {
        if (
          allowed(line.good) &&
          !line.suspect &&
          hasRange(line) &&
          !enteredDemand.has(`${trader.id}|${line.good}`)
        ) {
          demand.push({
            good: line.good,
            traderId: trader.id,
            price: midpoint(line.min, line.max),
            cap: line.quantity,
            estimated: true,
          });
        }
      }
    }
  }

  return { supply, demand };
};

export const findOpportunities = (
  trades: TradesByTrader,
  options: PlannerSettings,
  speedKmh: number,
): Opportunity[] => {
  const { supply, demand } = collectOffers(trades, options);
  const demandByGood = groupBy(demand, (offer) => offer.good);
  const opportunities: Opportunity[] = [];

  for (const offer of supply) {
    for (const want of demandByGood.get(offer.good) ?? []) {
      if (want.traderId === offer.traderId || want.price <= offer.price) {
        continue;
      }

      const distance =
        getDistance(options.startId, offer.traderId) + getDistance(offer.traderId, want.traderId);
      if (!Number.isFinite(distance) || exceedsTimeLimit(distance, speedKmh, options.maxMinutes)) {
        continue;
      }

      opportunities.push({
        good: offer.good,
        supply: offer,
        demand: want,
        marginPerUnit: want.price - offer.price,
        distance,
      });
    }
  }

  return opportunities.sort((left, right) => right.marginPerUnit - left.marginPerUnit);
};

const unitsPerSlot = (good: GoodsKey) => goodsByKey.get(good)?.stackSize ?? 100;

type Batch = {
  cargo: Omit<PlannedCargo, "units" | "slots" | "profit">;
  units: number;
  profit: number;
  cost: number;
};

type Buyer = {
  step: number;
  traderId: string;
  price: number;
  remaining: number;
  estimated: boolean;
};

/**
 * Turn the stock visited on a route into slot-sized batches. Each offer is bought on a single
 * visit (stock does not refill during a run) and sold to the best later buyers until their
 * purchase caps are used up. `virtualDemand` adds an optimistic buyer after the last stop so a
 * partial route can be scored by the cargo it is carrying (search guidance only).
 */
const buildBatches = (
  stops: string[],
  supplyByTrader: Map<string, SupplyOffer[]>,
  demandByTrader: Map<string, DemandOffer[]>,
  virtualDemand?: Map<GoodsKey, number>,
): Batch[] => {
  const buyersByGood = new Map<GoodsKey, Buyer[]>();
  stops.forEach((traderId, step) => {
    for (const want of demandByTrader.get(traderId) ?? []) {
      // The unlimited virtual buyer beats every lower bid. Equal bids still free slots earlier.
      if (virtualDemand && want.price < virtualDemand.get(want.good)!) continue;
      const list = buyersByGood.get(want.good) ?? [];
      list.push({
        step,
        traderId,
        price: want.price,
        remaining: want.cap ?? Number.POSITIVE_INFINITY,
        estimated: want.estimated,
      });
      buyersByGood.set(want.good, list);
    }
  });
  if (!virtualDemand) {
    for (const list of buyersByGood.values()) {
      list.sort((left, right) => right.price - left.price);
    }
  }

  const seenGoods = new Set<GoodsKey>();
  const visits: Array<{ offer: SupplyOffer; steps: number[] }> = [];
  const seen = new Map<SupplyOffer, number[]>();
  stops.forEach((traderId, step) => {
    for (const offer of supplyByTrader.get(traderId) ?? []) {
      const steps = seen.get(offer);
      if (steps) {
        steps.push(step);
      } else {
        if (virtualDemand && !seenGoods.has(offer.good)) {
          seenGoods.add(offer.good);
          const buyers = buyersByGood.get(offer.good) ?? [];
          buyers.push({
            step: stops.length,
            traderId: "",
            price: virtualDemand.get(offer.good)!,
            remaining: Infinity,
            estimated: true,
          });
          buyersByGood.set(offer.good, buyers);
        }
        const created = [step];
        seen.set(offer, created);
        visits.push({ offer, steps: created });
      }
    }
  });

  // Highest best-case margin first, so scarce buyer caps go to the most valuable cargo.
  const bestPrice = (good: GoodsKey) => buyersByGood.get(good)?.[0]?.price ?? 0;
  visits.sort(
    (left, right) =>
      bestPrice(right.offer.good) -
      right.offer.price -
      (bestPrice(left.offer.good) - left.offer.price),
  );

  const batches: Batch[] = [];
  for (const { offer, steps } of visits) {
    const buyers = buyersByGood.get(offer.good) ?? [];

    // Pick the visit whose later buyers yield the most margin for this offer.
    let bestStep = -1;
    let bestValue = 0;
    for (const step of steps) {
      let units = offer.quantity;
      let value = 0;
      for (const buyer of buyers) {
        if (units <= 0 || buyer.price <= offer.price) {
          break;
        }
        if (buyer.step > step && buyer.remaining > 0) {
          const take = Math.min(units, buyer.remaining);
          value += take * (buyer.price - offer.price);
          units -= take;
        }
      }
      if (value > bestValue || (value === bestValue && value > 0)) {
        bestValue = value;
        bestStep = step;
      }
    }

    if (bestStep < 0) {
      continue;
    }

    const stack = unitsPerSlot(offer.good);
    let units = offer.quantity;
    for (const buyer of buyers) {
      if (units <= 0 || buyer.price <= offer.price) {
        break;
      }
      if (buyer.step <= bestStep || buyer.remaining <= 0) {
        continue;
      }
      let take = Math.min(units, buyer.remaining);
      buyer.remaining -= take;
      units -= take;

      while (take > 0) {
        const batchUnits = Math.min(stack, take);
        batches.push({
          cargo: {
            good: offer.good,
            buyAt: offer.traderId,
            sellAt: buyer.traderId,
            buyStep: bestStep,
            sellStep: buyer.step,
            buyPrice: offer.price,
            sellPrice: buyer.price,
            estimated: offer.estimated || buyer.estimated,
          },
          units: batchUnits,
          profit: batchUnits * (buyer.price - offer.price),
          cost: batchUnits * offer.price,
        });
        take -= batchUnits;
      }
    }
  }

  return batches;
};

type FlowEdge = { to: number; rev: number; capacity: number; cost: number; batch?: Batch };

const addEdge = (
  graph: FlowEdge[][],
  from: number,
  to: number,
  capacity: number,
  cost: number,
  batch?: Batch,
) => {
  graph[from].push({ to, rev: graph[to].length, capacity, cost, batch });
  graph[to].push({ to: from, rev: graph[from].length - 1, capacity: 0, cost: -cost });
};

/** Min-cost flow: wagon slots flow along the stops; each batch occupies one slot between its buy and sell stop. */
const packWagon = (stepCount: number, batches: Batch[], slots: number) => {
  const nodeCount = stepCount + 1;
  const graph: FlowEdge[][] = Array.from({ length: nodeCount }, () => []);

  for (let step = 0; step < nodeCount - 1; step += 1) {
    addEdge(graph, step, step + 1, slots, 0);
  }
  for (const batch of batches) {
    addEdge(graph, batch.cargo.buyStep, batch.cargo.sellStep, 1, -batch.profit, batch);
  }

  const dist = Array<number>(nodeCount).fill(Number.POSITIVE_INFINITY);
  const prevNode = Array<number>(nodeCount).fill(-1);
  const prevEdge = Array<number>(nodeCount).fill(-1);
  const inQueue = Array<boolean>(nodeCount).fill(false);
  const queue: number[] = [];
  for (let flow = 0; flow < slots; flow += 1) {
    dist.fill(Infinity);
    queue.length = 0;
    queue.push(0);
    dist[0] = 0;
    inQueue[0] = true;

    for (let head = 0; head < queue.length; head++) {
      const current = queue[head];
      inQueue[current] = false;
      const edges = graph[current];
      for (let edgeIndex = 0; edgeIndex < edges.length; edgeIndex++) {
        const edge = edges[edgeIndex];
        if (edge.capacity <= 0) {
          continue;
        }
        const next = dist[current] + edge.cost;
        if (next < dist[edge.to]) {
          dist[edge.to] = next;
          prevNode[edge.to] = current;
          prevEdge[edge.to] = edgeIndex;
          if (!inQueue[edge.to]) {
            queue.push(edge.to);
            inQueue[edge.to] = true;
          }
        }
      }
    }

    if (prevNode[nodeCount - 1] === -1 || dist[nodeCount - 1] >= 0) {
      break;
    }

    let cursor = nodeCount - 1;
    while (cursor !== 0) {
      const from = prevNode[cursor];
      const edge = graph[from][prevEdge[cursor]];
      edge.capacity -= 1;
      graph[cursor][edge.rev].capacity += 1;
      cursor = from;
    }
  }

  const packed: Batch[] = [];
  for (const edges of graph) {
    for (const edge of edges) {
      if (edge.batch && edge.capacity === 0) packed.push(edge.batch);
    }
  }
  return packed;
};

const summarise = (batches: Batch[]): PlannedCargo[] => {
  const grouped = new Map<string, PlannedCargo>();
  for (const batch of batches) {
    const key = `${batch.cargo.good}|${batch.cargo.buyStep}|${batch.cargo.sellStep}|${batch.cargo.buyPrice}|${batch.cargo.sellPrice}`;
    const existing = grouped.get(key);
    if (existing) {
      existing.units += batch.units;
      existing.slots += 1;
      existing.profit += batch.profit;
    } else {
      grouped.set(key, { ...batch.cargo, units: batch.units, slots: 1, profit: batch.profit });
    }
  }
  return [...grouped.values()].sort(
    (left, right) => left.buyStep - right.buyStep || left.sellStep - right.sellStep,
  );
};

const applyBudget = (batches: Batch[], budget: number) => {
  if (budget <= 0) {
    return batches;
  }
  const sorted = [...batches].sort(
    (left, right) => right.profit / right.cost - left.profit / left.cost,
  );
  const kept: Batch[] = [];
  let spent = 0;
  for (const batch of sorted) {
    if (spent + batch.cost <= budget) {
      kept.push(batch);
      spent += batch.cost;
    }
  }
  return kept;
};

const routeDistance = (stops: string[]) => {
  let total = 0;
  for (let index = 1; index < stops.length; index += 1) {
    total += getDistance(stops[index - 1], stops[index]);
  }
  return total;
};

const groupBy = <T>(items: T[], key: (item: T) => string) => {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const list = map.get(key(item)) ?? [];
    list.push(item);
    map.set(key(item), list);
  }
  return map;
};

const evaluate = (
  stops: string[],
  supplyByTrader: Map<string, SupplyOffer[]>,
  demandByTrader: Map<string, DemandOffer[]>,
  settings: Pick<PlannerSettings, "wagonSlots" | "budget">,
  virtualDemand?: Map<GoodsKey, number>,
) => {
  const batches = applyBudget(
    buildBatches(stops, supplyByTrader, demandByTrader, virtualDemand),
    settings.budget,
  );
  return packWagon(stops.length + (virtualDemand ? 1 : 0), batches, settings.wagonSlots);
};

export type RunOptions = Record<"profit" | "quickest" | "profitPerDistance", PlannedRun>;

/**
 * Beam search over stop sequences. Partial routes are ranked by real profit plus an optimistic
 * value for cargo still on board, so the search can look past routes that have only bought.
 */
export const planRuns = (
  trades: TradesByTrader,
  settings: PlannerSettings,
  speedKmh: number,
): RunOptions | null => {
  if (!isWagonMaster(settings.startId)) return null;
  const { supply, demand } = collectOffers(trades, settings);
  if (supply.length === 0 || demand.length === 0) {
    return null;
  }

  const bestDemandPrice = new Map<GoodsKey, number>();
  for (const want of demand) {
    bestDemandPrice.set(want.good, Math.max(bestDemandPrice.get(want.good) ?? 0, want.price));
  }

  // Keep only offers that can make money somewhere reachable.
  const usefulSupply = supply.filter(
    (offer) => (bestDemandPrice.get(offer.good) ?? 0) > offer.price,
  );
  const cheapest = new Map<GoodsKey, number>();
  for (const offer of usefulSupply) {
    cheapest.set(offer.good, Math.min(cheapest.get(offer.good) ?? Infinity, offer.price));
  }
  const usefulDemand = demand.filter((want) => want.price > (cheapest.get(want.good) ?? Infinity));

  const supplyByTrader = groupBy(usefulSupply, (offer) => offer.traderId);
  const demandByTrader = groupBy(usefulDemand, (offer) => offer.traderId);

  const candidates = [...new Set([...supplyByTrader.keys(), ...demandByTrader.keys()])].filter(
    (id) => Number.isFinite(getDistance(settings.startId, id)),
  );
  if (candidates.length === 0) {
    return null;
  }

  // With game-data estimates there can be ~150 candidates; prune each expansion to the most
  // promising next stops so the search stays interactive.
  const BEAM_WIDTH = candidates.length > 40 ? 40 : 120;
  const BRANCH_LIMIT = candidates.length > 40 ? 25 : candidates.length;

  let beam: Array<{ stops: string[]; heuristic: number; distance: number }> = [
    { stops: [settings.startId], heuristic: 0, distance: 0 },
  ];
  type Candidate = { stops: string[]; profit: number; distance: number };
  const best: Partial<Record<keyof RunOptions, Candidate>> = {};
  const efficiency = (run: Candidate) => run.profit / run.distance;
  function consider(stops: string[], distance: number) {
    const profit = evaluate(stops, supplyByTrader, demandByTrader, settings).reduce(
      (total, batch) => total + batch.profit,
      0,
    );
    if (profit <= 0) return;
    const run = { stops, profit, distance };
    if (
      !best.profit ||
      profit > best.profit.profit ||
      (profit === best.profit.profit && distance < best.profit.distance)
    )
      best.profit = run;
    if (
      !best.quickest ||
      distance < best.quickest.distance ||
      (distance === best.quickest.distance && profit > best.quickest.profit)
    )
      best.quickest = run;
    if (!best.profitPerDistance || efficiency(run) > efficiency(best.profitPerDistance))
      best.profitPerDistance = run;
  }

  // Short profitable trips can be pruned before their first sale by the beam.
  const pairs = new Set<string>();
  for (const { supply, demand, distance } of findOpportunities(trades, settings, speedKmh)) {
    const key = supply.traderId + ":" + demand.traderId;
    if (pairs.has(key)) continue;
    pairs.add(key);
    consider([settings.startId, supply.traderId, demand.traderId], distance);
  }

  for (let depth = 0; depth < Math.min(settings.maxStops, MAX_TRADE_STOPS); depth += 1) {
    const expanded: Array<{ stops: string[]; heuristic: number; distance: number }> = [];

    for (const state of beam) {
      const last = state.stops[state.stops.length - 1];
      const travelled = state.distance;
      const stocked = new Set(
        state.stops.flatMap((id) => supplyByTrader.get(id)?.map((offer) => offer.good) ?? []),
      );
      const options = candidates
        .filter((next) => next !== last)
        .map((next) => ({ next, distance: travelled + getDistance(last, next) }))
        // Reject over-limit prefixes before they can displace feasible runs in the beam.
        .filter(({ distance }) => !exceedsTimeLimit(distance, speedKmh, settings.maxMinutes))
        .sort((left, right) => left.distance - right.distance);

      // Prefer near stops but always consider stops that buy what we might be carrying.
      const scored = options.map(({ next, distance }) => {
        const stops = [...state.stops, next];
        const optimistic = evaluate(
          stops,
          supplyByTrader,
          demandByTrader,
          settings,
          bestDemandPrice,
        ).reduce((total, batch) => total + batch.profit, 0);
        return { next, stops, optimistic, distance };
      });

      const ranked = scored
        .sort((left, right) => right.optimistic - left.optimistic)
        .slice(0, BRANCH_LIMIT);

      for (const entry of ranked) {
        const { distance } = entry;
        expanded.push({
          stops: entry.stops,
          distance,
          heuristic: entry.optimistic,
        });
        // Without a possible sale, the completed run cannot improve on its prefix.
        if (!demandByTrader.get(entry.next)?.some((want) => stocked.has(want.good))) continue;
        if (depth > 1) consider(entry.stops, distance);
      }
    }

    if (expanded.length === 0) {
      break;
    }
    // Keep promising prefixes for both goals, sharing work when the rankings overlap.
    const profitable = expanded
      .sort((a, b) => b.heuristic - a.heuristic || a.distance - b.distance)
      .slice(0, BEAM_WIDTH);
    const efficient = expanded
      .sort(
        (a, b) => b.heuristic / Math.max(b.distance, 50) - a.heuristic / Math.max(a.distance, 50),
      )
      .slice(0, BEAM_WIDTH);
    beam = [...new Set([...profitable, ...efficient])];
  }

  if (!best.profit || !best.quickest || !best.profitPerDistance) return null;

  function finish({ stops }: Candidate): PlannedRun {
    let cargo = summarise(evaluate(stops, supplyByTrader, demandByTrader, settings));
    // Drop trailing stops where nothing happens.
    while (
      stops.length > 1 &&
      !cargo.some((item) => item.buyStep === stops.length - 1 || item.sellStep === stops.length - 1)
    ) {
      stops = stops.slice(0, -1);
      cargo = summarise(evaluate(stops, supplyByTrader, demandByTrader, settings));
    }

    return {
      stops,
      cargo,
      profit: cargo.reduce((total, item) => total + item.profit, 0),
      distance: routeDistance(stops),
    };
  }
  return {
    profit: finish(best.profit),
    quickest: finish(best.quickest),
    profitPerDistance: finish(best.profitPerDistance),
  };
};
