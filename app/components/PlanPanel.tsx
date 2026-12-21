"use client";

import { IconArrowRight, IconRoute } from "@tabler/icons-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { goodName } from "../data/goods";
import { locationById, traderLabel } from "../data/traders";
import { getDistance, getRoute, METRES_PER_MAP_PIXEL } from "../lib/routing";
import {
  MAX_TRADE_STOPS,
  type Opportunity,
  type PlannedRun,
  type PlannerSettings,
} from "../lib/planner";
import { formatDistance, formatTravelTime, formatSilver, KindDot, WagonStart } from "./common";

type PlanPanelProps = {
  speedKmh: number;
  settings: PlannerSettings;
  onSettingsChange: (next: PlannerSettings) => void;
  run: PlannedRun | null | undefined;
  opportunities: Opportunity[];
  enteredTraderCount: number;
  onSelect: (traderId: string) => void;
  onShowRoute: (stops: string[]) => void;
};

const label = (id: string) => {
  const trader = locationById.get(id);
  return trader ? traderLabel(trader) : id;
};

export const PlanPanel = ({
  speedKmh,
  settings,
  onSettingsChange,
  run,
  opportunities,
  enteredTraderCount,
  onSelect,
  onShowRoute,
}: PlanPanelProps) => {
  const update = (patch: Partial<PlannerSettings>) => onSettingsChange({ ...settings, ...patch });

  return (
    <div className="flex flex-col gap-4">
      <section className="grid grid-cols-2 gap-x-3 gap-y-2">
        <div className="col-span-2 space-y-1">
          <WagonStart value={settings.startId} onChange={(startId) => update({ startId })} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs" htmlFor="wagon-slots">
            Cargo slots
          </Label>
          <Input
            id="wagon-slots"
            type="number"
            min={1}
            max={40}
            value={settings.wagonSlots}
            onChange={(event) =>
              update({ wagonSlots: Math.max(1, Math.min(40, Number(event.target.value) || 1)) })
            }
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs" htmlFor="max-stops">
            Max trade stops
          </Label>
          <Select
            value={String(settings.maxStops)}
            onValueChange={(value) => update({ maxStops: Number(value) })}
          >
            <SelectTrigger id="max-stops" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              {Array.from({ length: MAX_TRADE_STOPS - 1 }, (_, i) => (
                <SelectItem key={i} value={String(i + 2)}>
                  {i + 2}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Optimise for</Label>
          <Select
            value={settings.objective}
            onValueChange={(objective) =>
              update({ objective: objective as PlannerSettings["objective"] })
            }
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              <SelectItem value="profit">Total profit</SelectItem>
              <SelectItem value="profitPerDistance">Profit per distance</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs" htmlFor="budget">
            Budget (0 = none)
          </Label>
          <Input
            id="budget"
            type="number"
            min={0}
            value={settings.budget}
            onChange={(event) => update({ budget: Math.max(0, Number(event.target.value) || 0) })}
          />
        </div>
        <label className="col-span-2 flex items-start gap-2 text-xs">
          <Switch
            className="mt-0.5"
            checked={settings.useEstimates}
            onCheckedChange={(useEstimates) => update({ useEstimates })}
          />
          <span>
            <span className="font-medium">Use typical prices where you have no data</span>
            <span className="block text-[11px] text-muted-foreground">
              Fills gaps with each post’s game-data reference price (midpoint of its range), stock
              and buyer caps. Your entered prices always win.
            </span>
          </span>
        </label>
        <label className="col-span-2 flex items-start gap-2 text-xs">
          <Switch
            className="mt-0.5"
            checked={settings.includeHighValue}
            onCheckedChange={(includeHighValue) => update({ includeHighValue })}
          />
          <span>
            <span className="font-medium">Include high-value goods</span>
            <span className="block text-[11px] text-muted-foreground">
              The 24 luxury goods from 1.16 cost 6,400–96,000 each; posts stock a handful and buy
              1–3 per refresh.
            </span>
          </span>
        </label>
        <p className="col-span-2 text-[11px] text-muted-foreground">
          Each cargo slot holds 100 regular or 10 high-value units (1.16 stacking). Horses carry 1–2
          slots; wagons more.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Best run
        </h3>
        {run === undefined ? (
          <p role="status" className="text-xs text-muted-foreground">
            Planning route…
          </p>
        ) : run ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border border-border bg-emerald-950 px-3 py-2">
              <span className="text-lg font-semibold text-emerald-300">
                +{formatSilver(run.profit)}
              </span>
              <span className="text-xs text-muted-foreground">
                {run.stops.length - 1} leg{run.stops.length === 2 ? "" : "s"} ·{" "}
                {formatDistance(run.distance)} ·{" "}
                <strong className="text-emerald-300">
                  ≈ {formatTravelTime(run.distance, speedKmh)}
                </strong>{" "}
                ·{" "}
                {formatSilver(
                  run.distance > 0
                    ? run.profit / ((run.distance * METRES_PER_MAP_PIXEL) / 1000)
                    : 0,
                )}{" "}
                per km
              </span>
              {run.stops.some((stop, i) => i > 0 && getRoute(run.stops[i - 1], stop)?.water) && (
                <span className="w-full text-[11px] text-amber-300">
                  Includes a possible water crossing. Check for a bridge or ford in game.
                </span>
              )}
              {run.cargo.some((item) => item.estimated) ? (
                <span className="w-full text-[11px] text-amber-300">
                  ~ marks typical game-data prices. Check the live price in game before you buy.
                </span>
              ) : null}
            </div>
            <ol className="space-y-2">
              {run.stops.map((stopId, index) => {
                const buys = run.cargo.filter((item) => item.buyStep === index);
                const sells = run.cargo.filter((item) => item.sellStep === index);
                const trader = locationById.get(stopId);
                const next = run.stops[index + 1];
                return (
                  <li
                    key={`${stopId}-${index}`}
                    className="border border-border bg-background/70 p-2 text-xs"
                  >
                    <div className="flex items-center gap-2 font-medium">
                      <span className="flex size-5 items-center justify-center rounded-sm bg-stone-900 text-[10px] text-white">
                        {index + 1}
                      </span>
                      {trader ? <KindDot trader={trader} /> : null}
                      <button
                        type="button"
                        className="truncate text-left hover:underline"
                        onClick={() => onSelect(stopId)}
                      >
                        {label(stopId)}
                      </button>
                    </div>
                    <div className="mt-1 space-y-0.5 pl-7 text-muted-foreground">
                      {buys.map((item) => (
                        <div key={`buy-${item.good}-${item.sellStep}`}>
                          Buy {item.units} {goodName(item.good)} @ {item.estimated ? "~" : ""}
                          {formatSilver(item.buyPrice)} ({item.slots} slot
                          {item.slots === 1 ? "" : "s"})
                        </div>
                      ))}
                      {sells.map((item) => (
                        <div key={`sell-${item.good}-${item.buyStep}`} className="text-emerald-300">
                          Sell {item.units} {goodName(item.good)} @ {item.estimated ? "~" : ""}
                          {formatSilver(item.sellPrice)} → +{formatSilver(item.profit)}
                        </div>
                      ))}
                      {buys.length === 0 && sells.length === 0 ? (
                        <div>{index === 0 ? "Call your wagon here." : "Pass through."}</div>
                      ) : null}
                      {next ? (
                        <button
                          type="button"
                          className="flex items-center gap-1 pt-0.5 text-foreground hover:underline"
                          onClick={() => onShowRoute(run.stops.slice(1, index + 2))}
                        >
                          <IconArrowRight className="size-3" /> {label(next)}{" "}
                          <span className="shrink-0 text-muted-foreground">
                            · {formatTravelTime(getDistance(stopId, next), speedKmh)}
                          </span>
                        </button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            {settings.maxMinutes > 0 && (settings.useEstimates || enteredTraderCount > 0)
              ? `No profitable run found within ${settings.maxMinutes} min. Try a different Wagon Master or raise the time limit.`
              : enteredTraderCount === 0
                ? "Turn on typical prices above, or click traders on the map and enter the prices you see in game. The planner finds the most profitable road route from your start."
                : "No profitable run yet — you need at least one trader selling a good for less than another trader buys it."}
          </p>
        )}
      </section>

      {opportunities.length > 0 ? (
        <section className="space-y-2">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Best margins per unit · travel from Wagon Master
          </h3>
          <ul className="divide-y divide-border border border-border text-xs">
            {opportunities.slice(0, 25).map((item) => (
              <li
                key={`${item.good}-${item.supply.traderId}-${item.demand.traderId}`}
                className="space-y-0.5 px-2 py-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{goodName(item.good)}</span>
                  <span className="text-emerald-300 tabular-nums">
                    {item.supply.estimated || item.demand.estimated ? "~" : ""}+
                    {formatSilver(item.marginPerUnit)}/unit
                  </span>
                </div>
                <div className="flex items-center gap-1 text-muted-foreground">
                  <button
                    type="button"
                    className="truncate hover:underline"
                    onClick={() => onSelect(item.supply.traderId)}
                  >
                    {label(item.supply.traderId)} ({formatSilver(item.supply.price)})
                  </button>
                  <IconArrowRight className="size-3 shrink-0" />
                  <button
                    type="button"
                    className="truncate hover:underline"
                    onClick={() => onSelect(item.demand.traderId)}
                  >
                    {label(item.demand.traderId)} ({formatSilver(item.demand.price)})
                  </button>
                  <button
                    type="button"
                    className="ml-auto flex shrink-0 items-center gap-1 hover:underline"
                    onClick={() => onShowRoute([item.supply.traderId, item.demand.traderId])}
                  >
                    <IconRoute className="size-3" />
                    {formatDistance(item.distance)} · {formatTravelTime(item.distance, speedKmh)}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
};
