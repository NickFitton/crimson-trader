/** A trader buys this good from the player (subject to the known purchase cap). */
export type TraderBuyOrder = {
  id: string;
  good: string;
  price: number | null;
};

/** A trader sells this good to the player, with limited stock. */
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

export const emptyBuyOrder = (good = ""): TraderBuyOrder => ({
  id: crypto.randomUUID(),
  good,
  price: null,
});

export const emptySellOrder = (good = ""): TraderSellOrder => ({
  id: crypto.randomUUID(),
  good,
  price: null,
  quantity: null,
});
