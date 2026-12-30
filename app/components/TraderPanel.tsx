"use client";

import { IconCheck, IconPlus, IconRoute, IconTrash, IconX } from "@tabler/icons-react";
import { useMemo } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { goodName, goods, goodsByKey } from "../data/goods";
import {
  emptyBuyOrder,
  emptySellOrder,
  type StoredGoods,
  type TraderBuyOrder,
  type TraderSellOrder,
} from "../data/orders";
import {
  kindLabels,
  type RoyalRequest,
  type TradeLine,
  type Trader,
  locationById,
  traderLabel,
  traders,
} from "../data/traders";
import { asGoodsKey } from "../lib/planner";
import { getRoute } from "../lib/routing";
import { formatDistance, formatLinePrice, formatTravelTime, KindDot, PriceHint } from "./common";

const parseNumber = (value: string): number | null => {
  if (!value.trim()) {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const normaliseGood = (value: string) => asGoodsKey(value) ?? value.trim();

type TraderPanelProps = {
  speedKmh: number;
  trader: Trader;
  goodsData: StoredGoods;
  startId: string;
  onChange: (next: StoredGoods) => void;
  onClose: () => void;
  onSelect: (traderId: string) => void;
  onShowRoute: (fromId: string, toId: string) => void;
};

export const TraderPanel = ({
  speedKmh,
  trader,
  goodsData,
  startId,
  onChange,
  onClose,
  onSelect,
  onShowRoute,
}: TraderPanelProps) => {
  const nearest = useMemo(() => {
    return traders
      .filter((other) => other.id !== trader.id && other.kind !== "stall")
      .map((other) => ({ other, route: getRoute(trader.id, other.id) }))
      .filter((entry) => entry.route)
      .sort((left, right) => left.route!.distance - right.route!.distance)
      .slice(0, 8);
  }, [trader.id]);

  const fromStart = trader.id === startId ? null : getRoute(startId, trader.id);
  const startTrader = locationById.get(startId);

  const updateBuying = (id: string, patch: Partial<TraderBuyOrder>) =>
    onChange({
      ...goodsData,
      buying: goodsData.buying.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)),
    });

  const updateSelling = (id: string, patch: Partial<TraderSellOrder>) =>
    onChange({
      ...goodsData,
      selling: goodsData.selling.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)),
    });

  const enteredBuys = new Set(goodsData.buying.map((entry) => asGoodsKey(entry.good)));
  const enteredSells = new Set(goodsData.selling.map((entry) => asGoodsKey(entry.good)));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 text-base font-semibold">
            <KindDot trader={trader} />
            <span className="truncate">{traderLabel(trader)}</span>
          </div>
          <div className="text-xs text-muted-foreground">
            {kindLabels[trader.kind]} · {trader.region}
            {trader.hasProperName && !trader.name.includes(trader.place)
              ? ` · near ${trader.place}`
              : ""}
          </div>
          {trader.npc || trader.faction ? (
            <div className="text-xs text-muted-foreground">
              {[trader.npc && `Trader: ${trader.npc}`, trader.faction].filter(Boolean).join(" · ")}
            </div>
          ) : null}
          {trader.unlock ? (
            <div className="text-xs text-amber-300">Unlock: {trader.unlock}</div>
          ) : null}
          {trader.notes ? (
            <div className="text-xs text-muted-foreground">{trader.notes}</div>
          ) : null}
        </div>
        <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close trader">
          <IconX />
        </Button>
      </div>

      {fromStart && startTrader ? (
        <button
          type="button"
          className="flex items-center gap-2 border border-border bg-muted/40 px-2 py-1.5 text-left text-xs hover:bg-muted"
          onClick={() => onShowRoute(startId, trader.id)}
        >
          <IconRoute className="size-4 shrink-0" />
          <span>
            {formatDistance(fromStart.distance)} · {formatTravelTime(fromStart.distance, speedKmh)}{" "}
            from {traderLabel(startTrader)}
            {fromStart.offRoad > fromStart.distance * 0.2
              ? ` (${Math.round((fromStart.offRoad / fromStart.distance) * 100)}% off-road)`
              : ""}
          </span>
        </button>
      ) : (
        <p className="text-xs text-muted-foreground">
          {trader.kind === "island"
            ? "Reached by ship. Island posts are not part of wagon runs."
            : "No connected wagon route found on the map."}
        </p>
      )}

      <GameDataLines
        title={
          trader.sells[0]?.observed
            ? "Sells to you · observed prices"
            : "Sells to you · game-data ranges"
        }
        lines={trader.sells}
        quantityLabel="Stock"
        entered={enteredSells}
        onAdd={(key) =>
          onChange({ ...goodsData, selling: [...goodsData.selling, emptySellOrder(key)] })
        }
      />
      <GameDataLines
        title={
          trader.kind === "island"
            ? "Buys from you · observed prices"
            : "Buys from you · game-data ranges"
        }
        lines={trader.buys}
        quantityLabel="Cap"
        entered={enteredBuys}
        onAdd={(key) =>
          onChange({ ...goodsData, buying: [...goodsData.buying, emptyBuyOrder(key)] })
        }
      />
      {trader.royalRequests.length > 0 ? (
        <RoyalRequests
          requests={trader.royalRequests}
          entered={enteredBuys}
          onAdd={(key) =>
            onChange({ ...goodsData, buying: [...goodsData.buying, emptyBuyOrder(key)] })
          }
        />
      ) : null}
      {trader.sells.length === 0 &&
      trader.buys.length === 0 &&
      trader.royalRequests.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          No game-data stock list for this trader — enter what you see in game below.
        </p>
      ) : null}

      <section className="space-y-2">
        <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Live prices · you buy here
        </h3>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Good</TableHead>
              <TableHead className="w-24">Price</TableHead>
              <TableHead className="w-20">Qty</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {goodsData.selling.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="py-4 text-center text-muted-foreground">
                  No stock entered.
                </TableCell>
              </TableRow>
            ) : (
              goodsData.selling.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="align-top">
                    <GoodInput
                      value={entry.good}
                      onChange={(good) => updateSelling(entry.id, { good })}
                    />
                  </TableCell>
                  <TableCell className="align-top">
                    <Input
                      type="number"
                      inputMode="decimal"
                      value={entry.price ?? ""}
                      onChange={(event) =>
                        updateSelling(entry.id, { price: parseNumber(event.target.value) })
                      }
                      placeholder="0"
                    />
                    <PriceHint good={asGoodsKey(entry.good) ?? ""} price={entry.price} />
                  </TableCell>
                  <TableCell className="align-top">
                    <Input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      value={entry.quantity ?? ""}
                      onChange={(event) =>
                        updateSelling(entry.id, { quantity: parseNumber(event.target.value) })
                      }
                      placeholder="0"
                    />
                  </TableCell>
                  <TableCell className="align-top">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Remove stock entry"
                      onClick={() =>
                        onChange({
                          ...goodsData,
                          selling: goodsData.selling.filter((item) => item.id !== entry.id),
                        })
                      }
                    >
                      <IconTrash />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() =>
            onChange({ ...goodsData, selling: [...goodsData.selling, emptySellOrder()] })
          }
        >
          <IconPlus /> Add stock entry
        </Button>
      </section>

      <section className="space-y-2">
        <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Live prices · you sell here
        </h3>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Good</TableHead>
              <TableHead className="w-24">Price</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {goodsData.buying.length === 0 ? (
              <TableRow>
                <TableCell colSpan={3} className="py-4 text-center text-muted-foreground">
                  No buy prices entered.
                </TableCell>
              </TableRow>
            ) : (
              goodsData.buying.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="align-top">
                    <GoodInput
                      value={entry.good}
                      onChange={(good) => updateBuying(entry.id, { good })}
                    />
                  </TableCell>
                  <TableCell className="align-top">
                    <Input
                      type="number"
                      inputMode="decimal"
                      value={entry.price ?? ""}
                      onChange={(event) =>
                        updateBuying(entry.id, { price: parseNumber(event.target.value) })
                      }
                      placeholder="0"
                    />
                    <PriceHint good={asGoodsKey(entry.good) ?? ""} price={entry.price} />
                  </TableCell>
                  <TableCell className="align-top">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Remove buy price"
                      onClick={() =>
                        onChange({
                          ...goodsData,
                          buying: goodsData.buying.filter((item) => item.id !== entry.id),
                        })
                      }
                    >
                      <IconTrash />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => onChange({ ...goodsData, buying: [...goodsData.buying, emptyBuyOrder()] })}
        >
          <IconPlus /> Add buy price
        </Button>
      </section>

      {nearest.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Nearest traders by road
          </h3>
          <ul className="divide-y divide-border border border-border text-xs">
            {nearest.map(({ other, route }) => (
              <li key={other.id} className="flex items-center gap-2 px-2 py-1.5">
                <KindDot trader={other} />
                <button
                  type="button"
                  className="min-w-0 flex-1 truncate text-left hover:underline"
                  onClick={() => onSelect(other.id)}
                >
                  {traderLabel(other)}
                </button>
                <span className="text-muted-foreground tabular-nums">
                  {formatDistance(route!.distance)} · {formatTravelTime(route!.distance, speedKmh)}
                </span>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Show route"
                  onClick={() => onShowRoute(trader.id, other.id)}
                >
                  <IconRoute />
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {trader.sources.length > 0 ? (
        <div className="text-[10px] text-muted-foreground">
          Sources:{" "}
          {trader.sources.map((source, index) => (
            <a key={source} href={source} target="_blank" rel="noreferrer" className="underline">
              [{index + 1}]
            </a>
          ))}
        </div>
      ) : null}
    </div>
  );
};

const GameDataLines = ({
  title,
  lines,
  quantityLabel,
  entered,
  onAdd,
}: {
  title: string;
  lines: TradeLine[];
  quantityLabel: string;
  entered: Set<string | null>;
  onAdd: (key: string) => void;
}) => {
  if (lines.length === 0) {
    return null;
  }
  return (
    <section className="space-y-1">
      <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {title}
      </h3>
      <div className="border border-border text-xs">
        <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-3 border-b border-border bg-muted/50 px-2 py-1 text-[11px] text-muted-foreground">
          <span>Good</span>
          <span className="text-right">{lines[0]?.observed ? "Observed" : "Price range"}</span>
          <span className="text-right">{quantityLabel}</span>
          <span className="w-5" />
        </div>
        {lines.map((line) => (
          <div
            key={line.good}
            className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-x-3 px-2 py-0.5"
          >
            <span className="flex items-center gap-1 truncate">
              {goodName(line.good)}
              {goodsByKey.get(line.good)?.tier === "high-value" ? (
                <span
                  className="text-[10px] text-amber-300"
                  title="High-value good: 10 per cargo slot"
                >
                  ◆
                </span>
              ) : null}
            </span>
            <span
              className={
                line.suspect
                  ? "text-right text-muted-foreground tabular-nums line-through"
                  : "text-right tabular-nums"
              }
              title={
                line.suspect
                  ? "This range is far below base price and conflicts with in-game captures; check the live price."
                  : line.observed
                    ? "Captured in game, not a game-data range"
                    : line.min === null
                      ? "Listed as bought here, but no price has been published. Enter the live price."
                      : undefined
              }
            >
              {formatLinePrice(line)}
              {line.suspect ? " ?" : ""}
            </span>
            <span className="text-right text-muted-foreground tabular-nums">
              {line.quantity ?? (line.min === null ? "—" : "∞")}
            </span>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={`Enter live price for ${goodName(line.good)}`}
              title={
                entered.has(line.good)
                  ? "Already entered — add another row"
                  : "Enter the live price"
              }
              onClick={() => onAdd(line.good)}
            >
              {entered.has(line.good) ? <IconCheck /> : <IconPlus />}
            </Button>
          </div>
        ))}
      </div>
    </section>
  );
};

const RoyalRequests = ({
  requests,
  entered,
  onAdd,
}: {
  requests: RoyalRequest[];
  entered: Set<string | null>;
  onAdd: (key: string) => void;
}) => (
  <section className="space-y-1">
    <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
      Royal requests
    </h3>
    <p className="text-[11px] text-muted-foreground">
      The court requests one of these goods at a time (a new request every 3 days since 2.07.02) and
      pays a premium (2–8× base seen in game) up to the delivery limit. Enter the current request as
      a buy price.
    </p>
    <div className="flex flex-wrap gap-1">
      {requests.map((request) => (
        <Badge
          key={request.good}
          variant={entered.has(request.good) ? "secondary" : "outline"}
          asChild
          className="cursor-pointer"
        >
          <button
            type="button"
            onClick={() => onAdd(request.good)}
            title={`Delivery limit ${request.quantities.join(" / ")}`}
          >
            {goodName(request.good)}
            <span className="text-muted-foreground">≤{Math.max(...request.quantities)}</span>
          </button>
        </Badge>
      ))}
    </div>
  </section>
);

const GoodInput = ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
  <Input
    list="goods-catalog"
    value={asGoodsKey(value) ? goodName(asGoodsKey(value)!) : value}
    onChange={(event) => onChange(event.target.value)}
    onBlur={(event) => onChange(normaliseGood(event.target.value))}
    placeholder="Good"
    className={asGoodsKey(value) || !value ? undefined : "border-destructive"}
  />
);

export const GoodsDatalist = () => (
  <datalist id="goods-catalog">
    {goods.map((item) => (
      <option key={item.key} value={item.name} />
    ))}
  </datalist>
);
