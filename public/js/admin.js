/* ChinaMaal admin panel */
(function () {
  "use strict";

  var STATUS = {
    new: "New",
    confirmed: "Confirmed",
    shipped: "Shipped",
    delivered: "Delivered",
    cancelled: "Cancelled"
  };
  var PAY_STATUS = { unpaid: "Not paid", verifying: "Check payment", paid: "Paid", failed: "Payment failed" };
  var PAY_METHOD = { cod: "Cash on delivery", bkash: "bKash", nagad: "Nagad", card: "Card" };
  var TABS = [
    { key: "", label: "All" },
    { key: "new", label: "New" },
    { key: "verify", label: "Check payment" },
    { key: "confirmed", label: "Confirmed" },
    { key: "shipped", label: "Shipped" },
    { key: "delivered", label: "Delivered" },
    { key: "cancelled", label: "Cancelled" }
  ];
  var PAGE = 30;
  var LOGO =
    '<svg viewBox="0 0 40 46" aria-hidden="true">' +
      '<path d="M13 16V11a7 7 0 0 1 14 0v5" fill="none" stroke="#8cc63f" stroke-width="3.2" stroke-linecap="round"/>' +
      '<path d="M2 25v-4q0-6 6-6h24q6 0 6 6v4a6 6 0 0 1-12 0a6 6 0 0 1-12 0a6 6 0 0 1-12 0z" fill="#8cc63f"/>' +
      '<path d="M2 34h36v4q0 6-6 6H8q-6 0-6-6z" fill="#8cc63f"/>' +
    '</svg><span>ChinaMaal</span>';

  var state = { status: "", q: "", orders: [], total: 0, hasMore: false, current: null, stats: null, lastNew: null };
  var $ = function (id) { return document.getElementById(id); };

  // ---------- Small helpers ----------
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function money(n) { return "৳" + Math.round(n || 0).toLocaleString("en-US"); }
  function dateTime(iso) {
    return new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });
  }
  function ago(iso) {
    var s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
    if (s < 60) return "just now";
    if (s < 3600) return Math.floor(s / 60) + " min ago";
    if (s < 86400) return Math.floor(s / 3600) + " h ago";
    return dateTime(iso);
  }
  function chipStatus(s) { return '<span class="chip-s s-' + s + '">' + STATUS[s] + '</span>'; }
  function chipPay(o) {
    return '<span class="chip-s p-' + o.payStatus + '">' + PAY_METHOD[o.payMethod] + ' · ' + PAY_STATUS[o.payStatus] + '</span>';
  }

  var toastTimer;
  function toast(msg) {
    var el = $("toast");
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
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2200);
  }

  function api(path, opts) {
    opts = opts || {};
    var init = { method: opts.method || "GET", credentials: "same-origin", headers: {} };
    if (opts.body) {
      init.headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(opts.body);
    }
    return fetch(path, init).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (res.status === 401 && path !== "/api/admin/login") { showLogin(); throw new Error("login"); }
        if (!res.ok) throw new Error(data.error || "Something went wrong");
        return data;
      });
    });
  }

  // ---------- Login ----------
  function showLogin() {
    stopPolling();
    $("appView").hidden = true;
    $("loginView").hidden = false;
    $("password").value = "";
    setTimeout(function () { $("password").focus(); }, 50);
  }

  function showApp() {
    $("loginView").hidden = true;
    $("appView").hidden = false;
    renderTabs();
    refreshAll();
    startPolling();
  }

  $("loginForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var btn = $("loginBtn");
    btn.disabled = true;
    $("loginError").hidden = true;
    api("/api/admin/login", { method: "POST", body: { password: $("password").value } })
      .then(showApp)
      .catch(function (err) {
        $("loginError").textContent = err.message;
        $("loginError").hidden = false;
      })
      .then(function () { btn.disabled = false; });
  });

  $("logoutBtn").addEventListener("click", function () {
    api("/api/admin/logout", { method: "POST" }).catch(function () {}).then(showLogin);
  });

  // ---------- Stats ----------
  function loadStats() {
    return api("/api/admin/stats").then(function (s) {
      // Tell the admin when new orders arrive while the page is open
      if (state.lastNew !== null && s.newOrders > state.lastNew) {
        toast((s.newOrders - state.lastNew) + " new order" + (s.newOrders - state.lastNew > 1 ? "s" : "") + " arrived");
      }
      state.lastNew = s.newOrders;
      state.stats = s;
      $("stNew").textContent = s.newOrders;
      $("stVerify").textContent = s.toVerify;
      $("stShip").textContent = s.toShip;
      $("stTodaySales").textContent = money(s.todaySales);
      $("stToday").textContent = s.todayOrders + " order" + (s.todayOrders === 1 ? "" : "s") + " today";
      document.querySelector('[data-goto="new"]').classList.toggle("has-items", s.newOrders > 0);
      document.querySelector('[data-goto="verify"]').classList.toggle("has-items", s.toVerify > 0);
      document.title = (s.newOrders ? "(" + s.newOrders + ") " : "") + "Admin – ChinaMaal";
      renderTabs();
    });
  }

  document.querySelectorAll("[data-goto]").forEach(function (b) {
    b.addEventListener("click", function () { setStatus(b.getAttribute("data-goto")); });
  });

  // ---------- Tabs, search ----------
  function tabCount(key) {
    var s = state.stats;
    if (!s) return "";
    if (key === "") return Object.keys(s.byStatus).reduce(function (n, k) { return n + s.byStatus[k]; }, 0);
    if (key === "verify") return s.toVerify;
    return s.byStatus[key];
  }

  function renderTabs() {
    $("tabs").innerHTML = TABS.map(function (t) {
      var n = tabCount(t.key);
      return '<button class="tab' + (state.status === t.key ? " active" : "") + '" data-tab="' + t.key + '" role="tab">' +
        t.label + (n !== "" ? ' <span class="count">' + n + '</span>' : "") + '</button>';
    }).join("");
  }

  $("tabs").addEventListener("click", function (e) {
    var b = e.target.closest("[data-tab]");
    if (b) setStatus(b.getAttribute("data-tab"));
  });

  function setStatus(key) {
    state.status = key;
    renderTabs();
    loadOrders(false);
    updateExportLink();
  }

  var searchTimer;
  $("search").addEventListener("input", function (e) {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () {
      state.q = e.target.value.trim();
      loadOrders(false);
      updateExportLink();
    }, 300);
  });

  function updateExportLink() {
    var p = new URLSearchParams();
    if (state.status) p.set("status", state.status);
    if (state.q) p.set("q", state.q);
    $("exportBtn").href = "/api/admin/orders.csv" + (p.toString() ? "?" + p : "");
  }

  // ---------- Orders list ----------
  function loadOrders(append) {
    var p = new URLSearchParams({ limit: PAGE, offset: append ? state.orders.length : 0 });
    if (state.status) p.set("status", state.status);
    if (state.q) p.set("q", state.q);
    return api("/api/admin/orders?" + p).then(function (data) {
      state.orders = append ? state.orders.concat(data.orders) : data.orders;
      state.total = data.total;
      state.hasMore = data.hasMore;
      renderOrders();
    });
  }

  function renderOrders() {
    var host = $("orders");
    if (!state.orders.length) {
      host.innerHTML = '<div class="empty-state"><b>No orders here</b>' +
        (state.q ? "Nothing matches your search." : "New orders will show up here automatically.") + '</div>';
    } else {
      host.innerHTML = state.orders.map(function (o) {
        return '<button class="order-row' + (o.status === "new" ? " is-new" : "") + '" data-id="' + esc(o.id) + '">' +
          '<div class="o-head"><div class="o-id">' + esc(o.id) + '</div><div class="o-time">' + ago(o.createdAt) + '</div></div>' +
          '<div class="o-cust">' + esc(o.customer.name) + '<small>' + esc(o.customer.phone) + ' · ' + o.itemCount + ' item' + (o.itemCount === 1 ? "" : "s") + '</small></div>' +
          '<div class="o-chips">' + chipStatus(o.status) + chipPay(o) + '</div>' +
          '<div class="o-total">' + money(o.total) + '</div>' +
        '</button>';
      }).join("");
    }
    $("moreBtn").hidden = !state.hasMore;
    $("listInfo").textContent = state.orders.length ? "Showing " + state.orders.length + " of " + state.total : "";
  }

  $("orders").addEventListener("click", function (e) {
    var row = e.target.closest("[data-id]");
    if (row) openOrder(row.getAttribute("data-id"));
  });
  $("moreBtn").addEventListener("click", function () { loadOrders(true); });

  function refreshAll() {
    return Promise.all([loadStats(), loadOrders(false)]).catch(function (err) {
      if (err.message !== "login") toast(err.message);
    });
  }

  // Check for new orders every 30 seconds while the page is open
  var pollTimer;
  function startPolling() {
    stopPolling();
    pollTimer = setInterval(function () {
      if (document.hidden) return;
      loadStats().then(function () {
        // Refresh the list only if the admin is at the top of the first page
        if (state.orders.length <= PAGE) return loadOrders(false);
      }).catch(function () {});
    }, 30000);
  }
  function stopPolling() { clearInterval(pollTimer); }

  // ---------- Order detail ----------
  function openOrder(id) {
    api("/api/admin/orders/" + encodeURIComponent(id)).then(function (o) {
      state.current = o;
      renderDrawer();
      $("drawerBg").hidden = false;
      $("drawer").classList.add("open");
      $("drawer").setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
    }).catch(function (err) { if (err.message !== "login") toast(err.message); });
  }

  function closeDrawer() {
    $("drawer").classList.remove("open");
    $("drawer").setAttribute("aria-hidden", "true");
    $("drawerBg").hidden = true;
    document.body.style.overflow = "";
    state.current = null;
  }
  $("closeDrawer").addEventListener("click", closeDrawer);
  $("drawerBg").addEventListener("click", closeDrawer);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && state.current) closeDrawer(); });

  // Next step buttons for each status
  function statusActions(o) {
    var a = [];
    if (o.status === "new") {
      a.push('<button class="btn btn-primary" data-set-status="confirmed">Confirm order</button>');
    } else if (o.status === "confirmed") {
      a.push('<button class="btn btn-primary" data-set-status="shipped">Mark as shipped</button>');
    } else if (o.status === "shipped") {
      a.push('<button class="btn btn-primary" data-set-status="delivered">Mark as delivered</button>');
    } else if (o.status === "cancelled") {
      a.push('<button class="btn btn-outline" data-set-status="new">Reopen order</button>');
    }
    if (o.status !== "cancelled" && o.status !== "delivered") {
      a.push('<button class="btn btn-danger-outline" data-set-status="cancelled">Cancel order</button>');
    }
    return a.join("");
  }

  function payActions(o) {
    if (o.payMethod === "cod") return "";
    if (o.payStatus === "verifying" || o.payStatus === "unpaid") {
      return '<div class="d-actions" style="margin-top:12px">' +
        '<button class="btn btn-lime" data-set-pay="paid">Payment received</button>' +
        '<button class="btn btn-danger-outline" data-set-pay="failed">Not received</button></div>';
    }
    if (o.payStatus === "failed") {
      return '<div class="d-actions" style="margin-top:12px"><button class="btn btn-outline" data-set-pay="paid">Mark as paid</button></div>';
    }
    return "";
  }

  function renderDrawer() {
    var o = state.current;
    $("dTitle").textContent = "Order " + o.id;
    $("dDate").textContent = dateTime(o.createdAt);
    var tel = o.customer.phone;

    $("dBody").innerHTML =
      // Status + next step
      '<div class="d-card">' +
        '<div class="d-status"><h3 style="margin:0">Order status</h3>' + chipStatus(o.status) + '</div>' +
        (o.payMethod !== "cod" && o.payStatus === "verifying" && o.status === "new"
          ? '<div class="notice" style="margin:0 0 12px">Check that you received ' + money(o.total) + ' by ' + PAY_METHOD[o.payMethod] + ' (TrxID <b class="mono">' + esc(o.payTrx) + '</b>) before confirming.</div>'
          : "") +
        '<div class="d-actions">' + statusActions(o) + '</div>' +
      '</div>' +

      // Customer
      '<div class="d-card">' +
        '<h3>Customer</h3>' +
        '<div class="cust-name">' + esc(o.customer.name) + '</div>' +
        '<div class="cust-phone">' + esc(tel) + '</div>' +
        '<div class="cust-addr">' + esc(o.customer.address) + '</div>' +
        '<div class="mini-actions">' +
          '<a class="btn btn-primary" href="tel:' + esc(tel) + '">Call</a>' +
          '<button class="btn btn-outline" data-copy="' + esc(tel) + '">Copy phone</button>' +
          '<button class="btn btn-outline" data-copy="' + esc(o.customer.name + ", " + tel + ", " + o.customer.address) + '">Copy address</button>' +
        '</div>' +
      '</div>' +

      // Items
      '<div class="d-card">' +
        '<h3>Items</h3>' +
        '<ul class="d-items">' + o.items.map(function (i) {
          return '<li><span>' + esc(i.name) + ' × ' + i.qty + '</span><b>' + money(i.price * i.qty) + '</b></li>';
        }).join("") + '</ul>' +
        '<div class="sum-row"><span>Products</span><span>' + money(o.subtotal) + '</span></div>' +
        '<div class="sum-row"><span>Delivery</span><span>' + (o.shipping ? money(o.shipping) : "Free") + '</span></div>' +
        '<div class="sum-row total"><span>Total</span><span>' + money(o.total) + '</span></div>' +
      '</div>' +

      // Payment
      '<div class="d-card">' +
        '<div class="d-status"><h3 style="margin:0">Payment</h3><span class="chip-s p-' + o.payStatus + '">' + PAY_STATUS[o.payStatus] + '</span></div>' +
        '<div class="kv">' +
          '<div class="kv-row"><span>Method</span><span>' + PAY_METHOD[o.payMethod] + '</span></div>' +
          (o.payFrom ? '<div class="kv-row"><span>Paid from</span><span>' + esc(o.payFrom) + '</span></div>' : "") +
          (o.payTrx ? '<div class="kv-row"><span>TrxID</span><span class="mono">' + esc(o.payTrx) + '</span></div>' : "") +
          '<div class="kv-row"><span>Amount</span><span><b>' + money(o.total) + '</b></span></div>' +
        '</div>' +
        payActions(o) +
      '</div>' +

      // Note
      '<div class="d-card note-box">' +
        '<h3>Private note</h3>' +
        '<textarea id="noteInput" placeholder="e.g. Customer asked for evening delivery. Courier: Pathao #1234">' + esc(o.note) + '</textarea>' +
        '<button class="btn btn-outline" id="saveNote">Save note</button>' +
      '</div>' +

      // History
      '<div class="d-card">' +
        '<h3>History</h3>' +
        '<ul class="timeline">' + o.events.slice().reverse().map(function (ev) {
          return '<li><div>' + esc(ev.detail) + '<small>' + dateTime(ev.at) + '</small></div></li>';
        }).join("") + '</ul>' +
      '</div>';
  }

  function updateCurrent(body, doneMsg) {
    var o = state.current;
    var buttons = $("dBody").querySelectorAll("button");
    buttons.forEach(function (b) { b.disabled = true; });
    return api("/api/admin/orders/" + encodeURIComponent(o.id), { method: "PATCH", body: body })
      .then(function (updated) {
        state.current = updated;
        renderDrawer();
        toast(doneMsg);
        // Update the row in the list without reloading everything
        state.orders = state.orders.map(function (x) { return x.id === updated.id ? updated : x; });
        renderOrders();
        loadStats().catch(function () {});
      })
      .catch(function (err) {
        buttons.forEach(function (b) { b.disabled = false; });
        if (err.message !== "login") toast(err.message);
      });
  }

  $("dBody").addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    var st = b.getAttribute("data-set-status");
    var pay = b.getAttribute("data-set-pay");
    var copy = b.getAttribute("data-copy");

    if (st) {
      if (st === "cancelled" && !confirm("Cancel order " + state.current.id + "?")) return;
      updateCurrent({ status: st }, "Order " + STATUS[st].toLowerCase());
    } else if (pay) {
      updateCurrent({ payStatus: pay }, pay === "paid" ? "Payment marked as received" : "Payment marked as not received");
    } else if (copy) {
      navigator.clipboard.writeText(copy).then(function () { toast("Copied"); }, function () { toast("Could not copy"); });
    } else if (b.id === "saveNote") {
      updateCurrent({ note: $("noteInput").value }, "Note saved");
    }
  });

  // ---------- Start ----------
  $("loginLogo").innerHTML = LOGO;
  $("adminLogo").innerHTML = LOGO;

  // GitHub Pages test version has no server, so there are no orders to manage
  if (/\.github\.io$/i.test(location.hostname) || localStorage.getItem("chinamaal_force_demo") === "1") {
    $("loginView").hidden = false;
    $("loginForm").innerHTML =
      '<div class="logo login-logo">' + LOGO + '</div>' +
      '<h1>Admin not available here</h1>' +
      '<p>This is the test version of the shop on GitHub. Orders are not saved on a server, ' +
      'so there is nothing to manage. The admin panel works when the shop runs on its server.</p>' +
      '<a class="btn btn-primary btn-block" href="index.html">Back to the shop</a>';
    return;
  }

  api("/api/admin/me").then(showApp).catch(function () { /* 401 shows the login */ });
})();
