/* Deal Hunter dashboard. Renders data/deals.json; compares with yesterday's snapshot in data/history/. */
(function () {
  "use strict";
  var PLACEHOLDER_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/></svg>';

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function thb(n) { return n == null ? "" : "฿" + Number(n).toLocaleString("en-US"); }
  function pctOff(it) {
    if (it.discountPct != null) return it.discountPct;
    if (it.price != null && it.wasPrice) return Math.round((1 - it.price / it.wasPrice) * 100);
    return null;
  }
  function fmtUpdated(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return iso;
    var s = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
    return s + " (Bangkok)";
  }
  function shiftDate(ymd, days) {
    var p = ymd.split("-").map(Number);
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + days));
    return d.toISOString().slice(0, 10);
  }
  function getJSON(url) {
    return fetch(url, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status + " " + url); return r.json(); });
  }

  /* Build a map id -> {price} from a snapshot (products and auction lots). */
  function indexSnapshot(snap) {
    var m = {};
    if (!snap || !snap.sections) return m;
    snap.sections.forEach(function (s) {
      (s.items || []).forEach(function (it) { m[it.id] = it; });
      (s.groups || []).forEach(function (g) { (g.items || []).forEach(function (it) { m[it.id] = it; }); });
    });
    return m;
  }

  function thumb(it, href, wide) {
    var img;
    if (it.image && !it.imageMissing) {
      img = '<img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="' + esc(it.image) + '" alt="' + esc(it.name) + '" data-fallback="' + esc(it.imageFallback || "") + '">';
    } else {
      img = '<div class="missing" role="img" aria-label="No image available">' + PLACEHOLDER_SVG + '<span>No image available</span></div>';
    }
    return '<div class="thumb' + (wide ? " wide" : "") + '">' + (href ? '<a href="' + esc(href) + '" target="_blank" rel="noopener">' + img + "</a>" : img);
  }

  function productCard(it, prev, hasPrev) {
    var badges = [];
    var p = hasPrev ? prev[it.id] : null;
    if (hasPrev && !p) badges.push('<span class="badge new">NEW</span>');
    else if (it.badge === "new") badges.push('<span class="badge new">NEW</span>');
    if (p && p.price != null && it.price != null && it.price < p.price) badges.push('<span class="badge drop">PRICE DROP · was ' + thb(p.price) + "</span>");
    else if (it.badge === "drop") badges.push('<span class="badge drop">PRICE DROP</span>');
    if (it.badge === "restock") badges.push('<span class="badge restock">BACK IN STOCK</span>');
    if (it.stock === "out_of_stock") badges.push('<span class="badge oos">OUT OF STOCK</span>');
    if (it.stock === "preorder") badges.push('<span class="badge pre">PRE-ORDER</span>');
    var off = pctOff(it);
    var priceHtml;
    if (it.price != null) {
      priceHtml = '<span class="now">' + thb(it.price) + "</span>" +
        (it.wasPrice && it.wasPrice > it.price ? '<span class="was">' + thb(it.wasPrice) + "</span>" : "") +
        (off ? '<span class="off">-' + off + "%</span>" : "");
    } else {
      priceHtml = '<span class="now">' + esc(it.priceText || "See details") + "</span>";
    }
    var stockLabel = { in_stock: "", low_stock: "", out_of_stock: "", preorder: "", promo: "" }[it.stock] || "";
    return '<article class="card" data-id="' + esc(it.id) + '">' +
      thumb(it, it.url, false) + '<div class="badges">' + badges.join("") + "</div></div>" +
      '<div class="body">' +
      '<div class="store">' + esc(it.store) + "</div>" +
      '<div class="name"><a href="' + esc(it.url) + '" target="_blank" rel="noopener">' + esc(it.name) + "</a></div>" +
      '<div class="price">' + priceHtml + "</div>" +
      (it.note ? '<div class="note">' + esc(it.note) + stockLabel + "</div>" : "") +
      '<div class="golink"><a href="' + esc(it.url) + '" target="_blank" rel="noopener">View at ' + esc((it.store || "store").split(" · ")[0]) + " ↗</a></div>" +
      "</div></article>";
  }

  function auctionCard(it) {
    return '<article class="card" data-id="' + esc(it.id) + '">' +
      thumb(it, it.url, true) + '<div class="badges"><span class="badge">' + esc(it.agency) + "</span></div></div>" +
      '<div class="body">' +
      '<div class="lot">Lot ' + esc(it.lot) + " · " + esc(it.agency) + "</div>" +
      '<div class="name"><a href="' + esc(it.url) + '" target="_blank" rel="noopener">' + esc(it.name) + "</a></div>" +
      '<div class="price"><span class="now">' + thb(it.startPrice) + '</span><span class="note">starting price</span></div>' +
      '<div class="meta">🗓 ' + esc(it.date) + "</div>" +
      '<div class="meta">📍 ' + esc(it.place) + "</div>" +
      (it.note ? '<div class="note">' + esc(it.note) + "</div>" : "") +
      '<div class="golink"><a href="' + esc(it.url) + '" target="_blank" rel="noopener">Official source ↗</a></div>' +
      "</div></article>";
  }

  function secondHandCard(it, catLabels) {
    var cat = catLabels[it.category] || it.category || "";
    var priceHtml;
    if (it.priceJpy != null) {
      priceHtml = '<span class="now">' + thb(it.price) + '</span><span class="jpy">¥' + Number(it.priceJpy).toLocaleString("en-US") + '</span><span class="note">approx.</span>';
    } else if (it.price != null) {
      priceHtml = '<span class="now">' + thb(it.price) + "</span>" +
        (it.memberPrice != null ? '<span class="note">member ' + thb(it.memberPrice) + "</span>" : "");
    } else {
      priceHtml = '<span class="now">' + esc(it.priceText || "See listing") + "</span>";
    }
    var src = (it.store || "listing").split(" · ")[0];
    return '<article class="card sh-card" data-id="' + esc(it.id) + '" data-cat="' + esc(it.category) + '">' +
      thumb(it, it.url, it.category === "cars") + '<div class="badges"><span class="badge sh">SECOND-HAND</span>' +
      (cat ? '<span class="badge cat">' + esc(cat) + "</span>" : "") + "</div></div>" +
      '<div class="body">' +
      '<div class="store">' + esc(it.store) + "</div>" +
      '<div class="name"><a href="' + esc(it.url) + '" target="_blank" rel="noopener">' + esc(it.name) + "</a></div>" +
      '<div class="price">' + priceHtml + "</div>" +
      (it.priceJpy != null ? '<div class="note">¥' + Number(it.priceJpy).toLocaleString("en-US") + " ≈ " + thb(it.price) + " (approx., converted by Mercari)</div>" : "") +
      (it.condition ? '<div class="note cond">' + esc(it.condition) + "</div>" : "") +
      (it.note ? '<div class="note">' + esc(it.note) + "</div>" : "") +
      '<div class="golink"><a href="' + esc(it.url) + '" target="_blank" rel="noopener">View on ' + esc(src) + " ↗</a></div>" +
      "</div></article>";
  }

  function sourcesHtml(list) {
    if (!list || !list.length) return "";
    return '<p class="sources">Sources: ' + list.map(function (s) { return '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.label) + " ↗</a>"; }).join("") + "</p>";
  }
  function notesHtml(list) {
    if (!list || !list.length) return "";
    return '<ul class="notes">' + list.map(function (n) { return "<li>" + esc(n) + "</li>"; }).join("") + "</ul>";
  }

  function eventsHtml(events, today) {
    if (!events || !events.length) return "";
    return '<div class="events">' + events.map(function (e) {
      return '<div class="event' + (e.status === "past" ? " past" : "") + '"><b>' + esc(e.agency) + " · " + esc(e.name) + "</b><dl>" +
        "<dt>Sale</dt><dd>" + esc(e.saleDates) + "</dd>" +
        "<dt>Viewing</dt><dd>" + esc(e.viewing) + "</dd>" +
        "<dt>Place</dt><dd>" + esc(e.place) + "</dd>" +
        (e.lots ? "<dt>Lots</dt><dd>" + esc(e.lots) + "</dd>" : "") +
        (e.note ? "<dt>Note</dt><dd>" + esc(e.note) + "</dd>" : "") +
        '</dl><div class="golink"><a href="' + esc(e.url) + '" target="_blank" rel="noopener">Announcement ↗</a></div></div>';
    }).join("") + "</div>";
  }

  function countItems(s) {
    if (s.groups) return s.groups.reduce(function (a, g) { return a + (g.items || []).length; }, 0);
    return (s.items || []).length;
  }

  function render(data, prev, prevDate) {
    var hasPrev = !!prev;
    document.title = (data.title || "Deal Hunter") + " · Daily Thailand deals";
    document.getElementById("title").textContent = data.title || "Deal Hunter";
    if (data.subtitle) document.getElementById("subtitle").textContent = data.subtitle;
    document.getElementById("updated").textContent = "Last updated " + fmtUpdated(data.updatedAt) +
      (hasPrev ? " · compared with " + prevDate : " · first snapshot, no earlier day to compare");

    var secs = data.sections || [];
    var nav = document.getElementById("navin");
    nav.innerHTML = secs.map(function (s) { return '<a class="tab" href="#' + esc(s.id) + '">' + esc(s.title) + "<small>" + countItems(s) + "</small></a>"; }).join("") +
      '<a class="tab" href="#history">History</a>';

    // headline stats
    var all = [];
    secs.forEach(function (s) { if (s.kind === "secondhand") return; (s.items || []).forEach(function (it) { all.push(it); }); });
    var shCount = 0;
    secs.forEach(function (s) { if (s.kind === "secondhand") shCount += countItems(s); });
    var newCount = 0, dropCount = 0;
    all.forEach(function (it) {
      if (hasPrev) { if (!prev[it.id]) newCount++; else if (prev[it.id].price != null && it.price != null && it.price < prev[it.id].price) dropCount++; }
      else { if (it.badge === "new") newCount++; if (it.badge === "drop") dropCount++; }
    });
    var best = all.filter(function (it) { return pctOff(it) && it.stock !== "out_of_stock"; }).sort(function (a, b) { return pctOff(b) - pctOff(a); })[0];
    document.getElementById("stats").innerHTML =
      '<div class="stat"><b>' + secs.length + '</b><span>sections</span></div>' +
      '<div class="stat"><b>' + all.length + '</b><span>deals &amp; promos</span></div>' +
      '<div class="stat"><b>' + newCount + '</b><span>new today</span></div>' +
      '<div class="stat"><b>' + dropCount + '</b><span>price drops</span></div>' +
      (best ? '<div class="stat"><b>-' + pctOff(best) + '%</b><span>deepest cut: ' + esc(best.name.length > 34 ? best.name.slice(0, 32) + "…" : best.name) + "</span></div>" : "") +
      (shCount ? '<div class="stat"><b>' + shCount + '</b><span>second-hand listings</span></div>' : "");

    var today = data.updatedDate || (data.updatedAt || "").slice(0, 10);
    var main = document.getElementById("main");
    main.innerHTML = secs.map(function (s) {
      var h = '<section class="sec" id="' + esc(s.id) + '"><h2>' + esc(s.title) + '<span class="count">' + countItems(s) + (s.kind === "auction" ? " lots" : s.kind === "secondhand" ? " listings" : "") + "</span></h2>" +
        (s.summary ? '<p class="status">' + esc(s.summary) + "</p>" : "") + sourcesHtml(s.sources);
      if (s.kind === "auction") {
        h += eventsHtml(s.events, today);
        if (s.fullListUrl) h += '<p class="sources" style="margin-top:10px">Complete lists: <a href="' + esc(s.fullListUrl) + '" target="_blank" rel="noopener">' + esc(s.fullListLabel || "full auction page") + " ↗</a></p>";
        (s.groups || []).forEach(function (g) {
          h += '<div class="group"><h3>' + esc(g.title) + '</h3><div class="grid">' + (g.items || []).map(auctionCard).join("") + "</div></div>";
        });
      } else if (s.kind === "secondhand") {
        var labels = {};
        (s.categories || []).forEach(function (c) { labels[c.id] = c.label; });
        var its = s.items || [];
        h += '<div class="fpills" role="group" aria-label="Filter second-hand listings"><button type="button" class="fpill on" data-cat="all">All<small>' + its.length + "</small></button>" +
          (s.categories || []).map(function (c) {
            var n = its.filter(function (it) { return it.category === c.id; }).length;
            return '<button type="button" class="fpill" data-cat="' + esc(c.id) + '">' + esc(c.label) + "<small>" + n + "</small></button>";
          }).join("") + "</div>";
        h += '<div class="grid sh-grid">' + its.map(function (it) { return secondHandCard(it, labels); }).join("") + "</div>";
      } else {
        h += '<div class="grid">' + (s.items || []).map(function (it) { return productCard(it, prev, hasPrev); }).join("") + "</div>";
      }
      h += notesHtml(s.notes) + "</section>";
      return h;
    }).join("");

    // image fallbacks: try imageFallback, then show the neutral placeholder marked as missing
    Array.prototype.forEach.call(document.querySelectorAll(".thumb img"), function (img) {
      img.addEventListener("error", function onErr() {
        var fb = img.getAttribute("data-fallback");
        if (fb && img.src !== fb) { img.removeAttribute("data-fallback"); img.src = fb; img.title = "Store image could not be loaded; showing the same model from another official listing"; return; }
        var d = document.createElement("div");
        d.className = "missing"; d.setAttribute("role", "img"); d.setAttribute("aria-label", "Image failed to load");
        d.innerHTML = PLACEHOLDER_SVG + "<span>Image unavailable</span>";
        img.replaceWith(d);
      });
    });

    // second-hand sub-category filter pills
    Array.prototype.forEach.call(document.querySelectorAll(".fpills"), function (box) {
      box.addEventListener("click", function (ev) {
        var b = ev.target.closest(".fpill");
        if (!b) return;
        var cat = b.getAttribute("data-cat");
        Array.prototype.forEach.call(box.querySelectorAll(".fpill"), function (x) { x.classList.toggle("on", x === b); });
        var grid = box.parentNode.querySelector(".sh-grid");
        Array.prototype.forEach.call(grid.querySelectorAll(".sh-card"), function (c) {
          c.hidden = !(cat === "all" || c.getAttribute("data-cat") === cat);
        });
      });
    });

    // highlight active tab while scrolling
    var tabs = Array.prototype.slice.call(nav.querySelectorAll(".tab"));
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) tabs.forEach(function (t) { t.classList.toggle("on", t.getAttribute("href") === "#" + en.target.id); });
        });
      }, { rootMargin: "-40% 0px -55% 0px" });
      secs.forEach(function (s) { var el = document.getElementById(s.id); if (el) io.observe(el); });
    }

    document.getElementById("foot").innerHTML = "Prices and stock were checked on the linked store and agency pages on the date shown. Prices change quickly, so confirm on the live page before buying. " +
      "Auction lots are sold as-is at in-person oral auctions; starting prices are not final prices. Product images belong to their stores; auction photos are from the official announcements. " +
      'Data: <a href="data/deals.json">data/deals.json</a> · <a href="https://github.com/piyaster11/deal-hunter">GitHub repo</a>.';
  }

  function renderHistory(data, idx) {
    var box = document.getElementById("history");
    var list = (idx && idx.snapshots) || [];
    box.hidden = false;
    document.getElementById("historyNote").textContent = list.length
      ? "Daily snapshots kept for the last " + ((data.history && data.history.keepDays) || 14) + " days. Open one to see that day's data."
      : "No history snapshots yet.";
    document.getElementById("historyList").innerHTML = list.slice().sort().reverse().map(function (d) {
      return '<a class="chip" href="data/history/' + esc(d) + '.json">' + esc(d) + (d === data.updatedDate ? " (today)" : "") + "</a>";
    }).join("");
  }

  getJSON("data/deals.json").then(function (data) {
    var today = data.updatedDate || (data.updatedAt || "").slice(0, 10);
    var y = shiftDate(today, -1);
    return getJSON("data/history/" + y + ".json").then(function (p) { return [data, indexSnapshot(p), y]; }, function () { return [data, null, y]; });
  }).then(function (r) {
    render(r[0], r[1], r[2]);
    return getJSON("data/history/index.json").then(function (idx) { renderHistory(r[0], idx); }, function () { renderHistory(r[0], { snapshots: [] }); });
  }).catch(function (e) {
    document.getElementById("main").innerHTML = '<p class="err">Could not load data/deals.json: ' + esc(e.message) + "</p>";
  });
})();
