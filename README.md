# Deal Hunter dashboard

Daily Thailand deal dashboard for Piya: PS5, Apple Watch & iPhone 16+, Club 21 End of Season Sale, trading cards (Toys"R"Us and Kidz and Kai), Loft Bangkok, Thai government auctions (AMLO, ONCB, Customs) and a Second-Hand Market (used tech and gaming, luxury watches and bags, trading cards, cars and collectibles). Prices in THB.

Live: https://piyaster11.github.io/deal-hunter/

- `index.html`, `style.css`, `app.js`: static page, no build step.
- `data/deals.json`: the data the page renders. Schema: [`data/SCHEMA.md`](data/SCHEMA.md).
- `data/history/`: daily snapshots (last 14 days).
- [`UPDATE.md`](UPDATE.md): how the daily automated run updates the data.
