"""Trace mainland routes from MapGenie zoom 16 imagery.

Install pillow numpy scipy scikit-image requests. Run from the project root:
python3 scripts/road-network/build_road_network.py [--workdir .cache/road-network]
"""

import argparse
import itertools
import json
import math
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage
from scipy.sparse.csgraph import connected_components, dijkstra
from skimage.draw import line
from skimage.graph import pixel_graph
from skimage.measure import approximate_polygon
from skimage.morphology import skeletonize
from tiles import X, Y, download

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
X0, Y0 = X.start / 2, Y.start / 2
PRUNE_TOLERANCE = 1.08
ROAD_COST, LAND_COST, WATER_COST = 1, 16, 24


# Reviewed against the v5 zoom 16 tiles. Each tuple is a pair of road
# endpoints (row, column, row, column) relative to X.start, Y.start in
# four-pixel cells. These are inferred from the artwork, not driven in game.
# Recheck before changing the tile bounds, source version or grid size.
CROSSINGS = {
    (310, 3329, 312, 3329),
    (2171, 2173, 2173, 2173),
    (307, 3331, 306, 3333),
    (2318, 453, 2320, 454),
    (3017, 1321, 3015, 1322),
    (3088, 1087, 3089, 1089),
    (3426, 793, 3428, 791),
    (3141, 3073, 3144, 3073),
    (2661, 2116, 2661, 2119),
    (3025, 853, 3025, 856),
    (2955, 833, 2958, 833),
    (2888, 736, 2887, 739),
    (3471, 582, 3474, 581),
    (1414, 1078, 1413, 1081),
    (3451, 622, 3453, 625),
    (2756, 1239, 2754, 1242),
    (2560, 1408, 2562, 1411),  # Crossing southwest of Stonewell Farm
    (1312, 1134, 1316, 1134),
    (2073, 3287, 2073, 3291),
    (1048, 794, 1047, 798),
    (3030, 3087, 3029, 3091),
    (2549, 998, 2549, 1003),
    (2528, 355, 2524, 358),
    (3208, 1177, 3212, 1174),
    (3281, 2708, 3281, 2713),
    (1987, 1414, 1986, 1419),
    (3259, 2461, 3260, 2466),
    (3193, 3118, 3188, 3120),
    (1876, 337, 1881, 335),
    (2246, 2754, 2251, 2752),
    (2684, 1312, 2686, 1317),
    (2351, 2366, 2356, 2369),
    (3179, 803, 3185, 801),
    (3015, 3257, 3011, 3262),
    (3669, 1726, 3669, 1733),
    (3052, 660, 3059, 660),
    (1899, 1525, 1905, 1529),
    (1955, 1341, 1963, 1341),
    (1848, 1369, 1848, 1377),
    (1897, 1409, 1905, 1410),
    (3645, 1711, 3653, 1713),
    (3717, 1749, 3715, 1757),
    (3130, 1089, 3133, 1081),
    (2411, 1573, 2420, 1573),
    (2609, 1144, 2618, 1145),
    (1201, 1329, 1208, 1335),
    (2593, 1132, 2600, 1138),
    (1982, 1357, 1982, 1367),
    (330, 3323, 320, 3325),
    (3350, 2422, 3358, 2429),
    (2478, 2914, 2488, 2909),
    (2168, 2777, 2180, 2777),
    (1288, 1312, 1288, 1324),
    (2136, 1863, 2131, 1875),
    (1926, 1402, 1915, 1409),
    (2012, 531, 2025, 527),
    (3464, 571, 3475, 580),
}


# Pailune's pale main streets fall outside the tan road palette. Trace their
# centres in native v5 zoom 16 pixels from the top left of tile (32645, 32597).
# The final short spur connects the street to the rest area marker.
PAILUNE_STREETS = (
    ((334, 918), (346, 864), (368, 804), (384, 764), (399, 690),
     (419, 609), (423, 542), (416, 506), (396, 486), (384, 454),
     (385, 356), (396, 238), (412, 182), (414, 48), (421, 0)),
    ((384, 430), (414, 430)),
    ((412, 182), (436, 182), (486, 200), (553, 186), (592, 144)),
)


def trace_pailune(cost):
    def cell(x, y):
        return (32597 - Y.start) * 64 + y // 4, (32645 - X.start) * 64 + x // 4

    for street in PAILUNE_STREETS:
        for start, end in itertools.pairwise(street):
            cost[line(*cell(*start), *cell(*end))] = ROAD_COST


def classify(folder):
    # Classify at native resolution. Reduce 4x4 blocks only after classification
    # so a single thin road survives. Process one tile row at a time.
    result = np.empty((len(Y) * 64, len(X) * 64), dtype=np.uint8)
    for i, y in enumerate(Y):
        strip = np.empty((256, len(X) * 256, 3), dtype=np.int16)
        for j, x in enumerate(X):
            with Image.open(folder / f"{y}_{x}.jpg") as image:
                strip[:, j * 256 : (j + 1) * 256] = image.convert("RGB")
        r, g, b = strip.transpose(2, 0, 1)
        lum = (r + g + b) // 3
        road = (r - b >= 14) & (g - b >= 8) & (lum > 150) & (lum < 205) & (r - g < 20)
        water = (b > r + 30) & (lum < 150)

        def votes(mask):
            return mask.reshape(64, 4, -1, 4).sum((1, 3))

        cells = result[i * 64 : i * 64 + 64]
        cells.fill(LAND_COST)
        cells[votes(road) >= 3] = ROAD_COST
        cells[votes(water) >= 5] = WATER_COST
    trace_pailune(result)
    return result


def road_graph(cost, nodes):
    water = cost == WATER_COST
    roads = cost == ROAD_COST
    labels, _ = ndimage.label(roads, np.ones((3, 3)))
    roads &= (np.bincount(labels.ravel()) >= 12)[labels]
    # Reconnect short breaks in the printed lines. Only allow water
    # where opposing banks have road pixels aligned across a narrow gap.
    cost[(~roads) & ~water] = LAND_COST
    lines = skeletonize(
        ndimage.minimum_filter(ndimage.maximum_filter(roads, 5), 5) & ~water
    )
    lines |= roads
    for y, x in nodes:
        lines[y, x] = True
    # Use adjacent Voronoi regions to find candidate gaps between components.
    labels, _ = ndimage.label(lines, np.ones((3, 3)))
    near = ndimage.distance_transform_edt(
        ~lines, return_distances=False, return_indices=True
    )
    nearest = labels[tuple(near)]
    candidates = []
    for axis in (0, 1):
        y, x = np.nonzero(np.diff(nearest, axis=axis))
        a = near[:, y, x]
        b = near[:, y + 1 - axis, x + axis]
        candidates.append(np.vstack((a, b)).T)
    pairs = np.unique(np.vstack(candidates), axis=0)
    dist = np.hypot(*(pairs[:, :2] - pairs[:, 2:]).T)
    # Allow up to ~22 site pixels on land, or ~45 at an obscured pin.
    # A nearby shore alone can never create a crossing.
    linked = set()
    stops = set(nodes)
    for i in np.argsort(dist, kind="stable"):
        if dist[i] > 90:
            break
        y, x, v, u = pairs[i]
        key = tuple(sorted((labels[y, x], labels[v, u])))
        if key in linked:
            continue
        access = (y, x) in stops or (v, u) in stops
        yy, xx = line(y, x, v, u)
        wet = water[yy, xx].sum()
        if wet:
            continue
        if not access and dist[i] > 45:
            continue
        lines[yy, xx] = True
        linked.add(key)
    for y, x, v, u in CROSSINGS:
        if not (lines[y, x] and lines[v, u]):
            raise ValueError(f"Missing road at reviewed crossing {(y, x, v, u)}")
        lines[line(y, x, v, u)] = True
    graph, flat = pixel_graph(
        cost.astype(float),
        mask=lines,
        connectivity=2,
        edge_function=lambda a, b, d: (a + b) * d / 2,
    )
    indices = np.searchsorted(flat, np.ravel_multi_index(np.array(nodes).T, cost.shape))
    assert np.array_equal(
        flat[indices], np.ravel_multi_index(np.array(nodes).T, cost.shape)
    )
    _, groups = connected_components(graph)

    return graph, flat, indices, groups[indices]


def crosses_grey_rock_dock(points):
    # The dock icon masks part of the river on the source tiles. No road
    # connects it to the west bank. Reject crossings of this river section
    # in site coordinates, including segments simplified across both banks.
    for (x1, y1), (x2, y2) in itertools.pairwise(points):
        if min(x1, x2) < 898 <= max(x1, x2):
            y = y1 + (898 - x1) * (y2 - y1) / (x2 - x1)
            if 1260 <= y <= 1290:
                return True
    return False


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--workdir", default=os.path.join(ROOT, ".cache", "road-network")
    )
    args = parser.parse_args()
    os.makedirs(args.workdir, exist_ok=True)

    with open(
        os.path.join(ROOT, "scripts", "data", "raw", "transforms.json")
    ) as handle:
        z15_to_site = np.array(json.load(handle)["mapgenieZ15ToSite"])
    with open(os.path.join(ROOT, "app", "data", "traderLocations.json")) as handle:
        traders = [t for t in json.load(handle) if t["kind"] != "island"]

    with open(os.path.join(ROOT, "app", "data", "wagonMasters.json")) as handle:
        masters = json.load(handle)
    traders = masters + traders
    first_trader = len(masters)

    print("downloading + classifying tiles", file=sys.stderr)
    folder = download(args.workdir)
    cost = classify(folder)

    site_to_z15 = np.linalg.inv(z15_to_site[:2])

    def to_grid(position):
        z15 = (np.array(position) - z15_to_site[2]) @ site_to_z15
        return round((z15[1] - Y0 * 256 - 1) / 2), round((z15[0] - X0 * 256 - 1) / 2)

    def to_site(cells):
        cells = np.asarray(cells, dtype=float)
        z15 = np.stack(
            [
                cells[:, 1] * 2 + 1 + X0 * 256,
                cells[:, 0] * 2 + 1 + Y0 * 256,
                np.ones(len(cells)),
            ],
            1,
        )
        return z15 @ z15_to_site

    nodes = [to_grid(t["position"]) for t in traders]
    ids = [t["id"] for t in traders]
    n = len(nodes)
    graph, flat, indices, groups = road_graph(cost, nodes)
    for t, g in zip(traders, groups):
        if g != groups[0]:
            print("No mapped road connection:", t["place"], file=sys.stderr)
    # Route on the sparse pixel graph so the full-resolution search fits in memory.
    costs, previous = dijkstra(graph, indices=indices, return_predecessors=True)
    costs = costs[:, indices]
    edges = []
    for i in range(n):
        prev = previous[i]
        for j in range(max(i + 1, first_trader), n):
            if not math.isfinite(costs[i, j]):
                continue
            if any(
                costs[i, k] + costs[k, j] <= costs[i, j] * PRUNE_TOLERANCE
                for k in range(first_trader, n)
                if k not in (i, j)
            ):
                continue

            path = [indices[j]]
            while path[-1] != indices[i]:
                path.append(prev[path[-1]])
            cells = np.stack(np.unravel_index(flat[path[::-1]], cost.shape), axis=1)
            cell_cost = cost[cells[:, 0], cells[:, 1]]
            site = to_site(cells)
            steps = np.hypot(*np.diff(site, axis=0).T)
            raw_length = float(steps.sum())
            simplified = approximate_polygon(site, tolerance=0.55)
            # The 8-connected grid path overstates length; measure the simplified line instead.
            length = float(np.hypot(*np.diff(simplified, axis=0).T).sum())
            scale = length / raw_length if raw_length else 1
            points = [[round(x, 1), round(y, 1)] for x, y in simplified]
            if crosses_grey_rock_dock(points):
                continue
            edges.append(
                {
                    "a": ids[i],
                    "b": ids[j],
                    "length": round(length, 1),
                    "offRoad": round(
                        float(steps[cell_cost[1:] > ROAD_COST].sum()) * scale, 1
                    ),
                    "water": round(
                        float(steps[cell_cost[1:] >= WATER_COST].sum()) * scale, 1
                    ),
                    "cost": round(float(costs[i, j]) / 2, 1),
                    "points": points,
                }
            )

    with open(os.path.join(ROOT, "app", "data", "roadNetwork.json"), "w") as handle:
        json.dump({"edges": edges}, handle, separators=(",", ":"))
    print(f"{len(edges)} edges", file=sys.stderr)


if __name__ == "__main__":
    main()
