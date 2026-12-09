/*
  ChinaMaal server
  - Serves the shop from /public
  - Saves orders in a SQLite database (data/chinamaal.db)
  - Admin API for the admin panel (/admin)

  Needs Node.js 22.13+ (uses the built-in SQLite). No npm packages needed.
  Start:  node server.js
  Settings (environment variables):
    PORT            port to listen on (default 3000)
    ADMIN_PASSWORD  admin panel password (required when NODE_ENV=production)
    NODE_ENV        set to "production" on the live server
    TRUST_PROXY     set to 1 when running behind a proxy / hosting platform (for real client IPs + https cookies)
    DATA_DIR        where the database is stored (default ./data)
*/
"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");
const { DatabaseSync } = require("node:sqlite");

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, "public");
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, "data"));
const PRODUCTION = process.env.NODE_ENV === "production";
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || (PRODUCTION ? "0.0.0.0" : "127.0.0.1");
const TRUST_PROXY = process.env.TRUST_PROXY === "1";
const SHOP_UTC_OFFSET_MIN = Number(process.env.SHOP_UTC_OFFSET_MIN || 360); // Bangladesh = UTC+6
const SESSION_DAYS = 7;

const STATUSES = ["new", "confirmed", "shipped", "delivered", "cancelled"];
const PAY_STATUSES = ["unpaid", "verifying", "paid", "failed"];
const PAY_METHODS = ["cod", "bkash", "nagad", "card"];

fs.mkdirSync(DATA_DIR, { recursive: true });

// ---------------------------------------------------------------------------
// Admin password
// ---------------------------------------------------------------------------
function loadAdminPassword() {
  if (process.env.ADMIN_PASSWORD) {
    if (PRODUCTION && process.env.ADMIN_PASSWORD.length < 10) {
      console.error("ADMIN_PASSWORD is too short. Use at least 10 characters.");
      process.exit(1);
    }
    return { value: process.env.ADMIN_PASSWORD, note: "from ADMIN_PASSWORD" };
  }
  if (PRODUCTION) {
    console.error("ADMIN_PASSWORD must be set when NODE_ENV=production.");
    process.exit(1);
  }
  const file = path.join(DATA_DIR, "admin-password.txt");
  if (fs.existsSync(file)) return { value: fs.readFileSync(file, "utf8").trim(), note: "saved in data/admin-password.txt" };
  const pw = crypto.randomBytes(9).toString("base64url");
  fs.writeFileSync(file, pw + "\n", { mode: 0o600 });
  return { value: pw, note: "new password created and saved in data/admin-password.txt" };
}
const ADMIN_PW = loadAdminPassword();
const ADMIN_PW_HASH = sha256(ADMIN_PW.value);

// ---------------------------------------------------------------------------
// Database
// ---------------------------------------------------------------------------
const db = new DatabaseSync(path.join(DATA_DIR, "chinamaal.db"));
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS orders (
    id             TEXT PRIMARY KEY,
    token          TEXT NOT NULL,
    created_at     TEXT NOT NULL,
    updated_at     TEXT NOT NULL,
    customer_name  TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    address        TEXT NOT NULL,
    items_json     TEXT NOT NULL,
    item_count     INTEGER NOT NULL,
    subtotal       INTEGER NOT NULL,
    shipping       INTEGER NOT NULL,
    total          INTEGER NOT NULL,
    pay_method     TEXT NOT NULL,
    pay_from       TEXT,
    pay_trx        TEXT,
    pay_status     TEXT NOT NULL,
    status         TEXT NOT NULL,
    admin_note     TEXT NOT NULL DEFAULT ''
  );
  CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
  CREATE INDEX IF NOT EXISTS idx_orders_status  ON orders(status);
  CREATE INDEX IF NOT EXISTS idx_orders_phone   ON orders(customer_phone);
  CREATE INDEX IF NOT EXISTS idx_orders_trx     ON orders(pay_trx);

  CREATE TABLE IF NOT EXISTS order_events (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id  TEXT NOT NULL REFERENCES orders(id),
    at        TEXT NOT NULL,
    type      TEXT NOT NULL,
    detail    TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_events_order ON order_events(order_id);

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    expires_at INTEGER NOT NULL
  );
`);

const q = {
  insertOrder: db.prepare(`INSERT INTO orders
    (id, token, created_at, updated_at, customer_name, customer_phone, address, items_json, item_count,
     subtotal, shipping, total, pay_method, pay_from, pay_trx, pay_status, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`),
  orderById: db.prepare("SELECT * FROM orders WHERE id = ?"),
  orderExists: db.prepare("SELECT 1 FROM orders WHERE id = ?"),
  trxUsed: db.prepare("SELECT id FROM orders WHERE pay_method = ? AND UPPER(pay_trx) = ? AND status != 'cancelled' LIMIT 1"),
  addEvent: db.prepare("INSERT INTO order_events (order_id, at, type, detail) VALUES (?, ?, ?, ?)"),
  events: db.prepare("SELECT at, type, detail FROM order_events WHERE order_id = ? ORDER BY id"),
  insertSession: db.prepare("INSERT INTO sessions (token_hash, expires_at) VALUES (?, ?)"),
  getSession: db.prepare("SELECT expires_at FROM sessions WHERE token_hash = ?"),
  deleteSession: db.prepare("DELETE FROM sessions WHERE token_hash = ?"),
  purgeSessions: db.prepare("DELETE FROM sessions WHERE expires_at < ?")
};

// ---------------------------------------------------------------------------
// Product catalogue: read from public/js/products.js so prices live in one place
// ---------------------------------------------------------------------------
let catalog = { mtime: -1, products: new Map(), site: {} };
function getCatalog() {
  const file = path.join(PUBLIC_DIR, "js", "products.js");
  const st = fs.statSync(file);
  if (st.mtimeMs !== catalog.mtime) {
    const sandbox = { window: {} };
    vm.runInNewContext(fs.readFileSync(file, "utf8"), sandbox, { timeout: 1000 });
    const w = sandbox.window;
    catalog = {
      mtime: st.mtimeMs,
      products: new Map((w.PRODUCTS || []).map(function (p) { return [p.id, p]; })),
      site: w.SITE || {}
    };
  }
  return catalog;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function sha256(s) { return crypto.createHash("sha256").update(String(s)).digest(); }
function nowIso() { return new Date().toISOString(); }

function normalizePhone(v) {
  v = String(v || "").replace(/[\s-]/g, "");
  if (v.startsWith("+88")) v = v.slice(3);
  else if (v.startsWith("88") && v.length === 13) v = v.slice(2);
  return v;
}
const validPhone = (v) => /^01[3-9]\d{8}$/.test(normalizePhone(v));
const validTrx = (v) => /^[A-Za-z0-9]{6,20}$/.test(String(v || "").trim());
const cleanText = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

function clientIp(req) {
  if (TRUST_PROXY && req.headers["x-forwarded-for"]) return String(req.headers["x-forwarded-for"]).split(",")[0].trim();
  return req.socket.remoteAddress || "";
}
function isHttps(req) {
  return req.socket.encrypted || (TRUST_PROXY && req.headers["x-forwarded-proto"] === "https");
}

function rateLimiter(max, windowMs) {
  const hits = new Map();
  return function (key) {
    const now = Date.now();
    let h = hits.get(key);
    if (!h || now - h.start > windowMs) { h = { start: now, count: 0 }; hits.set(key, h); }
    h.count++;
    if (hits.size > 5000) hits.clear();
    return h.count <= max;
  };
}
const orderLimit = rateLimiter(10, 10 * 60 * 1000);    // 10 orders / 10 min / IP
const loginLimit = rateLimiter(8, 15 * 60 * 1000);     // 8 login tries / 15 min / IP
const trackLimit = rateLimiter(30, 10 * 60 * 1000);    // 30 tracking lookups / 10 min / IP

// Site-wide cap on wrong admin passwords (IP addresses can be faked behind proxies)
const failedLogins = (function () {
  const MAX = 30;
  const WINDOW = 10 * 60 * 1000;
  let times = [];
  function prune() { const cut = Date.now() - WINDOW; times = times.filter(function (t) { return t > cut; }); }
  return {
    add: function () { times.push(Date.now()); prune(); },
    blocked: function () { prune(); return times.length >= MAX; }
  };
})();

function newOrderId() {
  // CM + YYMMDD (shop time) + 4 digits, e.g. CM261209-4821
  const d = new Date(Date.now() + SHOP_UTC_OFFSET_MIN * 60000);
  const day = String(d.getUTCFullYear()).slice(2) + String(d.getUTCMonth() + 1).padStart(2, "0") + String(d.getUTCDate()).padStart(2, "0");
  for (let i = 0; i < 20; i++) {
    const id = "CM" + day + "-" + crypto.randomInt(1000, 10000);
    if (!q.orderExists.get(id)) return id;
  }
  return "CM" + day + "-" + crypto.randomInt(10000, 100000);
}

function startOfShopDayIso() {
  const shopNow = new Date(Date.now() + SHOP_UTC_OFFSET_MIN * 60000);
  shopNow.setUTCHours(0, 0, 0, 0);
  return new Date(shopNow.getTime() - SHOP_UTC_OFFSET_MIN * 60000).toISOString();
}

function addEvent(orderId, type, detail) {
  q.addEvent.run(orderId, nowIso(), type, detail);
}

// ---------------------------------------------------------------------------
// HTTP helpers
// ---------------------------------------------------------------------------
const BASE_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "X-Frame-Options": "SAMEORIGIN"
};

function sendJson(res, status, obj, extra) {
  const body = JSON.stringify(obj);
  res.writeHead(status, Object.assign({}, BASE_HEADERS, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Length": Buffer.byteLength(body)
  }, extra || {}));
  res.end(body);
}

class HttpError extends Error {
  constructor(status, message, fields) { super(message); this.status = status; this.fields = fields; }
}

function readJson(req, limit) {
  limit = limit || 20000;
  return new Promise(function (resolve, reject) {
    const type = String(req.headers["content-type"] || "");
    if (!type.startsWith("application/json")) return reject(new HttpError(415, "Send JSON"));
    let size = 0;
    const chunks = [];
    req.on("data", function (c) {
      size += c.length;
      if (size > limit) { reject(new HttpError(413, "Request too large")); req.destroy(); return; }
      chunks.push(c);
    });
    req.on("end", function () {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}")); }
      catch (e) { reject(new HttpError(400, "Invalid JSON")); }
    });
    req.on("error", reject);
  });
}

function parseCookies(req) {
  const out = {};
  String(req.headers.cookie || "").split(";").forEach(function (part) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}

// Block cross-site form posts: a request that says where it came from must come from this site
function checkSameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return;
  try {
    if (new URL(origin).host !== req.headers.host) throw new Error();
  } catch (e) {
    throw new HttpError(403, "Cross-site request blocked");
  }
}

// ---------------------------------------------------------------------------
// Admin sessions
// ---------------------------------------------------------------------------
const COOKIE = "cm_admin";

function isAdmin(req) {
  const token = parseCookies(req)[COOKIE];
  if (!token) return false;
  const row = q.getSession.get(sha256(token).toString("hex"));
  return !!row && row.expires_at > Date.now();
}

function sessionCookie(req, token, maxAge) {
  return COOKIE + "=" + token + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" + maxAge + (isHttps(req) ? "; Secure" : "");
}

// ---------------------------------------------------------------------------
// Order shapes
// ---------------------------------------------------------------------------
function rowItems(row) { try { return JSON.parse(row.items_json); } catch (e) { return []; } }

// What a customer can see with the private link from checkout
function customerView(row) {
  return {
    id: row.id,
    createdAt: row.created_at,
    status: row.status,
    payStatus: row.pay_status,
    payMethod: row.pay_method,
    payTrx: row.pay_trx,
    items: rowItems(row),
    subtotal: row.subtotal,
    shipping: row.shipping,
    total: row.total,
    customer: { name: row.customer_name, phone: row.customer_phone, address: row.address }
  };
}

// What anyone with order ID + phone can see (no address, first name only)
function trackingView(row) {
  return {
    id: row.id,
    createdAt: row.created_at,
    status: row.status,
    payStatus: row.pay_status,
    payMethod: row.pay_method,
    items: rowItems(row),
    total: row.total,
    firstName: row.customer_name.split(" ")[0],
    history: q.events.all(row.id)
      .filter(function (e) { return e.type === "created" || e.type === "status"; })
      .map(function (e) { return { at: e.at, detail: e.detail }; })
  };
}

function adminView(row) {
  return {
    id: row.id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    status: row.status,
    payStatus: row.pay_status,
    payMethod: row.pay_method,
    payFrom: row.pay_from,
    payTrx: row.pay_trx,
    items: rowItems(row),
    itemCount: row.item_count,
    subtotal: row.subtotal,
    shipping: row.shipping,
    total: row.total,
    customer: { name: row.customer_name, phone: row.customer_phone, address: row.address },
    note: row.admin_note
  };
}

// ---------------------------------------------------------------------------
// API: customers
// ---------------------------------------------------------------------------
async function createOrder(req, res) {
  checkSameOrigin(req);
  if (!orderLimit(clientIp(req))) throw new HttpError(429, "Too many orders from this connection. Please wait a few minutes.");
  const body = await readJson(req);
  const { products, site } = getCatalog();
  const fields = {};

  const c = body.customer || {};
  const name = cleanText(c.name, 80);
  const phone = normalizePhone(c.phone);
  const address = cleanText(c.address, 300);
  if (name.length < 2) fields.name = "Please enter your name.";
  if (!validPhone(phone)) fields.phone = "Enter a valid 11-digit mobile number.";
  if (address.length < 8) fields.address = "Please enter your full address.";

  // Prices always come from the catalogue, never from the browser
  const rawItems = Array.isArray(body.items) ? body.items.slice(0, 50) : [];
  const merged = new Map();
  rawItems.forEach(function (it) {
    const p = products.get(String(it && it.id));
    const qty = Math.floor(Number(it && it.qty));
    if (!p || !(qty >= 1)) return;
    merged.set(p.id, Math.min((merged.get(p.id) || 0) + qty, 20));
  });
  const items = Array.from(merged, function ([id, qty]) {
    const p = products.get(id);
    return { id: id, name: p.name, price: p.price, qty: qty };
  });
  if (!items.length) throw new HttpError(400, "Your cart is empty or has items that are no longer available.");

  const pay = body.payment || {};
  const method = String(pay.method || "");
  if (!PAY_METHODS.includes(method)) fields.payment = "Choose a payment method.";
  let payFrom = null;
  let payTrx = null;
  if (method === "bkash" || method === "nagad") {
    payFrom = normalizePhone(pay.from);
    payTrx = String(pay.trxId || "").trim().toUpperCase();
    if (!validPhone(payFrom)) fields[method + "From"] = "Enter the number you paid from.";
    if (!validTrx(payTrx)) fields[method + "Trx"] = "Enter the Transaction ID from the SMS.";
    else if (q.trxUsed.get(method, payTrx)) fields[method + "Trx"] = "This Transaction ID was already used for another order.";
  }
  if (method === "card" && site.payment && site.payment.cardEnabled === false) fields.payment = "Card payment is not available right now.";

  if (Object.keys(fields).length) throw new HttpError(400, "Please check the highlighted fields.", fields);

  const subtotal = items.reduce(function (s, i) { return s + i.price * i.qty; }, 0);
  const shipping = subtotal >= (site.freeShippingOver || Infinity) ? 0 : (site.shippingFee || 0);
  const total = subtotal + shipping;
  const payStatus = method === "bkash" || method === "nagad" ? "verifying" : "unpaid";
  const id = newOrderId();
  const token = crypto.randomBytes(16).toString("hex");
  const at = nowIso();

  q.insertOrder.run(id, token, at, at, name, phone, address, JSON.stringify(items),
    items.reduce(function (s, i) { return s + i.qty; }, 0),
    subtotal, shipping, total, method, payFrom, payTrx, payStatus, "new");
  addEvent(id, "created", "Order placed");

  console.log("[order] " + id + "  " + total + " BDT  " + method + "  " + items.length + " item(s)");
  sendJson(res, 201, { id: id, token: token, total: total });
}

function getCustomerOrder(req, res, id, url) {
  const row = q.orderById.get(id);
  const token = url.searchParams.get("token") || "";
  if (!row || token.length !== row.token.length ||
      !crypto.timingSafeEqual(Buffer.from(token), Buffer.from(row.token))) {
    throw new HttpError(404, "Order not found");
  }
  sendJson(res, 200, customerView(row));
}

function trackOrder(req, res, url) {
  if (!trackLimit(clientIp(req))) throw new HttpError(429, "Too many tries. Please wait a few minutes.");
  const id = cleanText(url.searchParams.get("id"), 30).toUpperCase();
  const phone = normalizePhone(url.searchParams.get("phone"));
  const row = id && q.orderById.get(id);
  if (!row || row.customer_phone !== phone) throw new HttpError(404, "No order found with this order ID and mobile number.");
  sendJson(res, 200, trackingView(row));
}

// ---------------------------------------------------------------------------
// API: admin
// ---------------------------------------------------------------------------
async function adminLogin(req, res) {
  checkSameOrigin(req);
  if (!loginLimit(clientIp(req))) throw new HttpError(429, "Too many login attempts. Try again in 15 minutes.");
  if (failedLogins.blocked()) throw new HttpError(429, "Too many wrong passwords. Login is paused for a few minutes.");
  const body = await readJson(req, 2000);
  const ok = crypto.timingSafeEqual(sha256(body.password || ""), ADMIN_PW_HASH);
  if (!ok) {
    failedLogins.add();
    throw new HttpError(401, "Wrong password");
  }
  q.purgeSessions.run(Date.now());
  const token = crypto.randomBytes(32).toString("hex");
  q.insertSession.run(sha256(token).toString("hex"), Date.now() + SESSION_DAYS * 86400000);
  sendJson(res, 200, { ok: true }, { "Set-Cookie": sessionCookie(req, token, SESSION_DAYS * 86400) });
}

function adminLogout(req, res) {
  checkSameOrigin(req);
  const token = parseCookies(req)[COOKIE];
  if (token) q.deleteSession.run(sha256(token).toString("hex"));
  sendJson(res, 200, { ok: true }, { "Set-Cookie": sessionCookie(req, "", 0) });
}

function buildOrderFilter(url) {
  const where = [];
  const args = [];
  const status = url.searchParams.get("status") || "";
  if (STATUSES.includes(status)) { where.push("status = ?"); args.push(status); }
  else if (status === "verify") { where.push("pay_status = 'verifying' AND status != 'cancelled'"); }
  const search = cleanText(url.searchParams.get("q"), 60);
  if (search) {
    const like = "%" + search.replace(/[\\%_]/g, "\\$&") + "%";
    where.push("(id LIKE ? ESCAPE '\\' OR customer_phone LIKE ? ESCAPE '\\' OR customer_name LIKE ? ESCAPE '\\' OR pay_trx LIKE ? ESCAPE '\\')");
    args.push(like, like, like, like);
  }
  return { sql: where.length ? " WHERE " + where.join(" AND ") : "", args: args };
}

function adminListOrders(req, res, url) {
  const f = buildOrderFilter(url);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit")) || 30, 1), 100);
  const offset = Math.max(Number(url.searchParams.get("offset")) || 0, 0);
  const rows = db.prepare("SELECT * FROM orders" + f.sql + " ORDER BY created_at DESC LIMIT ? OFFSET ?").all(...f.args, limit, offset);
  const count = db.prepare("SELECT COUNT(*) AS n FROM orders" + f.sql).get(...f.args).n;
  sendJson(res, 200, { orders: rows.map(adminView), total: count, hasMore: offset + rows.length < count });
}

function adminStats(req, res) {
  const one = function (sql, ...args) { return db.prepare(sql).get(...args); };
  const today = startOfShopDayIso();
  const todayRow = one("SELECT COUNT(*) AS n, COALESCE(SUM(total),0) AS s FROM orders WHERE created_at >= ? AND status != 'cancelled'", today);
  sendJson(res, 200, {
    newOrders: one("SELECT COUNT(*) AS n FROM orders WHERE status = 'new'").n,
    toVerify: one("SELECT COUNT(*) AS n FROM orders WHERE pay_status = 'verifying' AND status != 'cancelled'").n,
    toShip: one("SELECT COUNT(*) AS n FROM orders WHERE status = 'confirmed'").n,
    todayOrders: todayRow.n,
    todaySales: todayRow.s,
    deliveredSales: one("SELECT COALESCE(SUM(total),0) AS s FROM orders WHERE status = 'delivered'").s,
    byStatus: Object.fromEntries(STATUSES.map(function (s) {
      return [s, one("SELECT COUNT(*) AS n FROM orders WHERE status = ?", s).n];
    }))
  });
}

function adminGetOrder(req, res, id) {
  const row = q.orderById.get(id);
  if (!row) throw new HttpError(404, "Order not found");
  sendJson(res, 200, Object.assign(adminView(row), { events: q.events.all(id) }));
}

const STATUS_LABEL = { new: "New", confirmed: "Confirmed", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled" };
const PAY_LABEL = { unpaid: "Not paid", verifying: "Waiting for check", paid: "Paid", failed: "Payment failed" };

async function adminUpdateOrder(req, res, id) {
  checkSameOrigin(req);
  const body = await readJson(req, 5000);
  const row = q.orderById.get(id);
  if (!row) throw new HttpError(404, "Order not found");

  const sets = [];
  const args = [];
  const events = [];

  if (body.status !== undefined && body.status !== row.status) {
    if (!STATUSES.includes(body.status)) throw new HttpError(400, "Unknown status");
    sets.push("status = ?"); args.push(body.status);
    events.push(["status", STATUS_LABEL[body.status]]);
    // Cash on delivery: delivered means the cash was collected
    if (body.status === "delivered" && row.pay_method === "cod" && row.pay_status !== "paid" && body.payStatus === undefined) {
      sets.push("pay_status = ?"); args.push("paid");
      events.push(["payment", "Cash collected on delivery"]);
    }
  }
  if (body.payStatus !== undefined && body.payStatus !== row.pay_status) {
    if (!PAY_STATUSES.includes(body.payStatus)) throw new HttpError(400, "Unknown payment status");
    sets.push("pay_status = ?"); args.push(body.payStatus);
    events.push(["payment", PAY_LABEL[body.payStatus]]);
  }
  if (body.note !== undefined) {
    const note = String(body.note).slice(0, 1000);
    if (note !== row.admin_note) {
      sets.push("admin_note = ?"); args.push(note);
      events.push(["note", "Note updated"]);
    }
  }

  if (sets.length) {
    sets.push("updated_at = ?"); args.push(nowIso());
    db.prepare("UPDATE orders SET " + sets.join(", ") + " WHERE id = ?").run(...args, id);
    events.forEach(function (e) { addEvent(id, e[0], e[1]); });
  }
  adminGetOrder(req, res, id);
}

function csvCell(v) {
  let s = String(v == null ? "" : v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stop spreadsheet formulas
  return '"' + s.replace(/"/g, '""') + '"';
}

function adminExportCsv(req, res, url) {
  const f = buildOrderFilter(url);
  const rows = db.prepare("SELECT * FROM orders" + f.sql + " ORDER BY created_at DESC LIMIT 5000").all(...f.args);
  const header = ["Order ID", "Date", "Name", "Phone", "Address", "Items", "Subtotal", "Delivery", "Total", "Payment", "Payment status", "Paid from", "TrxID", "Status", "Note"];
  const lines = [header.map(csvCell).join(",")];
  rows.forEach(function (r) {
    const items = rowItems(r).map(function (i) { return i.name + " x" + i.qty; }).join("; ");
    lines.push([r.id, r.created_at, r.customer_name, r.customer_phone, r.address, items, r.subtotal, r.shipping, r.total,
      r.pay_method, r.pay_status, r.pay_from, r.pay_trx, r.status, r.admin_note].map(csvCell).join(","));
  });
  const body = "﻿" + lines.join("\r\n");
  res.writeHead(200, Object.assign({}, BASE_HEADERS, {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": 'attachment; filename="chinamaal-orders-' + new Date().toISOString().slice(0, 10) + '.csv"',
    "Cache-Control": "no-store"
  }));
  res.end(body);
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------
async function handleApi(req, res, url) {
  const p = url.pathname;
  const m = req.method;
  let match;

  if (p === "/api/orders" && m === "POST") return createOrder(req, res);
  if ((match = p.match(/^\/api\/orders\/([A-Za-z0-9-]{4,30})$/)) && m === "GET") return getCustomerOrder(req, res, match[1], url);
  if (p === "/api/track" && m === "GET") return trackOrder(req, res, url);

  if (p === "/api/admin/login" && m === "POST") return adminLogin(req, res);
  if (p === "/api/admin/logout" && m === "POST") return adminLogout(req, res);

  if (p.startsWith("/api/admin/")) {
    if (!isAdmin(req)) throw new HttpError(401, "Please log in");
    if (p === "/api/admin/me" && m === "GET") return sendJson(res, 200, { ok: true });
    if (p === "/api/admin/stats" && m === "GET") return adminStats(req, res);
    if (p === "/api/admin/orders" && m === "GET") return adminListOrders(req, res, url);
    if (p === "/api/admin/orders.csv" && m === "GET") return adminExportCsv(req, res, url);
    if ((match = p.match(/^\/api\/admin\/orders\/([A-Za-z0-9-]{4,30})$/))) {
      if (m === "GET") return adminGetOrder(req, res, match[1]);
      if (m === "PATCH") return adminUpdateOrder(req, res, match[1]);
    }
  }
  throw new HttpError(404, "Not found");
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp",
  ".avif": "image/avif", ".gif": "image/gif", ".svg": "image/svg+xml", ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8", ".woff2": "font/woff2"
};

function serveStatic(req, res, url) {
  if (req.method !== "GET" && req.method !== "HEAD") return sendJson(res, 405, { error: "Method not allowed" });
  let rel;
  try { rel = decodeURIComponent(url.pathname); } catch (e) { return sendJson(res, 400, { error: "Bad path" }); }
  if (rel.endsWith("/")) rel += "index.html";
  let file = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!file.startsWith(PUBLIC_DIR + path.sep)) return notFound(res);
  // Clean URLs: /admin -> admin.html, /track -> track.html
  if (!path.extname(file) && fs.existsSync(file + ".html")) file += ".html";

  fs.stat(file, function (err, st) {
    const type = MIME[path.extname(file).toLowerCase()];
    if (err || !st.isFile() || !type) return notFound(res);
    // Pages, styles and scripts: always re-check, so price and design changes show at once.
    // Images: cache for a day.
    const isCode = /^(text\/|application\/json)/.test(type);
    res.writeHead(200, Object.assign({}, BASE_HEADERS, {
      "Content-Type": type,
      "Content-Length": st.size,
      "Cache-Control": isCode ? "no-cache" : "public, max-age=86400"
    }, path.basename(file) === "admin.html" ? { "X-Frame-Options": "DENY", "X-Robots-Tag": "noindex" } : {}));
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

function notFound(res) {
  const body = '<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>Page not found – ChinaMaal</title><link rel="stylesheet" href="/css/style.css">' +
    '<div class="container"><div class="success"><h1>Page not found</h1><p>This page does not exist.</p>' +
    '<a class="btn btn-primary btn-block" href="/">Go to the shop</a></div></div>';
  res.writeHead(404, Object.assign({}, BASE_HEADERS, { "Content-Type": "text/html; charset=utf-8" }));
  res.end(body);
}

const server = http.createServer(async function (req, res) {
  let url;
  try { url = new URL(req.url, "http://localhost"); } catch (e) { return sendJson(res, 400, { error: "Bad request" }); }
  if (!url.pathname.startsWith("/api/")) return serveStatic(req, res, url);
  try {
    await handleApi(req, res, url);
  } catch (err) {
    if (err instanceof HttpError) {
      return sendJson(res, err.status, { error: err.message, fields: err.fields });
    }
    console.error(err);
    if (!res.headersSent) sendJson(res, 500, { error: "Something went wrong. Please try again." });
  }
});

server.listen(PORT, HOST, function () {
  getCatalog();
  console.log("ChinaMaal is running:");
  console.log("  Shop:   http://localhost:" + PORT);
  console.log("  Admin:  http://localhost:" + PORT + "/admin");
  console.log("  Admin password: " + ADMIN_PW.note);
  if (!PRODUCTION && /created/.test(ADMIN_PW.note)) console.log("  -> " + ADMIN_PW.value);
});
