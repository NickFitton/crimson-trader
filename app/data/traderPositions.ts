import coordinates from "./traderCoordinates.json";

export const coordinateSource = coordinates.source;
export const MAP_WIDTH = 2500;
export const MAP_HEIGHT = 2168;
const ATLAS_SCALE = 0.026307676497790568;
const IMAGE_SCALE = 1.7317;

// The linked map uses world X east and world Y north. Its zoom-2 atlas
// is cropped and scaled to align its coastline with cdfullsizemap.webp.
export function worldToMapPosition([x, y]: readonly [number, number]): [number, number] {
  const atlasX = 4 * (ATLAS_SCALE * x + 431.0512794162984);
  const atlasY = 4 * (-ATLAS_SCALE * y + 215.5651012228959);
  return [Math.round((atlasX - 211.75) * IMAGE_SCALE), Math.round((atlasY - 345.9) * IMAGE_SCALE)];
}

export function mapToWorldPosition([x, y]: readonly [number, number]): [number, number] {
  return [
    ((x / IMAGE_SCALE + 211.75) / 4 - 431.0512794162984) / ATLAS_SCALE,
    (215.5651012228959 - (y / IMAGE_SCALE + 345.9) / 4) / ATLAS_SCALE,
  ];
}

export function getTraderWorldPosition(sourceId: string): [number, number] | null {
  const trader = (coordinates.traders as Record<string, { worldPosition: number[] }>)[sourceId];
  return trader ? [trader.worldPosition[0], trader.worldPosition[1]] : null;
}

export function getTraderPosition(sourceId: string): [number, number] | null {
  const trader = (coordinates.traders as Record<string, { worldPosition: number[] }>)[sourceId];
  return trader ? worldToMapPosition([trader.worldPosition[0], trader.worldPosition[1]]) : null;
}
