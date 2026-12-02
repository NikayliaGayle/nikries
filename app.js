/* Tried by Nik — renders data/products.json.
   Live site: only products with "status": "published" show.
   Add ?preview to the URL to see drafts and what each one still needs. */
(function () {
  "use strict";

  var params = new URLSearchParams(location.search);
  var PREVIEW = window.TBN_PREVIEW === true || params.has("preview");
  var state = { cat: "all", q: "" };
  var DATA = null;

  var ICONS = {
    ig: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>',
    tt: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.6 5.8A4.3 4.3 0 0 1 15.5 3h-3.1v12.4a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V9.7a5.7 5.7 0 1 0 4.9 5.7V9.1a7.4 7.4 0 0 0 4.3 1.4V7.4a4.3 4.3 0 0 1-3.2-1.6z"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"/></svg>',
    out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>'
  };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function safeUrl(u) {
    if (!u) return null;
    try {
      var url = new URL(u, location.href);
      return /^https?:$/.test(url.protocol) ? url.href : null;
    } catch (e) { return null; }
  }
  function isSearchLink(u) {
    return /\/search\b|[?&](keyword|search|k|q)=/i.test(u || "");
  }
  function collections() { return DATA.collections || []; }
  function isCollection(id) { return collections().some(function (c) { return c.id === id; }); }
  function inFilter(p, id) {
    if (id === "all") return true;
    if (isCollection(id)) return (p.collections || []).indexOf(id) !== -1;
    return p.category === id;
  }
  function catLabel(id) {
    var c = DATA.categories.concat(collections()).find(function (x) { return x.id === id; });
    return c ? c.label : id;
  }
  function initials(p) {
    var src = p.brand || p.name || "?";
    return src.replace(/[^A-Za-zÀ-ÿ ]/g, "").split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join("").toUpperCase();
  }

  /* What still blocks a draft from going live. Manual notes come from "needs" in the JSON. */
  function openItems(p) {
    var list = [];
    (p.links || []).forEach(function (l) {
      if (isSearchLink(l.url)) list.push("Swap the " + l.retailer + " search link for the exact product page");
    });
    if (!(p.images || []).some(function (i) { return i.src; })) list.push("Add a photo");
    return list.concat(p.needs || []);
  }

  function visibleProducts() {
    return DATA.products
      .map(function (p, i) { p._order = i; return p; })
      .filter(function (p) { return p.status === "published" || PREVIEW; })
      .sort(function (a, b) { return a._order - b._order; }); /* same order as products.json */
  }

  function matches(p, q) {
    if (!q) return true;
    var hay = [p.name, p.brand, p.description, p.variation, p.content, catLabel(p.category)]
      .concat(p.tags || [])
      .concat((p.details || []).map(function (d) { return d.value; }))
      .join(" ").toLowerCase();
    return q.toLowerCase().split(/\s+/).filter(Boolean).every(function (w) { return hay.indexOf(w) !== -1; });
  }

  /* ---------- rendering ---------- */

  function placeholder(p, label) {
    return '<div class="ph" role="img" aria-label="' + esc((label ? label + " " : "") + "photo coming soon") + '">' +
      '<span class="ph-mark">' + esc(label ? label[0] : initials(p)) + '</span>' +
      '<span class="ph-note">' + esc(label || "Photo coming soon") + '</span></div>';
  }
  function imageHTML(p, img) {
    var src = img && img.src ? (/^data:image\//.test(img.src) ? img.src : safeUrl(img.src)) : null;
    if (src) return '<img src="' + esc(src) + '" alt="' + esc(img.alt || p.name) + '" loading="lazy"' + (img.fit === "contain" ? ' class="fit-contain"' : '') + '>';
    return placeholder(p, img && img.label);
  }

  function linkLabel(l) {
    return l.label || "Find it on " + l.retailer;
  }

  function disclosureText(d) {
    if (!d) return "";
    if (d === "gifted") return "Gifted to me. All thoughts are my own.";
    if (d === "paid-partnership") return "Paid partnership. All thoughts are my own.";
    return d;
  }

  function card(p, inSheet, noId) {
    var imgs = p.images || [];
    var badges = "";
    if (PREVIEW && p.status !== "published") badges += '<span class="badge draft">Draft</span>';
    if (p.staple) badges += '<span class="badge staple">Nik’s Staple</span>';
    if (p.disclosure === "gifted") badges += '<span class="badge">Gifted</span>';
    if (p.disclosure === "paid-partnership") badges += '<span class="badge">Paid partnership</span>';

    var thumbs = "";
    if (imgs.length > 1) {
      thumbs = '<div class="thumbs" role="group" aria-label="Photos">' + imgs.map(function (img, i) {
        return '<button type="button" class="thumb" data-thumb="' + i + '" aria-pressed="' + (i === 0) + '">' +
          '<span class="thumb-img">' + imageHTML(p, img) + '</span>' +
          (img.label ? '<span class="thumb-label">' + esc(img.label) + '</span>' : '') + '</button>';
      }).join("") + '</div>';
    }

    var meta = [catLabel(p.category), p.brand].filter(Boolean).join(" · ");
    var details = (p.details || []).length
      ? '<dl class="details">' + p.details.map(function (d) { return '<dt>' + esc(d.label) + '</dt><dd>' + esc(d.value) + '</dd>'; }).join("") + '</dl>'
      : "";

    var pills = (p.links || []).map(function (l) {
      var u = safeUrl(l.url);
      if (!u) return "";
      return '<a class="pill" href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(l.label || l.retailer) + ICONS.out + '</a>';
    }).join("");
    var wa = String(p.whatsapp || "").replace(/[^\d]/g, "");
    if (wa) pills = '<a class="pill pill-primary" href="https://wa.me/' + wa + '" target="_blank" rel="noopener">' + ICONS.chat + 'Message them on WhatsApp</a>' + pills;
    var shop = pills ? '<div class="shop"><span class="shop-label">' + esc(p.shopLabel || "Find it on") + '</span><div class="pills">' + pills + '</div></div>' : "";
    var hasReview = !!safeUrl(p.reviewUrl);
    var play = hasReview ? '<button type="button" class="play" data-review="' + esc(p.id) + '" aria-label="Watch my review of ' + esc(p.name) + '">' + ICONS.play + '<span>My review</span></button>' : "";

    var minor = [];
    if (hasReview) minor.push('<button type="button" class="textlink" data-review="' + esc(p.id) + '">Watch my review</button>');
    if (safeUrl(p.instagram)) minor.push('<a href="' + esc(safeUrl(p.instagram)) + '" target="_blank" rel="noopener">My Instagram post</a>');
    if (safeUrl(p.tiktok)) minor.push('<a href="' + esc(safeUrl(p.tiktok)) + '" target="_blank" rel="noopener">My TikTok</a>');

    var needs = "";
    if (PREVIEW && p.status !== "published") {
      var items = openItems(p);
      if (items.length) {
        needs = '<details class="needs"><summary>' + items.length + ' thing' + (items.length === 1 ? "" : "s") + ' before this can go live</summary><ul>' +
          items.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join("") + '</ul></details>';
      }
    }

    return '<article class="card' + (p.status !== "published" ? " is-draft" : "") + (inSheet ? " in-sheet" : "") + '"' + (inSheet || noId ? "" : ' id="p-' + esc(p.id) + '"') + ' data-id="' + esc(p.id) + '">' +
      '<div class="media"><div class="media-main"' + (inSheet ? "" : ' data-more="' + esc(p.id) + '"') + '>' + imageHTML(p, imgs[0]) + '</div>' +
      (badges ? '<div class="badges">' + badges + '</div>' : '') + play + '</div>' +
      thumbs +
      '<div class="card-body">' +
        '<p class="meta">' + esc(meta) + '</p>' +
        '<h3>' + esc(p.name) + '</h3>' +
        (p.variation ? '<span class="variation">' + esc(p.variation) + '</span>' : '') +
        (p.description ? '<p class="desc">' + esc(p.description) + '</p>' : '') +
        (p.content ? '<p class="featured-in"><b>On my socials:</b> ' + esc(p.content) + '</p>' : '') +
        details +
        (p.disclosure ? '<p class="disclosure">' + esc(disclosureText(p.disclosure)) + '</p>' : '') +
        needs +
        shop +
        (minor.length ? '<div class="minor">' + minor.join("") + '</div>' : '') +
        (inSheet ? '<button type="button" class="textlink share" data-share="' + esc(p.id) + '">Share this</button>' : '<button type="button" class="more" data-more="' + esc(p.id) + '">Details</button>') +
      '</div></article>';
  }

  function mini(p) {
    var img = (p.images || []).find(function (i) { return i.src; }) || null;
    return '<button type="button" class="mini" data-jump="' + esc(p.id) + '">' +
      '<span class="mini-img">' + imageHTML(p, img) + '</span>' +
      '<span class="mini-text"><span class="mini-brand">' + esc(p.brand || catLabel(p.category)) + '</span>' +
      '<span class="mini-name">' + esc(p.name) + '</span></span></button>';
  }

  function renderHeader() {
    var s = DATA.site;
    document.getElementById("tagline").textContent = s.tagline;
    document.getElementById("intro").textContent = s.description;
    document.getElementById("footline").textContent = s.footer;
    var soc = [];
    if (safeUrl(s.instagram)) soc.push('<a href="' + esc(safeUrl(s.instagram)) + '" target="_blank" rel="noopener">' + ICONS.ig + 'Instagram</a>');
    if (safeUrl(s.tiktok)) soc.push('<a href="' + esc(safeUrl(s.tiktok)) + '" target="_blank" rel="noopener">' + ICONS.tt + 'TikTok</a>');
    document.getElementById("socials").innerHTML = soc.join("");
  }

  function renderChips(products) {
    var used = {};
    products.forEach(function (p) { used[p.category] = true; });
    var cats = [{ id: "all", label: "All" }].concat(DATA.categories.filter(function (c) { return used[c.id]; }));
    if (!cats.some(function (c) { return c.id === state.cat; })) state.cat = "all";
    document.getElementById("chips").innerHTML = cats.map(function (c) {
      return '<button type="button" class="chip' + (c.col ? ' chip-col' : '') + '" data-cat="' + esc(c.id) + '" aria-pressed="' + (c.id === state.cat) + '">' + esc(c.label) + '</button>';
    }).join("");
  }

  /* Collapsible collection sections (e.g. a haul). Collapsed until tapped. */
  function renderCollections(all) {
    var box = document.getElementById("collections");
    var show = state.cat === "all" && !state.q;
    collections().forEach(function (c) {
      var items = all.filter(function (p) { return (p.collections || []).indexOf(c.id) !== -1; });
      var ord = c.order || [];
      var rank = function (p) { var i = ord.indexOf(p.id); return i === -1 ? ord.length + p._order : i; };
      items.sort(function (a, b) { return rank(a) - rank(b); });
      var sec = document.getElementById("col-" + c.id);
      if (!sec) {
        sec = document.createElement("details");
        sec.className = "collection";
        sec.id = "col-" + c.id;
        sec.innerHTML = '<summary><span class="col-text"><span class="col-title">' + esc(c.label) + '</span>' +
          '<span class="col-meta"></span></span><span class="col-chev" aria-hidden="true"></span></summary>' +
          (c.blurb ? '<p class="col-blurb">' + esc(c.blurb) + '</p>' : '') + '<div class="grid col-grid"></div>';
        box.appendChild(sec);
      }
      sec.hidden = !show || !items.length;
      sec.querySelector(".col-meta").textContent = items.length + (items.length === 1 ? " thing" : " things") + " · tap to see";
      sec.querySelector(".col-grid").innerHTML = items.map(function (p) { return card(p, false, true); }).join("");
    });
  }

  function render() {
    var all = visibleProducts();
    renderChips(all);

    var banner = document.getElementById("preview-banner");
    if (PREVIEW) {
      var drafts = all.filter(function (p) { return p.status !== "published"; }).length;
      banner.innerHTML = '<strong>Draft preview.</strong> You’re seeing ' + drafts + ' draft' + (drafts === 1 ? "" : "s") +
        ' that visitors can’t see yet. Each one lists what it still needs. Change "status" to "published" in products.json when it’s ready.';
      banner.hidden = false;
    } else banner.hidden = true;

    renderCollections(all);

    var staples = all.filter(function (p) { return p.staple; });
    var shelf = document.getElementById("staples");
    var showShelf = state.cat === "all" && !state.q && staples.length > 0;
    shelf.hidden = !showShelf;
    if (showShelf) document.getElementById("staples-list").innerHTML = staples.map(mini).join("");

    var list = all.filter(function (p) {
      return inFilter(p, state.cat) && matches(p, state.q);
    });
    var title = state.q ? "Results for “" + state.q + "”" : state.cat === "all" ? "Everything I’ve tried" : catLabel(state.cat);
    document.getElementById("list-title").textContent = title;
    document.getElementById("list-count").textContent = list.length + (list.length === 1 ? " thing" : " things");

    var grid = document.getElementById("grid");
    if (list.length) {
      grid.innerHTML = list.map(function (p) { return card(p); }).join("");
    } else if (!all.length) {
      grid.innerHTML = '<div class="empty" style="grid-column:1/-1"><p class="big">New finds are on the way.</p><p>Check back soon, or follow along on my socials in the meantime.</p></div>';
    } else {
      grid.innerHTML = '<div class="empty" style="grid-column:1/-1"><p class="big">Nothing matches that yet.</p><p>Try another word, or pick a different category.</p></div>';
    }
  }

  /* ---------- review pop-up ---------- */

  function embedFor(u) {
    var m = u.match(/instagram\.com\/(?:[\w.]+\/)?(p|reel|reels|tv)\/([\w-]+)/i);
    if (m) return { src: "https://www.instagram.com/" + (m[1].toLowerCase() === "reels" ? "reel" : m[1].toLowerCase()) + "/" + m[2] + "/embed/", where: "Instagram" };
    m = u.match(/tiktok\.com\/@[\w.]+\/video\/(\d+)/i);
    if (m) return { src: "https://www.tiktok.com/embed/v2/" + m[1], where: "TikTok" };
    return null;
  }

  function openReview(p) {
    var u = safeUrl(p.reviewUrl);
    if (!u) return;
    var e = embedFor(u);
    var dlg = document.getElementById("review");
    if (!e || typeof dlg.showModal !== "function") { window.open(u, "_blank", "noopener"); return; }
    document.getElementById("review-title").textContent = p.name;
    document.getElementById("review-body").innerHTML = window.TBN_NO_EMBED
      ? '<p style="padding:1.5rem 0.9rem;margin:0">On the live site the video plays right here. The preview can’t load Instagram or TikTok, so use the link below.</p>'
      : '<iframe class="review-frame" src="' + esc(e.src) + '" title="' + esc(p.name) + ' review" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe>';
    document.getElementById("review-link").innerHTML = 'Not loading? <a href="' + esc(u) + '" target="_blank" rel="noopener">Watch it on ' + e.where + '</a>';
    dlg.showModal();
  }
  var COMPACT = window.matchMedia("(max-width: 619px)");
  function openDetail(p) {
    var dlg = document.getElementById("detail");
    if (!p || typeof dlg.showModal !== "function") return;
    document.getElementById("detail-body").innerHTML = card(p, true);
    if (!dlg.open) dlg.showModal();
    try { history.replaceState(null, "", location.pathname + location.search + "#" + slugOf(p)); } catch (err) {}
    dlg.scrollTop = 0;
  }
  function closeDetail() {
    var dlg = document.getElementById("detail");
    if (dlg.open) dlg.close();
  }
  function slugOf(p) { return p.link || p.id; }
  function productFromHash() {
    var h = decodeURIComponent(location.hash.replace(/^#/, "")).toLowerCase();
    if (!h) return null;
    return visibleProducts().find(function (p) { return slugOf(p) === h || p.id === h; }) || null;
  }
  function shareProduct(p, btn) {
    var url = location.origin + location.pathname + "#" + slugOf(p);
    if (navigator.share) { navigator.share({ title: p.name + " | Tried by Nik", url: url }).catch(function () {}); return; }
    var done = function () { btn.textContent = "Link copied"; setTimeout(function () { btn.textContent = "Share this"; }, 1800); };
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () { window.prompt("Copy this link:", url); });
    else window.prompt("Copy this link:", url);
  }
  function closeReview() {
    var dlg = document.getElementById("review");
    if (dlg.open) dlg.close();
    document.getElementById("review-body").innerHTML = "";
  }

  /* ---------- events ---------- */

  function bind() {
    document.getElementById("q").addEventListener("input", function (e) { state.q = e.target.value.trim(); render(); });
    document.getElementById("chips").addEventListener("click", function (e) {
      var b = e.target.closest("[data-cat]");
      if (!b) return;
      state.cat = b.getAttribute("data-cat");
      try { history.replaceState(null, "", state.cat === "all" ? location.pathname + location.search : "#" + state.cat); } catch (err) {}
      render();
    });
    document.addEventListener("click", function (e) {
      var t = e.target.closest("[data-thumb]");
      if (t) {
        var c = t.closest(".card");
        var p = DATA.products.find(function (x) { return x.id === c.getAttribute("data-id"); });
        var i = +t.getAttribute("data-thumb");
        c.querySelector(".media-main").innerHTML = imageHTML(p, p.images[i]);
        c.querySelectorAll("[data-thumb]").forEach(function (b) { b.setAttribute("aria-pressed", String(b === t)); });
        return;
      }
      var r = e.target.closest("[data-review]");
      var m = e.target.closest("[data-more]");
      if (m && (m.classList.contains("more") || COMPACT.matches)) { openDetail(DATA.products.find(function (x) { return x.id === m.getAttribute("data-more"); })); return; }
      if (r) { closeDetail(); openReview(DATA.products.find(function (x) { return x.id === r.getAttribute("data-review"); })); return; }
      var j = e.target.closest("[data-jump]");
      if (j) {
        var el = document.getElementById("p-" + j.getAttribute("data-jump"));
        if (el) {
          el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
          el.classList.add("flash");
          setTimeout(function () { el.classList.remove("flash"); }, 1400);
        }
      }
      if (e.target.closest(".review-close")) closeReview();
      if (e.target.closest(".detail-close")) closeDetail();
      var sh = e.target.closest("[data-share]");
      if (sh) shareProduct(DATA.products.find(function (x) { return x.id === sh.getAttribute("data-share"); }), sh);
    });
    var det = document.getElementById("detail");
    det.addEventListener("click", function (e) { if (e.target === det) closeDetail(); });
    det.addEventListener("close", function () {
      if (productFromHash()) { try { history.replaceState(null, "", location.pathname + location.search + (state.cat === "all" ? "" : "#" + state.cat)); } catch (err) {} }
    });
    var dlg = document.getElementById("review");
    dlg.addEventListener("click", function (e) { if (e.target === dlg) closeReview(); });
    dlg.addEventListener("close", function () { document.getElementById("review-body").innerHTML = ""; });
    window.addEventListener("hashchange", function () { readHash(); render(); openFromHash(); });
  }

  function openFromHash() {
    var h = location.hash.replace(/^#/, "");
    if (h && isCollection(h)) {
      var sec = document.getElementById("col-" + h);
      if (sec && !sec.hidden) { sec.open = true; sec.scrollIntoView({ block: "start" }); }
      return;
    }
    var p = productFromHash();
    if (!p) return;
    var el = document.getElementById("p-" + p.id);
    if (el) el.scrollIntoView({ block: "center" });
    openDetail(p);
  }
  function readHash() {
    var h = location.hash.replace(/^#/, "");
    state.cat = h && DATA.categories.some(function (c) { return c.id === h; }) ? h : "all";
  }

  function load() {
    if (window.TBN_DATA) return Promise.resolve(window.TBN_DATA);
    return fetch("data/products.json", { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    });
  }

  load().then(function (data) {
    DATA = data;
    renderHeader();
    readHash();
    bind();
    render();
    openFromHash();
  }).catch(function (err) {
    document.getElementById("grid").innerHTML = '<div class="empty" style="grid-column:1/-1"><p class="big">The product list didn’t load.</p><p>Refresh the page to try again.</p></div>';
    console.error("Could not load products.json", err);
  });
})();
