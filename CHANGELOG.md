# Changelog

## Unreleased

- Order page shows the menu without JavaScript now (2026-12-09): the
  category tabs and all 8 Espresso & Coffee cards are in the HTML
  itself, so the page is no longer blank with JS off; the scripts
  still rebuild the grid when they run. The landing's no-JS numbers
  now match the seed too — cheapest Rs 180, 28 minutes from order
  to cup, and the queue line states the seeded 3 orders ahead
  instead of "Loading the queue…". The landing menu is labelled a
  preview ("Showing 6 of 17 items").
- Phone nav no longer dead-ends (2026-12-07): the ≤860px rule hides
  every nav link that is not a button, so the order, track, counter
  and manager pages showed only the brand on a phone. Each now keeps
  one pill — the next step from that page (Track my order, Order
  now, Take an order, Counter board), the same pill style the landing
  already uses. Pinned by a test that reads every page's nav.
- Order page works on a phone now: the menu grid carried an inline
  `grid-template-columns: 1fr 1fr` that beat the ≤560px media query,
  so cards were ~160px wide with tiny "Add to order" buttons. The
  inline style is gone — the grid takes its columns from CSS, so at
  phone width it is a single column of full-width photo cards — and
  the order panel stacks below the menu at tablet widths and under.
  Pinned by a test that reads the page and the stylesheet.
- Staff PINs are no longer printed on the sign-in screens: the role
  PIN grid on the counter board and the PIN hint on the manager
  sign-in are gone, replaced by a note pointing at the README, which
  now has a dedicated Demo PINs section. PIN login itself is
  unchanged — Manager 4821, Barista 7315 and Cashier 9056 still work.
- Today's specials in the manager dashboard now show each special's
  photo as a thumbnail next to its name, so the board matches the
  website.
- Photos are pinned by tests: every menu item must carry a photo
  path that exists in `assets/`, every active special must carry one
  too, and the sign-in screens must print no PIN digits.
- Phone tracking: the order form now asks for a mobile number (validated as a Pakistani 03XX-XXXXXXX mobile, stored normalised), the confirmation shows the number to track with, and the Track page accepts an order number or a phone number — a phone lookup shows the latest order on that number plus the customer's other orders. Seed orders carry phones, the counter board and manager inbox show them, and the sales CSV has a Phone column. New pure functions (`normalizePhone`, `isValidPhone`, `ordersByPhone`, `orderByPhone`), covered by tests.
- One wait number everywhere: the hero, the queue line, the order confirmation, the track page and the counter board all derive from `queueWaitMinutes` — orders still being made today plus one prep cycle (7 minutes each), so an empty queue reads 7 minutes and a queue of three reads 28. `orderWaitMinutes` now includes the order's own prep cycle too (the first order in line waits 7 minutes, not 0) and only counts orders from the same date. The "seven minutes" claim in How it works is gone.
- Cheapest price from the data: the hero "from Rs" stat is computed by `cheapestPrice` — the lowest price a guest can pay today, menu or special — so it reads Rs 180 while the chai special runs, Rs 200 without it, and can never flicker between loads.
- Real logo: the dark-brown "D" tile is replaced by `assets/logo.svg` (coffee cup mark) on every page, and the old tile rules are gone.
- Icons: an inline-SVG `.ic` set (cup, clock, phone, pin, receipt, check, tag, search, download, sun, cake) on nav, hero stats and CTAs, menu categories, steps, order tabs and form, track page, counter KPIs and manager KPIs — placed as siblings of any span JS rewrites.
- Photos: all 17 menu items now carry a photo — the order page shows a photo on every menu card (items added in the manager fall back to their board's photo), and the specials board shows a photo per special. Ten new Pexels photos (americano, hot chocolate, chai, paratha, omelette, desi breakfast, sandwich, brownie, banana bread, muffin), credited in `assets/CREDITS.md`.
- Fixed the logo mark: the brand text rule was shrinking the "D" to a sliver at the left edge of its tile — the mark now keeps its own size and centring on every page.
- Fixed the hero stats properly: the first fix only changed the font face, but the numbers were still tiny — the label rule (`.stat span`, .85rem) was shrinking the count spans inside the stat line. The numbers now inherit the stat's large size, and the units ("min", "from Rs") are wrapped in their own spans at a smaller size.
- Today's specials: up to three menu items at a kinder price for the day — seeded with Doodh Patti Chai at Rs 180 (was Rs 220) and the Desi Breakfast at Rs 490 (was Rs 550) — shown on the website and set from the manager dashboard (a special must cost less than its menu price; sold-out items drop off the board on their own). Guests pay the special price at the counter. New pure functions in the store (`activeSpecials`, `setSpecials`), covered by 6 new tests.


## 1.1.0 — 2026-11-29

- Landing rebuilt around real photography: full-bleed café photo
  hero, six photo menu cards, photo marquee, story section and a
  giant-type finale — all images local in `assets/`, none hotlinked.
- Fixed the hero stats: the invented 4.9/5 rating is gone (the
  counter behind it would have rendered 49.0), replaced with real
  numbers from the menu data — 7 minutes, 17 items, from Rs 200.
  The counter now reads its decimals off the value itself.
- Menu cards are in the HTML now, not rendered by JavaScript, so
  the page shows the menu with JS disabled too.
- One new test pins the landing stats to the menu data (17 items,
  8/5/4 by category, cheapest item Rs 200, 7 minutes). 17 tests,
  all passing.

## 1.0.0 — 2026-11-28

- Order flow: menu by category, cart with quantities, dine-in /
  takeaway, order numbers (CG-####), wait estimate, pay at the counter.
- Track my order: status timeline (received → prepared → ready →
  collected) by order number, with live wait.
- Counter board: role PIN sign-in (Manager 4821, Barista 7315,
  Cashier 9056), live queue with one-tap status moves, cancel,
  today's sales, collected list, 5-second self-refresh.
- Manager dashboard: today's sales, order count, average bill, best
  seller; orders inbox; 7-day sales history; daily close summary
  (total, orders, average, best seller, by category, cancelled);
  menu editor (add, edit price, sold out); sales CSV export.
- Landing page with live counter-board mockup in the hero, menu
  preview and live queue line.
- Cloud sync wired like the restaurant system (Neon `app_state`,
  app id `cafe-management-system`) but unconfigured — local only
  until the Worker is live.
- 16 unit tests for the order logic, all passing.
