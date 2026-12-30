import type { MapPoint } from "../lib/routing";

/**
 * Great Ocean islands added by the Charting the Unknown DLC, in map pixels. Names and positions
 * were read from the MapGenie tiles. Saeon Island is missing because the tiles do not label it.
 */
export const islands: { name: string; position: MapPoint }[] = [
  { name: "Navrah", position: [2735, 1345] },
  { name: "Cloven Hoof Isle", position: [2425, 1650] },
  { name: "Samora", position: [3280, 1960] },
  { name: "Red Hangs", position: [2130, 2105] },
  { name: "Spagnola", position: [3115, 2280] },
  { name: "Auronui", position: [1005, 2325] },
  { name: "Carcano", position: [1605, 2410] },
  { name: "Phragma", position: [2115, 2645] },
  { name: "Nirakan", position: [2560, 3100] },
  { name: "Bergel", position: [2010, 3265] },
  { name: "Drangar", position: [2340, 3390] },
  { name: "Razanui", position: [525, 3475] },
  { name: "Iliya", position: [1345, 3510] },
  { name: "Ocula", position: [3270, 3575] },
  { name: "Satyros", position: [480, 3650] },
  { name: "Xamaca", position: [1055, 3720] },
  { name: "Estra", position: [2060, 3790] },
];
