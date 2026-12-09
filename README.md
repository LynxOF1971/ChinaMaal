# ChinaMaal online shop

Mobile-first shop: browse → add to cart / Buy now → one-page checkout → done.
No sign-up needed. Payment: Cash on delivery, bKash, Nagad, Debit/Visa card.
Orders are saved on the server and managed in the admin panel.

## Run it on your computer

Needs **Node.js 22.13 or newer** (no other installs: the database is built into Node).

```bash
cd ~/Desktop/ChinaMaal && npm start
```

- Shop: http://localhost:3000
- Admin panel: http://localhost:3000/admin
- Customer order tracking: http://localhost:3000/track

The first time it starts, the server creates an admin password and saves it in
`data/admin-password.txt`. To choose your own, start it like this:

```bash
ADMIN_PASSWORD='your-strong-password' npm start
```

## Folders

| Path | What it is |
|---|---|
| `server.js` | The server: shop pages, orders API, admin API |
| `public/` | Everything customers and admins see (HTML, CSS, JS, images) |
| `public/js/products.js` | **Products, prices, categories, bKash/Nagad numbers, delivery charge** |
| `data/` | Orders database (`chinamaal.db`) and admin password. **Back this up. Never share it.** |

The server reads prices from `public/js/products.js`, so you only change prices in one place.
The price the customer pays is always worked out on the server, not in the browser.

## What the admin panel does

- Counters: new orders, payments to check, orders ready to ship, today's sales
- Tabs: New → Confirmed → Shipped → Delivered (and Cancelled)
- Search by order ID, phone, name or bKash/Nagad TrxID
- Order details: call / copy customer, items, payment, private note, full history
- bKash / Nagad: check the TrxID in your app, then tap **Payment received** or **Not received**
- Cash on delivery orders are marked paid automatically when you mark them **Delivered**
- **Export CSV** for your courier or accounts (opens in Excel / Google Sheets)
- Checks for new orders every 30 seconds while open

The same TrxID cannot be used for two orders.

## Putting it online with Render (set up in `render.yaml`)

1. Sign up at https://render.com with your GitHub account.
2. Open https://dashboard.render.com/blueprint/new and pick the **ChinaMaal** repository
   (if it is not listed, click "Configure account" and give Render access to it).
3. Render reads `render.yaml`. Type an **ADMIN_PASSWORD** (at least 10 characters) and click **Deploy Blueprint**.
4. After a few minutes your site is live at `https://chinamaal-xxxx.onrender.com` (shown at the top of the service page).

Every `git push` to `main` updates the live site automatically.

**Free plan limits:** the site sleeps after 15 minutes without visitors (first visit then takes about a minute),
and the orders database is wiped whenever the service restarts or redeploys. Fine for testing.
For real orders: upgrade the service to a paid plan, add a disk, and set `DATA_DIR` (see the comments in `render.yaml`).

## Putting it online elsewhere

You need a host that runs Node.js and keeps files on disk (for the database), for example a small VPS
(DigitalOcean, Vultr, a local BD VPS) or Railway / Render with a persistent disk.

Set these environment variables on the host:

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `ADMIN_PASSWORD` | a long, strong password (required) |
| `TRUST_PROXY` | `1` if the host puts a proxy / HTTPS in front of the app (most do) |
| `PORT` | usually given by the host |
| `DATA_DIR` | folder on the persistent disk, if the host needs one |

Always use **HTTPS** on the live site (most hosts give it free).

## Still to do

1. **Card payment gateway** (SSLCommerz, aamarPay or shurjoPay). Card orders are saved as "Not paid" for now.
   The place to connect it is marked `TODO (payment gateway)` in `public/checkout.html`.
2. **Real bKash / Nagad numbers** in `public/js/products.js` (the current ones are placeholders).
3. **Real product photos** in `public/assets/products/`, then set `image` for each product.
4. Optional: SMS to the customer when the order status changes, product management in the admin panel.
