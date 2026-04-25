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
import { locations, regionLabels, type Location, typeLabels } from "./locations";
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

type GoodsByLocation = Record<string, StoredGoods>;

type BestRoute = {
  good: GoodsKey;
  goodName: string;
  buyFrom: Location;
  sellTo: Location;
  buyPrice: number;
  sellPrice: number;
  profit: number;
  color: string;
};

const createEmptyStoredGoods = (): StoredGoods => ({
  buying: [],
  selling: [],
});

const getStorageKey = (locationId: string) => `trades:${locationId}`;

const buildInitialTrades = (): GoodsByLocation =>
  Object.fromEntries(locations.map((location) => [location.id, createEmptyStoredGoods()]));

const parseStoredGoods = (value: string | null): StoredGoods => {
  if (!value) {
    return createEmptyStoredGoods();
  }

  try {
    const parsed = JSON.parse(value) as unknown;

    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "data" in parsed &&
      typeof parsed.data === "object" &&
      parsed.data !== null
    ) {
      const nested = parsed.data as Partial<StoredGoods>;

      return {
        buying: Array.isArray(nested.buying) ? nested.buying : [],
        selling: Array.isArray(nested.selling) ? nested.selling : [],
      };
    }

    if (typeof parsed !== "object" || parsed === null) {
      return createEmptyStoredGoods();
    }

    const base = parsed as Partial<StoredGoods>;

    return {
      buying: Array.isArray(base.buying) ? base.buying : [],
      selling: Array.isArray(base.selling) ? base.selling : [],
    };
  } catch {
    return createEmptyStoredGoods();
  }
};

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
  const trimmed = value.trim();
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

const loadTradesFromStorage = (): GoodsByLocation => {
  const next = buildInitialTrades();

  for (const location of locations) {
    next[location.id] = parseStoredGoods(window.localStorage.getItem(getStorageKey(location.id)));
  }

  return next;
};

const calculateBestRoutes = (allTrades: GoodsByLocation): BestRoute[] => {
  const routes: BestRoute[] = [];

  packagedGoods.forEach((good, index) => {
      let bestBuy:
        | {
            location: Location;
            price: number;
          }
        | undefined;

      let bestSell:
        | {
            location: Location;
            price: number;
          }
        | undefined;

      for (const location of locations) {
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
        profit,
        color: ROUTE_COLORS[index % ROUTE_COLORS.length],
      });
    });

  return routes.sort((left, right) => right.profit - left.profit);
};

export default function Home() {
  const [selectedLocation, setSelectedLocation] = useState<Location | null>(null);
  const [allTrades, setAllTrades] = useState<GoodsByLocation>(buildInitialTrades);

  useEffect(() => {
    setAllTrades(loadTradesFromStorage());
  }, []);

  const routes = useMemo(() => calculateBestRoutes(allTrades), [allTrades]);

  const updateLocationTrades = (locationId: string, nextTrades: StoredGoods) => {
    saveStoredGoods(locationId, nextTrades);
    setAllTrades((current) => ({
      ...current,
      [locationId]: nextTrades,
    }));
  };

  const buttons = locations.map((location) => {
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
          <Button variant="outline" size="icon" onClick={() => setSelectedLocation(location)}>
            <IconMapPin />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{location.name}</TooltipContent>
      </Tooltip>
    );
  });

  const logPosition: MouseEventHandler<HTMLDivElement> = ({ clientX, clientY }) => {
    const scale = MAP_HEIGHT / window.innerHeight;
    console.log([Math.round(scale * clientX), Math.round(scale * clientY)].join(", "));
  };

  return (
    <>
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
          {/* <TradeRouteOverlay routes={routes} /> */}
          <div className="relative z-10 h-full w-full border border-black/20" onClick={logPosition}>
            {buttons}
          </div>
        </div>
      </div>
      <Sidebar side="right" variant="floating">
        {selectedLocation ? (
          <SelectedLocationSidebarItems
            location={selectedLocation}
            goods={allTrades[selectedLocation.id] ?? createEmptyStoredGoods()}
            onChange={(nextGoods) => updateLocationTrades(selectedLocation.id, nextGoods)}
            onClear={() => setSelectedLocation(null)}
            routeCount={routes.filter(
              (route) =>
                route.buyFrom.id === selectedLocation.id || route.sellTo.id === selectedLocation.id,
            ).length}
          />
        ) : (
          <RouteSummarySidebar routes={routes} />
        )}
      </Sidebar>
      <GoodsCatalog />
    </>
  );
}

const TradeRouteOverlay = ({ routes }: { routes: BestRoute[] }) => {
  if (routes.length === 0) {
    return null;
  }

  return (
    <svg
      viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
      className="pointer-events-none absolute inset-0 z-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        {routes.map((route) => (
          <marker
            key={`marker-${route.good}`}
            id={`route-arrow-${route.good}`}
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill={route.color} />
          </marker>
        ))}
      </defs>
      {routes.map((route) => {
        const [x1, y1] = route.buyFrom.position;
        const [x2, y2] = route.sellTo.position;
        const midX = (x1 + x2) / 2;
        const midY = (y1 + y2) / 2;
        const angle = Math.atan2(y2 - y1, x2 - x1);
        const labelOffsetX = Math.cos(angle + Math.PI / 2) * 34;
        const labelOffsetY = Math.sin(angle + Math.PI / 2) * 34;
        const startLabelX = x1 + Math.cos(angle) * 42;
        const startLabelY = y1 + Math.sin(angle) * 42;
        const endLabelX = x2 - Math.cos(angle) * 42;
        const endLabelY = y2 - Math.sin(angle) * 42;

        return (
          <g key={route.good}>
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={route.color}
              strokeWidth="10"
              strokeOpacity="0.7"
              strokeLinecap="round"
              markerEnd={`url(#route-arrow-${route.good})`}
            />
            <circle cx={x1} cy={y1} r="12" fill={route.color} fillOpacity="0.95" />
            <circle cx={x2} cy={y2} r="12" fill={route.color} fillOpacity="0.95" />
            <text
              x={startLabelX}
              y={startLabelY}
              textAnchor="middle"
              dominantBaseline="central"
              fill={route.color}
              className="font-sans text-[24px] font-semibold"
            >
              Buy
            </text>
            <text
              x={endLabelX}
              y={endLabelY}
              textAnchor="middle"
              dominantBaseline="central"
              fill={route.color}
              className="font-sans text-[24px] font-semibold"
            >
              Sell
            </text>
            <text
              x={midX + labelOffsetX}
              y={midY + labelOffsetY}
              textAnchor="middle"
              dominantBaseline="central"
              fill={route.color}
              className="font-sans text-[42px] font-semibold"
            >
              {route.goodName}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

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
    const validBuying = goods.buying.filter((entry) => entry.good.trim() && entry.price !== null).length;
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
        <span className="text-sm text-muted-foreground">{traderSummary}</span>
        <span className="text-sm text-muted-foreground">{routeCount} route lines touch this trader</span>
      </SidebarHeader>
      <SidebarSeparator />
      <SidebarContent>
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

const RouteSummarySidebar = ({ routes }: { routes: BestRoute[] }) => {
  return (
    <>
      <SidebarHeader className="gap-2">
        <span className="text-base font-semibold">Trade Routes</span>
        <span className="text-sm text-muted-foreground">
          Click a tradepost marker to edit what that trader buys and sells.
        </span>
        <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
          <IconRoute className="size-4" />
          {routes.length} profitable route{routes.length === 1 ? "" : "s"} currently visible on the map
        </span>
      </SidebarHeader>
      <SidebarSeparator />
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Best Routes By Good</SidebarGroupLabel>
          <SidebarGroupContent>
            <BestRoutesTable routes={routes} />
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </>
  );
};

const BestRoutesTable = ({ routes }: { routes: BestRoute[] }) => {
  if (routes.length === 0) {
    return (
      <div className="px-4 py-3 text-sm text-muted-foreground">
        No profitable routes yet. Add buying and selling data to locations to populate the map and
        this summary.
      </div>
    );
  }

  return (
    <Table>
      <TableCaption>
        Each route connects the cheapest known source to the highest-paying buyer for that good.
      </TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>Good</TableHead>
          <TableHead>Buy</TableHead>
          <TableHead>Sell</TableHead>
          <TableHead className="text-right">Profit</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {routes.map((route) => (
          <TableRow key={route.good}>
            <TableCell>
              <div className="flex items-center gap-2">
                <span
                  className="inline-block size-2.5 shrink-0"
                  style={{ backgroundColor: route.color }}
                  aria-hidden="true"
                />
                <span>{route.goodName}</span>
              </div>
            </TableCell>
            <TableCell>
              <div>{route.buyFrom.name}</div>
              <div className="text-muted-foreground">{route.buyPrice}</div>
            </TableCell>
            <TableCell>
              <div>{route.sellTo.name}</div>
              <div className="text-muted-foreground">{route.sellPrice}</div>
            </TableCell>
            <TableCell className="text-right font-medium">{route.profit}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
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
        <TableCaption>Buying is unlimited volume, so each row only needs a good and price.</TableCaption>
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
