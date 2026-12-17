"use client";

import { useMemo, useRef, useState } from "react";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

import { traderById, traderLabel, traders } from "../data/traders";
import { getRoute, getItineraryRoute, exceedsTimeLimit } from "../lib/routing";
import { formatDistance, formatTravelTime, KindDot, TraderSelect, WagonStart } from "./common";

type RoutePanelProps = {
  speedKmh: number;
  maxMinutes: number;
  fromId: string;
  stops: string[];
  onStartChange: (id: string) => void;
  onChange: (stops: string[]) => void;
  onSelect: (traderId: string) => void;
};

export const RoutePanel = ({
  speedKmh,
  maxMinutes,
  fromId,
  stops,
  onStartChange,
  onChange,
  onSelect,
}: RoutePanelProps) => {
  const panel = useRef<HTMLDivElement>(null);
  const [includeStalls, setIncludeStalls] = useState(false);
  const toId = stops.at(-1) ?? null;
  const itinerary = getItineraryRoute([fromId, ...stops]);
  const route =
    toId && itinerary.legs.length === stops.length
      ? {
          ...itinerary,
          water: itinerary.legs.reduce((sum, leg) => sum + leg.water, 0),
          via: [fromId, ...itinerary.legs.flatMap((leg) => leg.via.slice(1))],
        }
      : null;

  const table = useMemo(() => {
    if (!fromId) {
      return [];
    }
    return traders
      .filter((trader) => trader.id !== fromId && (includeStalls || trader.kind !== "stall"))
      .map((trader) => ({ trader, route: getRoute(fromId, trader.id) }))
      .sort(
        (left, right) => (left.route?.distance ?? Infinity) - (right.route?.distance ?? Infinity),
      );
  }, [fromId, includeStalls]);

  return (
    <div ref={panel} className="flex flex-col gap-4">
      <section className="space-y-2">
        <WagonStart value={fromId} onChange={onStartChange} />
        {stops.length > 1 && (
          <div className="flex justify-between gap-2 text-xs">
            <span>
              Via{" "}
              {stops
                .slice(0, -1)
                .map((id) => traderLabel(traderById.get(id)!))
                .join(" → ")}
            </span>
            <button className="shrink-0 underline" onClick={() => onChange(stops.slice(-1))}>
              Go direct
            </button>
          </div>
        )}
        <div className="space-y-1">
          <Label className="text-xs">To</Label>
          <TraderSelect value={toId} onChange={(next) => onChange([next])} />
        </div>
      </section>

      {route && fromId && toId ? (
        <section className="space-y-1 border border-border bg-muted/30 p-3 text-xs">
          <div className="flex items-baseline justify-between text-lg font-semibold">
            <span>{formatDistance(route.distance)}</span>
            <span>≈ {formatTravelTime(route.distance, speedKmh)}</span>
          </div>
          {exceedsTimeLimit(route.distance, speedKmh, maxMinutes) && (
            <p className="font-medium text-amber-800">
              This route exceeds your {maxMinutes} min planning limit.
            </p>
          )}
          <div className="text-muted-foreground">
            {Math.round(((route.distance - route.offRoad) / Math.max(route.distance, 1)) * 100)}% on
            mapped roads
            {route.water > 5
              ? ` · crosses water for ${formatDistance(route.water)} (ford or undrawn bridge)`
              : ""}
          </div>
          {route.via.length > 2 ? (
            <div className="pt-1 text-muted-foreground">
              Along the way ·{" "}
              {route.via.slice(1, -1).map((id, index) => (
                <span key={`${id}-${index}`}>
                  {index > 0 ? ", " : ""}
                  <button
                    type="button"
                    className="underline-offset-2 hover:underline"
                    onClick={() => onSelect(id)}
                  >
                    {traderLabel(traderById.get(id)!)}
                  </button>
                </span>
              ))}
            </div>
          ) : null}
        </section>
      ) : fromId && toId ? (
        <p className="text-xs text-muted-foreground">
          No road route to this trader (island posts need a boat).
        </p>
      ) : null}

      {fromId ? (
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Distances from origin
            </h3>
            <label className="flex items-center gap-2 text-xs">
              <Switch size="sm" checked={includeStalls} onCheckedChange={setIncludeStalls} />
              Stalls
            </label>
          </div>
          <ul className="divide-y divide-border border border-border text-xs">
            {table.map(({ trader, route: leg }) => (
              <li key={trader.id}>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 px-2 py-1 text-left hover:bg-muted/60"
                  onClick={() => {
                    onChange([trader.id]);
                    panel.current?.scrollIntoView({ block: "start" });
                  }}
                >
                  <KindDot trader={trader} />
                  <span className="min-w-0 flex-1 truncate">{traderLabel(trader)}</span>
                  <span className="text-muted-foreground">{trader.region}</span>
                  <span className="w-16 shrink-0 text-right tabular-nums">
                    {formatDistance(leg?.distance ?? Infinity)}
                    {leg && (
                      <span className="block text-muted-foreground">
                        {formatTravelTime(leg.distance, speedKmh)}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="text-[11px] text-muted-foreground">
        Distances follow roads traced from the in-game world map and are scaled to game-world
        kilometres. Where no road is drawn, routes go cross-country and are counted as off-road.
      </p>
    </div>
  );
};
