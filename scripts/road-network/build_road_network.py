"""Trace road routes between every trading location and export app/data/roadNetwork.json.

Pipeline (the same steps and parameters used to build the committed JSON):
  1. Download MapGenie's Crimson Desert world-map tiles at zoom 15 for the mainland
     (x 16304-16350, y 16282-16326) and stitch them into one 12032 x 11520 image.
  2. Classify pixels: roads are the thin tan lines (R-B >= 14, G-B >= 8, mid luminance),
     water is the teal sea/rivers, "outside" is the grey area beyond the playable map.
  3. Build a cost grid at half resolution (zoom 14): road 1, land 6, water 80, outside 2000.
     Roads drawn across rivers are bridges; short water hops stay possible for fords and
     bridges the map art leaves out, but are expensive.
  4. For each wagon master and trading location (app/data/traderLocations.json, islands excluded) run a
     minimum-cost path search (skimage MCP_Geometric) to every other location.
  5. Keep an edge A-B only when no third location C gives cost(A,C)+cost(C,B) <= 1.08*cost(A,B),
     i.e. the route does not simply pass through C. The app runs Dijkstra over these edges.
  6. Export each edge's simplified polyline in map pixels, its length, and how much of it is
     off-road or over water.

Requires: python3 -m pip install pillow numpy scipy scikit-image
Run from the repo root:  python3 scripts/road-network/build_road_network.py [--workdir .cache/road-network]
"""

import argparse
import json
import math
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image
from scipy import ndimage
from skimage.graph import MCP_Geometric
from skimage.measure import approximate_polygon

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TILE_URL = "https://tiles.mapgenie.io/games/crimson-desert/pywel/v5/15/{y}/{x}.jpg"
X0, X1, Y0, Y1 = 16304, 16350, 16282, 16326
Image.MAX_IMAGE_PIXELS = None

ROAD_COST, LAND_COST, WATER_COST, OUTSIDE_COST = 1.0, 6.0, 80.0, 2000.0
PRUNE_TOLERANCE = 1.08


def download_tiles(workdir):
    tiles = os.path.join(workdir, "tiles")
    os.makedirs(tiles, exist_ok=True)

    def fetch(xy):
        x, y = xy
        path = os.path.join(tiles, f"{y}_{x}.jpg")
        if not os.path.exists(path) or os.path.getsize(path) == 0:
            subprocess.run(["curl", "-sf", "-o", path, TILE_URL.format(x=x, y=y)], check=False)

    with ThreadPoolExecutor(12) as pool:
        list(pool.map(fetch, [(x, y) for y in range(Y0, Y1 + 1) for x in range(X0, X1 + 1)]))

    image = Image.new("RGB", ((X1 - X0 + 1) * 256, (Y1 - Y0 + 1) * 256))
    for y in range(Y0, Y1 + 1):
        for x in range(X0, X1 + 1):
            path = os.path.join(tiles, f"{y}_{x}.jpg")
            if os.path.exists(path) and os.path.getsize(path) > 0:
                image.paste(Image.open(path), ((x - X0) * 256, (y - Y0) * 256))
    return np.asarray(image).astype(np.int16)


def cost_grid(pixels):
    r, g, b = pixels[..., 0], pixels[..., 1], pixels[..., 2]
    lum = (r + g + b) / 3
    road = ((r - b) >= 14) & ((g - b) >= 8) & (lum > 150) & (lum < 205) & ((r - g) < 20)
    water = (b > r + 20) & (lum < 150)
    outside = (lum < 185) & (np.abs(r - b) < 8) & ~water

    h, w = road.shape[0] // 2, road.shape[1] // 2

    def pool(mask, reducer):
        return reducer(mask[: h * 2, : w * 2].reshape(h, 2, w, 2))

    road = pool(road, lambda a: a.any(axis=(1, 3)))
    water = pool(water, lambda a: a.sum(axis=(1, 3)) >= 3)
    outside = pool(outside, lambda a: a.sum(axis=(1, 3)) >= 3)
    road = ndimage.binary_closing(road, structure=np.ones((3, 3)), iterations=1)

    cost = np.full(road.shape, LAND_COST, dtype=np.float32)
    cost[water] = WATER_COST
    cost[outside] = OUTSIDE_COST
    cost[road] = ROAD_COST
    return cost


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--workdir", default=os.path.join(ROOT, ".cache", "road-network"))
    args = parser.parse_args()
    os.makedirs(args.workdir, exist_ok=True)

    with open(os.path.join(ROOT, "scripts", "data", "raw", "transforms.json")) as handle:
        z15_to_site = np.array(json.load(handle)["mapgenieZ15ToSite"])
    with open(os.path.join(ROOT, "app", "data", "traderLocations.json")) as handle:
        traders = [t for t in json.load(handle) if t["kind"] != "island"]

    with open(os.path.join(ROOT, "app", "data", "wagonMasters.json")) as handle:
        masters = json.load(handle)
    traders = masters + traders
    first_trader = len(masters)

    print("downloading + classifying tiles", file=sys.stderr)
    cost = cost_grid(download_tiles(args.workdir))

    site_to_z15 = np.linalg.inv(z15_to_site[:2])

    def to_grid(position):
        z15 = (np.array(position) - z15_to_site[2]) @ site_to_z15
        return int(round((z15[1] - Y0 * 256 - 1) / 2)), int(round((z15[0] - X0 * 256 - 1) / 2))

    def to_site(cells):
        cells = np.asarray(cells, dtype=float)
        z15 = np.stack([cells[:, 1] * 2 + 1 + X0 * 256, cells[:, 0] * 2 + 1 + Y0 * 256, np.ones(len(cells))], 1)
        return z15 @ z15_to_site

    nodes = [to_grid(t["position"]) for t in traders]
    ids = [t["id"] for t in traders]
    n = len(nodes)
    costs = np.full((n, n), np.inf)
    paths = {}

    for i in range(n):
        search = MCP_Geometric(cost, fully_connected=True)
        targets = range(max(i + 1, first_trader), n)
        ends = [nodes[j] for j in targets] or [nodes[i]]
        found, _ = search.find_costs([nodes[i]], ends, find_all_ends=True)
        costs[i, i] = 0
        for j in range(max(i + 1, first_trader), n):
            costs[i, j] = costs[j, i] = found[nodes[j]]
            paths[(i, j)] = np.array(search.traceback(nodes[j]), dtype=np.int32)
        print(f"traced {i + 1}/{n}", file=sys.stderr)

    edges = []
    for i in range(n):
        for j in range(max(i + 1, first_trader), n):
            if not math.isfinite(costs[i, j]):
                continue
            if any(costs[i, k] + costs[k, j] <= costs[i, j] * PRUNE_TOLERANCE for k in range(first_trader, n) if k not in (i, j)):
                continue

            cells = paths[(i, j)]
            cell_cost = cost[cells[:, 0], cells[:, 1]]
            site = to_site(cells)
            steps = np.hypot(*np.diff(site, axis=0).T)
            raw_length = float(steps.sum())
            simplified = approximate_polygon(site, tolerance=1.2)
            # The 8-connected grid path overstates length; measure the simplified line instead.
            length = float(np.hypot(*np.diff(simplified, axis=0).T).sum())
            scale = length / raw_length if raw_length else 1
            edges.append({
                "a": ids[i],
                "b": ids[j],
                "length": round(length, 1),
                "offRoad": round(float(steps[cell_cost[1:] > ROAD_COST].sum()) * scale, 1),
                "water": round(float(steps[cell_cost[1:] >= WATER_COST].sum()) * scale, 1),
                "cost": round(float(costs[i, j]) / 2, 1),
                "points": [[round(x, 1), round(y, 1)] for x, y in simplified],
            })

    with open(os.path.join(ROOT, "app", "data", "roadNetwork.json"), "w") as handle:
        json.dump({"edges": edges}, handle, separators=(",", ":"))
    print(f"{len(edges)} edges", file=sys.stderr)


if __name__ == "__main__":
    main()
