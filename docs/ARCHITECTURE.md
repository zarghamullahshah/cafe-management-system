# Architecture — The Daily Grind Café

## Data model (localStorage key `daily-grind-v1`)

```js
{
  menu: [{ id, name, category, price /* Rs */, desc, available, photo }],
  orders: [{
    id, ref /* CG-#### */, name, phone /* 03XX-XXXXXXX */, type /* counter | takeaway */,
    items: [{ itemId, name, price, qty }],
    total /* Rs */, date /* YYYY-MM-DD */, time /* HH:MM */,
    status, createdAt /* ms epoch */
  }],
  settings: { name, city, area, phone, open, close }
}
```

Order `status`: `new → preparing → ready → collected`, or
`cancelled`. Collected and cancelled are terminal.

Menu `category`: `Espresso & Coffee` | `Breakfast` | `Pastry Case`.

## Rules

- The café is counter service only. Guests pay at the till when they
  order, so an order counts toward the day's sales from the moment it
  is placed — cancelled orders never count.
- Queue flow is one step at a time: new → preparing → ready →
  collected. There is no step back; a wrong move is fixed by
  cancelling and re-taking the order.
- Wait estimate — one number, one function. `queueWaitMinutes(orders,
  date)` is the wait for a new order joining the back of today's
  queue: the orders still being made (new or preparing) plus the
  order's own prep cycle, at 7 minutes a cycle. Every surface that
  prints a wait (hero stat, queue line, order confirmation, track
  page, counter board) uses it, so they can never disagree. A ready
  or collected order waits 0 minutes. `orderWaitMinutes` is the same
  rule for one order: orders ahead of it on the same date, plus its
  own cycle.
- Phone tracking: the order form requires a Pakistani mobile, stored
  normalised as `03XX-XXXXXXX` (`normalizePhone` accepts the dashed,
  plain, 10-digit and +92 forms). The Track page accepts an order
  number or a phone number; a phone lookup returns the latest order
  on that number, newest first (`ordersByPhone` / `orderByPhone`).
- Cheapest price: `cheapestPrice(state)` is the lowest price a guest
  can pay today — cheapest available menu item, or an active special
  if that is cheaper. The hero "from Rs" stat reads it live.
- Daily sales = sum of totals of non-cancelled orders for that date.
  Average bill = sales ÷ order count (0 when there are no orders).
  Best seller = the item with the most units sold that day.
- Daily close = total, order count, average bill, best seller, sales
  split by category, and the cancelled count for the date.
- CSV export: one row per order — ref, date, time, customer, phone,
  type, items (`2x Café Latte; 1x Butter Croissant`), total, status.
  Fields containing commas, quotes or newlines are quoted per
  RFC 4180.
- Order references are `CG-` + 4 random digits, unique against all
  existing orders.

## Roles and flows

- **Guest** (index, order, track): browse the menu → cart → name +
  mobile number + dine-in/takeaway → order number → track by number
  or phone. No account.
- **Barista / Cashier** (counter): PIN sign-in → live queue → move
  orders along the status flow, cancel, watch today's sales. The
  board refreshes itself every 5 seconds so a guest order placed on
  another tab appears.
- **Manager** (manager): Manager PIN only → today's KPIs, orders
  inbox, sales history (last 7 days), daily close summary, menu
  editor (add item, edit price, mark sold out / back on menu),
  sales CSV export.
- PINs (demo till, listed in the README — the sign-in screens no
  longer print them): Manager 4821, Barista 7315, Cashier 9056.
  These are new PINs, not the restaurant system's.
- All pages read and write the same store, so a guest order appears
  on the counter board and in the manager's sales at once.

## Cloud (optional, not live)

`js/cloud.js` mirrors the restaurant system's sync: every save also
pushes the full state to a Cloudflare Worker backed by the shared
Neon `app_state` table (one row per app, this one
`cafe-management-system`), and on load the cloud copy wins if newer.
`CLOUD_URL` is empty until the Worker is deployed, so the site runs
fully on localStorage and the status pill reads "Local only".
`cloud/neon-schema.sql` is the shared table definition;
`cloud/README.md` has the setup steps.

## Conventions

- Zero dependencies, no build step. Pages at root, `css/`, `js/`,
  `cloud/`, `test/`, `docs/` — same shape as the restaurant and
  barber systems.
- Pure logic lives in `js/store.js` and is exported for Node tests;
  page scripts only wire the DOM to that logic.
- `localStorage` is the store; if it is unavailable the seed data is
  used in memory for the session.
- Photos live in `assets/` as local files (Pexels free stock, see
  `assets/CREDITS.md`); nothing is hotlinked. The connector's
  snapshot push accepts text only, so photos are uploaded through
  the GitHub web UI, in the same commit series as the landing work.
- Prices in Pakistani rupees, times in 24-hour format, dates
  `YYYY-MM-DD`.
- Commit messages read like a human developer wrote them.
