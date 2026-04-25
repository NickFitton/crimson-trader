import type { GoodsKey } from "./data/packagedGoods";

export type Region = "hernand" | "demeniss" | "pailune" | "crimson desert" | "delesyia";

export type LocationType = "royal" | "center" | "specialist" | "unknown";

export interface BaseLocation {
  id: string;
  name: string;
  position: [number, number];
  region: Region;
}
export interface TradingCenterLocation extends BaseLocation {
  type: "center";
  character: string;
  faction: Faction;
}

export interface RoyalTradeLocation extends BaseLocation {
  type: "royal";
  faction: Faction;
}
export interface SpecialistLocation extends BaseLocation {
  type: "specialist";
  faction: Faction;
  specialties: Array<GoodsKey>;
}

export type Location = TradingCenterLocation | RoyalTradeLocation | SpecialistLocation;

const factionMap = {
  goldleaf: "Goldleaf Merchant Guild",
  celeste: "House Celeste",
  byron: "House Byron",
  elemore: "House Elemore",
  thorel: "House Thorel",
  silvermoon: "Silvermoon Trade Group",
  redwind: "Redwind Merchant Guild",
  unknown: "Unknown"
} as const;
type Faction = keyof typeof factionMap;

// Coordinates are estimated from the provided map screenshot
// using the full image dimensions of 1041 x 1033 pixels.
export const locations: Location[] = [
  {
    id: "1",
    name: "Royal Trading Post",
    position: [675, 1570],
    region: "hernand",
    type: "royal",
    faction: "celeste",
  },
  {
    name: "Trading Center",
    id: "2",
    faction: "goldleaf",
    position: [795, 1745],
    region: "hernand",
    character: "Ugmon",
    type: "center",
  },
  {
    id: "3",
    name: "Royal Trading Post",
    position: [1155, 1485],
    region: "demeniss",
    faction: "thorel",
    type: "royal",
  },
  {
    id: "4",
    name: "Timber Trading Post",
    position: [1185, 1380],
    region: "demeniss",
    type: "specialist",
    faction: "byron",
    specialties: ["timber"],
  },
  {
    id: "5",
    name: "Military Trading Post",
    position: [1390, 1500],
    region: "demeniss",
    type: "specialist",
    faction: "elemore",
    specialties: ["stone", "arms"],
  },
  {
    id: "6",
    name: "Provisions Trading Center",
    position: [1370, 1440],
    region: "demeniss",
    faction: "elemore",
    type: "specialist",
    specialties: ["provisions"],
  },
  {
    id: "7",
    name: "Golden Trading Post",
    position: [1022, 1410],
    region: "demeniss",
    type: "center",
    faction: "goldleaf",
    character: "IDK their name yet",
  },
  {
    id: "8",
    name: "Silvermoon Tradehouse Trading Center",
    position: [1353, 1600],
    region: "delesyia",
    type: "center",
    faction: "silvermoon",
    character: "Trolmagg",
  },
  {
    id: "9",
    name: "Stoneward Harbor Trading Center",
    position: [1646, 1865],
    region: "delesyia",
    type: "center",
    faction: "silvermoon",
    character: "Skaldar",
  },
  // {
  //   id: "10",
  //   name: "Redwind Merchant Guild Trading Center",
  //   position: [1646, 1865],
  //   region: "delesyia",
  //   type: "center",
  //   faction: "redwind",
  //   character: "Herbert",
  // },
  {
    id: "11",
    name: "Mechaloop Ironcrawler Station",
    position: [1823, 1682],
    region: "delesyia",
    type: "center",
    faction: "goldleaf",
    character: "Grond",
  },
  {
    id: "12",
    name: "Fullharvest Farm",
    position: [1710, 1669],
    region: "delesyia",
    type: "center",
    faction: "unknown",
    character: "IDK yet",
  },
  {
    id: "13",
    name: "Tommaso",
    position: [1500, 1070],
    region: "crimson desert",
    type: "center",
    faction: "unknown",
    character: "IDK yet",
  },
  {
    id: "14",
    name: "Saltroad Trading Post",
    position: [1400, 870],
    region: "crimson desert",
    type: "center",
    faction: "unknown",
    character: "IDK yet",
  },
  {
    id: "15",
    name: "Varnia Saltroad Camp",
    position: [1810, 467],
    region: "crimson desert",
    type: "center",
    faction: "unknown",
    character: "IDK yet",
  },
];

export const regionLabels: Record<Region, string> = {
  hernand: "Hernand",
  demeniss: "Demeniss",
  pailune: "Pailune",
  "crimson desert": "Crimson Desert",
  delesyia: "Delesyia",
};

export const typeLabels: Record<LocationType, string> = {
  royal: "Royal",
  center: "Trading Center",
  specialist: "Specialist",
  unknown: "Unknown",
};
