import { tradeGoods } from "./tradeGoods";

export const packagedGoods = tradeGoods;

export type GoodsKey = (typeof packagedGoods)[number]["value"];

export type TraderBuyOrder = {
  id: string;
  good: string;
  price: number | null;
};

export type TraderSellOrder = {
  id: string;
  good: string;
  price: number | null;
  quantity: number | null;
};

export type StoredGoods = {
  buying: TraderBuyOrder[];
  selling: TraderSellOrder[];
};

export const emptyBuyOrder = (): TraderBuyOrder => ({
  id: crypto.randomUUID(),
  good: "",
  price: null,
});

export const emptySellOrder = (): TraderSellOrder => ({
  id: crypto.randomUUID(),
  good: "",
  price: null,
  quantity: null,
});
