import type { TraderDetail } from "./traders";

/**
 * Curated names, NPCs and notes layered on top of the generated trading locations, keyed by
 * MapGenie id. Stock lists and price ranges come from the game data in traderLocations.json.
 * NPC names were read from in-game footage; see research/traders.md for sources and confidence notes.
 */
export const traderDetails: Record<number, TraderDetail> = {
  // Royal trading posts: accept a rotating request list from the court, ~8× base price.
  543988: { name: "Hernand Royal Trading Post", npc: "Bentley", faction: "House Celeste" },
  556436: { name: "Demeniss Royal Trading Post" },
  549747: { name: "Delesyia Royal Trading Post", npc: "Edgar" },
  549688: { name: "Varnia Royal Trading Post" },

  // Trade managers (Goldleaf / Silvermoon / Redwind guild trading centers).
  556210: { name: "Goldleaf Guildhouse", npc: "Ugmon" },
  555182: { name: "Golden Trading Post", npc: "Zargon" },
  549744: {
    name: "Mechaloop Ironcrawler Station",
    notes: "Trade manager reported as Grond (unverified).",
  },
  549717: { name: "Tommaso Trading Center", npc: "Nix" },
  562977: { name: "Saltroad Trading Post", npc: "Norfix" },
  553024: { name: "Silvermoon Tradehouse", npc: "Trolmagg" },
  562274: { name: "Stoneward Harbor Trading Center" },
  549695: { name: "Varnia Saltroad Camp", npc: "Esford" },
  554985: { name: "Fullharvest Farm Trading Center" },
  561795: { name: "Arcosa Trade Depot", notes: "Trade manager reported as Thomas (unverified)." },
  943333: { name: "Pailune Trading Post" },

  // Camp-supply posts: trade the four camp goods (Provisions, Timber, Stone, Arms).
  560992: {
    name: "Timber Trading Post",
    npc: "Brandon",
    faction: "House Byron",
    campGoods: ["timber"],
    notes:
      "Buys and sells camp-supply Timber. Not covered by the game-data export, so no price ranges.",
  },
  557112: {
    name: "Military Trading Post",
    campGoods: ["stone", "arms"],
    notes:
      "Buys and sells camp-supply Stone and Arms. Not covered by the game-data export, so no price ranges.",
  },
  561036: {
    name: "Provisions Trading Center",
    campGoods: ["provisions"],
    notes:
      "Buys and sells camp-supply Provisions. Not covered by the game-data export, so no price ranges.",
  },
  1061564: {
    name: "Satyros Island Trading Post",
    notes:
      "Ship trading post (2.04 DLC), not reachable by wagon. Purchase prices are single in-game captures. The top of each asking range is inferred.",
  },
  1062842: {
    name: "Samora Island Trading Post",
    notes:
      "Ship trading post (2.04 DLC), not reachable by wagon. Purchase prices are single in-game captures. The top of each asking range is inferred.",
  },
};
