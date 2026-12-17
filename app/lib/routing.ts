import { isWagonMaster } from "../data/traders";
import network from "../data/roadNetwork.json";

/** Scale fitted from game coordinates to the 2500 px world map. */
export const METRES_PER_MAP_PIXEL = 5.5;

export const travelMinutes = (distance: number, speedKmh: number) =>
  (distance * METRES_PER_MAP_PIXEL * 60) / (1000 * speedKmh);

// Allow for floating-point noise when a run lands exactly on the limit.
export const exceedsTimeLimit = (distance: number, speedKmh: number, maxMinutes: number) =>
  maxMinutes > 0 && travelMinutes(distance, speedKmh) - maxMinutes > 1e-9;

export type MapPoint = [number, number];

type NetworkEdge = {
  a: string;
  b: string;
  /** Path length along the traced route, in map pixels (2500 × 2168 map). */
  length: number;
  /** Portion of `length` that is not on a drawn road. */
  offRoad: number;
  /** Portion of `length` that crosses water (fords / undrawn bridges). */
  water: number;
  /** Weighted travel cost used to pick routes (roads are cheapest). */
  cost: number;
  points: MapPoint[];
};

type Neighbor = {
  to: string;
  edge: NetworkEdge;
  reversed: boolean;
};

export type Route = {
  from: string;
  to: string;
  /** Map pixels along roads. */
  distance: number;
  offRoad: number;
  water: number;
  /** Trader ids passed through, including both endpoints. */
  via: string[];
  points: MapPoint[];
};

const edges = network.edges as NetworkEdge[];

const adjacency = new Map<string, Neighbor[]>();
for (const edge of edges) {
  const forward = adjacency.get(edge.a) ?? [];
  forward.push({ to: edge.b, edge, reversed: false });
  adjacency.set(edge.a, forward);

  // Workshop links only lead out to traders. They cannot shortcut other routes.
  if (isWagonMaster(edge.a)) continue;
  const backward = adjacency.get(edge.b) ?? [];
  backward.push({ to: edge.a, edge, reversed: true });
  adjacency.set(edge.b, backward);
}

export const roadEdges: ReadonlyArray<NetworkEdge> = edges;

export const isRoutable = (traderId: string) => adjacency.has(traderId);

type ShortestPathTree = {
  cost: Map<string, number>;
  previous: Map<string, Neighbor & { from: string }>;
};

const treeCache = new Map<string, ShortestPathTree>();

/** Dijkstra over the traced road graph, weighted by travel cost (roads preferred). */
const shortestPathTree = (source: string): ShortestPathTree => {
  const cached = treeCache.get(source);
  if (cached) {
    return cached;
  }

  const cost = new Map<string, number>([[source, 0]]);
  const previous = new Map<string, Neighbor & { from: string }>();
  const settled = new Set<string>();
  // The graph has ~130 nodes, so a linear-scan frontier is plenty fast.
  const frontier = new Set<string>([source]);

  while (frontier.size > 0) {
    let current: string | null = null;
    let currentCost = Number.POSITIVE_INFINITY;
    for (const node of frontier) {
      const nodeCost = cost.get(node) ?? Number.POSITIVE_INFINITY;
      if (nodeCost < currentCost) {
        current = node;
        currentCost = nodeCost;
      }
    }

    if (current === null) {
      break;
    }

    frontier.delete(current);
    settled.add(current);

    for (const neighbor of adjacency.get(current) ?? []) {
      if (settled.has(neighbor.to)) {
        continue;
      }

      const nextCost = currentCost + neighbor.edge.cost;
      if (nextCost < (cost.get(neighbor.to) ?? Number.POSITIVE_INFINITY)) {
        cost.set(neighbor.to, nextCost);
        previous.set(neighbor.to, { ...neighbor, from: current });
        frontier.add(neighbor.to);
      }
    }
  }

  const tree = { cost, previous };
  treeCache.set(source, tree);
  return tree;
};

const routeCache = new Map<string, Route | null>();

export const getRoute = (from: string, to: string): Route | null => {
  const key = `${from}->${to}`;
  if (routeCache.has(key)) {
    return routeCache.get(key) ?? null;
  }

  if (from === to) {
    const route: Route = { from, to, distance: 0, offRoad: 0, water: 0, via: [from], points: [] };
    routeCache.set(key, route);
    return route;
  }

  const tree = shortestPathTree(from);
  if (!tree.cost.has(to)) {
    routeCache.set(key, null);
    return null;
  }

  const legs: Array<Neighbor & { from: string }> = [];
  let cursor = to;
  while (cursor !== from) {
    const step = tree.previous.get(cursor);
    if (!step) {
      routeCache.set(key, null);
      return null;
    }
    legs.unshift(step);
    cursor = step.from;
  }

  const points: MapPoint[] = [];
  let distance = 0;
  let offRoad = 0;
  let water = 0;
  const via = [from];

  for (const leg of legs) {
    const legPoints = leg.reversed ? [...leg.edge.points].reverse() : leg.edge.points;
    points.push(...(points.length > 0 ? legPoints.slice(1) : legPoints));
    distance += leg.edge.length;
    offRoad += leg.edge.offRoad;
    water += leg.edge.water;
    via.push(leg.to);
  }

  const route: Route = { from, to, distance, offRoad, water, via, points };
  routeCache.set(key, route);
  return route;
};

export const getDistance = (from: string, to: string): number =>
  getRoute(from, to)?.distance ?? Number.POSITIVE_INFINITY;

/** Concatenate the road routes between consecutive stops. */
export const getItineraryRoute = (stops: string[]) => {
  const legs: Route[] = [];
  for (let index = 1; index < stops.length; index += 1) {
    const leg = getRoute(stops[index - 1], stops[index]);
    if (leg) {
      legs.push(leg);
    }
  }

  return {
    legs,
    distance: legs.reduce((total, leg) => total + leg.distance, 0),
    offRoad: legs.reduce((total, leg) => total + leg.offRoad, 0),
  };
};
