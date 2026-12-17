import { mapgenieZ15ToSite } from "../../scripts/data/raw/transforms.json";

// The road tracer and marker positions use this same affine transform.
// Anchor near the mainland to avoid large translations in CSS.
const [[a, b], [c, d], [tx, ty]] = mapgenieZ15ToSite;
const determinant = a * d - b * c;
const originX = 16324,
  originY = 16305;
const left = tx + 256 * (a * originX + c * originY);
const top = ty + 256 * (b * originX + d * originY);

export function MapTiles({
  x,
  y,
  scale,
  width,
  height,
}: {
  x: number;
  y: number;
  scale: number;
  width: number;
  height: number;
}) {
  if (scale < 1.8 || !width || !height) return null;
  const level = scale < 4 ? 15 : scale < 8 ? 16 : 17;
  const factor = 2 ** (level - 15);
  const size = 256 / factor;
  const xs: number[] = [],
    ys: number[] = [];
  for (const px of [0, width])
    for (const py of [0, height]) {
      const u = (px - x) / scale - left,
        v = (py - y) / scale - top;
      xs.push(Math.floor((d * u - c * v) / determinant / size));
      ys.push(Math.floor((a * v - b * u) / determinant / size));
    }
  const tiles = [];
  for (let j = Math.min(...ys); j <= Math.max(...ys); j++) {
    for (let i = Math.min(...xs); i <= Math.max(...xs); i++) {
      const url = `https://tiles.mapgenie.io/games/crimson-desert/pywel/v5/${level}/${originY * factor + j}/${originX * factor + i}.jpg`;
      // Leave the local overview visible while loading or if a tile is unavailable.
      tiles.push(
        <div
          key={url}
          className="absolute bg-cover"
          style={{
            left: i * size,
            top: j * size,
            width: size + 0.5 / scale / a,
            height: size + 0.5 / scale / d,
            backgroundImage: `url(${url})`,
          }}
        />,
      );
    }
  }
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        className="absolute origin-top-left"
        style={{ transform: `matrix(${a},${b},${c},${d},${left},${top})`, left: 0, top: 0 }}
      >
        {tiles}
      </div>
    </div>
  );
}
