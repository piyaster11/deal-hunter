# data/deals.json schema (schemaVersion 1, with the Second-Hand Market section)

The dashboard (`index.html` + `app.js`) renders **only** from `data/deals.json`.
A daily run rewrites that file (and the history files) and pushes. Do not change `index.html`, `style.css` or `app.js` in a daily run unless the design itself changes.

All prices are integers in **THB** (no decimals, no "฿"). All times are ISO 8601 with the `+07:00` offset (Asia/Bangkok).
Never invent a price, stock state or image. If a value can't be verified, leave the previous value and say so in the section `summary`/`notes`, or set `"image": null` and `"imageMissing": true`.

## Top level

| Field | Type | Meaning |
|---|---|---|
| `schemaVersion` | number | `1` |
| `title` | string | Page title, e.g. `"Deal Hunter"` |
| `subtitle` | string | Line under the title |
| `updatedAt` | string | When the data was checked, e.g. `"2026-12-17T10:35:00+07:00"`. Shown as "Last updated … (Bangkok)" |
| `updatedDate` | string | `YYYY-MM-DD` (Bangkok date) of this snapshot. Used to find yesterday's file `data/history/<updatedDate − 1 day>.json` |
| `timezone` | string | `"Asia/Bangkok"` |
| `currency` | string | `"THB"` |
| `history` | object | `{"dir": "data/history", "keepDays": 14}` |
| `sections` | array | These 7 sections, in this order: `ps5`, `apple-watch`, `club21`, `trading-cards`, `loft`, `auctions`, `second-hand` (Second-Hand Market, added 20 Dec 2026) |

## Section (product / promo kinds)

| Field | Type | Meaning |
|---|---|---|
| `id` | string | Anchor id, one of the ids above |
| `title` | string | Section heading and tab label |
| `kind` | string | `"product"` (or `"promo"` for Loft, rendered the same way) |
| `summary` | string | One-line status shown under the heading |
| `sources` | array | `[{"label": "...", "url": "https://..."}]`, shown as "Sources:" links |
| `items` | array | Product cards |
| `notes` | array of strings | Optional small notes under the grid |

### Product item

| Field | Type | Meaning |
|---|---|---|
| `id` | string | **Stable** id, e.g. `"aw-lazada-se3-gps-40"`. Never change an id for the same product; "new today" compares ids with yesterday's file |
| `name` | string | Product name |
| `store` | string | Store, e.g. `"Advice iStore"`, `"Lazada · Apple Flagship Store"` |
| `price` | number or null | Current price in THB. `null` for a promo without a single price (then set `priceText`) |
| `priceText` | string | Optional text shown instead of a price when `price` is null, e.g. `"Up to 90% off"` |
| `wasPrice` | number or null | Regular/compare-at price, or null |
| `discountPct` | number or null | Percent off vs `wasPrice` (integer). If null, the page computes it from `price`/`wasPrice` |
| `stock` | string | `"in_stock"`, `"low_stock"`, `"out_of_stock"`, `"preorder"`, `"promo"` or `"unknown"` |
| `note` | string | Stock/size/limit note, e.g. `"Sizes XS and M"` |
| `badge` | string or null | Manual badge: `"new"`, `"drop"`, `"restock"` or null. The page ALSO adds **NEW** automatically when the id is not in yesterday's snapshot, and **PRICE DROP** when today's `price` is lower than yesterday's |
| `url` | string | Live product page |
| `image` | string or null | Image URL (hotlinked store image, e.g. og:image / Shopify image) or a repo-relative path such as `"img/ps5/jib-slim-digital.jpg"` |
| `imageFallback` | string | Optional. Loaded if `image` fails (used for Advice iStore images, whose CDN blocks some clients) |
| `imageSource` | string | Optional note on where the image came from |
| `imageMissing` | boolean | `true` when no real image was found; the card shows a neutral "No image available" placeholder |

## Section (auction kind, id `auctions`)

Same `id`, `title`, `summary`, `sources`, `notes` as above, plus:

| Field | Type | Meaning |
|---|---|---|
| `kind` | string | `"auction"` |
| `fullListUrl` / `fullListLabel` | string | Link to the full lot lists |
| `events` | array | Key dates, one per auction |
| `groups` | array | `[{"id": "amlo", "title": "AMLO car sale 23/2569 · 22–24 Dec", "items": [lot, ...]}]` |

### Event

`{"id", "agency", "name", "saleDates", "viewing", "place", "lots", "url", "status": "upcoming" | "past", "note"?}`

Set `"status": "past"` once the sale is over (the card is greyed out), and remove or replace events when a new auction is announced.

### Auction lot item

| Field | Type | Meaning |
|---|---|---|
| `id` | string | Stable id, e.g. `"amlo-147"`, `"customs-19"`, `"oncb-23"` |
| `agency` | string | `"AMLO"`, `"Customs"` or `"ONCB"` |
| `lot` | string | Lot number |
| `name` | string | Item description |
| `startPrice` | number | Starting price in THB |
| `date` | string | Sale date/time text, e.g. `"Thu 24 Dec 2026, from 10:00"` |
| `place` | string | Sale venue |
| `note` | string | Condition notes (key, registration book, ...) |
| `image` | string or null | Repo-relative path to the official lot photo, e.g. `"img/auctions/amlo-147.jpg"` |
| `imageMissing` | boolean | `true` if no photo |
| `url` | string | Official announcement / lot list |

## History

- `data/history/YYYY-MM-DD.json`: a full copy of `data/deals.json` as published that day (same schema).
- `data/history/index.json`: `{"snapshots": ["2026-12-16", ...]}`, the dates that exist, used for the History chips.
- Keep the last 14 days only.


## Section (second-hand kind, id `second-hand`, title "Second-Hand Market")

Added 20 Dec 2026 at Piya's request. Same `id`, `title`, `summary`, `sources`, `items`, `notes` as a product section, plus:

| Field | Type | Meaning |
|---|---|---|
| `kind` | string | `"secondhand"`. The page renders second-hand cards, the sub-category filter pills, and a "listings" count |
| `checkedAt` | string | When the second-hand listings were checked (ISO with `+07:00`). The section can be refreshed at a different time from the rest of the file |
| `categories` | array | The filter pills, in order: `[{"id": "tech", "label": "Tech & Gaming"}, {"id": "luxury", "label": "Luxury"}, {"id": "cards", "label": "Trading Cards"}, {"id": "cars", "label": "Cars & Collectibles"}]`. "All" is added by the page |

### Second-hand item

| Field | Type | Meaning |
|---|---|---|
| `id` | string | Stable id, `sh-<source>-<short name>-<listing id>`, e.g. `"sh-mercari-ps5-m37951866838"`, `"sh-taladrod-bmw-m6-2936588"` |
| `category` | string | One of `tech`, `luxury`, `cards`, `cars` |
| `name` | string | Listing title in English (translate Japanese/Thai titles; keep model numbers) |
| `store` | string | Source name shown on the card: `"Mercari JP"`, `"Brandname Exchange"`, `"Expert Watch marketplace"`, `"TaladROD"`, ... |
| `price` | number | Price in THB, integer. For Japan listings this is the baht amount shown on the listing, rounded to the nearest baht |
| `priceJpy` | number | Japan listings only: the yen price. When present the card shows "฿X ¥Y approx." and "¥Y ≈ ฿X (approx., converted by Mercari)" |
| `priceThbApprox` | number | Japan listings only: same as `price` |
| `priceNote` | string | Japan listings only: text with the yen price, the exact converted baht and the rate time |
| `memberPrice` | number | Optional. Brandname Exchange member price; shown as "member ฿X" next to the regular price |
| `condition` | string | Condition and notes: used/like new, battery %, box/papers, graded (PSA 10), year, mileage |
| `note` | string | Optional extra line (normally omitted; put everything in `condition`) |
| `stock` | string | `"in_stock"` while the listing is live. Remove sold listings (Mercari shows 売り切れ, Expert Watch shows availability, BNE/TaladROD pages disappear or say sold) |
| `url` | string | The exact verified listing page |
| `image` | string | **Repo-relative** path `img/second-hand/<category>-<source>-<name>.jpg`. Always save the listing photo locally (convert WebP to JPEG, max side 1000 px) so there are no hotlink failures |
| `imageSource` | string | Optional note, e.g. which listing photo was used |
| `imageMissing` | boolean | `false` when the local image exists |
| `verifiedAt` | string | When this listing was last confirmed live |

Second-hand cards do not get the automatic NEW / PRICE DROP badges, and second-hand items are not counted in "deals & promos", "new today" or "price drops"; they have their own "second-hand listings" stat.

Example:

~~~json
{
  "id": "sh-mercari-ps5-m37951866838",
  "category": "tech",
  "name": "PlayStation 5 Disc Edition (CFI-1000A01), multi-language, complete with box",
  "store": "Mercari JP",
  "price": 15708,
  "priceJpy": 69900,
  "priceThbApprox": 15708,
  "priceNote": "¥69,900 · approx. ฿15,707.93 (Mercari rate of 20 Dec 2026, 09:10 Bangkok time); excludes Buyee/proxy fees and international shipping",
  "condition": "Used, like new (未使用に近い) · tested working · controller, stand, all cables and box",
  "stock": "in_stock",
  "url": "https://jp.mercari.com/item/m37951866838",
  "image": "img/second-hand/tech-mercari-ps5-m37951866838.jpg",
  "imageMissing": false,
  "verifiedAt": "2026-12-20T09:35:00+07:00"
}
~~~
