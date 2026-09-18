import type { GoodsKey } from "./data/packagedGoods";
import { catalogTraders, type CatalogTrader } from "./data/traderCatalog";
import { getTraderPosition } from "./data/traderPositions";

export type Region = "hernand" | "demeniss" | "pailune" | "crimson desert" | "delesyia" | "pywel";

export type LocationType = "royal" | "center" | "specialist" | "unknown";

export interface BaseLocation {
  id: string;
  name: string;
  position: [number, number] | null;
  region: Region;
  character?: string;
  catalog?: CatalogTrader;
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

export const factionMap = {
  goldleaf: "Goldleaf Merchant Guild",
  celeste: "House Celeste",
  byron: "House Byron",
  elemore: "House Elemore",
  thorel: "House Thorel",
  silvermoon: "Silvermoon Trade Group",
  redwind: "Redwind Merchant Guild",
  marni: "Marni",
  unknown: "Unknown",
} as const;
type Faction = keyof typeof factionMap;

// Retain IDs so existing local trade records survive; catalog coordinates override estimates.
const legacyLocations: Location[] = [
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
    character: "Zargon",
  },
  {
    id: "8",
    name: "Demeniss Port Trading Center",
    position: [1353, 1600],
    region: "demeniss",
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
    character: "Herbert",
  },
  {
    id: "13",
    name: "Tommaso",
    position: [1500, 1070],
    region: "crimson desert",
    type: "center",
    faction: "unknown",
    character: "Nix",
  },
  {
    id: "14",
    name: "Saltroad Trading Post",
    position: [1400, 870],
    region: "crimson desert",
    type: "center",
    faction: "unknown",
    character: "Norfix",
  },
  {
    id: "15",
    name: "Varnia Saltroad Camp",
    position: [1810, 467],
    region: "crimson desert",
    type: "center",
    faction: "unknown",
    character: "Esford",
  },
];

const legacySourceIds: Record<string, string> = {
  "2": "ngm_unique_ugmum_200090023",
  "4": "nhm_unique_timber_trader_1",
  "5": "nhm_unique_mineral_trader_1",
  "6": "nhm_unique_food_trader_1",
  "7": "ngm_unique_zarkon_200090023",
  "8": "ntm_unique_trollmag_3418",
  "9": "ntm_unique_skaldar_528",
  "11": "ngm_unique_grundak_200090023",
  "12": "nhm_unique_herbert_528",
  "13": "ngm_unique_sniks_200090023",
  "14": "ngm_unique_nolpix_200090023",
  "15": "nhm_unique_esperd_528",
};

const mappedSourceIds = new Set(Object.values(legacySourceIds));

export const locations: Location[] = [
  ...legacyLocations.map((location) => {
    const catalog = catalogTraders.find(
      (trader) => trader.sourceId === legacySourceIds[location.id],
    );
    if (!catalog) return location;
    return {
      ...location,
      position: getTraderPosition(catalog.sourceId),
      character: catalog.name.split(" - ").at(-1) ?? "Trade Manager",
      faction: catalog.faction as Faction,
      catalog,
    };
  }),
  ...catalogTraders
    .filter((trader) => !mappedSourceIds.has(trader.sourceId))
    .map(
      (catalog): TradingCenterLocation => ({
        id: catalog.sourceId,
        name:
          catalog.name === "Trade Manager - Trade Manager"
            ? `Roadside Trade Manager #${catalog.sourceId.split("_").at(-1)}`
            : catalog.name,
        character: catalog.name.split(" - ").at(-1) ?? "Trade Manager",
        type: "center",
        faction: catalog.faction as Faction,
        region: catalog.region as Region,
        position: getTraderPosition(catalog.sourceId),
        catalog,
      }),
    ),
];

export const regionLabels: Record<Region, string> = {
  hernand: "Hernand",
  demeniss: "Demeniss",
  pailune: "Pailune",
  "crimson desert": "Crimson Desert",
  delesyia: "Delesyia",
  pywel: "Pywel (region unspecified)",
};

export const typeLabels: Record<LocationType, string> = {
  royal: "Royal",
  center: "Trading Center",
  specialist: "Specialist",
  unknown: "Unknown",
};
