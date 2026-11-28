# Changelog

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
