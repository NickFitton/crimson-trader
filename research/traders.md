# Crimson Desert – packaged-goods traders (research notes)

Research date: 17 Dec 2026 (game is at patch 2.07.02 with the *Charting the Unknown* DLC). Companion data file: `research/traders.json` (141 entries: all 134 MapGenie trading pins plus 7 captured traders that have no or uncertain MapGenie pin).

## TL;DR

- **Trading Stalls do trade packaged goods.** In-game captures of 17 stalls (Silvermoon Trade Group, Goldleaf Merchant Guild, Redwind Merchant Guild, and "Free Trading" ones) all show the same **"Trading Stall | Buy Trade / Sell Trade"** screen that lists *Packaged* goods against the wagon, horse, or ship cargo hold. They are part of the **133 trading posts added in 1.16**. Each stall typically **sells 1–5 goods** (with a stock number) and **buys 4–5 goods**, and each buy entry has a quantity: *"The price will decrease once the displayed quantity is exhausted."* Stall NPCs are generic "Trade Manager"s with no proper name.
- **Coverage:** packaged-goods lists for all **13 launch-era posts** (pre-1.16 snapshot, from the Steam "Trade Guide – Excel" plus video checks), **21 post-1.16 stalls or island posts** with prices and quantities (17 stalls and 3 island posts read from in-game screens, plus one stall from a video transcript), and the request history for the **4 royal posts**. 103 MapGenie pins (mostly stalls) still have no goods data.
- **1.16 changed the launch posts' lists.** The only post-1.16 look at a launch post (a map panel attributed to Mechaloop) shows a completely different *sell* list from the pre-1.16 one, though most of its *buy* list is the same. Treat the launch-post lists as historical.
- **NPCs confirmed:** Ugmon (Goldleaf Guildhouse), Zargon (Golden Trading Post), Trolmagg (Silvermoon Tradehouse), Nix (Tommaso / Redsand Farm), Norfix (Saltroad Trading Post), Esford (Varnia Saltroad Camp), Brandon (Timber Trading Post), Bentley (Hernand royal), Edgar (Delesyia royal), and the island traders Killian (Satyros), Harris (Samora) and Ludic (Xamaca). Grond (Mechaloop) and Thomas (Arcosa) are unverified.

## Conventions in traders.json

- `sells` = goods the trader sells (**the player buys**), and `buys` = goods the trader buys (**the player sells**). `observedPrices[].side` uses the same trader perspective: `"sell"` is the trader's asking price and `quantity` is its stock; `"buy"` is what the trader pays and `quantity` is the displayed amount before its price drops (for royal posts, the purchase **Limit**).
- Pre-1.16 buy screens showed no quantity, so `quantity` is null there. Prices are in camp funds (the UI shows a copper/silver coin icon).
- `kind`: `royal`, `center` (the 10 launch "Trading Center"s and the Pailune Trading Post), `specialist` (Timber, Provisions, Military), `stall` (the 1.16 posts, including MapGenie pins labelled "Trading Center" or "Trading Post" that are not launch posts; that kind is inferred), and `island` (DLC island trading posts).
- Good names are plain (for example "Red Ginseng"). New goods seen: **Flint Kit, Horseshoe, Cannon Powder, Nutritious Jerky** (regular; these four are probably the "4 new types of regular trade goods" in 1.16, which is an inference). The high-value ones are **Lightning-Struck Jujube Tree, Premium Tool Bundle, Rock Salt, Prickly Pear Chocolate, Resin, Wind-up Table Clock, Pearl Remembrance Lamp, Frost Ghost's Tear, Bottled Ship, Code of Solumen, Brimstone Crystal, Octopus-legged Candlestick, Blue Coral Lamp**. The sea and DLC goods are **Premium Mussels, Premium Sea Pineapples, Premium Scallops, Special Abalone, Red Sea Algae Bundle, Kelp Bundle**. A video also mentions "Divine Mushrooms" and "Frost Shard", which were not captured.
- Percent figures shown in-game (for example "756 +49%") are deviations from the average price. They are not stored because OCR sometimes misreads the sign.

## General rules (with sources)

- **Patch 1.16.00 (1 Aug 2026)** ([notes](https://steamcommunity.com/games/3321460/announcements/detail/692016318956701164)):
  - added 133 trading posts (some appear after related quests), including the merchant at the Pailune Trading Post;
  - "adjusted the overall types and quantities of goods sold at trading posts";
  - pays more at posts that are hard to reach by wagon;
  - lowers prices when too many of one good are sold in one place;
  - quadrupled royal trade-good prices, and wagons no longer disappear after a royal delivery;
  - added 24 high-value goods and 4 regular goods; packaged goods stack to 10 or 100 depending on price;
  - **a single trade good can be sold** (this removed the old **25-unit minimum** sale, as confirmed by IGN and ConsolePulse);
  - goods can move between wagon and horse, and more cargo is lost when you recall a horse or wagon or lose a wagon;
  - added 7 wagon workshops (Hernand, Demeniss, Delesyia, Pailune, Tommaso, Urdavah, Varnia) that package and load goods but are **not** buy/sell posts;
  - added a map **Trade** tab with buy/sell filters, market prices, average buy price and trade-event markers.
- 1.18.00 fixed high-value goods stacking to 100 and "merchants did not appear at trading stalls". 2.04.00 (DLC) added maritime trade (island posts and ship cargo) and new sea goods. 2.07.00 lets the Trade Goods Black Market buy unpackaged sea goods. 2.07.02 lets back-alley shops buy unpackaged goods.
- **Unpackaged goods** are sold from Kliff's inventory to black markets and back-alley shops for personal silver. Packaged goods only go to trading posts, stalls and royal posts. One Excel column ("Salt Road Camp (Solan)") is an *unpackaged* goods vendor and is not included.
- **Refresh cycle:** before 1.16, posts' lists and prices changed weekly (several sources mention a Sunday reset). After 1.16, the stall UI shows a "Price Tendency (Week N)" chart, and a video saw a saturated price still low later in the session that seemed to recover after a couple of in-game days. There is no evidence about whether a stall's *list* of goods rotates. Two Redwind stalls near Mount Benus captured on the same day had different lists.
- **Trade events** shift prices regionally. Banners seen include "An art trend has emerged in Delesyia", "Lightning has struck Pailune" and "A cold wave has occurred in Pailune".

## Royal trading posts

How they work:
- The capital's map *Details* has a **Royal Trading** tab, the "Royal Trading List". It shows one requested packaged good with a price and a purchase **Limit**, for example Hernand: Packaged Wool 312, Limit 138.
- The in-game guide says: "The list of deliverable goods and their required quantities is updated every week. Items requested for Royal Trading can be purchased from a Trade Manager."
- You deliver by driving or riding into the post. A cutscene plays and the manager says "I'll see the goods are delivered. You're welcome to return with more." There is no menu.
- **Before 2.07.02**, only one of the four courts was open in a given week, at a fixed weekday and time that differs per save (for example Tuesday 06:00 or Sunday). It could close early, and completing a quest while it was open closed it (bug).
- **2.07.02 (17 Dec 2026)** changed this:
  - the cycle is now **3 days**, and a notification shows when royal trading opens;
  - fixed unlocks: Varnia after visiting once, Hernand after "The End of Greed", Demeniss after "Bloodstained Throne", Delesyia after "Foreboding Shadow";
  - fixed the early-close bug.
- The *Contract of the Golden Crown* challenge needs one delivery to each court; a single unit counts.

Observed requests (orange cells in the Excel are limits only; video and guide dates are in traders.json):

- **Varnia Royal Trading Post** (id 549688, NPC ?): Glass limit 100; Field Cloth Armor limit 200; Ceramic limit 130; Wool @312 limit 100; Cheese @1000; Pelt
- **Delesyia Royal Trading Post** (id 549747, NPC Edgar): Red Ginseng limit 350; Sugar limit 100; Ceremonial Armor limit 150; Wool
- **Demeniss Royal Trading Post** (id 556436, NPC ?): Sugar limit 200; Gunpowder limit 300; Field Cloth Armor limit 150; Black Pepper
- **Hernand Royal Trading Post** (id 543988, NPC Bentley): Pelt limit 200; Glass limit 130; Sugar limit 100; Wool @312 limit 138; Honey; Honey @328 limit 150; Wine; Silk

## Launch-era posts (pre-1.16 lists)

The data comes from the Steam guide Excel: red cells are goods the post sells (the number is stock), green cells are goods it buys, and yellow cells are both. It was cross-checked against the KP Shamano "All 13 Trading Posts" video transcript, which matches the Excel exactly, and against PanyapiN in-game captures.

| MapGenie id | Location | NPC | Faction | Sells (player buys) | Buys (player sells) | Conf. |
|---|---|---|---|---|---|---|
| 561795 | Arcosa Trade Depot Trading Center | Thomas (unverified) | ? | Gunpowder, Field Cloth Armor, Carpets, Ceramic | Honey, Ceremonial Sword, Red Ginseng, Flour, Field Chain Mail, Sugar, Cheese, Wine | medium |
| 562977 | Saltroad Trading Post Trading Center | Norfix | Goldleaf Merchant Guild | Field Chain Mail, Silk, Salt, Ivory | Nacre Lacquer, Calligraphic Paintings, Flour, Jade, Gun, Sugar, Carpets, Ceramic | high |
| 549717 | Tommaso Trading Center (Redsand Farm) | Nix | Goldleaf Merchant Guild | Gun, Salt, Brimstone, Field Cloth Armor | Honey, Black Pepper, Wool, Fish Meat, Wine, Gunpowder, Tobacco, Ceramic | high |
| 549695 | Varnia Saltroad Camp Trading Center | Esford | Redwind Merchant Guild | Field Chain Mail, Gun, Gunpowder, Brimstone | Red Ginseng, Pelt, Fish Meat, Cheese, Ceremonial Armor, Tobacco, Salt, Carpets | high |
| 554985 | Fullharvest Farm Trading Center | ? | ? | Flour, Pelt, Cheese, Wine | Honey, Black Pepper, Silk, Fish Meat, Gunpowder, Brimstone, Ivory, Ceramic | medium |
| 549744 | Mechaloop Ironcrawler Station Trading Center | Grond (unverified) | ? | Calligraphic Paintings, Flour, Glass, Cheese | Honey, Nacre Lacquer, Ceremonial Sword, Silk, Tobacco, Salt, Brimstone, Field Cloth Armor | medium |
| 562274 | Stoneward Harbor Trading Center | ? | ? | Jade, Sugar, Ceremonial Armor | Nacre Lacquer, Ceremonial Sword, Wool, Pelt, Glass, Cheese, Wine, Field Cloth Armor, Ceramic | medium |
| 555182 | Golden Trading Post Trading Center | Zargon | Goldleaf Merchant Guild | Honey, Wool, Fish Meat | Black Pepper, Glass, Field Chain Mail, Gun, Sugar, Cheese, Wine, Ceremonial Armor, Gunpowder | high |
| 553024 | Silvermoon Tradehouse Trading Center | Trolmagg | Silvermoon Trade Group | Honey, Red Ginseng, Tobacco | Calligraphic Paintings, Flour, Pelt, Jade, Ceremonial Armor, Salt, Brimstone, Field Cloth Armor, Carpets, Ivory | high |
| 556210 | Goldleaf Guildhouse Trading Center | Ugmon | Goldleaf Merchant Guild | Honey, Black Pepper, Nacre Lacquer, Ceremonial Sword | Wool, Red Ginseng, Calligraphic Paintings, Flour, Pelt, Glass, Jade, Field Chain Mail, Silk, Gun, Ivory | high |
| 557112 | Military Trading Post | ? | ? | Stone, Arms | Stone, Arms | medium |
| 561036 | Provisions Trading Center | ? | ? | Provisions | Provisions | medium |
| 560992 | Timber Trading Post | Brandon | House Byron (Byron Estate) | Timber | Timber | medium |

## Post-1.16 stalls and island posts (captured in-game)

| MapGenie id | Location | NPC | Faction | Sells (player buys) | Buys (player sells) | Conf. |
|---|---|---|---|---|---|---|
| — | Island Trading Post - Ludic (Xamaca Island) | Ludic | Free Trading | Special Abalone, Red Sea Algae Bundle, Kelp Bundle | Flint Kit, Sugar, Flour, Black Pepper, Nutritious Jerky, Premium Tool Bundle, Resin | high |
| 1062842 | Island Trading Post - Harris (Samora Island) | Harris | Free Trading | Octopus-legged Candlestick, Blue Coral Lamp, Pearl Remembrance Lamp | Flour, Silk, Flint Kit, Rock Salt, Premium Tool Bundle | high |
| 1061564 | Island Trading Post - Killian (Satyros Island) | Killian | Free Trading | Premium Mussels, Premium Sea Pineapples, Premium Scallops | Honey, Cheese, Wool, Pelt | high |
| — | Silvermoon Trade Group Trading Stall (Fort Manub) | Trade Manager (unnamed) | Silvermoon Trade Group | Silk, Field Cloth Armor | Brimstone, Flint Kit, Cheese, Wine, Code of Solumen | medium |
| 938309 | Silvermoon Trade Group Trading Stall (Izvatu Fortress) | Trade Manager (unnamed) | Silvermoon Trade Group | Field Cloth Armor, Calligraphic Paintings | Honey, Brimstone, Carpets, Ceremonial Sword | high |
| — | Free Trading Trading Stall (Mount Benus) | Trade Manager (unnamed) | Free Trading | Jade, Ivory | Sugar, Honey, Gunpowder, Nutritious Jerky | medium |
| 943296 | Goldleaf Merchant Guild Trading Stall (Dewhaven Logging Camp) | Trade Manager (unnamed) | Goldleaf Merchant Guild | Honey, Red Ginseng | Gun, Field Chain Mail, Cheese, Pelt | high |
| 954029 | Goldleaf Merchant Guild Trading Stall (Gearmelt / Drywind Valley) | Trade Manager (unnamed) | Goldleaf Merchant Guild | Prickly Pear Chocolate | Sugar, Salt, Honey, Silk | high |
| 943255 | Goldleaf Merchant Guild Trading Stall (Rustfield Scrapyard) | Trade Manager (unnamed) | Goldleaf Merchant Guild | Premium Tool Bundle | Brimstone, Fish Meat, Flour, Gunpowder, Lightning-Struck Jujube Tree | high |
| — | Goldleaf Merchant Guild Trading Stall (The Grey Forest) | Trade Manager (unnamed) | Goldleaf Merchant Guild | Red Ginseng, Salt, Black Pepper | Fish Meat, Wine, Gun, Field Cloth Armor | medium |
| — | Redwind Merchant Guild Trading Stall (Eastern Hills - Mount Benus) | Trade Manager (unnamed) | Redwind Merchant Guild | Flint Kit, Ceremonial Armor | Tobacco, Cheese, Flour, Gun | medium |
| 943214 | Redwind Merchant Guild Trading Stall (Eastern Hills) | Trade Manager (unnamed) | Redwind Merchant Guild | Jade, Carpets | Nutritious Jerky, Cheese, Cannon Powder, Fish Meat | medium |
| 943215 | Redwind Merchant Guild Trading Stall (Mount Benus / Salt Mine) | Trade Manager (unnamed) | Redwind Merchant Guild | Rock Salt | Flint Kit, Field Cloth Armor, Cannon Powder, Nutritious Jerky | medium |
| 1043009 | Silvermoon Trade Group Trading Stall (Coast Windmill Watchtower) | Trade Manager (unnamed) | Silvermoon Trade Group | Calligraphic Paintings, Ceramic | Ceremonial Sword, Sugar, Salt, Silk | high |
| — | Free Trading Trading Stall (Waterbright Terrace) | Trade Manager (unnamed) | Free Trading | Honey, Calligraphic Paintings | Fish Meat, Nacre Lacquer, Horseshoe, Ivory, Frost Ghost's Tear | medium |
| 940357 | Trading Stall (Tariv) | ? | ? | — | Nutritious Jerky | low |
| 941407 | Redwind Merchant Guild Trading Stall (Vellua) | Trade Manager (unnamed) | Redwind Merchant Guild | Fish Meat, Tobacco, Ceramic, Red Ginseng, Horseshoe | Field Cloth Armor, Nacre Lacquer, Calligraphic Paintings, Premium Mussels | medium |
| 943133 | Silvermoon Trade Group Trading Stall (Karin Quarry) | Trade Manager (unnamed) | Silvermoon Trade Group | Glass, Pelt, Flint Kit | Fish Meat, Cheese, Nutritious Jerky, Wine, Prickly Pear Chocolate | high |
| 943126 | Silvermoon Trade Group Trading Stall (Rodbel Fishing Dock) | Trade Manager (unnamed) | Silvermoon Trade Group | Silk, Calligraphic Paintings, Fish Meat | Sugar, Gun, Flint Kit, Jade, Bottled Ship | high |
| — | Goldleaf Merchant Guild Trading Stall (Upper Denn River) | Trade Manager (unnamed) | Goldleaf Merchant Guild | Lightning-Struck Jujube Tree | Pelt, Horseshoe, Brimstone, Flint Kit, Pearl Remembrance Lamp | medium |
| 941401 | Silvermoon Trade Group Trading Stall (Halbert Harpoonery) | Trade Manager (unnamed) | Silvermoon Trade Group | Resin | Red Ginseng, Black Pepper, Brimstone, Flint Kit, Wind-up Table Clock | high |

## Source notes

- **Steam guide "Trade Guide – Excel"** (https://steamcommunity.com/sharedfiles/filedetails/?id=3709306215, posted 18 Apr 2026). The OneDrive workbook downloads through `https://my.microsoftpersonalcontent.com/personal/1cceb029adac6791/_layouts/15/download.aspx?share=IQB-snJaCz-8QZTzHoLfo-ENAZ_vbHgDXpjJ_vp2ItOCoGY`, and the data is on the "Trade Goods" sheet. It gives a full matrix for the 13 posts and the royal limits. It is pre-1.16. A commenter notes that royal posts request goods not in the sheet.
- **KP Shamano, "All 13 Trading Posts"** (https://www.youtube.com/watch?v=iw9F6FnChPc, May 2026). The transcript matches the Excel, and it locates the posts (two in Delesyia city, Saltroad near Urdavah, Tommaso's post "in the main city").
- **PanyapiN Gaming (PS5) clip channel** (https://www.youtube.com/@panyapingaming). This was the main post-1.16 source. 34 videos were downloaded (tail sections), sampled at 0.5–1 fps, and run through macOS Vision OCR. Trade screens were parsed by layout, and every high-value price and odd quantity was checked by eye on screenshots. The video descriptions are AI-written and partly wrong (for example they call Norfix's guild Goldleaf from in-game text but invent other details), so only on-screen text was used.
- **Fextralife**: the Ugmon page has a vendor table with stock and price, and Bentley is "Royal trading manager of Hernand… favor of Duke Celeste". IGN wiki "How to Sell Trade Goods" (updated Oct 2026) covers the 1.16 rules and weekly price changes. Game8 confirms Ugmon unlocks trading after Chapter 2.
- **MapGenie** (map data in /tmp). Merchant commissions pinned on the trading centers give NPC leads: Ugmon's, Zargon's, Trolmagg's, Thomas's and Herbert's Request. The Timber post screenshot shows "Brandon" and "Byron Estate". All 134 trading pins are in one MapGenie category, including stalls.
- **thegameswiki trade-managers** (AI-drafted): Trolmagg, Grond and Thomas are plausible. "Fritz" is wrong, because Fextralife has Fritz as a Greymane scout. Hadrik, Ordrik, Marcus, Kamraan, Henning and Vargon are unverified, and Marcus and Kamraan conflict with the in-game Nix and Norfix. Its "base values" are low confidence.
- **Other guides:**
  - SenseOS (1.16 summary).
  - ConsolePulse: says 1.16 removed the 25-item minimum, but gives no per-post data.
  - whisperofthehouse: Varnia royal paid 1,000 per Packaged Cheese. It also reports buying Cheese at 118 (stock 150) and Salt at 151, and selling 150 Salt at 563, at unnamed posts.
  - YouTube GT64EOwz_es (Sep 2026): Nutritious Jerky sold at the Tariv post for 365, dropping to 292 after about 250 units. It also says royal posts "usually have a set quantity" and change weekly.
  - tu_chvLva8Q (Dec 2026): the royal schedule and requests described above.

## Gaps

- **103 MapGenie pins have no goods data**: 79 generic "Trading Stall" pins, 9 faction-named stall pins, 13 "Trading Center" and 2 "Trading Post" pins added in 1.16, and the Pailune Trading Post. That leaves Pailune and the Crimson Desert/Tashkalp stalls almost uncovered, along with Demeniss stalls other than Waterbright, the Pailune Trading Post, and the Silvermoon and Goldleaf "Trade Manager" stalls (943205, 947242, 995767).
- **Seven captured traders could not be tied to a MapGenie pin with confidence**: the Grey Forest Goldleaf stall, the Mount Benus Free Trading stall, the Eastern Hills/Mount Benus Redwind stall, Upper Denn River, Waterbright Terrace, Fort Manub, and Xamaca Island. Candidate ids are in their notes. Three more are mapped with medium confidence: 943215, 941407 and 943214.
- **There is no post-1.16 capture of the 13 launch posts**, apart from the inferred Mechaloop panel. Their lists probably changed.
- **NPC names** are unconfirmed for Stoneward Harbor, Fullharvest Farm, the Provisions and Military posts, and the Demeniss and Varnia royal managers. **Factions** are unconfirmed for Stoneward, Fullharvest, Mechaloop, Arcosa, Provisions, Military and the royal courts other than Hernand. The app's House Elemore and House Thorel labels are unverified.
- **Specialist post prices are unclear**: a video reported Timber at about 7,000 "per unit" and Arms at "20K+", and the unit is ambiguous.
- **Royal request pool**: the requests seen so far are Wool, Honey, Wine, Silk, Pelt, Black Pepper, Cheese, Carpets (likely), Fish Meat (likely), and the Excel limits for Pelt, Glass, Sugar, Gunpowder, Field Cloth Armor, Red Ginseng, Ceremonial Armor and Ceramic. There is no complete list, and nothing yet on how 2.07.02's 3-day cycle picks courts.
- It is unclear whether a stall's *list* of goods is fixed or rotates. Only prices and quantities are known to move.
