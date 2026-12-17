# Crimson Desert: packaged trade goods catalogue

Research date: December 2026. The game is on patch 2.07.x. The data is in `research/goods.json` (68 entries).

## Summary

| Group | Count | Prices | Confidence |
|---|---|---|---|
| Launch regular goods | 27 | base, min and max for every good | high |
| 1.16 regular goods | 4 | base, min and max | high |
| 1.16 high-value goods | 24 | base, min and max | high |
| Camp supplies (Arms, Provisions, Stone, Timber) | 4 | base only, from a wiki item list | low |
| Maritime goods (2.04 DLC) | 9 | no reliable prices | low |

The 28 goods added in 1.16 are listed below. The split matches the official patch note exactly ("24 new types of high-value trade goods and 4 new types of regular trade goods"):

- **4 new regular goods:** Nutritious Jerky (204), Flint Kit (260), Horseshoe (282), Cannon Powder (360).
- **24 new high-value goods** (base 6,400 to 96,000):
  - Glowing Mushroom (6,400)
  - Telescope (19,200)
  - Premium Tool Bundle (21,120)
  - Prickly Pear Chocolate (21,500)
  - Coolant (22,640)
  - Rock Salt (23,040)
  - Pearl (24,000)
  - Premium Lubricant (26,400)
  - Divine Mushrooms (28,800)
  - Resin (28,840)
  - Bottled Ship (33,600)
  - Ceremonial Bowl (36,480)
  - Compass (38,400)
  - Brimstone Crystal (43,200)
  - Varnian Water (46,080)
  - Scorpion in Amber (47,040)
  - Queen Bee Honey Extract (48,000)
  - Freezing Stone (57,600)
  - Lightning-Struck Jujube Tree (67,200)
  - White Deer Hide (72,000)
  - Wind-up Table Clock (76,800)
  - Frost Ghost's Tear (81,600)
  - Code of Solumen (86,400)
  - Eversnow Root (96,000)

Every item is named "Packaged <name>" in game.

The 2.04 "Charting the Unknown" DLC added 9 maritime goods for ship trading:
- Red Seaweed Bundle
- Premium Mussels
- Kelp Bundle
- Premium Sea Pineapples
- Premium Scallops
- Special Abalone
- Octopus-legged Candlestick
- Blue Coral Lamp
- Pearl Remembrance Lamp

The app does not have these yet. Their prices are unverified (see open gaps).

## Fields in `goods.json`

The requested schema is kept. Some fields were added:

- **`basePrice`:** the item's base price in the game data.
- **`minPrice`:** the cheapest price at which any trading post *sells* the good to you. This is the low end of the per-post buy-from-post ranges.
- **`maxPrice`:** the highest price any regular trading post *pays* you. This is the high end of the per-post sell-to-post ranges. Royal posts are not included; see `royalPriceNote`.
- **`buyFromPost` / `sellToPost`:** `{min, max, posts, qtyPerRefresh}` across all posts that sell or buy the good. `qtyPerRefresh` is the stock range, or the purchase cap, per post.
- A few posts buy some launch goods *below* base, at 0.3–0.5×. They look like dump sinks. They are left out of `sellToPost` and `maxPrice` and mentioned in `notes`.
- **`royalDeliveryLimits`:** the royal delivery quantity limits per region, as `[min, max]`.
- **`internalKey`:** the internal English key from the game files, such as `Sulfur` for Brimstone or `Armor_Wild_Chain` for Field Chain Mail.
- **Maritime goods** use `tier: "unknown"`, `addedIn: "unknown"`, `category: "maritime"` and `addedInDetail: "2.04 ..."`. This keeps the requested enums unchanged.

## Price mechanics

1. **Base price.** Each good has one base price. Launch goods' packaged base is exactly 2× the unpackaged item price. Examples: Cheese 65→130, Salt 72→144, Jade 228→456 (thegameswiki item tables).

2. **Per-post range.** Each trading post has a `[min, max]` range for each good it sells or buys. The range is the base price times a multiplier band set for that post. The live price moves inside that band. Gamer Guides, crimsondb and players all describe a 7-day refresh.

   Common bands in the game data:

   | Situation | Typical bands | Full extent |
   |---|---|---|
   | Post sells a regular good to you | 0.65–1.25×, 0.8–1.45×, 1.0–1.65× | 0.5–3.0× |
   | Post sells a high-value good to you | always 0.8–1.2× | 0.8–1.2× |
   | Post buys a regular good from you | 1.4–2.6×, 1.75–3.2×, 1.8–3.4×, 2.25–4.0×, 2.85–4.9× | up to 8× (Ivory 3,840 = 8×480) |
   | Post buys a high-value good from you | 1.2–1.7×, 1.7–2.7×, 2.2–3.7× | 1.2–3.7× |

3. **The in-game "reference price" is the midpoint of that post's range.** It is not the global base price. Two in-game observations from whisperofthehouse confirm this:
   - Salt bought at **151**, shown as "22% below reference". The Goldleaf Guildhouse range is 144–245 (midpoint 194.5), and 151/194.5 is 22% below.
   - Salt sold at **563**, shown as "~25% above reference". The Calphade Outpost and Logging Camp ranges are 324–576 (midpoint 450), and 563/450 is 25% above.
   - Cheese bought at 118, 150 units, fits the Goldleaf range 84–162 with a stock of 150.

   For the app, a good default is: reference = (min + max) / 2 of that post, and the displayed % = price / reference − 1.

4. **Stock and purchase caps.**
   - Posts sell 15–150 units of a regular good and 1–3 units of a high-value good per refresh.
   - Posts buy up to 20–1,000 units of a regular good and 1–3 units of a high-value good.
   - Selling too much at one post lowers the price (patch 1.16). The formula is not public. HYUN's map notes it could not confirm it.

5. **Royal trading posts** (Hernand, Demeniss, Varnia, Delesyia):
   - They pay about **8× base**. This comes from one in-game observation in HYUN's map, Packaged Tobacco 2,304 = 288 × 8. It fits patch 1.16 quadrupling royal prices from an earlier ~2×. A second observation, Varnia Cheese at 1,000 against 8×130 = 1,040, suggests the royal price may also vary a little.
   - They accept only the 27 launch regular goods, with a quantity limit for each region and good, roughly 100–500. See `royalDeliveryLimits`.
   - None of the 1.16 goods, camp supplies or maritime goods appear in royal lists.
   - Since 2.07.02, royal trading opens every 3 days instead of 7. It is always open once the region's unlock quest is done:
     - Varnia: visit once.
     - Hernand: "The End of Greed".
     - Demeniss: "Bloodstained Throne".
     - Delesyia: "Foreboding Shadow".

6. **Stacking:**
   - Before 1.16, every packaged good stacked to 50 (Gamer Guides).
   - 1.16 made packaged goods stack to 10 or 100, depending on price. Unpackaged goods stack to 5 or 50.
   - 1.18 fixed "high-value trade goods could be stacked and loaded in quantities of up to 100". High-value goods are therefore 10 and regular goods 100, which is what `stackSize` uses.
   - 2.04 says "maximum stack size for items has been increased overall", so these numbers may have changed. Medium confidence.

7. **Post counts.** The game data has 147 trade stores:
   - 10 trade managers / trading centers (Goldleaf, Silvermoon, Redwind)
   - 133 small trading posts, matching the "133 new trading posts" in 1.16
   - 4 royal posts

   Island trading posts at Satyros, Samora and Xamaca were added in 2.04.

8. **Price units.** crimsondb.gg shows every trade good's price as exactly base ÷ 10, labelled "Copper". Packaged Cheese is 13 there, and White Deer Hide is 7,200 against a base of 72,000. HYUN's numbers and the in-game observations use the full base, so use HYUN's scale.

## Sources

| Source | Trust | What it gave |
|---|---|---|
| [HYUN-0619/Crimson-Desert-TRADE-MAP](https://github.com/HYUN-0619/Crimson-Desert-TRADE-MAP) `index.html`, commit 2026-12-12 | High. Read from game files; numbers match three independent in-game observations. | All 55 non-camp land goods with base price and internal key. The `[min, max, qty]` sell and buy lists for 143 stores. Royal delivery limits. The royal 8× observation. Coordinates for all posts. The source file says the Korean names are the author's translations. |
| [crimsondb.gg](https://crimsondb.gg/shops) (shop pages, scraped all 148 trade shops) | High for names. Taken from game files. | **Official English names** of all 1.16 and 2.04 goods, matched to HYUN keys by price (crimsondb value × 10 = base). Unpackaged names (Finely Ground Salt, Well-Aged Cheese, Fragrant Wine, High-Purity Gunpowder, Finely Crafted Ivory, Richly Flavored Sugar…). Shop names such as Delesyia Trade Manager (Grond) and Arcosa Redwind Merchant Guild (Thomas). Its shop tables show only "items for sale", not buy lists. |
| [erikem/Crimson-Desert-Better-Trade-Map](https://github.com/erikem/Crimson-Desert-Better-Trade-Map) `tools/trade-catalog.json` (needs game 2.07.01) | High for structure, but has no names or prices | 59 tradeable item IDs (27 launch + 4 camp + 28 new) and which stores buy or sell each. Confirms the camp goods are each traded at only one post. |
| Official patch notes: [1.16](https://crimsondesert.pearlabyss.com/en-US/News/Notice/Detail?_boardNo=110), [1.18](https://crimsondesert.pearlabyss.com/en-US/News/Notice/Detail?_boardNo=117), [2.04](https://crimsondesert.pearlabyss.com/en-US/News/Notice/Detail?_boardNo=140), [2.07.00](https://crimsondesert.pearlabyss.com/en-US/News/Notice/Detail?_boardNo=167), [2.07.02](https://crimsondesert.pearlabyss.com/en-US/News/Notice/Detail?_boardNo=172) | Primary | 24+4 new goods; 133 posts; royal ×4; 10/100 stacks; the 1.18 high-value stack fix; maritime goods in 2.04; sea goods sellable unpacked at the Trade Goods Black Market (2.07.00); royal trading every 3 days and unlock quests (2.07.02). Official boards 60–175 were scanned for every trade-related line. |
| [IGN patch-note mirrors](https://www.ign.com/wikis/crimson-desert/Crimson_Desert_1.16_Patch_Notes) (1.16, 1.18, 2.00, 2.02, 2.03, 2.04, 2.04.06/08) | Mirror of primary | Same content as the official notes. 2.04.08 mentions a "Golden Striped Marlin" in trade-goods slots. |
| [thegameswiki food-ingredients](https://thegameswiki.com/crimson-desert/wiki/food-ingredients) and [trade-managers](https://thegameswiki.com/crimson-desert/wiki/trade-managers) | Medium. The site is AI-assisted, but its price column equals the game-data base. | Launch item prices, unpackaged and packaged. Camp packaged prices: Arms 20,000, Provisions 4,000, Stone 8,000, Timber 8,000. No 1.16 goods. |
| [Gamer Guides packaged DB](https://www.gamerguides.com/crimson-desert/database/trade-goods/packaged) (works with curl; `web_fetch` gets HTTP 500) | Medium, pre-1.16 | The 31 launch packaged goods, with max stack 50 and descriptions. Item pages have no prices. |
| [whisperofthehouse trading guide](https://whisperofthehouse.com/crimson-desert/trading-guide) (updated Aug 19, 2026) | High; first-hand play | Cheese 118 bought, Cheese 1,000 at Varnia royal, Salt 151 (−22%) bought, Salt 563 (+25%) sold. Used to validate the ranges and the midpoint-reference rule. |
| YouTube descriptions: [pSoSa0taFtw](https://www.youtube.com/watch?v=pSoSa0taFtw) (Apr 2026), [2tYg2F4fLtU](https://www.youtube.com/watch?v=2tYg2F4fLtU), [FJgBxlIUYQ4](https://www.youtube.com/watch?v=FJgBxlIUYQ4) | Low | Pre-1.16 camp-goods sell prices of "Wood 6K, Stone 6K, Food 6K+, Arms 20K+". The 2.04 island trading flow, including Premium Mussels. Resin is described as a high-purity trade good. |
| [Steam guide "Trade Guide – Excel"](https://steamcommunity.com/sharedfiles/filedetails/?id=3709306215) | Not used | Pre-1.16 per-post buy and sell sheet on OneDrive. Not scraped. |

### Tried with nothing found

- **Fextralife:** no trade-goods pages. Checked through `api.php` allpages.
- **IGN wiki:** has no Trading page.
- **game8:** its trading page is qualitative.
- **Steam trading guides:** pre-1.16 text copied from wikis.
- **fandom:** empty.
- **Blocked:** namu.wiki, wiki.gg and reddit (all blocked) and the Wayback Machine (offline).
- **Search engines:** DuckDuckGo, Brave, Bing, Mojeek and Startpage were captcha-blocked or returned junk. GitHub repository search and YouTube search pages still worked.

## Open gaps

- **Maritime goods (9):** there are no verified base prices or ranges. crimsondb values are 161 to 3,999 in its ÷10 unit, so the real base is probably ×10, but this is unverified. The directions (buy or sell) at the 12 trade posts and 3 island posts are also unknown. HYUN's map says there are no verified ranges.
  - The "Golden Striped Marlin" trade good (2.04.08 patch note) may be a further sea cargo item and is not catalogued.
- **Camp supplies:** there are no per-post ranges, and the base prices are only from a wiki item list. Their stack size after 1.16 is unknown.
- **Royal multiplier:** 8× rests on one observation. Varnia Cheese at 1,000 suggests some variance, or a different factor at that post.
- **Oversell price drop:** the formula and per-post threshold are not public. erikem's mod reads a per-stock threshold counter from game memory, but the formula is not documented.
- **Post-2.04 stacks:** the 10/100 stacks may have changed with the 2.04 "stack size increased overall" note.
- **Sea goods:** HYUN's data does not have them. crimsondb shows 12 "Trade Manager" shops each for them, but not whether those shops buy or sell.
- **HYUN data version:** the map was last updated 2026-12-12, on 2.07.x. Ranges could change in later patches.
