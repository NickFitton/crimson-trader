"use client";

import { IconChevronDown, IconChevronRight } from "@tabler/icons-react";
import { Fragment, useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

import { goods, tierLabels } from "../data/goods";
import { type TradeLine, traderById, traderLabel, traders } from "../data/traders";
import { collectOffers, type TradesByTrader } from "../lib/planner";
import { formatSilver, KindDot } from "./common";

type GoodsPanelProps = {
  trades: TradesByTrader;
  focusedGood: string | null;
  onFocusGood: (key: string | null) => void;
  onSelect: (traderId: string) => void;
};

const fmt = (value: number | null | undefined) =>
  value === null || value === undefined ? "—" : value.toLocaleString();

export const GoodsPanel = ({ trades, focusedGood, onFocusGood, onSelect }: GoodsPanelProps) => {
  const [query, setQuery] = useState("");
  const [showRare, setShowRare] = useState(true);
  const { supply, demand } = useMemo(() => collectOffers(trades), [trades]);

  const rows = goods.filter(
    (item) =>
      item.name.toLowerCase().includes(query.trim().toLowerCase()) &&
      (showRare || item.tier === "regular" || item.tier === "camp"),
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Input
          placeholder="Filter goods…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <label className="flex shrink-0 items-center gap-1.5 text-xs">
          <Switch size="sm" checked={showRare} onCheckedChange={setShowRare} />
          High-value &amp; maritime
        </label>
      </div>
      <p className="text-[11px] text-muted-foreground">
        <strong>Buy</strong> = cheapest to most expensive price a trading post sells it to you.{" "}
        <strong>Sell</strong> = lowest to highest price a regular post pays you. Royal posts pay a
        premium for the good they request (2–8× base seen in game). Each post moves within its own
        slice of these ranges; the in-game “reference price” is the midpoint of that post’s range.
        Select a good to highlight traders. Island prices are observations (*). Dashes indicate
        missing data.
      </p>
      <div className="border border-border">
        <div className="grid grid-cols-[1fr_1.5fr_1.5fr] md:grid-cols-[1fr_3.5rem_6.5rem_6.5rem] gap-x-2 border-b border-border bg-muted/50 px-2 py-1 text-[11px] font-medium text-muted-foreground">
          <span className="hidden md:block">Good</span>
          <span className="text-right">Base</span>
          <span className="text-right">Buy</span>
          <span className="text-right">Sell</span>
        </div>
        {rows.map((item) => {
          const open = focusedGood === item.key;
          return (
            <Fragment key={item.key}>
              <button
                type="button"
                onClick={() => onFocusGood(open ? null : item.key)}
                className={cn(
                  "grid w-full grid-cols-[1fr_1.5fr_1.5fr] md:grid-cols-[1fr_3.5rem_6.5rem_6.5rem] items-center gap-x-2 border-b border-border px-2 py-1.5 text-left text-xs hover:bg-muted/60",
                  open && "bg-amber-950/60",
                )}
              >
                <span className="col-span-3 flex min-w-0 items-center gap-1.5 md:col-span-1">
                  {open ? (
                    <IconChevronDown className="size-3 shrink-0" />
                  ) : (
                    <IconChevronRight className="size-3 shrink-0" />
                  )}
                  <span className="font-medium">{item.name}</span>
                  {item.tier !== "regular" ? (
                    <Badge variant="outline" className="h-4 px-1 text-[10px]">
                      {tierLabels[item.tier]}
                    </Badge>
                  ) : null}
                </span>
                <span className="text-right tabular-nums">{fmt(item.basePrice)}</span>
                <span className="text-right tabular-nums">
                  {item.buyFromPost
                    ? item.tier === "maritime"
                      ? fmt(item.buyFromPost.min)
                      : `${fmt(item.buyFromPost.min)}–${fmt(item.buyFromPost.max)}`
                    : "—"}
                </span>
                <span className="text-right tabular-nums">
                  {item.sellToPost
                    ? `${fmt(item.sellToPost.min)}–${fmt(item.sellToPost.max)}`
                    : "—"}
                </span>
              </button>
              {open ? (
                <GoodDetail
                  goodKey={item.key}
                  supply={supply.filter((offer) => offer.good === item.key)}
                  demand={demand.filter((offer) => offer.good === item.key)}
                  onSelect={onSelect}
                />
              ) : null}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
};

const GoodDetail = ({
  goodKey,
  supply,
  demand,
  onSelect,
}: {
  goodKey: string;
  supply: ReturnType<typeof collectOffers>["supply"];
  demand: ReturnType<typeof collectOffers>["demand"];
  onSelect: (id: string) => void;
}) => {
  const item = goods.find((entry) => entry.key === goodKey)!;
  const sellers = traders
    .flatMap((trader) =>
      trader.sells.filter((line) => line.good === goodKey).map((line) => ({ trader, line })),
    )
    .sort((left, right) => left.line.min - right.line.min);
  const buyers = traders
    .flatMap((trader) =>
      trader.buys.filter((line) => line.good === goodKey).map((line) => ({ trader, line })),
    )
    .sort((left, right) => right.line.max - left.line.max);
  const royal = traders.filter((trader) =>
    trader.royalRequests.some((request) => request.good === goodKey),
  );

  return (
    <div className="space-y-3 border-b border-border bg-amber-950/40 px-3 py-2 text-xs">
      <div className="text-muted-foreground">
        {tierLabels[item.tier]} · {item.stackSize} per cargo slot
        {item.addedIn && item.addedIn !== "unknown" ? ` · added ${item.addedIn}` : ""} · data
        confidence: {item.confidence}
      </div>
      {item.tier !== "camp" && (
        <>
          <LineTable
            title="Where to buy"
            rows={sellers}
            quantityLabel="Stock"
            onSelect={onSelect}
          />
          <LineTable title="Where to sell" rows={buyers} quantityLabel="Cap" onSelect={onSelect} />
        </>
      )}
      {royal.length > 0 ? (
        <div className="space-y-1">
          <div className="font-medium">Royal posts that may request it</div>
          <div className="flex flex-wrap gap-1">
            {royal.map((trader) => (
              <button
                key={trader.id}
                type="button"
                onClick={() => onSelect(trader.id)}
                className="flex items-center gap-1 border border-border bg-background px-1.5 py-0.5 hover:bg-muted"
              >
                <KindDot trader={trader} />
                {traderLabel(trader)}
              </button>
            ))}
          </div>
          {item.basePrice ? (
            <div className="text-muted-foreground">
              Royal prices seen in game ran 2–8× base, so roughly {formatSilver(item.basePrice * 2)}
              –{formatSilver(item.basePrice * 8)} per unit (low confidence).
            </div>
          ) : null}
        </div>
      ) : null}
      {item.tier === "camp" ? (
        <div className="text-muted-foreground">
          Buy and sell at{" "}
          {traders
            .filter((t) => t.campGoods.includes(goodKey))
            .map((t) => (
              <button className="font-medium underline" key={t.id} onClick={() => onSelect(t.id)}>
                {traderLabel(t)}
              </button>
            ))}{" "}
          in Demeniss. Price limits are unconfirmed.
        </div>
      ) : null}
      {item.tier === "maritime" ? (
        <div className="text-muted-foreground">
          Maritime goods (2.04 DLC) trade at island posts by ship. Prices shown are single in-game
          captures.
        </div>
      ) : null}
      {supply.length + demand.length > 0 ? (
        <div className="space-y-1">
          <div className="font-medium">Your entered prices</div>
          {supply.map((offer) => (
            <div key={`s-${offer.traderId}-${offer.price}`} className="flex justify-between gap-2">
              <button
                type="button"
                className="truncate hover:underline"
                onClick={() => onSelect(offer.traderId)}
              >
                Buy at {name(offer.traderId)}
              </button>
              <span className="tabular-nums">
                {formatSilver(offer.price)} × {offer.quantity}
              </span>
            </div>
          ))}
          {demand.map((offer) => (
            <div
              key={`d-${offer.traderId}-${offer.price}`}
              className="flex justify-between gap-2 text-emerald-300"
            >
              <button
                type="button"
                className="truncate hover:underline"
                onClick={() => onSelect(offer.traderId)}
              >
                Sell at {name(offer.traderId)}
              </button>
              <span className="tabular-nums">{formatSilver(offer.price)}</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
};

const name = (id: string) => {
  const trader = traderById.get(id);
  return trader ? traderLabel(trader) : id;
};

const LineTable = ({
  title,
  rows,
  quantityLabel,
  onSelect,
}: {
  title: string;
  rows: Array<{ trader: (typeof traders)[number]; line: TradeLine }>;
  quantityLabel: string;
  onSelect: (id: string) => void;
}) => (
  <div className="space-y-1">
    <div className="font-medium">
      {title} <span className="font-normal text-muted-foreground">({rows.length})</span>
    </div>
    {rows.length === 0 ? (
      <div className="text-muted-foreground">No trading post in the game data.</div>
    ) : (
      <div className="max-h-48 overflow-y-auto border border-border bg-background">
        {rows.map(({ trader, line }) => (
          <button
            key={trader.id}
            type="button"
            onClick={() => onSelect(trader.id)}
            className="grid w-full grid-cols-[1fr_auto_3rem] items-center gap-x-2 px-2 py-0.5 text-left hover:bg-muted"
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <KindDot trader={trader} />
              <span className="truncate">{traderLabel(trader)}</span>
            </span>
            <span className="tabular-nums">
              {line.min.toLocaleString()}
              {line.max !== line.min && "–" + line.max.toLocaleString()}
              {line.observed ? "*" : ""}
            </span>
            <span className="text-right text-muted-foreground tabular-nums" title={quantityLabel}>
              {line.quantity ?? "—"}
            </span>
          </button>
        ))}
      </div>
    )}
  </div>
);
