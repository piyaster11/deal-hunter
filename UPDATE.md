# How the daily run updates the Deal Hunter dashboard

Live site: https://piyaster11.github.io/deal-hunter/
Repo: `piyaster11/deal-hunter`, branch `main`, GitHub Pages from the root (`/`).

The page renders from `data/deals.json`. A daily update only touches JSON (plus new images when needed). No clone is needed: use the GitHub contents API through the GitHub connector (push files / create or update file) or `gh api`, which is logged in as piyaster11 on the box.

## Files

| Path | Purpose |
|---|---|
| `data/deals.json` | Today's data (what the page shows) |
| `data/history/YYYY-MM-DD.json` | Snapshot for each day (full copy of deals.json) |
| `data/history/index.json` | `{"snapshots": [...]}` list of snapshot dates |
| `data/SCHEMA.md` | Field-by-field schema |
| `img/...` | Local images (auction lot photos, JIB/Sony/Loft images, Apple Watch fallbacks) |

## Daily procedure

1. **Read today's file.**
   `gh api repos/piyaster11/deal-hunter/contents/data/deals.json -H "Accept: application/vnd.github.raw" > deals_prev.json`
   (or the connector's get file contents). Note `updatedDate` of that file, call it `PREV_DATE`.

2. **Check the live stores** for each section (PS5, Apple Watch & iPhone 16+, Club 21, Trading cards, Loft, Government auctions, Second-Hand Market). Record real prices, was-prices, stock and image URLs from the live pages. Useful feeds:
   - Club 21: `https://th.club21.com/collections/promotion-end-of-season-sale/products.json?limit=250&page=N` (gives price, compare_at_price, availability per size, image `src`).
   - Kidz and Kai / Sony Store: `<product url>.js` (Shopify).
   - Toys"R"Us: JSON-LD `offers.price` / `availability` and og:image on the product page.
   - Lazada: the price is rendered by JavaScript, so read it from a rendered page (headless Chrome screenshot), not from the raw HTML. The raw HTML only has the regular price.
   - JIB pages and `img.advice.co.th` / `www.jib.co.th` images return 403 to the box (Cloudflare). WebFetch can read JIB pages. JIB images can be downloaded through `https://images.weserv.nl/?url=www.jib.co.th/img_master/product/original/<file>`.

3. **Build the new `deals.json`** (same schema, see `data/SCHEMA.md`):
   - Set `updatedAt` to the check time with `+07:00` and `updatedDate` to today's Bangkok date (`TODAY`).
   - Keep the 7 sections in order (`ps5`, `apple-watch`, `club21`, `trading-cards`, `loft`, `auctions`, `second-hand`) and keep existing item `id`s unchanged for the same product. Start from the previous file so the `second-hand` section is never dropped.
   - Update `price`, `wasPrice`, `discountPct`, `stock`, `note`, `summary`.
   - Every item needs an `image`. If a store blocks hotlinking, save the image under `img/<section>/` and use that relative path. If no real image exists, set `"image": null, "imageMissing": true`.
   - Optional manual `badge`: `"new"`, `"drop"`, `"restock"` or null. The page also computes NEW / PRICE DROP itself by comparing with yesterday's snapshot.
   - Auctions: update `events` (set `status: "past"` after the sale date), add newly announced auctions, drop finished ones after a few days.

4. **Move the previous day's file into history** (if it isn't there yet):
   write `deals_prev.json` to `data/history/<PREV_DATE>.json`.
   Today's file is also saved as `data/history/<TODAY>.json`.

5. **Prune history older than 14 days**: delete `data/history/<D>.json` where `D < TODAY − 13 days`.
   List files with `gh api repos/piyaster11/deal-hunter/contents/data/history --jq '.[].name'`.
   Delete with `gh api -X DELETE repos/piyaster11/deal-hunter/contents/data/history/<D>.json -f message="Prune history <D>" -f sha=<sha>` (sha from the listing), or the connector's delete file.

6. **Update `data/history/index.json`** so `snapshots` lists exactly the history files that remain (sorted ascending).

7. **Push in one commit** (contents API, multiple files): e.g. the connector's push files to `piyaster11/deal-hunter`, branch `main`, with `data/deals.json`, `data/history/<PREV_DATE>.json`, `data/history/<TODAY>.json`, `data/history/index.json` and any new images. Images must be committed as binary; if the tool only takes text, use a git clone for images only, or base64 via the Git Data API.

   Single-file alternative with gh:
   ```bash
   put() { # put <repo path> <local file>
     sha=$(gh api "repos/piyaster11/deal-hunter/contents/$1" --jq .sha 2>/dev/null || true)
     gh api -X PUT "repos/piyaster11/deal-hunter/contents/$1" -f message="Daily update $TODAY: $1" \
       -f content="$(base64 -w0 "$2")" -f branch=main ${sha:+-f sha="$sha"} >/dev/null
   }
   put data/deals.json deals_new.json
   ```

8. **Verify**: GitHub Pages redeploys in about a minute. Fetch `https://piyaster11.github.io/deal-hunter/data/deals.json` and check `updatedDate` is today, then load the page (headless Chrome screenshot) and check all 7 sections render with images (including the Second-Hand Market filter pills).

## Minimal example (product item)

```json
{
  "id": "aw-lazada-se3-gps-40",
  "name": "Apple Watch SE 3 GPS 40mm, Aluminium Case with Sport Band",
  "store": "Lazada · Apple Flagship Store",
  "price": 7290,
  "wasPrice": 8500,
  "discountPct": 14,
  "stock": "low_stock",
  "note": "LazFlash price · low stock",
  "badge": null,
  "url": "https://www.lazada.co.th/products/pdp-i16279577486.html",
  "image": "https://img.lazcdn.com/g/p/39f2a97cd9b022dae9f65bacdc6259a6.jpg_720x720q80.jpg",
  "imageMissing": false
}
```


## Apple Watch & iPhone 16+ (section id `apple-watch`, retitled 20 Dec 2026)

On 20 Dec 2026 Piya added iPhone 16 and newer to the Apple Watch section. Keep the section id `apple-watch` and the title **"Apple Watch & iPhone 16+"**. Keep the existing Apple Watch items and 4–6 iPhone 16+ items (ids start with `iph-`, same product-item fields as Apple Watch items).

1. Check authorized Thai stores for in-stock iPhone 16 and newer: iPhone 16 / 16e / 16 Plus, 17 / 17e / 17 Pro / 17 Pro Max, iPhone Air, iPhone 18 Pro / 18 Pro Max, iPhone Duo.
   - Advice iStore: `https://www.istore.co.th/product/iphone` (headless Chrome; lists models with prices and "สินค้าหมด" = out of stock). Product pages `/productdetails/iphone/...` have JSON-LD `availability` and og:image (`img.advice.co.th` images can be downloaded with curl; save locally).
   - iStudio by SPVi: `https://www.istudiobyspvi.com/en/products/<handle>.js` (Shopify; price and compare_at_price in satang, `available`). All products: `/en/products.json?limit=250&page=N`.
   - Studio7: product pages `https://www.studio7thailand.com/en/p/...` (headless Chrome; JSON-LD `availability`, "Out of stock" text). List: `/en/view-all/apple-iphone-series`.
   - Lazada Apple Flagship: `https://www.lazada.co.th/apple/?q=Apple%20iPhone%2017&from=wangpu&langFlag=th&pageTypeId=2` and product pages `/products/pdp-i<id>.html` (headless Chrome). Check "สินค้าใกล้หมด" = low stock.
   - BaNANA (`bnn.in.th`) iPhone list URLs tried on 20 Dec returned 404; use the others.
2. Pick the lowest verified in-stock price per model; mention cheaper out-of-stock prices in `note`.
3. Save each iPhone image to `img/iphone/` and use the repo-relative path.

## Second-Hand Market (7th section, added 20 Dec 2026; Thai sources only since 20 Dec 2026)

**Thai sources only, prices in THB.** On 20 Dec 2026 Piya asked to use Thai sources, so the Mercari JP listings and all Japan sources were removed.

Refresh it in the daily run together with the other sections (or leave yesterday's listings if a source fails, and say so in its `summary`). Schema: see "Section (second-hand kind)" in `data/SCHEMA.md`.

1. Re-open every listing already in the section. Keep it if the page is still live and not sold or reserved; update the price if it changed; remove it if it is sold, reserved, ended or 404.
2. Top up each sub-category to about 3 listings with new verified finds from Thai sources (Luxury can hold more, about 10). Open each listing page itself; never take a price only from a search snippet.
3. Save each listing photo to `img/second-hand/` and check with `file` that it is a real JPEG/PNG/WebP, not HTML.

Thai sources checked on 20 Dec 2026:

| Source | Sub-category | Result | How to read it |
|---|---|---|---|
| Houk & Bank (`houkandbank.com`, Shopify) | Tech & Gaming | Works | Used collections `collections/apple-watch-มือสอง`, `collections/iphone-มือสอง`; product JSON at `/products/<handle>.js` (price, `available`, images, condition/battery in the description) |
| Komehyo Thailand (`komehyo.co.th/th/`) | Luxury | Works | WooCommerce Store API `https://www.komehyo.co.th/wp-json/wc/store/v1/products?per_page=100&page=N&orderby=date&order=desc` (prices in satang, `is_in_stock`, image `src`). Product pages `/th/product/<sku>-<slug>/` show branch (สาขา), ref (รหัสรุ่น), rank (สภาพสินค้า S/A/AB/B/C). Skip items that say "Sorry, this item has been reserved." |
| Brandname Exchange (`brandnameexchange.net/products`, **not** brandnameexchange.com, which is a domain-for-sale page) | Luxury | Works | Plain `curl` HTML. Regular price, member price, condition, accessories on each `/product/...` page; photos are WebP on `cdn.brandnameexchange.net` |
| Expert Watch marketplace (`2.expert-watch.com/brand/Rolex`, `/product/<id>`) | Luxury | Works | Needs headless Chrome. Dealer listings with availability. Skip listings titled "Super Perfect" (replica wording) |
| Kira Cards, Phuket (`kira-cards.com/en/graded-cards`, `/en/pokemon?type=single`) | Trading Cards | Works | Plain `curl`. PSA-graded slabs and single cards in THB, "Only 1 left" stock text; card/slab images under `/Cards/Pokemon/` |
| TaladROD (`taladrod.com/w40/isch/schc.aspx?fno:scr` = rare cars, `?fno:all`; detail `w40/icar/cardet.aspx?cid=<id>`) | Cars & Collectibles | Works | Needs headless Chrome; the listing JSON is embedded in the rendered page. og:image is the car photo |
| SASOM (`sasom.co.th`) | Luxury / Trading Cards | Works, but mixed | Headless Chrome. Mostly new/sealed sneakers, cards and bags with "starting from" prices, so only use listings clearly marked used |
| WARRET (`warret.com/category/ps5`) | Tech & Gaming | Auctions only | Thai auction site; prices are current bids that change until the end, so not used for fixed-price listings |
| Kaidee (`kaidee.com`) | – | Blocked | Bot check page: "เรายืนยันตัวตนของคุณไม่ได้" (verification failed) |
| Carousell Thailand (`carousell.co.th`) | – | Unreachable | TLS connection dropped from the box; WebFetch got HTTP 500 |
| Bagnifique | – | Unreachable | TLS connection dropped from the box; WebFetch got HTTP 500 |
| One2Car (`one2car.com`) | – | Blocked | HTTP 403 Cloudflare security check |
| SF Brandname (`sfbrandname.com`) | – | Empty | Pages load but the product grid is empty, even in headless Chrome |
| Swopmart | – | Gone | Redirects to a domain-sale page |
