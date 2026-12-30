"use client";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { METRES_PER_MAP_PIXEL, travelMinutes } from "../lib/routing";
import { cn } from "@/lib/utils";

import { goodsByKey, priceBand } from "../data/goods";
import {
  type MapLocation,
  wagonMasters,
  kindColors,
  kindLabels,
  type Region,
  type TradeLine,
  type Trader,
  traderLabel,
  traders,
} from "../data/traders";

const REGION_ORDER: Region[] = [
  "Hernand",
  "Demeniss",
  "Delesyia",
  "Pailune",
  "Crimson Desert",
  "Islands",
];

/** Use the unrounded traced length so short legs and multi-stop totals stay accurate. */
export const formatTravelTime = (distance: number, speedKmh: number) => {
  const minutes = travelMinutes(distance, speedKmh);
  if (minutes > 0 && minutes < 1) return "<1 min";
  return Math.round(minutes) + " min";
};

export const formatDistance = (distance: number) => {
  if (!Number.isFinite(distance)) {
    return "no road";
  }
  const km = (distance * METRES_PER_MAP_PIXEL) / 1000;
  return `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;
};

export const formatSilver = (value: number) => Math.round(value).toLocaleString();

/** A trader's price range. `*` marks a single in-game capture. */
export const formatLinePrice = ({ min, max, observed }: TradeLine) =>
  min === null || max === null
    ? "No price yet"
    : `${min.toLocaleString()}${max === min ? "" : `–${max.toLocaleString()}`}${observed ? "*" : ""}`;

export const formatRange = (key: string) => {
  const info = goodsByKey.get(key);
  if (!info || (info.minPrice === null && info.maxPrice === null)) {
    return null;
  }
  return `${info.minPrice?.toLocaleString() ?? "?"}–${info.maxPrice?.toLocaleString() ?? "?"}`;
};

export const KindDot = ({
  trader,
  className,
}: {
  trader: Pick<MapLocation, "kind">;
  className?: string;
}) => (
  <span
    className={cn(
      "inline-block size-2.5 shrink-0 rounded-full border border-white shadow",
      className,
    )}
    style={{ background: kindColors[trader.kind] }}
    title={kindLabels[trader.kind]}
  />
);

export const WagonStart = ({
  value,
  onChange,
}: {
  value: string;
  onChange: (id: string) => void;
}) => (
  <div className="space-y-1">
    <label className="text-xs font-medium" htmlFor="wagon-start">
      Start at a Wagon Master
    </label>
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id="wagon-start" className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" className="max-h-96">
        {wagonMasters.map((master) => (
          <SelectItem key={master.id} value={master.id}>
            <KindDot trader={master} />
            {master.place} · {master.npc}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
    {value === "wagon-camp" && (
      <p className="text-[11px] text-muted-foreground">
        Requires recruiting Brice in A Rumor at Glenbright Farm.
      </p>
    )}
  </div>
);

export const TraderSelect = ({
  value,
  onChange,
  placeholder = "Choose a trader",
  includeStalls = true,
  className,
}: {
  value: string | null;
  onChange: (traderId: string) => void;
  placeholder?: string;
  includeStalls?: boolean;
  className?: string;
}) => (
  <Select value={value ?? undefined} onValueChange={onChange}>
    <SelectTrigger className={cn("w-full", className)}>
      <SelectValue placeholder={placeholder} />
    </SelectTrigger>
    <SelectContent position="popper" className="max-h-96">
      {REGION_ORDER.map((region) => {
        const options = traders
          .filter(
            (trader) => trader.region === region && (includeStalls || trader.kind !== "stall"),
          )
          .sort(
            (left, right) =>
              kindRank(left) - kindRank(right) ||
              traderLabel(left).localeCompare(traderLabel(right)),
          );
        if (options.length === 0) {
          return null;
        }
        return (
          <SelectGroup key={region}>
            <SelectLabel>{region}</SelectLabel>
            {options.map((trader) => (
              <SelectItem key={trader.id} value={trader.id}>
                <KindDot trader={trader} />
                {traderLabel(trader)}
              </SelectItem>
            ))}
          </SelectGroup>
        );
      })}
    </SelectContent>
  </Select>
);

const kindRank = (trader: Trader) =>
  ({ royal: 0, center: 1, specialist: 2, manager: 3, island: 4, stall: 5 })[trader.kind];

export const PriceHint = ({ good, price }: { good: string; price: number | null }) => {
  const range = formatRange(good);
  const band = priceBand(good, price);
  if (!range) {
    return null;
  }
  return (
    <span
      className={cn(
        "mt-1 block text-[10px] leading-tight whitespace-normal text-muted-foreground",
        band === "outside" && "font-medium text-destructive",
        band === "low" && "text-emerald-300",
        band === "high" && "text-amber-300",
      )}
      title={
        band === "outside"
          ? "Outside the documented price range — double-check this entry"
          : "Documented price range"
      }
    >
      {range}
      {band === "outside"
        ? " · check"
        : band === "low"
          ? " · cheap"
          : band === "high"
            ? " · dear"
            : ""}
    </span>
  );
};
