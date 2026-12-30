# Crimson Trader

A wagon-trading planner for **Crimson Desert**. It shows every trading location on the map of Pywel and the Great Ocean, traces
road routes and distances between them, lists what each trader buys and sells with its price range, and
plans the most profitable run from your wagon's starting point.

```bash
pnpm install
pnpm dev
```

## Features

- **153 trading locations**: the 4 royal trading posts, the guild trade managers, the camp-supply posts, the
  1.16 trading stalls, and the 3 island posts. Stalls can be hidden from the map.
- **Great Ocean**: the map covers the _Charting the Unknown_ DLC area and labels 17 islands. It opens on the mainland; the globe button shows everything.
- **11 Wagon Masters** are the only starts in Plan and Route. Select a horse pin or use the shared selector. Travel to the first purchase counts towards the run. Older trader starts fall back to Hernand.
- **Road routes**: estimated routes follow roads traced from zoom 16 map tiles. Distances are in game-world
  kilometres. Routes that leave the roads are flagged as off-road.
- **Travel time** uses an assumed average wagon speed of 20 km/h. Adjust it in Plan or Route and the browser remembers your choice. Estimates use the full traced distance divided by speed, in real-world minutes, excluding stops. Set **Max travel time** in minutes to limit suggested runs and trades, including the trip to the first purchase. Clear it for unlimited time. Manually selected routes show a warning if they exceed the limit.
- **Trader stock lists**: for each trader, the goods it sells (with stock) and buys (with its purchase cap), and the
  price range it moves within. Royal posts list the goods the court can request and the delivery limits.
- **Goods catalogue**: all 68 packaged goods, including the 28 added in 1.16 and the 2.04 maritime goods, with
  their base price and buy/sell price ranges.
- **Run planner**: enter the live prices you see in game. Where you have no data, the planner can fall back to
  each post's typical (reference) price. It searches in the background for routes with up to 20 trade stops,
  excluding the starting Wagon Master. It packs your cargo slots across the route with a
  min-cost-flow model and a beam search over stop orders. Your price entries are saved in `localStorage`.

## Data

| File                            | What it holds                                                         | Built by                                     |
| ------------------------------- | --------------------------------------------------------------------- | -------------------------------------------- |
| `app/data/traderLocations.json` | Positions, kinds, stock lists and price ranges per trader             | `scripts/data/build_data.py`                 |
| `app/data/goodsCatalog.json`    | Goods, tiers, base prices, price ranges                               | `scripts/data/build_data.py`                 |
| `app/data/roadNetwork.json`     | Traced road edges between traders (polylines, length, off-road share) | `scripts/road-network/build_road_network.py` |
| `app/data/traderDetails.ts`     | Hand-curated names, factions and notes                                | by hand                                      |

Sources:

- The [seven initial workshops](https://crimsondesert.pearlabyss.com/en-US/News/Notice/Detail?_boardNo=110) and [three port workshops](https://vulkk.com/2026/12/10/crimson-desert-update-2-07-changes-overview/) use [TH.GL vendor coordinates](https://crimsondesert.th.gl/db/vendors/vendor_store_her_wagon). Each workshop ID in `scripts/data/raw/wagonMasters.json` replaces `her` in that URL. [Brice at camp](https://mapgenie.io/crimson-desert/maps/pywel?locationIds=562608) requires recruitment. The planner assumes unlocked masters and excludes player-placed facilities.

- Trading-location pins and landmark names: [MapGenie's Crimson Desert map](https://mapgenie.io/crimson-desert/maps/pywel).
- Per-trader stock, price ranges, quantities and royal requests: game-file data published in
  [HYUN-0619/Crimson-Desert-TRADE-MAP](https://github.com/HYUN-0619/Crimson-Desert-TRADE-MAP) (patch 2.07.x).
- Road routes: traced from MapGenie's world-map tiles (see the pipeline notes in `build_road_network.py`).
- Goods names, tiers and patch history: `research/goods.md`, and trader notes in `research/traders.md`.

The 55 regular and high-value goods have buy and sell ranges. The four camp goods have no verified bounds. Island posts are on the map but outside the mainland road graph, so they are never part of a wagon run.

### Sea goods

`scripts/data/raw/dlcTradeListings.json` holds what the HYUN export lacks:

- **Mainland buyers**: 108 of the 133 stalls each buy one of the nine maritime goods (12 stalls per good), from [crimsondb.gg](https://crimsondb.gg/shops). Its "Items for Sale" are what a trader buys from you: the land goods match HYUN's purchase lists. Page `trade-manager-78NN` is HYUN store `NN`. Two November 2026 captures (Vellua and store 118) show the listed sea good. Two others (Fort Manub and Izvatu Fortress) do not, so a stall may need DLC progress first.
- **Mainland prices** are unpublished. These goods show "No price yet", apart from the two captures, and the planner ignores them until you enter a price.
- **Island asking prices** start at the value listed by [TH.GL](https://crimsondesert.th.gl/db/vendors). The upper bound is inferred from the 0.8–1.2× base spread of every other high-value sale. The captured prices all fall inside it. Island purchase prices are single captures.
- **Other changes**: Vellua also sells Ceramic, Red Ginseng and Horseshoe. Three guild managers and Satyros buy extra land goods with no published price. crimsondb.gg lists seven more land purchases at Vellua that a capture does not show, so they are left out.

Prices move every refresh, so treat the ranges as bounds and the planner's `~` prices as estimates. Check the live
price at the trader before you buy.

To rebuild the data:

```bash
python3 scripts/data/build_data.py                 # traders + goods
python3 -m pip install pillow numpy scipy scikit-image requests
python3 scripts/road-network/build_road_network.py # road routes (downloads 3,960 tiles on first run)
python3 scripts/road-network/test_network.py
```

## Map detail and road tracing

Zoom up to 64×. The browser loads visible [MapGenie](https://mapgenie.io/crimson-desert/maps/pywel) tiles
at levels 15–17 above the local overview. The overview remains available if tiles fail to load.

The road builder caches 3,960 zoom 16 tiles in `.cache/road-network/z16`. It classifies the original
pixels before pooling them into routing cells. It connects short breaks over land and permits water
links only at reviewed coordinates where road markings approach both banks. The planner warns about
possible crossings. Neither these crossings nor the short approaches to obscured pins are guaranteed
passable in game. The river beside Grey Rock Dock has an explicit exclusion.

Sandhaven, Verdant Paradise and Nightfell Expedition Camp have no connected road in this trace.
They remain visible with prices but are excluded from wagon runs, as are the island posts.

## Importing a save

Open **Import save**, select or drop the version 2 `save.save` from a slot, check coverage and choose
**Apply prices**. Import again after prices change. This runs locally on HTTPS or localhost. The
browser stores extracted orders and import metadata separately from manual entries. Removing the
import restores manual entries. Edits made while an import is active belong to that snapshot.

The importer uses the [CrimsonSaveEditor container format](https://github.com/NattKh/CRIMSON-DESERT-SAVE-EDITOR-AND-GAME-MODS/blob/main/CrimsonSaveEditor/save_crypto.py)
and resolves the store block from the save's schema. `app/data/saveStores.json` maps numeric store
keys and item slots to the catalogue. Slots in the 100s are trader sales and those in the 200s are
trader purchases. Store matches were inferred from ordered price ranges and refill quantities in
the raw HYUN data. Only unique matches with the same slot in forward and reverse order were kept.
Goldleaf Guildhouse and Golden Trading Post sales were checked in game. Other mappings are inferred
and may need updating after game patches. Unknown slots and prices outside the recorded bounds
are skipped. Estimates still apply to missing prices when enabled. Stock and caps use catalogue values.

The importer recognises the Demeniss art trend for Nacre Lacquer sold at Silvermoon Tradehouse.
The observed event (17069) and item group (17908) gave a 53% increase on the reference price
of 400, producing the confirmed purchase price of 612. This pairing is inferred from one save.
Only an unambiguous rate in a single-event record is applied. Other events and traders continue
to use their stored prices. Reimport the save to refresh existing snapshots.
