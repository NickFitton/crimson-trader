"""Build app/data/traderLocations.json and app/data/goodsCatalog.json.

Inputs (scripts/data/raw):
  - mapgenie-trading-locations.json  MapGenie "Trading Center" category (134 pins, lat/lng)
  - mapgenie-landmarks.json           MapGenie strongholds/settlements, already in site pixels
  - hyun-trade-map.json               HYUN-0619/Crimson-Desert-TRADE-MAP game-file data:
                                      stores (world x/z metres) with per-good price ranges
  - dlcTradeListings.json             sea goods bought by mainland stalls, island asking prices
  - transforms.json                   affine fits between coordinate systems
  - ../../research/goods.json         goods catalogue research (names, tiers, notes)

Run from the repo root:  python3 scripts/data/build_data.py
"""

import json
import math
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RAW = os.path.join(ROOT, "scripts", "data", "raw")
OUT = os.path.join(ROOT, "app", "data")


def load(name):
    with open(os.path.join(RAW, name)) as handle:
        return json.load(handle)


def mercator(lat, lng, zoom=15):
    n = 256 * 2**zoom
    x = (lng + 180) / 360 * n
    la = math.radians(lat)
    y = (1 - math.log(math.tan(la) + 1 / math.cos(la)) / math.pi) / 2 * n
    return x, y


def affine(matrix, x, y):
    return (
        x * matrix[0][0] + y * matrix[1][0] + matrix[2][0],
        x * matrix[0][1] + y * matrix[1][1] + matrix[2][1],
    )


transforms = load("transforms.json")
mapgenie = load("mapgenie-trading-locations.json")
landmarks = load("mapgenie-landmarks.json")
hyun = load("hyun-trade-map.json")
dlc = load("dlcTradeListings.json")
with open(os.path.join(ROOT, "research", "goods.json")) as handle:
    research_goods = json.load(handle)

# ---------------------------------------------------------------- goods

LEGACY_KEYS = {
    "Arms": "arms", "Provisions": "provisions", "Stone": "stone", "Timber": "timber",
    "Cheese": "cheese", "Flour": "flour", "Salt": "salt", "Black Pepper": "pepper",
    "Sugar": "sugar", "Fish Meat": "fish", "Ceramic": "ceramic", "Glass": "glass",
    "Tobacco": "tobacco", "Pelt": "pelt", "Silk": "silk", "Wool": "wool", "Honey": "honey",
    "Red Ginseng": "ginseng", "Wine": "wine", "Field Chain Mail": "chainmail",
    "Field Cloth Armor": "clothArmor", "Carpets": "carpets", "Calligraphic Paintings": "paintings",
    "Nacre Lacquer": "lacquer", "Ceremonial Sword": "sword", "Ceremonial Armor": "armor",
    "Gunpowder": "gunpowder", "Ivory": "ivory", "Jade": "jade", "Brimstone": "brimstone", "Gun": "gun",
}


def camel(name):
    words = re.sub(r"[^A-Za-z0-9 ]", "", name).split()
    return words[0].lower() + "".join(word.capitalize() for word in words[1:])


TIERS = {"regular": "regular", "high-value": "high-value", "camp-supply": "camp", "unknown": "maritime"}

goods = []
key_by_internal = {}
for item in research_goods:
    key = LEGACY_KEYS.get(item["name"], camel(item["name"]))
    tier = TIERS[item["tier"]]
    goods.append({
        "key": key,
        "name": item["name"],
        "tier": tier,
        "addedIn": item.get("addedIn"),
        "stackSize": item.get("stackSize") or (10 if tier == "high-value" else 100),
        "basePrice": item.get("basePrice"),
        "minPrice": item.get("minPrice"),
        "maxPrice": item.get("maxPrice"),
        "buyFromPost": item.get("buyFromPost"),
        "sellToPost": item.get("sellToPost"),
        "royalNote": item.get("royalPriceNote"),
        "confidence": item.get("confidence", "low"),
    })
    if item.get("internalKey"):
        key_by_internal[item["internalKey"]] = key

items = hyun["items"]
item_key = [key_by_internal[name] for name, _ko, _base in items]

# ---------------------------------------------------------------- traders

M15 = transforms["mapgenieZ15ToSite"]
WORLD = transforms["worldToSite"]

REGIONS = {
    "Hernand": "Hernand", "Demeniss": "Demeniss", "Delesyia": "Delesyia",
    "Pailune": "Pailune", "Crimson Desert": "Crimson Desert",
}
HYUN_REGIONS = {
    "hernand": "Hernand", "demeniss": "Demeniss", "delesyian": "Delesyia", "pailune": "Pailune",
    "desert": "Crimson Desert", "tashkalp": "Crimson Desert", "urdavah": "Crimson Desert",
    "varnia": "Crimson Desert",
}
FACTIONS = {"GL": "Goldleaf Merchant Guild", "SM": "Silvermoon Trade Group", "RW": "Redwind Merchant Guild"}


def mapgenie_kind(title):
    if title == "Royal Trading Post":
        return "royal"
    if "Island" in title:
        return "island"
    if "Trade Manager" in title:
        return "manager"
    if title in ("Military Trading Post", "Timber Trading Post", "Provisions Trading Center"):
        return "specialist"
    if "Stall" in title:
        return "stall"
    return "center"


def nearest_landmark(position):
    best = min(landmarks, key=lambda lm: (lm["position"][0] - position[0]) ** 2 + (lm["position"][1] - position[1]) ** 2)
    return best["title"]


base_price = {good["key"]: good["basePrice"] for good in goods}


def trade_lines(entries, side):
    lines = []
    for index, low, high, quantity in entries:
        line = {
            "good": item_key[index],
            "min": low,
            "max": high,
            # Sell side: stock per refresh. Buy side: purchase cap before the price drops/refresh.
            "quantity": None if quantity >= 1e9 else quantity,
        }
        # A handful of buy entries sit far below base price (0.3-0.5x). In-game captures of two of
        # them (Coast Windmill Salt, Dewhaven Field Chain Mail) showed normal prices instead, so
        # treat these ranges as unreliable.
        base = base_price.get(line["good"])
        if side == "buy" and base and high < base:
            line["suspect"] = True
        lines.append(line)
    lines.sort(key=lambda line: line["good"])
    return lines


traders = []
for loc in mapgenie:
    x, y = mercator(loc["lat"], loc["lng"])
    position = affine(M15, x, y)
    traders.append({
        "id": f"mg-{loc['mapgenieId']}",
        "mapgenieId": loc["mapgenieId"],
        "storeId": None,
        "title": loc["title"],
        "place": loc["nearest"],
        "region": REGIONS.get(loc["region"], "Islands"),
        "kind": mapgenie_kind(loc["title"]),
        "position": [round(position[0], 1), round(position[1], 1)],
        "unlock": loc["description"] if loc["description"] and "Sells" not in loc["description"] else None,
        "faction": None,
        "sells": [],
        "buys": [],
        "royalRequests": [],
    })

by_mapgenie = {trader["mapgenieId"]: trader for trader in traders}
MATCH_RADIUS = 15  # site pixels (~80 m)
MANUAL_MATCHES = {"53": 943333}  # Pailune Trading Post has no coordinates in the HYUN data

for store in hyun["stores"]:
    if store["id"] in MANUAL_MATCHES:
        target = by_mapgenie[MANUAL_MATCHES[store["id"]]]
    elif store.get("x") is None:
        continue
    else:
        position = affine(WORLD, store["x"], store["z"])
        candidates = [t for t in traders if t["storeId"] is None and t["mapgenieId"] is not None]
        target = min(candidates, key=lambda t: (t["position"][0] - position[0]) ** 2 + (t["position"][1] - position[1]) ** 2)
        distance = math.hypot(target["position"][0] - position[0], target["position"][1] - position[1])
        if distance > MATCH_RADIUS:
            region = HYUN_REGIONS.get(store["r"], "Islands")
            target = {
                "id": f"cd-{store['id']}",
                "mapgenieId": None,
                "storeId": None,
                "title": "Trading Stall",
                "place": nearest_landmark(position),
                "region": region,
                "kind": "stall",
                "position": [round(position[0], 1), round(position[1], 1)],
                "unlock": None,
                "faction": None,
                "sells": [],
                "buys": [],
                "royalRequests": [],
            }
            traders.append(target)

    target["storeId"] = store["id"]
    target["sells"] = trade_lines(store["s"], "sell")
    target["buys"] = trade_lines(store["b"], "buy")
    prefix = store["id"].split("_")[0]
    if store["t"] == "m" and prefix in FACTIONS:
        target["faction"] = FACTIONS[prefix]
    if store["t"] == "r":
        region = store["id"].split(" ")[-1]
        target["royalRequests"] = [
            {"good": item_key[index], "quantities": quantities}
            for index, quantities in hyun["royalAll"].get(region, [])
        ]

# Island posts (2.04 DLC, ship trading) are not in the game-data export; use the prices captured
# in-game in research/traders.json (each observation becomes a one-point range).
with open(os.path.join(ROOT, "research", "traders.json")) as handle:
    research_traders = json.load(handle)
ALIASES = {"Red Sea Algae Bundle": "Red Seaweed Bundle"}
key_by_name = {good["name"]: good["key"] for good in goods}
name_by_key = {good["key"]: good["name"] for good in goods}
for entry in research_traders:
    target = by_mapgenie.get(entry.get("mapgenieId"))
    # HYUN-0619/Crimson-Desert-TRADE-MAP index.html lists the scene coordinates
    # separately from D.stores. Ludic's captured stock is in research/traders.json.
    if entry.get("kind") == "island" and entry.get("npc") == "Ludic":
        position = affine(transforms["worldToSite"], -8415.57, -15499.87)
        target = {
            "id": "cd-Shop_Trader_Xamaca", "storeId": "Shop_Trader_Xamaca",
            "mapgenieId": None, "title": "Island Trading Post", "place": "Xamaca Island",
            "region": "Islands", "kind": "island", "position": [round(v, 1) for v in position],
            "unlock": None, "faction": entry["faction"], "sells": [], "buys": [], "royalRequests": [],
        }
        traders.append(target)
    if not target or target["kind"] != "island":
        continue
    observed = {}
    for obs in entry.get("observedPrices", []):
        key = key_by_name.get(ALIASES.get(obs["good"], obs["good"]))
        if not key or obs.get("price") is None:
            continue
        side = "sells" if obs["side"] == "sell" else "buys"
        line = observed.setdefault((side, key), {"good": key, "min": obs["price"], "max": obs["price"], "quantity": obs.get("quantity"), "observed": True})
        line["min"] = min(line["min"], obs["price"])
        line["max"] = max(line["max"], obs["price"])
    for (side, key), line in sorted(observed.items()):
        # Published asking prices replace the single capture; its stock count still applies.
        # Every high-value sale in the game data spans 0.8-1.2x base.
        ask = dlc["islandAsks"].get(name_by_key[key])
        if side == "sells" and ask:
            line = {"good": key, "min": ask, "max": round(ask * 1.5), "quantity": line["quantity"]}
        target[side].append(line)
    if entry.get("npc"):
        target["npc"] = entry["npc"]

# The DLC added goods to mainland traders that the HYUN export predates or omits. Purchase prices
# are unpublished, so they stay null unless a capture shows one.
by_store = {trader["storeId"]: trader for trader in traders if trader["storeId"]}


def add_line(trader, side, name, price=None, quantity=None):
    key = key_by_name[name]
    if any(line["good"] == key for line in trader[side]):
        return
    line = {"good": key, "min": price, "max": price, "quantity": quantity}
    if price is not None:
        line["observed"] = True
    trader[side].append(line)


# Post-DLC captures in research/traders.json: Vellua and "Upper Denn River" (store 118, the only
# stall whose stock and four other purchases match).
VELLUA, DENN_RIVER = by_store["18"], by_store["118"]
for good, price, quantity in (("Ceramic", 114, 4200), ("Red Ginseng", 253, 3600), ("Horseshoe", 166, 3000)):
    add_line(VELLUA, "sells", good, price, quantity)
add_line(VELLUA, "buys", "Premium Mussels", 6281, 64)
add_line(DENN_RIVER, "buys", "Pearl Remembrance Lamp", 667513, 5)

for store_id, name in dlc["stallSeaGoods"].items():
    add_line(by_store[store_id], "buys", name)
for store_id, names in dlc["extraBuys"].items():
    target = by_mapgenie[1061564] if store_id == "Satyros" else by_store[store_id]
    for name in names:
        add_line(target, "buys", name)

# Summarise maritime prices from the lines above.
for good in goods:
    if good["tier"] != "maritime":
        continue
    sells = [line for t in traders for line in t["sells"] if line["good"] == good["key"]]
    buys = [line for t in traders for line in t["buys"] if line["good"] == good["key"] and line["min"] is not None]
    if sells:
        good["buyFromPost"] = {"min": min(l["min"] for l in sells), "max": max(l["max"] for l in sells), "posts": len(sells), "qtyPerRefresh": None}

    if buys:
        good["sellToPost"] = {"min": min(l["min"] for l in buys), "max": max(l["max"] for l in buys), "posts": len(buys), "qtyPerRefresh": None}


# Workshop coordinates from crimsondesert.th.gl/db/vendors/vendor_store_{id}_wagon.
# Brice is MapGenie location 562608 at the Greymane camp.
masters = []
for master in load("wagonMasters.json"):
    if "world" in master:
        position = affine(transforms["worldToSite"], *master["world"])
    else:
        position = affine(transforms["mapgenieZ15ToSite"], *mercator(*master["latLng"]))
    masters.append({
        "id": "wagon-" + master["id"], "kind": "wagon", "npc": master["npc"],
        "place": master["place"], "region": master["region"],
        "position": [round(v, 1) for v in position],
    })
with open(os.path.join(OUT, "wagonMasters.json"), "w") as handle:
    json.dump(masters, handle, indent=2)

traders.sort(key=lambda t: (t["region"], t["kind"], t["place"]))

with open(os.path.join(OUT, "traderLocations.json"), "w") as handle:
    json.dump(traders, handle, indent=1)
with open(os.path.join(OUT, "goodsCatalog.json"), "w") as handle:
    json.dump(goods, handle, indent=1)

matched = sum(1 for t in traders if t["storeId"] and t["mapgenieId"])
extra = sum(1 for t in traders if t["mapgenieId"] is None)
print(f"{len(traders)} traders ({matched} matched to game data, {extra} only in game data); {len(goods)} goods")
