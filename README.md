# The Daily Grind Café — cafe management system

A working counter-service café system: menu, orders, a live counter
queue, staff roles and a manager dashboard, as a self-contained web
app. No build step, no dependencies, no account needed — open it and
order.

**Live demo:** https://zarghamullahshah.github.io/cafe-management-system/

## What works

- **Order** (`order.html`) — browse the menu by category (espresso
  drinks, breakfast, pastry case), build a cart, pick dine-in at the
  counter or takeaway, add your name and mobile number, and get an
  order number (e.g. `CG-1045`) with an estimated wait. Pay at the
  counter — cash or JazzCash. Every menu item carries a photo.
- **Track my order** (`track.html`) — type an order number or the
  phone number you ordered with and see where it is: received →
  being prepared → ready to collect → collected, with a live wait
  estimate. A phone lookup shows your latest order plus your other
  orders on that number.
- **Counter board** (`counter.html`, staff) — PIN sign-in (see Demo
  PINs below), live queue with one-tap status moves new → preparing
  → ready → collected, cancel, today's sales and the collected list.
  Refreshes itself every 5 seconds.
- **Manager dashboard** (`manager.html`, Manager PIN only) — today's
  sales in Rs, order count, average bill and best seller; orders
  inbox; sales history for the last 7 days; daily close summary
  (total, orders, average, best seller, sales by category,
  cancelled); menu editor (add item, edit price, mark sold out);
  today's specials (up to three items at a kinder price);
  sales CSV export for today.
- **Landing page** (`index.html`) — full-bleed photo hero of the
  café interior, six photo menu cards with real prices, today's
  specials with photos at a kinder price, a photo marquee, a "made
  while you watch" story section, how it works, live queue line and
  a giant-type finale. Every number on the page comes from the menu
  data and the live queue (17 items, 8/5/4 across the three boards,
  cheapest item from Rs 180 with today's specials, wait from order
  to cup computed from the orders ahead) and is pinned by tests.
- **Persistence** — everything saves to `localStorage` on the device
  (key `daily-grind-v1`), so orders survive a refresh. Cloud sync
  (Neon + Cloudflare Worker, same `app_state` table as the other
  business systems) is wired in `js/cloud.js` but intentionally
  unconfigured — the site runs fully on localStorage and says
  "Local only" until the Worker is live. See `cloud/README.md`.

## Demo PINs

Staff sign-in uses a 4-digit role PIN. This is a single-device demo
till, not a security boundary — the sign-in screens no longer print
the PINs, so they are listed here only:

- Manager — `4821` (counter board, manager dashboard, menu editor)
- Barista — `7315` (counter board, brew bar)
- Cashier — `9056` (counter board, taking orders)

## Run it

Open `index.html` in any browser, or serve the folder:

```sh
python3 -m http.server 8000
# then open http://localhost:8000/
```

## Test it

```sh
node --test test/logic.test.js
```

31 tests cover order totals, queue transitions, wait estimates, daily
sales, best seller, category splits, daily close, PIN roles and
permissions, menu editing and CSV export, plus phone validation and
lookup, the single wait number and the cheapest price, menu and
specials photo coverage, and the sign-in screens printing no PINs.
One more pins
the landing page's numbers to the menu data, so the stats can never
drift from the real menu.

## Structure

```
cafe-management-system/
├── index.html          landing page (photo hero, photo menu cards,
│                       photo marquee, story, queue line, finale)
├── assets/             local photos (Pexels free stock) + CREDITS.md
├── order.html          customer order flow (menu photos, phone number)
├── track.html          track an order by its CG number or phone number
├── counter.html        staff board: PIN login, live queue
├── manager.html        manager dashboard: sales, menu editor, CSV, daily close
├── css/
│   └── main.css        tokens, layout, motion (IntersectionObserver reveals,
│                       counters, sticky nav, prefers-reduced-motion)
├── js/
│   ├── store.js        data layer + pure order logic (unit tested)
│   ├── cloud.js        optional Neon/Worker sync (unconfigured: local only)
│   ├── common.js       reveals, counters, nav, toast, staff session
│   ├── landing.js      landing page wiring
│   ├── order.js        order flow wiring
│   ├── track.js        order tracking wiring
│   ├── counter.js      counter board wiring
│   └── manager.js      manager dashboard wiring
├── cloud/
│   ├── neon-schema.sql shared app_state table (one row per app)
│   └── README.md       how to wire the Worker when it is live
├── test/
│   └── logic.test.js   node --test suite
└── docs/
    └── ARCHITECTURE.md data model, roles, flows, conventions
```

## Design

Warm cream background, near-black ink, one coffee-brown accent,
serif display type — a neighbourhood café, not a template. Motion
follows the playbook in `~/workspace/github-daily/DESIGN_PLAYBOOK.md`:
24px one-shot reveals, easeOutCubic counters, 160–200ms hover lifts,
transform/opacity only. The hero is a real photograph of a café
counter (local file in `assets/`, never hotlinked), the menu cards
carry real food photos, and every stat on the page is a real number
from the menu data.

## Business

The Daily Grind Café, MM Alam Road, Gulberg III, Lahore. Open daily
08:00–23:00. Counter service only — no table service, no
reservations. Cash and JazzCash at the counter.
