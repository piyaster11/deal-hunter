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

2. **Check the live stores** for each section (PS5, Apple Watch, Club 21, Trading cards, Loft, Government auctions). Record real prices, was-prices, stock and image URLs from the live pages. Useful feeds:
   - Club 21: `https://th.club21.com/collections/promotion-end-of-season-sale/products.json?limit=250&page=N` (gives price, compare_at_price, availability per size, image `src`).
   - Kidz and Kai / Sony Store: `<product url>.js` (Shopify).
   - Toys"R"Us: JSON-LD `offers.price` / `availability` and og:image on the product page.
   - Lazada: the price is rendered by JavaScript, so read it from a rendered page (headless Chrome screenshot), not from the raw HTML. The raw HTML only has the regular price.
   - JIB pages and `img.advice.co.th` / `www.jib.co.th` images return 403 to the box (Cloudflare). WebFetch can read JIB pages. JIB images can be downloaded through `https://images.weserv.nl/?url=www.jib.co.th/img_master/product/original/<file>`.

3. **Build the new `deals.json`** (same schema, see `data/SCHEMA.md`):
   - Set `updatedAt` to the check time with `+07:00` and `updatedDate` to today's Bangkok date (`TODAY`).
   - Keep the 6 sections in order and keep existing item `id`s unchanged for the same product.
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

8. **Verify**: GitHub Pages redeploys in about a minute. Fetch `https://piyaster11.github.io/deal-hunter/data/deals.json` and check `updatedDate` is today, then load the page (headless Chrome screenshot) and check all 6 sections render with images.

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
