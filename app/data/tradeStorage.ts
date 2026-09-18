import type { StoredGoods } from "./packagedGoods";
import { createCatalogTrades, type CatalogTrader } from "./traderCatalog";

type TradeLocation = { id: string; catalog?: CatalogTrader };
export type GoodsByLocation = Record<string, StoredGoods>;

export const getStorageKey = (locationId: string) => `trades:${locationId}`;

export const buildInitialTrades = (locations: TradeLocation[]): GoodsByLocation =>
  Object.fromEntries(
    locations.map((location) => [location.id, createCatalogTrades(location.catalog)]),
  );

const parseStoredGoods = (value: string): StoredGoods => {
  try {
    const parsed: unknown = JSON.parse(value);
    if (typeof parsed !== "object" || parsed === null) return { buying: [], selling: [] };
    const data = "data" in parsed ? parsed.data : parsed;
    if (typeof data !== "object" || data === null) return { buying: [], selling: [] };
    const goods = data as Partial<StoredGoods>;
    return {
      buying: Array.isArray(goods.buying) ? goods.buying : [],
      selling: Array.isArray(goods.selling) ? goods.selling : [],
    };
  } catch {
    return { buying: [], selling: [] };
  }
};

export const loadTradesFromStorage = (
  locations: TradeLocation[],
  storage: Pick<Storage, "getItem">,
): GoodsByLocation => {
  const next = buildInitialTrades(locations);
  for (const location of locations) {
    const stored = storage.getItem(getStorageKey(location.id));
    // Saved orders, including intentionally empty lists, always take precedence.
    if (stored !== null) next[location.id] = parseStoredGoods(stored);
  }
  return next;
};
