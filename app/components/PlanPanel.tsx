"use client";

import {
  IconArrowRight,
  IconRoute,
  IconClock,
  IconCoins,
  IconRoad,
  IconAdjustments,
  IconChevronDown,
  IconFlag,
} from "@tabler/icons-react";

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
import { getDistance, getRoute, travelMinutes } from "../lib/routing";
import {
  MAX_TRADE_STOPS,
  type RunOptions,
  type Opportunity,
  type PlannedRun,
  type PlannerSettings,
} from "../lib/planner";
import { formatDistance, formatTravelTime, formatSilver, KindDot, WagonStart } from "./common";

type PlanPanelProps = {
  travelControls: React.ReactNode;
  choice: keyof RunOptions;
  options: RunOptions | null | undefined;
  onChoice: (key: keyof RunOptions) => void;
  onLeg: (index: number | null) => void;
  done?: number[];
  onJourney: (done: number[] | null) => void;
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
  travelControls,
  choice,
  options,
  onChoice,
  onLeg,
  done,
  onJourney,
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

  const rate = (trip: PlannedRun) =>
    formatSilver(trip.profit / travelMinutes(trip.distance, speedKmh));
  const goals = { profit: "Most profit", quickest: "Quickest", profitPerDistance: "Best per min" };
  const count = run ? run.cargo.length * 2 : 0;
  return (
    <div className="flex flex-col gap-3">
      {run ? (
        <section className="border border-primary/35 bg-linear-to-br from-primary/10 via-card to-card p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                {run.cargo.some((item) => item.estimated) ? "Estimated profit" : "Run profit"}
              </p>
              <div className="text-3xl font-semibold text-emerald-300 tabular-nums">
                +{formatSilver(run.profit)}
              </div>
            </div>
            {done ? (
              <button
                className="border px-3 py-2 text-sm hover:bg-muted"
                onClick={() => onJourney(null)}
              >
                {done.length === count ? "Finish" : "End journey"}
              </button>
            ) : (
              <button
                className="flex items-center gap-2 bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:brightness-110"
                onClick={() => onJourney([])}
              >
                <IconFlag size={16} />
                Start journey
              </button>
            )}
          </div>
          <div className="mt-3 flex justify-between border-t border-primary/20 pt-3 text-sm font-medium tabular-nums [&_svg]:size-4 [&_svg]:text-primary">
            <span className="flex items-center gap-1">
              <IconClock />
              {formatTravelTime(run.distance, speedKmh)}
            </span>
            <span className="flex items-center gap-1">
              <IconRoad />
              {formatDistance(run.distance)}
            </span>
            <span className="flex items-center gap-1">
              <IconCoins />
              {rate(run)}/min
            </span>
          </div>
          {done && (
            <div role="status" className="mt-3 text-sm text-primary">
              {done.length === count
                ? "Journey complete"
                : done.length + " of " + count + " trades complete"}
              <div className="mt-1 h-1 bg-muted">
                <div
                  className="h-full bg-primary"
                  style={{ width: (done.length / count) * 100 + "%" }}
                />
              </div>
            </div>
          )}
        </section>
      ) : run === undefined ? (
        <p role="status">Planning routes…</p>
      ) : (
        <p className="text-xs text-muted-foreground">
          {settings.maxMinutes > 0 && (settings.useEstimates || enteredTraderCount > 0)
            ? `No profitable run found within ${settings.maxMinutes} min. Try a different Wagon Master or raise the time limit.`
            : enteredTraderCount === 0
              ? "Turn on typical prices below, or click traders on the map and enter the prices you see in game. The planner finds the most profitable road route from your start."
              : "No profitable run yet — you need at least one trader selling a good for less than another trader buys it."}
        </p>
      )}
      {!done && options && (
        <div className="grid grid-cols-3 gap-1" role="group" aria-label="Compare runs">
          {(Object.keys(goals) as (keyof RunOptions)[]).map((key) => {
            const trip = options[key];
            return (
              <button
                key={key}
                aria-pressed={choice === key}
                onClick={() => onChoice(key)}
                className="border bg-card py-2 text-xs hover:border-primary/60 aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary"
              >
                <span className="block font-semibold">{goals[key]}</span>
                <span className="block text-sm tabular-nums">+{formatSilver(trip.profit)}</span>
                <span className="text-muted-foreground">
                  {formatTravelTime(trip.distance, speedKmh)}
                </span>
              </button>
            );
          })}
        </div>
      )}
      {!done && (
        <details className="group border bg-card">
          <summary className="flex cursor-pointer items-center gap-2 p-3 text-sm hover:bg-muted">
            <IconAdjustments size={17} className="text-primary" />
            Run settings
            <span className="ml-auto truncate text-xs text-muted-foreground">
              {settings.wagonSlots} slots · {settings.maxStops} stops ·{" "}
              {settings.maxMinutes ? settings.maxMinutes + " min" : "No limit"}
            </span>
            <IconChevronDown size={16} className="shrink-0 group-open:rotate-180" />
          </summary>
          <div className="space-y-3 px-3 pb-3">
            {travelControls}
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
                    update({
                      wagonSlots: Math.max(1, Math.min(40, Number(event.target.value) || 1)),
                    })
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
                <Label className="text-xs" htmlFor="budget">
                  Budget (0 = none)
                </Label>
                <Input
                  id="budget"
                  type="number"
                  min={0}
                  value={settings.budget}
                  onChange={(event) =>
                    update({ budget: Math.max(0, Number(event.target.value) || 0) })
                  }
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
                    Fills gaps with each post’s game-data reference price (midpoint of its range),
                    stock and buyer caps. Your entered prices always win.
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
                    The 24 luxury goods from 1.16 cost 6,400–96,000 each; posts stock a handful and
                    buy 1–3 per refresh.
                  </span>
                </span>
              </label>
              <p className="col-span-2 text-[11px] text-muted-foreground">
                Each cargo slot holds 100 regular or 10 high-value units (1.16 stacking). Horses
                carry 1–2 slots; wagons more.
              </p>
            </section>
          </div>
        </details>
      )}
      {run && (
        <section>
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-lg font-semibold">Itinerary</h3>
            {!done && (
              <button
                className="flex items-center gap-1 text-xs text-primary hover:underline"
                onClick={() => onShowRoute(run.stops.slice(1))}
              >
                <IconRoute size={15} />
                View full route
              </button>
            )}
          </div>
          {run.cargo.some((item) => item.estimated) && (
            <p className="mb-2 text-xs text-muted-foreground">
              ~ Typical price. Check in game before trading.
            </p>
          )}
          <ol>
            {run.stops.map((id, index) => {
              const trader = locationById.get(id);
              const previous = run.stops[index - 1];
              const distance = previous ? getDistance(previous, id) : 0;
              const leg = previous ? index - 1 : 0;
              return (
                <li
                  key={index}
                  className="group relative px-2 py-2 text-sm hover:bg-primary/5 focus-within:bg-primary/5"
                  onMouseEnter={() => onLeg(leg)}
                  onMouseLeave={() => onLeg(null)}
                  onFocus={() => onLeg(leg)}
                  onBlur={() => onLeg(null)}
                >
                  <div className="absolute left-5 top-0 h-full border-l border-primary/35 group-first:top-5 group-last:h-8" />
                  {previous && (
                    <div className="mb-2 flex flex-wrap items-center gap-x-2 pl-9 text-xs text-muted-foreground">
                      {formatTravelTime(distance, speedKmh)} · {formatDistance(distance)}
                      {Boolean(getRoute(previous, id)?.water) && (
                        <span className="text-amber-300">Possible water crossing</span>
                      )}
                    </div>
                  )}
                  <div className="flex items-center gap-2 font-semibold">
                    <span className="relative grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs text-primary-foreground">
                      {index + 1}
                    </span>
                    {trader && <KindDot trader={trader} />}
                    <button
                      className="truncate text-left hover:underline"
                      onClick={() => onSelect(id)}
                    >
                      {label(id)}
                    </button>
                  </div>
                  <div className="ml-8 mt-1 text-[13px]">
                    {!previous && <p className="text-muted-foreground">Call your wagon here.</p>}
                    {(["sell", "buy"] as const).map((action) =>
                      run.cargo.map((item, i) => {
                        const sell = action === "sell";
                        if ((sell ? item.sellStep : item.buyStep) !== index) return null;
                        const key = i * 2 + Number(sell);
                        const checked = done?.includes(key);
                        return (
                          <label
                            key={key}
                            className={`flex items-center gap-2 py-1 ${done ? "cursor-pointer" : ""} ${checked ? "line-through opacity-60" : ""}`}
                          >
                            {done && (
                              <input
                                type="checkbox"
                                className="size-4 shrink-0 accent-primary"
                                checked={checked}
                                onChange={() =>
                                  onJourney(
                                    checked ? done.filter((k) => k !== key) : [...done, key],
                                  )
                                }
                              />
                            )}
                            <span className={sell ? "text-emerald-300" : "text-primary"}>
                              {sell ? "Sell" : "Buy"}
                            </span>
                            <span>
                              {item.units} {goodName(item.good)}{" "}
                              <span className="text-muted-foreground">
                                @ {item.estimated ? "~" : ""}
                                {formatSilver(sell ? item.sellPrice : item.buyPrice)}
                              </span>
                            </span>
                            <span
                              className={`ml-auto shrink-0 tabular-nums ${sell ? "text-emerald-300" : "text-muted-foreground"}`}
                            >
                              {sell
                                ? "+" + formatSilver(item.profit)
                                : item.slots + (item.slots === 1 ? " slot" : " slots")}
                            </span>
                          </label>
                        );
                      }),
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}
      {!done && opportunities.length > 0 ? (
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
