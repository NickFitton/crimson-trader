# Trade data

The catalog was scraped from [crimsondesert.gaming.tools](https://crimsondesert.gaming.tools/items/collectibles/packaged-trade-goods) on 18 September 2026. It contains 59 packaged goods and 124 vendors with 915 inventory rows. The 126 app locations include those vendors and the two existing royal trading posts for which catalog inventory was unavailable.

`app/data/tradeGoods.ts` records each good's source URL and reported stack size. `app/data/traders.json` records vendor identities, descriptions, factions, inventories, restock intervals, source URLs, and the source's game version and update date when exposed. The catalog generally reports game version 2.0.0, updated 25 August 2026; some accessible cached pages report older versions. Per-vendor metadata preserves that distinction. Null metadata means the retrieved page did not expose it.

The packaged-goods category initially exposes only its first 30 entries. Additional goods were discovered through vendors' inventories and checked against their individual item pages. Vendor discovery followed the goods' Sold By links, named trade managers, supply specialists, and available roadside manager pages. Six vendors whose English pages were unavailable were retrieved from the same site's Korean pages. Their inventory item names were matched to English goods; descriptions were translated and are labelled in the UI. Translated place names may differ from the game's English localization. Unavailable pages were not used to invent inventory.

## Prices and stock

Inventory prices come from the vendor's **Camp Funds** column. An item's separate copper/silver Sell Price is not substituted for a wagon trade quote. The source supplies reference prices rather than live regional market prices.

Only inventory rows with explicit positive stock seed editable sell orders. A dash in the source's Stock column is stored as null and displayed as unspecified. It does not establish a trader buy order or unlimited stock. Buy quotes must be entered from the game; calculating a profitable route still needs live buy and sell prices.

Existing versioned and unversioned `trades:<locationId>` browser records take precedence over catalog defaults, including intentionally empty records. Existing good keys and numeric location IDs remain stable. Newly discovered traders use their source identities as IDs. Catalog defaults are used only when a location has no saved record, and reading the catalog does not write to storage.

## Map and roads

All 124 catalog vendors have sourced map positions, alongside the two existing royal posts. Coordinates were retrieved on 18 September 2026 from the database's [linked interactive map](https://crimsondesert.th.gl/maps/Continent%20of%20Pywel), which reports game version 2.02.00. Roadside managers appear under the map's shop nodes rather than its trading-post nodes.

`app/data/traderCoordinates.json` retains each source node identity, world X/Y position, and complete packaged-goods inventory used to identify it. Every catalog vendor matched exactly one source node by its complete inventory; no approximate or partial inventory matches were accepted. `app/data/traderPositions.ts` converts east-positive world X and north-positive world Y through the source map's published atlas transformation. The source's zoom-2 atlas was aligned with this app's 2500 × 2168 image using coastline masks: crop origin (211.75, 345.9), uniform scale 1.7317. Raster alignment introduces a few pixels of uncertainty. Existing catalog traders now use these sourced positions; numeric IDs and saved quotes are retained. The two royal posts retain their manually estimated positions.

Only traders with existing mapped road connections participate in route planning. Showing a sourced map position does not establish a road connection. No additional road edges were guessed.

The interactive display uses Leaflet with `CRS.Simple` in game-world units, rather than geographic latitude/longitude. Source X is east-positive and Y is north-positive; Leaflet receives `[Y, X]`. The raster's bounds are computed by inverting the atlas alignment above. Catalog markers use the original, unrounded world coordinates; the two royal posts use inverse-transformed image estimates. Marker tooltips, the pointer readout, and selected-trader details expose world X/Y. Selected-trader details and map attribution link to the coordinate source, and estimated positions are labelled. Routes share the same world coordinate system and remain aligned while panning and zooming. The existing image-space positions are retained for compatibility with route-distance calculations and data checks.

The wagon retains its 12-slot limit, with each good's reported stack size used for cargo batches rather than a fixed capacity of 50.

Run `pnpm test` for catalog consistency and storage compatibility checks, and `pnpm build` for the production build.
