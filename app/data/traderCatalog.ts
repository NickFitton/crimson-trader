import snapshot from "./traders.json";
import type { GoodsKey, StoredGoods } from "./packagedGoods";

export type CatalogTrader = {
  sourceId: string;
  name: string;
  description: string;
  region: string;
  area: string | null;
  faction: string;
  restockDays: number;
  sourceUrl: string;
  sourceLanguage?: string;
  gameVersion: string | null;
  sourceUpdatedAt: string | null;
  inventory: { good: GoodsKey; price: number; quantity: number | null }[];
};

export const tradeDataSource = {
  url: snapshot.source,
  scrapedAt: snapshot.scrapedAt,
  gameVersion: snapshot.gameVersion,
  sourceUpdatedAt: snapshot.sourceUpdatedAt,
};

export const catalogTraders = snapshot.traders as CatalogTrader[];

// A dash in the source's Stock column is unspecified, not proof of a buy order
// or unlimited stock. Only rows with an explicit stock count seed sell orders.
export const createCatalogTrades = (trader?: CatalogTrader): StoredGoods => ({
  buying: [],
  selling:
    trader?.inventory
      .filter((entry) => entry.quantity !== null && entry.quantity > 0)
      .map((entry, index) => ({
        id: `catalog:${trader.sourceId}:${entry.good}:${index}`,
        good: entry.good,
        price: entry.price,
        quantity: entry.quantity,
      })) ?? [],
});
