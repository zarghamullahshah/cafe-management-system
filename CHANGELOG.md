# Changelog

## Unreleased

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
