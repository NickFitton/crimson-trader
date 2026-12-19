import type { StoredGoods } from "../data/orders";
import { traders, isWagonMaster } from "../data/traders";
import { MAX_TRADE_STOPS, type PlannerSettings, type TradesByTrader } from "./planner";

const STORAGE_VERSION = 2;
const SETTINGS_KEY = "crimson-trader:settings";
const MIGRATION_KEY = "crimson-trader:migrated-v2";

const getStorageKey = (traderId: string) => `trades:${traderId}`;

/** Trader ids used before the overhaul (hand-placed pins) mapped to the MapGenie-based ids. */
const LEGACY_IDS: Record<string, string> = {
  "1": "mg-543988",
  "2": "mg-556210",
  "3": "mg-556436",
  "4": "mg-560992",
  "5": "mg-557112",
  "6": "mg-561036",
  "7": "mg-555182",
  "8": "mg-553024",
  "9": "mg-562274",
  "11": "mg-549744",
  "12": "mg-554985",
  "13": "mg-549717",
  "14": "mg-562977",
  "15": "mg-549695",
};

export const createEmptyStoredGoods = (): StoredGoods => ({ buying: [], selling: [] });

const parseStoredGoods = (value: string | null): StoredGoods => {
  if (!value) {
    return createEmptyStoredGoods();
  }

  try {
    const parsed = JSON.parse(value) as unknown;
    const base =
      typeof parsed === "object" && parsed !== null && "data" in parsed
        ? (parsed as { data: unknown }).data
        : parsed;

    if (typeof base !== "object" || base === null) {
      return createEmptyStoredGoods();
    }

    const goods = base as Partial<StoredGoods>;
    return {
      buying: Array.isArray(goods.buying) ? goods.buying : [],
      selling: Array.isArray(goods.selling) ? goods.selling : [],
    };
  } catch {
    return createEmptyStoredGoods();
  }
};

const migrateLegacyIds = () => {
  if (window.localStorage.getItem(MIGRATION_KEY)) {
    return;
  }

  for (const [legacyId, nextId] of Object.entries(LEGACY_IDS)) {
    const legacy = window.localStorage.getItem(getStorageKey(legacyId));
    if (legacy && !window.localStorage.getItem(getStorageKey(nextId))) {
      window.localStorage.setItem(getStorageKey(nextId), legacy);
    }
  }

  window.localStorage.setItem(MIGRATION_KEY, "1");
};

export const loadTrades = (): TradesByTrader => {
  migrateLegacyIds();

  return Object.fromEntries(
    traders.map((trader) => [
      trader.id,
      parseStoredGoods(window.localStorage.getItem(getStorageKey(trader.id))),
    ]),
  );
};

export const saveTrades = (traderId: string, goods: StoredGoods) => {
  window.localStorage.setItem(
    getStorageKey(traderId),
    JSON.stringify({ version: STORAGE_VERSION, data: goods }),
  );
};

export const loadSettings = (fallback: PlannerSettings): PlannerSettings => {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      return fallback;
    }

    const parsed = JSON.parse(raw) as Partial<PlannerSettings>;
    const startId =
      parsed.startId && isWagonMaster(parsed.startId) ? parsed.startId : fallback.startId;

    return {
      startId,
      wagonSlots: clampNumber(parsed.wagonSlots, 1, 40, fallback.wagonSlots),
      maxStops: Math.floor(clampNumber(parsed.maxStops, 2, MAX_TRADE_STOPS, fallback.maxStops)),
      objective: parsed.objective === "profitPerDistance" ? "profitPerDistance" : "profit",
      maxMinutes: clampNumber(parsed.maxMinutes, 0, Number.MAX_SAFE_INTEGER, fallback.maxMinutes),
      budget: clampNumber(parsed.budget, 0, 100_000_000, fallback.budget),
      useEstimates:
        typeof parsed.useEstimates === "boolean" ? parsed.useEstimates : fallback.useEstimates,
      includeHighValue:
        typeof parsed.includeHighValue === "boolean"
          ? parsed.includeHighValue
          : fallback.includeHighValue,
    };
  } catch {
    return fallback;
  }
};

export const saveSettings = (settings: PlannerSettings) => {
  window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
};

const clampNumber = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;

export const DEFAULT_WAGON_SPEED = 20;
const SPEED_KEY = "crimson-trader:wagon-speed-kmh";

export const loadWagonSpeed = () => {
  const saved = Number(window.localStorage.getItem(SPEED_KEY));
  return Number.isFinite(saved) && saved >= 1 ? saved : DEFAULT_WAGON_SPEED;
};

export const saveWagonSpeed = (kmh: number) => {
  window.localStorage.setItem(SPEED_KEY, String(kmh));
};

export type PriceSnapshot = {
  trades: TradesByTrader;
  matched: number;
  prices: number;
  importedAt: number;
};
const snapshotKey = "crimson-trader:save-prices";
export function loadSnapshot(): PriceSnapshot | null {
  try {
    const saved = JSON.parse(localStorage.getItem(snapshotKey) ?? "null");
    if (
      saved?.matched &&
      saved.trades &&
      Object.values(saved.trades as TradesByTrader).every(
        (t) => Array.isArray(t.buying) && Array.isArray(t.selling),
      )
    )
      return saved;
  } catch {
    /* Fall back to manual entries. */
  }
  return null;
}
export function saveSnapshot(snapshot: PriceSnapshot | null) {
  if (snapshot) localStorage.setItem(snapshotKey, JSON.stringify(snapshot));
  else localStorage.removeItem(snapshotKey);
}
