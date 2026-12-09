/* ChinaMaal – shared helpers: cart, header, footer, formatting */
(function () {
  var CART_KEY = "chinamaal_cart";

  // ---------- Always show the newest version ----------
  // When published to GitHub Pages, "dev" is replaced with the version id. If the phone still has an
  // older page saved, reload once so the customer sees the latest products and prices.
  window.BUILD = "dev";
  if (window.BUILD !== "dev" && window.fetch) {
    fetch("version.txt?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { return r.ok ? r.text() : ""; })
      .then(function (v) {
        v = (v || "").trim();
        if (v && v !== window.BUILD && sessionStorage.getItem("cm_reloaded_for") !== v) {
          sessionStorage.setItem("cm_reloaded_for", v);
          location.reload();
        }
      })
      .catch(function () {});
  }

  // ---------- Test mode ----------
  // On GitHub Pages there is no order server, so orders are kept on the device only.
  window.DEMO_MODE = /\.github\.io$/i.test(location.hostname) ||
    localStorage.getItem("chinamaal_force_demo") === "1"; // switch for testing test mode locally
  var DEMO_ORDERS_KEY = "chinamaal_demo_orders";

  function readDemoOrders() {
    try { return JSON.parse(localStorage.getItem(DEMO_ORDERS_KEY) || "[]"); } catch (e) { return []; }
  }

  // Same shape as the server's order, worked out in the browser
  window.demoCreateOrder = function (payload) {
    var items = payload.items.map(function (it) {
      var p = findProduct(it.id);
      return { id: p.id, name: p.name, price: p.price, qty: it.qty };
    });
    var subtotal = items.reduce(function (s, i) { return s + i.price * i.qty; }, 0);
    var shipping = shippingFor(subtotal);
    var now = new Date();
    var method = payload.payment.method;
    var order = {
      id: "CM" + String(now.getFullYear()).slice(2) + String(now.getMonth() + 1).padStart(2, "0") +
          String(now.getDate()).padStart(2, "0") + "-" + Math.floor(1000 + Math.random() * 9000),
      token: "demo",
      createdAt: now.toISOString(),
      status: "new",
      payStatus: method === "bkash" || method === "nagad" ? "verifying" : "unpaid",
      payMethod: method,
      payTrx: payload.payment.trxId || null,
      items: items,
      subtotal: subtotal,
      shipping: shipping,
      total: subtotal + shipping,
      customer: payload.customer,
      demo: true
    };
    var all = readDemoOrders();
    all.unshift(order);
    localStorage.setItem(DEMO_ORDERS_KEY, JSON.stringify(all.slice(0, 20)));
    return order;
  };

  window.demoFindOrder = function (id) {
    return readDemoOrders().find(function (o) { return o.id === id; }) || null;
  };

  function showDemoBanner() {
    if (!DEMO_MODE || document.getElementById("demoBanner")) return;
    var b = document.createElement("div");
    b.id = "demoBanner";
    b.className = "demo-banner";
    b.textContent = "Test version: orders placed here are not sent to the shop.";
    document.body.insertBefore(b, document.body.firstChild);
  }

  // ---------- Helpers ----------
  window.money = function (n) {
    return SITE.currency + Math.round(n).toLocaleString("en-US");
  };

  window.escapeHtml = function (s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  };

  window.findProduct = function (id) {
    for (var i = 0; i < PRODUCTS.length; i++) {
      if (PRODUCTS[i].id === id) return PRODUCTS[i];
    }
    return null;
  };

  window.discountPercent = function (p) {
    if (!p.oldPrice || p.oldPrice <= p.price) return 0;
    return Math.round((1 - p.price / p.oldPrice) * 100);
  };

  // ---------- Cart (stored in the browser) ----------
  window.getCart = function () {
    try {
      var raw = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
      return raw.filter(function (l) {
        return l && findProduct(l.id) && l.qty > 0;
      });
    } catch (e) {
      return [];
    }
  };

  function saveCart(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    updateCartBadge();
  }
  window.saveCart = saveCart;

  window.addToCart = function (id, qty) {
    qty = qty || 1;
    var cart = getCart();
    var line = cart.find(function (l) { return l.id === id; });
    if (line) {
      line.qty = Math.min(line.qty + qty, 20);
    } else {
      cart.push({ id: id, qty: qty });
    }
    saveCart(cart);
  };

  window.setQty = function (id, qty) {
    var cart = getCart();
    var line = cart.find(function (l) { return l.id === id; });
    if (!line) return;
    if (qty < 1) {
      cart = cart.filter(function (l) { return l.id !== id; });
    } else {
      line.qty = Math.min(qty, 20);
    }
    saveCart(cart);
  };

  window.removeFromCart = function (id) {
    saveCart(getCart().filter(function (l) { return l.id !== id; }));
  };

  window.clearCart = function () {
    saveCart([]);
  };

  window.cartCount = function () {
    return getCart().reduce(function (sum, l) { return sum + l.qty; }, 0);
  };

  window.cartLines = function () {
    return getCart().map(function (l) {
      var p = findProduct(l.id);
      return { product: p, qty: l.qty, lineTotal: p.price * l.qty };
    });
  };

  window.cartSubtotal = function () {
    return cartLines().reduce(function (sum, l) { return sum + l.lineTotal; }, 0);
  };

  window.shippingFor = function (subtotal) {
    if (subtotal <= 0) return 0;
    return subtotal >= SITE.freeShippingOver ? 0 : SITE.shippingFee;
  };

  window.updateCartBadge = function () {
    var count = cartCount();
    document.querySelectorAll("[data-cart-count]").forEach(function (el) {
      el.textContent = count;
      el.hidden = count === 0;
    });
  };

  // ---------- Toast ----------
  var toastTimer;
  window.showToast = function (msg) {
    var el = document.getElementById("toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "toast";
      el.className = "toast";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 1800);
  };

  // ---------- Product UI pieces ----------
  // Soft tint + line icon per category, used until real photos are added
  function icon(paths) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + '</svg>';
  }
  var CATEGORY_ART = {
    "Electronics": {
      bg: "#e4eefc", fg: "#3d6fb6",
      svg: icon('<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><path d="M4 15h3v6H5.5A1.5 1.5 0 0 1 4 19.5z"/><path d="M20 15h-3v6h1.5a1.5 1.5 0 0 0 1.5-1.5z"/>')
    },
    "Fashion": {
      bg: "#fde4e8", fg: "#c0506a",
      svg: icon('<path d="M8.5 3 3 6.5l2.2 4 2.8-1.3V21h8V9.2l2.8 1.3 2.2-4L15.5 3a3.5 3.5 0 0 1-7 0z"/>')
    },
    "Home & Kitchen": {
      bg: "#fff0d6", fg: "#b8730c",
      svg: icon('<path d="M3 11h18"/><path d="M5 11v6.5A3.5 3.5 0 0 0 8.5 21h7a3.5 3.5 0 0 0 3.5-3.5V11"/><path d="M9 7.5V5.5M12 7.5V4M15 7.5V5.5"/>')
    },
    "Accessories": {
      bg: "#e9f5d8", fg: "#4f8a14",
      svg: icon('<circle cx="12" cy="12" r="5"/><path d="M9.2 7.8 10 3h4l.8 4.8M9.2 16.2 10 21h4l.8-4.8"/><path d="M12 10v2l1.3 1.3"/>')
    },
    "Toys": {
      bg: "#e3f6f4", fg: "#1f8f86",
      svg: icon('<path d="M3 12c2.5-4 6-5.5 9.5-5.5S18 9 21 12c-3 3-5.5 5.5-8.5 5.5S5.5 16 3 12z"/><path d="M21 12l-2.5-3M21 12l-2.5 3"/><circle cx="8" cy="11" r=".9" fill="currentColor"/>')
    }
  };
  var DEFAULT_ART = { bg: "#eef7e0", fg: "#03302a", svg: icon('<path d="M5 8h14l-1.2 12H6.2z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>') };
  window.categoryArt = function (cat) { return CATEGORY_ART[cat] || DEFAULT_ART; };

  // Soft two-tone background per category, behind photos and illustrations
  var CATEGORY_TINT = {
    "Electronics": ["#eef4ff", "#d9e6fb"],
    "Fashion": ["#fff0f2", "#fbd9df"],
    "Home & Kitchen": ["#fff7e8", "#fde6bf"],
    "Accessories": ["#f3faea", "#dff0c8"],
    "Toys": ["#eefaf8", "#cfeee9"]
  };
  function tint(cat) {
    var t = CATEGORY_TINT[cat] || ["#f3faea", "#dff0c8"];
    return "background:radial-gradient(circle at 50% 38%, #ffffff 0%, " + t[0] + " 38%, " + t[1] + " 100%)";
  }

  var artId = 0;
  window.productImage = function (p) {
    if (p.image) {
      return '<div class="ph" style="' + tint(p.category) + '"><img src="' + escapeHtml(p.image) + '" alt="' + escapeHtml(p.name) + '" loading="lazy"></div>';
    }
    var draw = window.PRODUCT_ART && p.art && PRODUCT_ART[p.art];
    if (draw) {
      return '<div class="ph" style="' + tint(p.category) + '">' + draw("a" + (artId++)) + '</div>';
    }
    var art = categoryArt(p.category);
    return '<div class="ph" style="background:' + art.bg + ';color:' + art.fg + '">' + art.svg + '</div>';
  };

  var PLUS_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  var CHECK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  window.productCard = function (p, i) {
    var off = discountPercent(p);
    var sub = (p.badges && p.badges[0]) ? p.badges[0] : p.category;
    var delay = typeof i === "number" ? (i % 4) * 70 : 0;
    return (
      '<div class="card reveal" style="--d:' + delay + 'ms">' +
        '<a class="card-img" href="product.html?id=' + p.id + '">' +
          productImage(p) +
          (off ? '<span class="off-badge">' + off + '% off</span>' : '') +
        '</a>' +
        '<div class="card-body">' +
          '<a href="product.html?id=' + p.id + '"><h3 class="card-title">' + escapeHtml(p.name) + '</h3></a>' +
          '<div class="card-sub">' + escapeHtml(sub) + '</div>' +
          '<div class="card-foot">' +
            '<div>' +
              '<span class="price">' + money(p.price) + '</span>' +
              (p.oldPrice ? '<span class="old-price">' + money(p.oldPrice) + '</span>' : '') +
            '</div>' +
            '<button class="add-btn" data-add="' + p.id + '" aria-label="Add ' + escapeHtml(p.name) + ' to cart">' + PLUS_SVG + '</button>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  };

  // ---------- Header & footer ----------
  var LOGO_SVG =
    '<svg viewBox="0 0 40 46" aria-hidden="true">' +
      '<path d="M13 16V11a7 7 0 0 1 14 0v5" fill="none" stroke="#8cc63f" stroke-width="3.2" stroke-linecap="round"/>' +
      '<path d="M2 25v-4q0-6 6-6h24q6 0 6 6v4a6 6 0 0 1-12 0a6 6 0 0 1-12 0a6 6 0 0 1-12 0z" fill="#8cc63f"/>' +
      '<path d="M2 34h36v4q0 6-6 6H8q-6 0-6-6z" fill="#8cc63f"/>' +
    '</svg>';

  var CART_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2"/>' +
      '<circle cx="10" cy="20.5" r="1.3"/><circle cx="18" cy="20.5" r="1.3"/>' +
    '</svg>';

  var SEARCH_SVG =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">' +
      '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>' +
    '</svg>';

  // Fills <header id="header">. Pass { search: fn } on the home page to enable search.
  window.renderHeader = function (opts) {
    opts = opts || {};
    var host = document.getElementById("header");
    if (!host) return;
    host.innerHTML =
      '<div class="container header-row' + (opts.search ? ' has-search' : '') + '">' +
        '<button class="menu-btn" id="menuBtn" aria-label="Open menu" aria-expanded="false">' + MENU_SVG + '</button>' +
        '<a href="index.html" class="logo" aria-label="ChinaMaal home">' + LOGO_SVG +
          '<span>ChinaMaal</span></a>' +
        (opts.search
          ? '<label class="search">' +
              '<span class="search-ic">' + SEARCH_SVG + '</span>' +
              '<input id="searchInput" type="search" placeholder="Search earbuds, watches, bags, kitchen…" autocomplete="off" aria-label="Search products">' +
            '</label>'
          : '') +
        '<a href="cart.html" class="cart-link" id="cartLink" aria-label="Cart">' + CART_SVG +
          '<span class="cart-label">Cart</span>' +
          '<span class="cart-count" data-cart-count hidden>0</span></a>' +
      '</div>';

    if (opts.search) {
      document.getElementById("searchInput").addEventListener("input", function (e) {
        opts.search(e.target.value);
      });
    }
    buildMenu();
    document.getElementById("menuBtn").addEventListener("click", openMenu);
    updateCartBadge();
  };

  // ---------- Slide-out menu ----------
  var MENU_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h10M4 17h16"/></svg>';
  var CLOSE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  function buildMenu() {
    if (document.getElementById("sideMenu")) return;
    var cats = CATEGORIES.filter(function (c) { return c !== "All"; });
    var wrap = document.createElement("div");
    wrap.innerHTML =
      '<div class="menu-bg" id="menuBg" hidden></div>' +
      '<nav class="side-menu" id="sideMenu" aria-label="Menu" aria-hidden="true">' +
        '<div class="side-head">' +
          '<a href="index.html" class="logo">' + LOGO_SVG + '<span>ChinaMaal</span></a>' +
          '<button class="icon-close" id="menuClose" aria-label="Close menu">' + CLOSE_SVG + '</button>' +
        '</div>' +
        '<p class="side-label">Shop by category</p>' +
        '<ul class="side-cats">' + cats.map(function (c) {
          var art = categoryArt(c);
          return '<li><a href="index.html?cat=' + encodeURIComponent(c) + '#shop">' +
            '<span class="side-ic" style="background:' + art.bg + ';color:' + art.fg + '">' + art.svg + '</span>' +
            escapeHtml(c) + '</a></li>';
        }).join("") + '</ul>' +
        '<p class="side-label">Help</p>' +
        '<ul class="side-links">' +
          '<li><a href="track.html">Track your order</a></li>' +
          '<li><a href="cart.html">Your cart</a></li>' +
        '</ul>' +
        '<a class="btn btn-primary btn-block side-call" href="tel:' + SITE.phone.replace(/[^0-9+]/g, "") + '">Call ' + escapeHtml(SITE.phone) + '</a>' +
        '<p class="side-note">' + escapeHtml(SITE.supportHours) + '</p>' +
      '</nav>';
    while (wrap.firstChild) document.body.appendChild(wrap.firstChild);
    document.getElementById("menuBg").addEventListener("click", closeMenu);
    document.getElementById("menuClose").addEventListener("click", closeMenu);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeMenu(); });
  }
  function openMenu() {
    document.getElementById("menuBg").hidden = false;
    var m = document.getElementById("sideMenu");
    m.classList.add("open");
    m.setAttribute("aria-hidden", "false");
    document.getElementById("menuBtn").setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
  }
  function closeMenu() {
    var m = document.getElementById("sideMenu");
    if (!m || !m.classList.contains("open")) return;
    m.classList.remove("open");
    m.setAttribute("aria-hidden", "true");
    document.getElementById("menuBg").hidden = true;
    document.getElementById("menuBtn").setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
  }

  // ---------- Animations ----------
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Fade elements with class "reveal" in as they scroll into view
  var revealObserver = ("IntersectionObserver" in window) && !reduceMotion
    ? new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { en.target.classList.add("in"); revealObserver.unobserve(en.target); }
        });
      }, { rootMargin: "0px 0px -6% 0px", threshold: 0.08 })
    : null;
  if (revealObserver) document.documentElement.classList.add("ready");
  function watchReveals(root) {
    (root.querySelectorAll ? root.querySelectorAll(".reveal:not(.in)") : []).forEach(function (el) {
      if (revealObserver) revealObserver.observe(el); else el.classList.add("in");
    });
  }
  new MutationObserver(function (muts) {
    muts.forEach(function (m) {
      m.addedNodes.forEach(function (n) {
        if (n.nodeType !== 1) return;
        if (n.classList.contains("reveal")) watchReveals(n.parentNode); else watchReveals(n);
      });
    });
  }).observe(document.documentElement, { childList: true, subtree: true });

  // A small dot flies from the button to the cart, then the cart bumps
  function flyToCart(fromEl) {
    var cart = document.getElementById("cartLink");
    if (!cart) return;
    var bump = function () {
      cart.classList.remove("bump");
      void cart.offsetWidth;
      cart.classList.add("bump");
    };
    if (reduceMotion || !fromEl) return bump();
    var a = fromEl.getBoundingClientRect();
    var b = cart.getBoundingClientRect();
    var dot = document.createElement("div");
    dot.className = "fly-dot";
    dot.style.left = (a.left + a.width / 2 - 9) + "px";
    dot.style.top = (a.top + a.height / 2 - 9) + "px";
    document.body.appendChild(dot);
    requestAnimationFrame(function () {
      dot.style.transform = "translate(" + (b.left + b.width / 2 - a.left - a.width / 2) + "px," +
        (b.top + b.height / 2 - a.top - a.height / 2) + "px) scale(.4)";
      dot.style.opacity = ".6";
    });
    setTimeout(function () { dot.remove(); bump(); }, 650);
  }
  window.flyToCart = flyToCart;

  window.renderFooter = function () {
    var host = document.getElementById("footer");
    if (!host) return;
    var cats = CATEGORIES.filter(function (c) { return c !== "All"; });
    host.innerHTML =
      '<div class="container footer-grid">' +
        '<div class="footer-brand">' +
          '<a href="index.html" class="logo logo-light">' + LOGO_SVG + '<span>' + SITE.name + '</span></a>' +
          '<p>Quality products from China at the lowest price, delivered to your door.</p>' +
        '</div>' +
        '<div>' +
          '<h4>Shop</h4>' +
          '<ul>' + cats.map(function (c) {
            return '<li><a href="index.html?cat=' + encodeURIComponent(c) + '#shop">' + escapeHtml(c) + '</a></li>';
          }).join("") + '</ul>' +
        '</div>' +
        '<div>' +
          '<h4>Help</h4>' +
          '<ul>' +
            '<li>Help line: <a href="tel:' + SITE.phone.replace(/[^0-9+]/g, "") + '">' + SITE.phone + '</a></li>' +
            '<li>' + SITE.supportHours + '</li>' +
            '<li><a href="track.html">Track your order</a></li>' +
            '<li><a href="cart.html">Your cart</a></li>' +
          '</ul>' +
        '</div>' +
        '<div>' +
          '<h4>We accept</h4>' +
          '<div class="pays">' +
            '<span>bKash</span><span>Nagad</span><span>Visa / Debit card</span><span>Cash on delivery</span>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="container footer-bottom">© ' + new Date().getFullYear() + ' ' + SITE.name + '</div>';
  };

  // Global clicks: "Add to cart" buttons on any page
  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-add]");
    if (!btn) return;
    e.preventDefault();
    addToCart(btn.getAttribute("data-add"), 1);
    var p = findProduct(btn.getAttribute("data-add"));
    showToast("Added to cart: " + p.name);
    flyToCart(btn);
    if (btn.classList.contains("add-btn")) {
      btn.classList.add("added");
      btn.innerHTML = CHECK_SVG;
      setTimeout(function () {
        btn.classList.remove("added");
        btn.innerHTML = PLUS_SVG;
      }, 1200);
    }
  });

  document.addEventListener("DOMContentLoaded", function () {
    showDemoBanner();
    renderFooter();
    updateCartBadge();
    watchReveals(document);
  });
})();
