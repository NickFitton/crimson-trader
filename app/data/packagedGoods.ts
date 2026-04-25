export const packagedGoods = [
  { value: "arms", name: "Arms" },
  { value: "provisions", name: "Provisions" },
  { value: "stone", name: "Stone" },
  { value: "timber", name: "Timber" },
  { value: "cheese", name: "Cheese" },
  { value: "flour", name: "Flour" },
  { value: "salt", name: "Salt" },
  { value: "pepper", name: "Black Pepper" },
  { value: "sugar", name: "Sugar" },
  { value: "fish", name: "Fish Meat" },
  { value: "ceramic", name: "Ceramic" },
  { value: "glass", name: "Glass" },
  { value: "tobacco", name: "Tobacco" },
  { value: "pelt", name: "Pelt" },
  { value: "silk", name: "Silk" },
  { value: "wool", name: "Wool" },
  { value: "honey", name: "Honey" },
  { value: "ginseng", name: "Red Ginseng" },
  { value: "wine", name: "Wine" },
  { value: "chainmail", name: "Field Chain Mail" },
  { value: "clothArmor", name: "Field Cloth Armor" },
  { value: "carpets", name: "Carpets" },
  { value: "paintings", name: "Calligraphic Paintings" },
  { value: "lacquer", name: "Nacre Lacquer" },
  { value: "sword", name: "Ceremonial Sword" },
  { value: "armor", name: "Ceremonial Armor" },
  { value: "gunpowder", name: "Gunpowder" },
  { value: "ivory", name: "Ivory" },
  { value: "jade", name: "Jade" },
  { value: "brimstone", name: "Brimstone" },
  { value: "gun", name: "Gun" },
] as const;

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
