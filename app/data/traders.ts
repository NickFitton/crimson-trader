import { traderDetails } from "./traderDetails";
import masters from "./wagonMasters.json";
import locations from "./traderLocations.json";

export type Region = "Hernand" | "Demeniss" | "Delesyia" | "Pailune" | "Crimson Desert" | "Islands";

export type TraderKind = "royal" | "center" | "specialist" | "manager" | "stall" | "island";

/** One good on a trader's list, with the price range the trader moves within (game data). */
export type TradeLine = {
  good: string;
  /** Null when the trader is known to trade the good but no price has been published. */
  min: number | null;
  max: number | null;
  /** Stock per refresh when the trader sells; purchase cap when the trader buys. */
  quantity: number | null;
  /** The range sits far below base price and conflicts with in-game captures; not used for estimates. */
  suspect?: boolean;
  /** A price captured in game rather than a game-data range. */
  observed?: boolean;
};

export type RoyalRequest = {
  good: string;
  /** Possible delivery limits for one opening. */
  quantities: number[];
};

export type Trader = {
  /** Stable id: `mg-<MapGenie id>`, or `cd-<store id>` for stalls only found in the game data. */
  id: string;
  mapgenieId: number | null;
  /** True when `name` identifies the trader on its own (otherwise it is a generic title). */
  hasProperName: boolean;
  /** Store id in the HYUN-0619 game-data export, when matched. */
  storeId: string | null;
  name: string;
  /** Nearest named landmark on the map, used to tell traders apart. */
  place: string;
  region: Region;
  kind: TraderKind;
  /** Pixel position on public/pywel-ocean-map.webp (4000 × 4200). */
  position: [number, number];
  npc: string | null;
  faction: string | null;
  /** Goods the trader sells to you. */
  campGoods: string[];
  sells: TradeLine[];
  /** Goods the trader buys from you. */
  buys: TradeLine[];
  /** Royal posts: every good the court may request, with delivery limits. */
  royalRequests: RoyalRequest[];
  unlock: string | null;
  notes: string | null;
  sources: string[];
};

export type TraderDetail = Partial<
  Pick<Trader, "name" | "npc" | "faction" | "notes" | "kind" | "campGoods">
> & {
  sources?: string[];
};

type RawTrader = Omit<
  Trader,
  "campGoods" | "name" | "hasProperName" | "npc" | "notes" | "sources" | "position" | "region"
> & {
  npc?: string;
  title: string;
  position: number[];
  region: string;
};

const GENERIC_TITLES: Record<string, string> = {
  "Silvermoon Trade Group Trading Stall - Trade Manager": "Silvermoon Trade Manager",
  "Goldleaf Merchant Guild Trading Stall - Trade Manager": "Goldleaf Trade Manager",
  "Silvermoon Trade Group Trading Stall": "Silvermoon Stall",
  "Silvermoon Trading Group Trading Stall": "Silvermoon Stall",
  "Goldleaf Merchant Guild Trading Stall": "Goldleaf Stall",
  "Free Trading Trading Stall": "Free Trading Stall",
};

const stripMarkdownLinks = (value: string | null) =>
  value?.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1") ?? null;

const BASE_SOURCES = ["https://mapgenie.io/crimson-desert/maps/pywel"];
const GAME_DATA_SOURCE = "https://github.com/HYUN-0619/Crimson-Desert-TRADE-MAP";

export const traders: Trader[] = (locations as RawTrader[]).map((raw) => {
  const detail = (raw.mapgenieId !== null ? traderDetails[raw.mapgenieId] : undefined) ?? {};

  return {
    id: raw.id,
    mapgenieId: raw.mapgenieId,
    storeId: raw.storeId,
    name: detail.name ?? GENERIC_TITLES[raw.title] ?? raw.title,
    hasProperName: Boolean(detail.name),
    place: raw.place,
    region: raw.region as Region,
    kind: detail.kind ?? raw.kind,
    position: [raw.position[0], raw.position[1]],
    npc: detail.npc ?? raw.npc ?? null,
    faction: detail.faction ?? raw.faction ?? null,
    campGoods: detail.campGoods ?? [],
    sells: raw.sells,
    buys: raw.buys,
    royalRequests: raw.royalRequests,
    unlock: stripMarkdownLinks(raw.unlock),
    notes:
      detail.notes ??
      (raw.kind === "island"
        ? "Reached by ship. Purchase prices are single in-game captures. The top of each asking range is inferred."
        : null),
    sources: [
      ...(raw.mapgenieId !== null ? BASE_SOURCES : []),
      ...(raw.storeId !== null ? [GAME_DATA_SOURCE] : []),
      ...(raw.storeId === "Shop_Trader_Xamaca"
        ? ["https://www.youtube.com/watch?v=YRQ6SPbV9i0"]
        : []),
      ...(detail.sources ?? []),
    ],
  };
});

export const traderById = new Map(traders.map((trader) => [trader.id, trader]));

export const wagonMasters = masters.map((master) => ({
  ...master,
  kind: "wagon" as const,
  name: master.place + " Wagon Master",
  hasProperName: true,
  position: master.position as [number, number],
}));
export type MapLocation = Trader | (typeof wagonMasters)[number];
export const locationsOnMap: MapLocation[] = [...wagonMasters, ...traders];
export const locationById = new Map(locationsOnMap.map((location) => [location.id, location]));
export const isWagonMaster = (id: string) => locationById.get(id)?.kind === "wagon";

export const traderLabel = (trader: MapLocation) =>
  trader.hasProperName ? trader.name : `${trader.name} · ${trader.place}`;

export const kindLabels: Record<MapLocation["kind"], string> = {
  wagon: "Wagon Master",
  royal: "Royal Trading Post",
  center: "Trading Center",
  specialist: "Camp-supply Post",
  manager: "Trade Manager",
  stall: "Trading Stall",
  island: "Island Post",
};

export const kindColors: Record<MapLocation["kind"], string> = {
  wagon: "#b45309",
  royal: "#9a3412",
  center: "#1d4ed8",
  specialist: "#0f766e",
  manager: "#7c3aed",
  stall: "#57534e",
  island: "#0369a1",
};

export const DEFAULT_START_ID = "wagon-her";
