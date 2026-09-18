"use client";

import { IconMapPin, IconPlus, IconRoute, IconTrash, IconX } from "@tabler/icons-react";
import Image from "next/image";
import { type MouseEventHandler, useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

import {
  emptyBuyOrder,
  emptySellOrder,
  packagedGoods,
  type GoodsKey,
  type StoredGoods,
  type TraderBuyOrder,
  type TraderSellOrder,
} from "./data/packagedGoods";
import { locationNodeEdges } from "./data/locationNodeEdge";
import { tradeDataSource, type CatalogTrader } from "./data/traderCatalog";
import {
  buildInitialTrades,
  getStorageKey,
  loadTradesFromStorage,
  type GoodsByLocation,
} from "./data/tradeStorage";
import { factionMap, locations, regionLabels, type Location, typeLabels } from "./locations";
import styles from "./page.module.css";

const MAP_WIDTH = 2500;
const MAP_HEIGHT = 2168;
const STORAGE_VERSION = 1;
const ROUTE_COLORS = [
  "#b84c2a",
  "#0f766e",
  "#1d4ed8",
  "#a16207",
  "#9f1239",
  "#166534",
  "#7c3aed",
  "#be123c",
  "#0369a1",
  "#4d7c0f",
  "#92400e",
  "#4338ca",
] as const;

const locationById = new Map(locations.map((location) => [location.id, location]));

const routeGraph = locationNodeEdges.reduce<Map<string, string[]>>((graph, [left, right]) => {
  const leftNeighbors = graph.get(left) ?? [];
  const rightNeighbors = graph.get(right) ?? [];

  leftNeighbors.push(right);
  rightNeighbors.push(left);

  graph.set(left, leftNeighbors);
  graph.set(right, rightNeighbors);

  return graph;
}, new Map<string, string[]>());

const directedEdgeBitIndex = locationNodeEdges.reduce<Map<string, number>>(
  (graph, [left, right], index) => {
    graph.set(`${left}->${right}`, index * 2);
    graph.set(`${right}->${left}`, index * 2 + 1);
    return graph;
  },
  new Map<string, number>(),
);

const WAGON_HOME_LOCATION =
  locations.find((location) => location.region === "hernand" && location.type === "center") ?? null;

type BestRoute = {
  good: GoodsKey;
  goodName: string;
  buyFrom: Location;
  sellTo: Location;
  buyPrice: number;
  sellPrice: number;
  availableQuantity: number;
  profit: number;
  color: string;
};

type MapPoint = {
  x: number;
  y: number;
};

type BestRun = {
  nodePath: string[];
  plannedTrades: PlannedTrade[];
  totalProfit: number;
  start: Location;
  end: Location;
};

type PlannedTrade = {
  route: BestRoute;
  units: number;
  slots: number;
  buyStepIndex: number;
  sellStepIndex: number;
  profit: number;
};

type BestRunStep = {
  index: number;
  location: Location;
  nextLocation: Location | null;
  buys: PlannedTrade[];
  sells: PlannedTrade[];
};

const createEmptyStoredGoods = (): StoredGoods => ({
  buying: [],
  selling: [],
});

const saveStoredGoods = (locationId: string, goods: StoredGoods) => {
  window.localStorage.setItem(
    getStorageKey(locationId),
    JSON.stringify({
      version: STORAGE_VERSION,
      data: goods,
    }),
  );
};

const normalizeGoodInput = (value: string): string => {
  const trimmed = value.trim().replace(/^Packaged\s+/i, "");
  if (!trimmed) {
    return "";
  }

  const match = packagedGoods.find(
    ({ value: goodsValue, name }) =>
      goodsValue.toLowerCase() === trimmed.toLowerCase() ||
      name.toLowerCase() === trimmed.toLowerCase(),
  );

  return match?.value ?? trimmed;
};

const asGoodsKey = (value: string): GoodsKey | null => {
  const normalized = normalizeGoodInput(value);
  const match = packagedGoods.find(({ value: goodsValue }) => goodsValue === normalized);
  return match?.value ?? null;
};

const parseNumberInput = (value: string): number | null => {
  if (!value.trim()) {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const findRouteNodePath = (startId: string, endId: string): string[] | null => {
  if (startId === endId) {
    return [startId];
  }

  const visited = new Set([startId]);
  const queue: Array<{ current: string; path: string[] }> = [{ current: startId, path: [startId] }];

  while (queue.length > 0) {
    const next = queue.shift();
    if (!next) {
      continue;
    }

    const neighbors = routeGraph.get(next.current) ?? [];
    for (const neighbor of neighbors) {
      if (visited.has(neighbor)) {
        continue;
      }

      const path = [...next.path, neighbor];
      if (neighbor === endId) {
        return path;
      }

      visited.add(neighbor);
      queue.push({ current: neighbor, path });
    }
  }

  return null;
};

const toLocationPoints = (path: string[]): MapPoint[] =>
  path
    .map((locationId) => locationById.get(locationId))
    .filter((location): location is Location & { position: [number, number] } =>
      Boolean(location?.position),
    )
    .map((location) => ({
      x: location.position[0],
      y: location.position[1],
    }));

const getPolylineLength = (points: MapPoint[]): number => {
  let total = 0;

  for (let index = 1; index < points.length; index += 1) {
    total += Math.hypot(
      points[index].x - points[index - 1].x,
      points[index].y - points[index - 1].y,
    );
  }

  return total;
};

const getPointAlongPolyline = (points: MapPoint[], distance: number): MapPoint => {
  if (points.length === 0) {
    return { x: 0, y: 0 };
  }

  if (points.length === 1) {
    return points[0];
  }

  let remaining = distance;

  for (let index = 1; index < points.length; index += 1) {
    const start = points[index - 1];
    const end = points[index];
    const segmentLength = Math.hypot(end.x - start.x, end.y - start.y);

    if (remaining <= segmentLength) {
      const ratio = segmentLength === 0 ? 0 : remaining / segmentLength;
      return {
        x: start.x + (end.x - start.x) * ratio,
        y: start.y + (end.y - start.y) * ratio,
      };
    }

    remaining -= segmentLength;
  }

  return points[points.length - 1];
};

const getDirectionAngleAtDistance = (points: MapPoint[], distance: number): number => {
  if (points.length < 2) {
    return 0;
  }

  let remaining = distance;

  for (let index = 1; index < points.length; index += 1) {
    const start = points[index - 1];
    const end = points[index];
    const segmentLength = Math.hypot(end.x - start.x, end.y - start.y);

    if (remaining <= segmentLength) {
      return Math.atan2(end.y - start.y, end.x - start.x);
    }

    remaining -= segmentLength;
  }

  const penultimate = points[points.length - 2];
  const last = points[points.length - 1];
  return Math.atan2(last.y - penultimate.y, last.x - penultimate.x);
};

const calculateBestRoutes = (allTrades: GoodsByLocation): BestRoute[] => {
  const routes: BestRoute[] = [];

  packagedGoods.forEach((good, index) => {
    let bestBuy:
      | {
          location: Location;
          price: number;
          quantity: number;
        }
      | undefined;

    let bestSell:
      | {
          location: Location;
          price: number;
        }
      | undefined;

    for (const location of locations) {
      if (!routeGraph.has(location.id)) continue;
      const locationTrades = allTrades[location.id] ?? createEmptyStoredGoods();

      for (const sellOrder of locationTrades.selling) {
        if (
          asGoodsKey(sellOrder.good) === good.value &&
          sellOrder.price !== null &&
          sellOrder.quantity !== null &&
          sellOrder.quantity > 0 &&
          (!bestBuy || sellOrder.price < bestBuy.price)
        ) {
          bestBuy = {
            location,
            price: sellOrder.price,
            quantity: sellOrder.quantity,
          };
        }
      }

      for (const buyOrder of locationTrades.buying) {
        if (
          asGoodsKey(buyOrder.good) === good.value &&
          buyOrder.price !== null &&
          (!bestSell || buyOrder.price > bestSell.price)
        ) {
          bestSell = {
            location,
            price: buyOrder.price,
          };
        }
      }
    }

    if (!bestBuy || !bestSell || bestBuy.location.id === bestSell.location.id) {
      return null;
    }

    const profit = bestSell.price - bestBuy.price;
    if (profit <= 0) {
      return;
    }

    routes.push({
      good: good.value,
      goodName: good.name,
      buyFrom: bestBuy.location,
      sellTo: bestSell.location,
      buyPrice: bestBuy.price,
      sellPrice: bestSell.price,
      availableQuantity: bestBuy.quantity,
      profit,
      color: ROUTE_COLORS[index % ROUTE_COLORS.length],
    });
  });

  return routes.sort((left, right) => right.profit - left.profit);
};

const WAGON_SLOT_COUNT = 12;

type TradeBatch = {
  id: string;
  route: BestRoute;
  buyStepIndex: number;
  sellStepIndex: number;
  units: number;
  profit: number;
};

type FlowEdge = {
  to: number;
  rev: number;
  capacity: number;
  cost: number;
  batch?: TradeBatch;
};

const getTradeWindow = (
  nodePath: string[],
  buyLocationId: string,
  sellLocationId: string,
): { buyStepIndex: number; sellStepIndex: number } | null => {
  let latestBuyIndex: number | null = null;

  for (let index = 0; index < nodePath.length; index += 1) {
    const locationId = nodePath[index];

    if (locationId === buyLocationId) {
      latestBuyIndex = index;
    }

    if (locationId === sellLocationId && latestBuyIndex !== null && latestBuyIndex < index) {
      return {
        buyStepIndex: latestBuyIndex,
        sellStepIndex: index,
      };
    }
  }

  return null;
};

const buildTradeBatches = (nodePath: string[], routes: BestRoute[]): TradeBatch[] => {
  const batches: TradeBatch[] = [];

  for (const route of routes) {
    const window = getTradeWindow(nodePath, route.buyFrom.id, route.sellTo.id);
    if (!window) {
      continue;
    }

    let remainingUnits = route.availableQuantity;
    let batchIndex = 0;
    const capacity = packagedGoods.find((good) => good.value === route.good)!.stackSize;

    while (remainingUnits > 0) {
      const units = Math.min(capacity, remainingUnits);
      batches.push({
        id: `${route.good}-${window.buyStepIndex}-${window.sellStepIndex}-${batchIndex}`,
        route,
        buyStepIndex: window.buyStepIndex,
        sellStepIndex: window.sellStepIndex,
        units,
        profit: units * route.profit,
      });

      remainingUnits -= units;
      batchIndex += 1;
    }
  }

  return batches;
};

const addFlowEdge = (
  graph: FlowEdge[][],
  from: number,
  to: number,
  capacity: number,
  cost: number,
  batch?: TradeBatch,
) => {
  const forward: FlowEdge = {
    to,
    rev: graph[to].length,
    capacity,
    cost,
    batch,
  };
  const backward: FlowEdge = {
    to: from,
    rev: graph[from].length,
    capacity: 0,
    cost: -cost,
  };

  graph[from].push(forward);
  graph[to].push(backward);
};

const planTradesForNodePath = (
  nodePath: string[],
  routes: BestRoute[],
): Omit<BestRun, "nodePath" | "start" | "end"> => {
  if (nodePath.length < 2) {
    return { plannedTrades: [], totalProfit: 0 };
  }

  const batches = buildTradeBatches(nodePath, routes);
  const nodeCount = nodePath.length;
  const graph: FlowEdge[][] = Array.from({ length: nodeCount }, () => []);

  for (let index = 0; index < nodeCount - 1; index += 1) {
    addFlowEdge(graph, index, index + 1, WAGON_SLOT_COUNT, 0);
  }

  for (const batch of batches) {
    addFlowEdge(graph, batch.buyStepIndex, batch.sellStepIndex, 1, -batch.profit, batch);
  }

  let totalProfit = 0;

  for (let flow = 0; flow < WAGON_SLOT_COUNT; flow += 1) {
    const dist = Array(nodeCount).fill(Number.POSITIVE_INFINITY);
    const inQueue = Array(nodeCount).fill(false);
    const prevNode = Array(nodeCount).fill(-1);
    const prevEdge = Array(nodeCount).fill(-1);
    const queue: number[] = [0];

    dist[0] = 0;
    inQueue[0] = true;

    while (queue.length > 0) {
      const current = queue.shift()!;
      inQueue[current] = false;

      for (let edgeIndex = 0; edgeIndex < graph[current].length; edgeIndex += 1) {
        const edge = graph[current][edgeIndex];
        if (edge.capacity <= 0) {
          continue;
        }

        const nextCost = dist[current] + edge.cost;
        if (nextCost >= dist[edge.to]) {
          continue;
        }

        dist[edge.to] = nextCost;
        prevNode[edge.to] = current;
        prevEdge[edge.to] = edgeIndex;

        if (!inQueue[edge.to]) {
          queue.push(edge.to);
          inQueue[edge.to] = true;
        }
      }
    }

    if (prevNode[nodeCount - 1] === -1 || dist[nodeCount - 1] >= 0) {
      break;
    }

    totalProfit += -dist[nodeCount - 1];

    let current = nodeCount - 1;
    while (current !== 0) {
      const from = prevNode[current];
      const edge = graph[from][prevEdge[current]];
      edge.capacity -= 1;
      graph[current][edge.rev].capacity += 1;
      current = from;
    }
  }

  const selectedBatches = graph
    .flatMap((edges) => edges)
    .filter((edge) => edge.batch && edge.capacity === 0)
    .map((edge) => edge.batch as TradeBatch);

  const plannedTradeMap = new Map<string, PlannedTrade>();

  for (const batch of selectedBatches) {
    const existing = plannedTradeMap.get(batch.route.good);
    if (existing) {
      existing.units += batch.units;
      existing.slots += 1;
      existing.profit += batch.profit;
      continue;
    }

    plannedTradeMap.set(batch.route.good, {
      route: batch.route,
      units: batch.units,
      slots: 1,
      buyStepIndex: batch.buyStepIndex,
      sellStepIndex: batch.sellStepIndex,
      profit: batch.profit,
    });
  }

  const plannedTrades = [...plannedTradeMap.values()].sort((left, right) => {
    if (left.buyStepIndex !== right.buyStepIndex) {
      return left.buyStepIndex - right.buyStepIndex;
    }

    return left.sellStepIndex - right.sellStepIndex;
  });

  return {
    plannedTrades,
    totalProfit,
  };
};

const calculateBestRun = (routes: BestRoute[]): BestRun | null => {
  if (routes.length === 0 || !WAGON_HOME_LOCATION || !routeGraph.has(WAGON_HOME_LOCATION.id)) {
    return null;
  }

  let bestRun: BestRun | null = null;

  const considerPath = (nodePath: string[]) => {
    const start = locationById.get(nodePath[0]);
    const end = locationById.get(nodePath[nodePath.length - 1]);

    if (!start || !end) {
      return;
    }

    const scored = planTradesForNodePath(nodePath, routes);
    if (scored.totalProfit <= 0) {
      return;
    }

    const candidate: BestRun = {
      nodePath: [...nodePath],
      plannedTrades: scored.plannedTrades,
      totalProfit: scored.totalProfit,
      start,
      end,
    };

    if (
      !bestRun ||
      candidate.totalProfit > bestRun.totalProfit ||
      (candidate.totalProfit === bestRun.totalProfit &&
        candidate.plannedTrades.length > bestRun.plannedTrades.length) ||
      (candidate.totalProfit === bestRun.totalProfit &&
        candidate.plannedTrades.length === bestRun.plannedTrades.length &&
        candidate.nodePath.length < bestRun.nodePath.length)
    ) {
      bestRun = candidate;
    }
  };

  const search = (currentId: string, nodePath: string[], usedMask: number) => {
    considerPath(nodePath);

    for (const neighborId of routeGraph.get(currentId) ?? []) {
      const bit = directedEdgeBitIndex.get(`${currentId}->${neighborId}`);
      if (bit === undefined) {
        continue;
      }

      if ((usedMask & (1 << bit)) !== 0) {
        continue;
      }

      search(neighborId, [...nodePath, neighborId], usedMask | (1 << bit));
    }
  };

  search(WAGON_HOME_LOCATION.id, [WAGON_HOME_LOCATION.id], 0);

  return bestRun;
};

const buildBestRunSteps = (bestRun: BestRun): BestRunStep[] =>
  bestRun.nodePath
    .map((locationId, index) => {
      const location = locationById.get(locationId);
      if (!location) {
        return null;
      }

      const nextLocationId = bestRun.nodePath[index + 1];
      const nextLocation = nextLocationId ? (locationById.get(nextLocationId) ?? null) : null;

      return {
        index,
        location,
        nextLocation,
        buys: bestRun.plannedTrades.filter((trade) => trade.buyStepIndex === index),
        sells: bestRun.plannedTrades.filter((trade) => trade.sellStepIndex === index),
      } satisfies BestRunStep;
    })
    .filter((step): step is BestRunStep => step !== null);

export default function Home() {
  const { isMobile, setOpenMobile } = useSidebar();
  const [selectedLocation, setSelectedLocation] = useState<Location | null>(null);
  const [allTrades, setAllTrades] = useState<GoodsByLocation>(() => buildInitialTrades(locations));

  useEffect(() => {
    setAllTrades(loadTradesFromStorage(locations, window.localStorage));
  }, []);

  const routes = useMemo(() => calculateBestRoutes(allTrades), [allTrades]);
  const bestRun = useMemo(() => calculateBestRun(routes), [routes]);

  const selectLocation = (location: Location) => {
    setSelectedLocation(location);
    if (isMobile) setOpenMobile(true);
  };

  const updateLocationTrades = (locationId: string, nextTrades: StoredGoods) => {
    saveStoredGoods(locationId, nextTrades);
    setAllTrades((current) => ({
      ...current,
      [locationId]: nextTrades,
    }));
  };

  const buttons = locations.map((location) => {
    if (!location.position) return null;
    const [x, y] = location.position;
    const relativeX = (x / MAP_WIDTH) * 100;
    const relativeY = (y / MAP_HEIGHT) * 100;

    return (
      <Tooltip key={location.id}>
        <TooltipTrigger
          className="absolute z-20 -translate-x-1/2 -translate-y-1/2 opacity-70 transition hover:opacity-100"
          style={{
            left: `${relativeX}%`,
            top: `${relativeY}%`,
          }}
          asChild
        >
          <Button
            variant="outline"
            size="icon"
            aria-label={`Select ${location.name}${location.character ? ` · ${location.character}` : ""}`}
            onClick={() => selectLocation(location)}
          >
            <IconMapPin />
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          {location.name}
          {location.character ? ` · ${location.character}` : ""}
        </TooltipContent>
      </Tooltip>
    );
  });

  const logPosition: MouseEventHandler<HTMLDivElement> = ({ clientX, clientY }) => {
    const scale = MAP_HEIGHT / window.innerHeight;
    console.log([Math.round(scale * clientX), Math.round(scale * clientY)].join(", "));
  };

  return (
    <>
      <SidebarTrigger
        aria-label="Open trader directory"
        className="fixed right-3 top-3 z-30 bg-background md:hidden"
      />
      <div className="min-h-screen min-w-screen max-h-screen max-w-screen overflow-hidden bg-[radial-gradient(circle_at_top,#f3eee4_0%,#ddd8ca_46%,#c4cec8_100%)]">
        <div
          className={
            "relative max-h-screen max-w-full aspect-2500/2168 h-unset w-auto " + styles.OverlapGrid
          }
        >
          <Image
            src="/cdfullsizemap.webp"
            alt="Map with trading location markers"
            width={MAP_WIDTH}
            height={MAP_HEIGHT}
            priority
            className="h-full w-full"
          />
          <TradeRouteOverlay bestRun={bestRun} />
          <div className="relative z-10 h-full w-full border border-black/20" onClick={logPosition}>
            {buttons}
          </div>
        </div>
      </div>
      <Sidebar side="right" variant="floating">
        <TraderDirectory selectedId={selectedLocation?.id} onSelect={selectLocation} />
        <SidebarSeparator />
        {selectedLocation ? (
          <SelectedLocationSidebarItems
            location={selectedLocation}
            goods={allTrades[selectedLocation.id] ?? createEmptyStoredGoods()}
            onChange={(nextGoods) => updateLocationTrades(selectedLocation.id, nextGoods)}
            onClear={() => setSelectedLocation(null)}
            routeCount={
              bestRun?.plannedTrades.filter(
                (trade) =>
                  trade.route.buyFrom.id === selectedLocation.id ||
                  trade.route.sellTo.id === selectedLocation.id,
              ).length ?? 0
            }
          />
        ) : (
          <RouteSummarySidebar bestRun={bestRun} />
        )}
      </Sidebar>
      <GoodsCatalog />
    </>
  );
}

const TradeRouteOverlay = ({ bestRun }: { bestRun: BestRun | null }) => {
  if (!bestRun) {
    return null;
  }

  const points = toLocationPoints(bestRun.nodePath);
  if (points.length < 2) {
    return null;
  }

  const totalLength = getPolylineLength(points);
  const midPoint = getPointAlongPolyline(points, totalLength / 2);
  const midAngle = getDirectionAngleAtDistance(points, totalLength / 2);
  const labelOffsetX = Math.cos(midAngle + Math.PI / 2) * 36;
  const labelOffsetY = Math.sin(midAngle + Math.PI / 2) * 36;
  const startLabelPoint = getPointAlongPolyline(points, Math.min(60, totalLength * 0.12));
  const endLabelPoint = getPointAlongPolyline(
    points,
    Math.max(totalLength - 60, totalLength * 0.88),
  );
  const pathValue = points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
    .join(" ");
  const firstPoint = points[0];
  const lastPoint = points[points.length - 1];
  const overlayColor = "#9a3412";

  return (
    <svg
      viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
      className="pointer-events-none absolute inset-0 z-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <marker
          id="best-run-arrow"
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="5"
          markerHeight="5"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill={overlayColor} />
        </marker>
      </defs>
      <path
        d={pathValue}
        stroke={overlayColor}
        strokeWidth="12"
        strokeOpacity="0.82"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        markerEnd="url(#best-run-arrow)"
      />
      {points.map((point, index) => (
        <circle
          key={`${point.x}-${point.y}-${index}`}
          cx={point.x}
          cy={point.y}
          r={index === 0 || index === points.length - 1 ? 13 : 8}
          fill={overlayColor}
          fillOpacity={index === 0 || index === points.length - 1 ? "0.95" : "0.55"}
        />
      ))}
      <text
        x={startLabelPoint.x}
        y={startLabelPoint.y}
        textAnchor="middle"
        dominantBaseline="central"
        fill={overlayColor}
        className="font-sans text-[24px] font-semibold"
      >
        Start
      </text>
      <text
        x={endLabelPoint.x}
        y={endLabelPoint.y}
        textAnchor="middle"
        dominantBaseline="central"
        fill={overlayColor}
        className="font-sans text-[24px] font-semibold"
      >
        End
      </text>
      <text
        x={midPoint.x + labelOffsetX}
        y={midPoint.y + labelOffsetY}
        textAnchor="middle"
        dominantBaseline="central"
        fill={overlayColor}
        className="font-sans text-[38px] font-semibold"
      >
        Best Run
      </text>
    </svg>
  );
};

const TraderDirectory = ({
  selectedId,
  onSelect,
}: {
  selectedId?: string;
  onSelect: (location: Location) => void;
}) => {
  const [query, setQuery] = useState("");
  const matches = locations.filter((location) => {
    const goods = location.catalog?.inventory
      .map((entry) => packagedGoods.find((good) => good.value === entry.good)?.name)
      .join(" ");
    return [
      location.name,
      location.character,
      regionLabels[location.region],
      location.catalog?.description,
      location.catalog?.area,
      factionMap[location.faction],
      goods,
    ]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase());
  });

  return (
    <SidebarHeader className="gap-2">
      <div className="text-base font-semibold">Traders & trade goods</div>
      <Input
        aria-label="Search traders and trade goods"
        placeholder="Trader, place, faction or good"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <select
        aria-label="Select trader"
        className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
        value={matches.some((location) => location.id === selectedId) ? selectedId : ""}
        onChange={(event) => {
          const location = locationById.get(event.target.value);
          if (location) onSelect(location);
        }}
      >
        <option value="">Choose a trader ({matches.length})</option>
        {matches.map((location) => (
          <option key={location.id} value={location.id}>
            {location.name}
            {location.character && location.character !== "Trade Manager"
              ? ` · ${location.character}`
              : ""}
          </option>
        ))}
      </select>
      {matches.length === 0 ? (
        <span className="text-sm text-muted-foreground">No matching traders.</span>
      ) : null}
      <span className="text-xs text-muted-foreground">
        {locations.length} locations · {packagedGoods.length} goods · refreshed{" "}
        {tradeDataSource.scrapedAt}
      </span>
    </SidebarHeader>
  );
};

const SourceInventory = ({ trader }: { trader: CatalogTrader }) => (
  <SidebarGroup>
    <SidebarGroupLabel>Catalog inventory</SidebarGroupLabel>
    <SidebarGroupContent>
      <p className="px-2 pb-2 text-xs text-muted-foreground">
        Reference prices in camp funds; restocks every {trader.restockDays} days. Confirm live
        quotes and stock before planning. A dash means stock is unspecified. Buy prices must be
        entered from your game.
      </p>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Good</TableHead>
            <TableHead>Price</TableHead>
            <TableHead>Stock</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {trader.inventory.map((entry, index) => {
            const good = packagedGoods.find((good) => good.value === entry.good)!;
            return (
              <TableRow key={`${entry.good}-${index}`}>
                <TableCell>
                  <a
                    href={good.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-2"
                  >
                    {good.name}
                  </a>
                  <div className="text-xs text-muted-foreground">{good.stackSize} per slot</div>
                </TableCell>
                <TableCell>{entry.price.toLocaleString("en-GB")}</TableCell>
                <TableCell>{entry.quantity ?? "—"}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </SidebarGroupContent>
  </SidebarGroup>
);

const SelectedLocationSidebarItems = ({
  location,
  goods,
  onChange,
  onClear,
  routeCount,
}: {
  location: Location;
  goods: StoredGoods;
  onChange: (nextGoods: StoredGoods) => void;
  onClear: () => void;
  routeCount: number;
}) => {
  const traderSummary = useMemo(() => {
    const validBuying = goods.buying.filter(
      (entry) => entry.good.trim() && entry.price !== null,
    ).length;
    const validSelling = goods.selling.filter(
      (entry) => entry.good.trim() && entry.price !== null && entry.quantity !== null,
    ).length;

    return `${validBuying} buys from you, ${validSelling} sells to you`;
  }, [goods]);

  const updateBuying = (id: string, updater: (entry: TraderBuyOrder) => TraderBuyOrder) => {
    onChange({
      ...goods,
      buying: goods.buying.map((entry) => (entry.id === id ? updater(entry) : entry)),
    });
  };

  const updateSelling = (id: string, updater: (entry: TraderSellOrder) => TraderSellOrder) => {
    onChange({
      ...goods,
      selling: goods.selling.map((entry) => (entry.id === id ? updater(entry) : entry)),
    });
  };

  return (
    <>
      <SidebarHeader className="gap-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-base font-semibold">{location.name}</div>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onClear}
            aria-label="Clear selected trade center"
          >
            <IconX />
          </Button>
        </div>
        <span className="text-sm text-muted-foreground">
          {regionLabels[location.region]} · {typeLabels[location.type]}
        </span>
        {location.character ? (
          <span className="text-sm font-medium">
            {location.character} · {factionMap[location.faction]}
          </span>
        ) : null}
        {location.catalog ? (
          <>
            <p className="text-xs text-muted-foreground">{location.catalog.description}</p>
            <a
              href={location.catalog.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="text-xs underline underline-offset-2"
            >
              Source: gaming.tools
              {location.catalog.gameVersion ? ` · v${location.catalog.gameVersion}` : ""}
            </a>
            {location.catalog.sourceUpdatedAt ? (
              <span className="text-xs text-muted-foreground">
                Source updated {location.catalog.sourceUpdatedAt}
              </span>
            ) : null}
            {location.catalog.sourceLanguage === "ko" ? (
              <span className="text-xs text-muted-foreground">
                Location description translated from the Korean source; place names may differ in
                game.
              </span>
            ) : null}
          </>
        ) : (
          <span className="text-xs text-muted-foreground">
            Existing map location; catalog data unavailable.
          </span>
        )}
        {!location.position ? (
          <span className="text-xs text-muted-foreground">Map coordinates unavailable.</span>
        ) : null}
        {!routeGraph.has(location.id) ? (
          <span className="text-xs text-muted-foreground">
            This trader has no mapped road connection and is excluded from route planning.
          </span>
        ) : null}
        <span className="text-sm text-muted-foreground">{traderSummary}</span>
        <span className="text-sm text-muted-foreground">
          {routeCount} planned trade{routeCount === 1 ? "" : "s"} use this trader on the best run
        </span>
      </SidebarHeader>
      <SidebarSeparator />
      <SidebarContent>
        {location.catalog ? (
          <>
            <SourceInventory trader={location.catalog} />
            <SidebarSeparator />
          </>
        ) : null}
        <SidebarGroup>
          <SidebarGroupLabel>Goods This Trader Buys From You</SidebarGroupLabel>
          <SidebarGroupContent>
            <BuyingGoodsTable
              goods={goods.buying}
              onAdd={() =>
                onChange({
                  ...goods,
                  buying: [...goods.buying, emptyBuyOrder()],
                })
              }
              onChange={updateBuying}
              onRemove={(id) =>
                onChange({
                  ...goods,
                  buying: goods.buying.filter((entry) => entry.id !== id),
                })
              }
            />
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarSeparator />
        <SidebarGroup>
          <SidebarGroupLabel>Goods This Trader Sells To You</SidebarGroupLabel>
          <SidebarGroupContent>
            <SellingGoodsTable
              goods={goods.selling}
              onAdd={() =>
                onChange({
                  ...goods,
                  selling: [...goods.selling, emptySellOrder()],
                })
              }
              onChange={updateSelling}
              onRemove={(id) =>
                onChange({
                  ...goods,
                  selling: goods.selling.filter((entry) => entry.id !== id),
                })
              }
            />
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </>
  );
};

const RouteSummarySidebar = ({ bestRun }: { bestRun: BestRun | null }) => {
  if (!bestRun) {
    return (
      <>
        <SidebarHeader className="gap-2">
          <span className="text-base font-semibold">Best Run</span>
          <span className="text-sm text-muted-foreground">
            Add buying and selling data to connected locations to generate a profitable route.
          </span>
        </SidebarHeader>
      </>
    );
  }

  return (
    <>
      <SidebarHeader className="gap-2">
        <span className="text-base font-semibold">Best Run</span>
        <span className="text-sm text-muted-foreground">
          A single traversable route that starts from the Hernand trading center and captures the
          highest total profit from your current data.
        </span>
        <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
          <IconRoute className="size-4" />
          {bestRun.start.name} to {bestRun.end.name} · {bestRun.totalProfit} total profit
        </span>
        <span className="text-sm text-muted-foreground">
          {bestRun.plannedTrades.length} cargo move{bestRun.plannedTrades.length === 1 ? "" : "s"}{" "}
          across {bestRun.nodePath.length} stops · {WAGON_SLOT_COUNT} slots max
        </span>
      </SidebarHeader>
      <SidebarSeparator />
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Route Walkthrough</SidebarGroupLabel>
          <SidebarGroupContent>
            <BestRunItinerary bestRun={bestRun} />
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </>
  );
};

const BestRunItinerary = ({ bestRun }: { bestRun: BestRun }) => {
  const steps = buildBestRunSteps(bestRun);

  if (bestRun.plannedTrades.length === 0) {
    return (
      <div className="px-4 py-3 text-sm text-muted-foreground">
        No profitable trades fit on the current best run yet.
      </div>
    );
  }

  return (
    <div className="space-y-3 px-3 py-2">
      {steps.map((step) => (
        <div
          key={`${step.location.id}-${step.index}`}
          className="border border-border bg-background/70 p-3"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="font-medium">
              Step {step.index + 1}: {step.index === 0 ? "Start at" : "Arrive at"}{" "}
              {step.location.name}
            </div>
            <div className="text-xs text-muted-foreground">
              {regionLabels[step.location.region]}
            </div>
          </div>

          <div className="mt-2 space-y-1 text-sm text-muted-foreground">
            {step.buys.length === 0 && step.sells.length === 0 ? (
              <div>Pass through this stop without trading.</div>
            ) : null}

            {step.buys.map((route) => (
              <div key={`buy-${route.route.good}`}>
                Buy {route.units} {route.route.goodName} at {route.route.buyPrice} from{" "}
                {route.route.buyFrom.name} using {route.slots} slot{route.slots === 1 ? "" : "s"}.
              </div>
            ))}

            {step.sells.map((route) => (
              <div key={`sell-${route.route.good}`}>
                Sell {route.units} {route.route.goodName} at {route.route.sellPrice} to{" "}
                {route.route.sellTo.name} for +{route.profit} profit.
              </div>
            ))}

            {step.nextLocation ? (
              <div className="pt-1 font-medium text-foreground">
                Next destination: {step.nextLocation.name}
              </div>
            ) : (
              <div className="pt-1 font-medium text-foreground">Route ends here.</div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

const BuyingGoodsTable = ({
  goods,
  onAdd,
  onChange,
  onRemove,
}: {
  goods: TraderBuyOrder[];
  onAdd: () => void;
  onChange: (id: string, updater: (entry: TraderBuyOrder) => TraderBuyOrder) => void;
  onRemove: (id: string) => void;
}) => {
  return (
    <div className="space-y-3">
      <Table>
        <TableCaption>
          Buying is unlimited volume, so each row only needs a good and price.
        </TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Good</TableHead>
            <TableHead>Price</TableHead>
            <TableHead className="w-[56px] text-right"> </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {goods.length === 0 ? (
            <TableRow>
              <TableCell colSpan={3} className="py-6 text-center text-muted-foreground">
                No buy orders yet.
              </TableCell>
            </TableRow>
          ) : (
            goods.map((entry) => (
              <TableRow key={entry.id}>
                <TableCell>
                  <Input
                    list="goods-catalog"
                    value={entry.good}
                    onChange={(event) =>
                      onChange(entry.id, (current) => ({
                        ...current,
                        good: event.target.value,
                      }))
                    }
                    onBlur={() =>
                      onChange(entry.id, (current) => ({
                        ...current,
                        good: normalizeGoodInput(current.good),
                      }))
                    }
                    placeholder="flour"
                  />
                </TableCell>
                <TableCell>
                  <Input
                    type="number"
                    inputMode="decimal"
                    value={entry.price ?? ""}
                    onChange={(event) =>
                      onChange(entry.id, (current) => ({
                        ...current,
                        price: parseNumberInput(event.target.value),
                      }))
                    }
                    placeholder="0"
                  />
                </TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="icon" onClick={() => onRemove(entry.id)}>
                    <IconTrash />
                  </Button>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
      <Button variant="outline" className="w-full justify-center" onClick={onAdd}>
        <IconPlus />
        Add buy order
      </Button>
    </div>
  );
};

const SellingGoodsTable = ({
  goods,
  onAdd,
  onChange,
  onRemove,
}: {
  goods: TraderSellOrder[];
  onAdd: () => void;
  onChange: (id: string, updater: (entry: TraderSellOrder) => TraderSellOrder) => void;
  onRemove: (id: string) => void;
}) => {
  return (
    <div className="space-y-3">
      <Table>
        <TableCaption>
          Selling has limited stock, so these rows track the good, price, and quantity available.
        </TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Good</TableHead>
            <TableHead>Price</TableHead>
            <TableHead>Qty</TableHead>
            <TableHead className="w-[56px] text-right"> </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {goods.length === 0 ? (
            <TableRow>
              <TableCell colSpan={4} className="py-6 text-center text-muted-foreground">
                No stock entries yet.
              </TableCell>
            </TableRow>
          ) : (
            goods.map((entry) => (
              <TableRow key={entry.id}>
                <TableCell>
                  <Input
                    list="goods-catalog"
                    value={entry.good}
                    onChange={(event) =>
                      onChange(entry.id, (current) => ({
                        ...current,
                        good: event.target.value,
                      }))
                    }
                    onBlur={() =>
                      onChange(entry.id, (current) => ({
                        ...current,
                        good: normalizeGoodInput(current.good),
                      }))
                    }
                    placeholder="gun"
                  />
                </TableCell>
                <TableCell>
                  <Input
                    type="number"
                    inputMode="decimal"
                    value={entry.price ?? ""}
                    onChange={(event) =>
                      onChange(entry.id, (current) => ({
                        ...current,
                        price: parseNumberInput(event.target.value),
                      }))
                    }
                    placeholder="0"
                  />
                </TableCell>
                <TableCell>
                  <Input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    step="1"
                    value={entry.quantity ?? ""}
                    onChange={(event) =>
                      onChange(entry.id, (current) => ({
                        ...current,
                        quantity: parseNumberInput(event.target.value),
                      }))
                    }
                    placeholder="0"
                  />
                </TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="icon" onClick={() => onRemove(entry.id)}>
                    <IconTrash />
                  </Button>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
      <Button variant="outline" className="w-full justify-center" onClick={onAdd}>
        <IconPlus />
        Add stock entry
      </Button>
    </div>
  );
};

const GoodsCatalog = () => {
  return (
    <datalist id="goods-catalog">
      {packagedGoods.map((good) => (
        <option key={good.value} value={good.value}>
          {good.name}
        </option>
      ))}
    </datalist>
  );
};
