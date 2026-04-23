export type Region =
  | "hernand"
  | "demeniss"
  | "pailune"
  | "crimson desert"
  | "delesyia";

export type LocationType = "royal" | "center" | "specialist";

export interface Location {
  name: string;
  position: [number, number];
  region: Region;
  type: LocationType;
}

// Coordinates are estimated from the provided map screenshot
// using the full image dimensions of 1041 x 1033 pixels.
export const locations: Location[] = [
  {
    name: "Royal Trading Post",
    position: [249, 652],
    region: "hernand",
    type: "royal",
  },
  {
    name: "Trading Center",
    position: [300, 726],
    region: "hernand",
    type: "center",
  },
  {
    name: "Royal Trading Post",
    position: [397, 592],
    region: "demeniss",
    type: "royal",
  },
  {
    name: "Timber Trading Post",
    position: [468, 582],
    region: "demeniss",
    type: "specialist",
  },
  {
    name: "Military Trading Post",
    position: [548, 599],
    region: "demeniss",
    type: "specialist",
  },
  {
    name: "Provisions Trading Center",
    position: [455, 624],
    region: "demeniss",
    type: "specialist",
  },
  {
    name: "Trading Center",
    position: [538, 671],
    region: "demeniss",
    type: "center",
  },
  {
    name: "Stoneward Harbor Trading Center",
    position: [697, 694],
    region: "delesyia",
    type: "center",
  },
  {
    name: "Fullharvest Farm Trading Center",
    position: [663, 772],
    region: "delesyia",
    type: "center",
  },
  {
    name: "Mechaloop Ironcrawler Station Trading Center",
    position: [743, 690],
    region: "delesyia",
    type: "center",
  },
  {
    name: "Delesyia Royal Trading Post",
    position: [557, 630],
    region: "delesyia",
    type: "royal",
  },
  {
    name: "Arcosa Trading Center",
    position: [601, 450],
    region: "crimson desert",
    type: "center",
  },
  {
    name: "Tashkalp Royal Trading Post",
    position: [792, 125],
    region: "crimson desert",
    type: "royal",
  },
  {
    name: "Trader's Expanse Trading Post",
    position: [731, 246],
    region: "crimson desert",
    type: "royal",
  },
  {
    name: "Varnia Trading Post",
    position: [636, 517],
    region: "crimson desert",
    type: "royal",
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
};
