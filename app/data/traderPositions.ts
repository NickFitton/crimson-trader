import coordinates from "./traderCoordinates.json";

// The linked map uses world X east and world Y north. Its zoom-2 atlas
// is cropped and scaled to align its coastline with cdfullsizemap.webp.
export function worldToMapPosition([x, y]: readonly [number, number]): [number, number] {
  const atlasX = 4 * (0.026307676497790568 * x + 431.0512794162984);
  const atlasY = 4 * (-0.026307676497790568 * y + 215.5651012228959);
  return [Math.round((atlasX - 211.75) * 1.7317), Math.round((atlasY - 345.9) * 1.7317)];
}

export function getTraderPosition(sourceId: string): [number, number] | null {
  const trader = (coordinates.traders as Record<string, { worldPosition: number[] }>)[sourceId];
  return trader ? worldToMapPosition([trader.worldPosition[0], trader.worldPosition[1]]) : null;
}
