/* The Daily Grind Café — unit tests for the order logic (node --test). */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const S = require('../js/store.js');

/* The demo PINs — used here only to prove the sign-in screens no
   longer print them. The values themselves live in js/store.js. */
const DEMO_PINS = ['4821', '7315', '9056'];

function repoFile(name) {
  return fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
}

const menuById = {};
S.MENU.forEach((m) => { menuById[m.id] = m; });

function order(ref, date, status, lines, minutesAgo) {
  return {
    ref, date, status,
    items: lines.map(([id, qty]) => ({ itemId: id, name: menuById[id].name, price: menuById[id].price, qty })),
    total: lines.reduce((s, [id, qty]) => s + menuById[id].price * qty, 0),
    createdAt: 1000000 - minutesAgo * 60000,
  };
}

test('cart total adds price times quantity', () => {
  assert.equal(S.cartTotal([{ price: 350, qty: 2 }, { price: 300, qty: 1 }]), 1000);
  assert.equal(S.cartTotal([]), 0);
  assert.equal(S.cartTotal([{ price: 250, qty: 0 }]), 0);
});

test('order references are CG-#### and unique', () => {
  const existing = [{ ref: 'CG-1234' }];
  const refs = new Set();
  for (let i = 0; i < 50; i++) refs.add(S.newOrderRef(existing.concat([...refs].map((r) => ({ ref: r })))));
  assert.equal(refs.size, 50);
  assert.ok(!refs.has('CG-1234'));
  refs.forEach((r) => assert.match(r, /^CG-\d{4}$/));
});

test('queue flow advances one step at a time and stops at collected', () => {
  assert.equal(S.nextStatus('new'), 'preparing');
  assert.equal(S.nextStatus('preparing'), 'ready');
  assert.equal(S.nextStatus('ready'), 'collected');
  assert.equal(S.nextStatus('collected'), null);
  assert.equal(S.nextStatus('cancelled'), null);
  assert.equal(S.nextStatus('bogus'), null);
  assert.equal(S.canAdvance('new'), true);
  assert.equal(S.canAdvance('ready'), true);
  assert.equal(S.canAdvance('collected'), false);
  assert.equal(S.canAdvance('cancelled'), false);
});

test('active orders exclude collected and cancelled', () => {
  const orders = [
    { status: 'new' }, { status: 'preparing' }, { status: 'ready' },
    { status: 'collected' }, { status: 'cancelled' },
  ];
  assert.equal(S.activeOrders(orders).length, 3);
});

test('day sales count non-cancelled orders only, on that date', () => {
  const orders = [
    order('CG-1001', '2026-11-27', 'collected', [['m3', 1]], 10),   // 400
    order('CG-1002', '2026-11-27', 'new', [['m2', 2]], 5),          // 700
    order('CG-1003', '2026-11-27', 'cancelled', [['m3', 1]], 3),    // 0
    order('CG-1004', '2026-11-28', 'collected', [['m3', 1]], 1),    // 0, other day
  ];
  assert.equal(S.daySales(orders, '2026-11-27'), 1100);
  assert.equal(S.dayOrderCount(orders, '2026-11-27'), 2);
  assert.equal(S.averageBill(orders, '2026-11-27'), 550);
  assert.equal(S.averageBill(orders, '2026-11-29'), 0);
});

test('best seller is the most-sold item by units', () => {
  const orders = [
    order('CG-1001', '2026-11-27', 'collected', [['m3', 1], ['m14', 2]], 10),
    order('CG-1002', '2026-11-27', 'ready', [['m3', 2]], 5),
    order('CG-1003', '2026-11-27', 'cancelled', [['m14', 9]], 3), // cancelled: ignored
  ];
  const best = S.bestSeller(orders, '2026-11-27');
  assert.equal(best.name, 'Café Latte');
  assert.equal(best.qty, 3);
  assert.equal(best.revenue, 1200);
  assert.equal(S.bestSeller(orders, '2026-11-29'), null);
});

test('sales by category splits revenue correctly', () => {
  const orders = [
    order('CG-1001', '2026-11-27', 'collected', [['m3', 1], ['m9', 1]], 10), // 400 coffee, 200 breakfast
    order('CG-1002', '2026-11-27', 'collected', [['m14', 2]], 5),           // 600 pastry
  ];
  const byCat = S.salesByCategory(orders, menuById, '2026-11-27');
  assert.equal(byCat['Espresso & Coffee'].revenue, 400);
  assert.equal(byCat['Breakfast'].revenue, 200);
  assert.equal(byCat['Pastry Case'].revenue, 600);
  assert.equal(byCat['Pastry Case'].qty, 2);
});

test('wait estimate counts orders ahead plus its own prep cycle', () => {
  const orders = [
    order('CG-1001', '2026-11-27', 'preparing', [['m3', 1]], 20),
    order('CG-1002', '2026-11-27', 'new', [['m2', 1]], 10),
    order('CG-1003', '2026-11-27', 'ready', [['m3', 1]], 5),   // ready: not ahead
    order('CG-1004', '2026-11-27', 'collected', [['m3', 1]], 30), // done: not ahead
  ];
  assert.equal(S.orderWaitMinutes(orders, 'CG-1002'), 14); // one ahead + its own 7
  assert.equal(S.orderWaitMinutes(orders, 'CG-1001'), 7); // first in line: just its own prep
  assert.equal(S.orderWaitMinutes(orders, 'CG-1003'), 0); // ready: no wait
  assert.equal(S.orderWaitMinutes(orders, 'CG-9999'), 0); // unknown ref
});

test('queue wait is the single wait number for a new order', () => {
  const orders = [
    order('CG-1001', '2026-11-27', 'preparing', [['m3', 1]], 20),
    order('CG-1002', '2026-11-27', 'new', [['m2', 1]], 10),
    order('CG-1003', '2026-11-27', 'ready', [['m3', 1]], 5),   // ready: not waiting
    order('CG-1004', '2026-11-27', 'collected', [['m3', 1]], 30),
    order('CG-1005', '2026-11-28', 'new', [['m3', 1]], 10),    // other day: ignored
  ];
  assert.equal(S.waitingOrders(orders, '2026-11-27').length, 2);
  assert.equal(S.queueWaitMinutes(orders, '2026-11-27'), 21); // 2 waiting + own cycle
  assert.equal(S.queueWaitMinutes(orders, '2026-11-28'), 14); // 1 waiting + own cycle
  assert.equal(S.queueWaitMinutes(orders, '2026-11-29'), 7); // empty queue: one cycle
  // A fresh order placed into the 27th queue waits exactly the queue number.
  const fresh = order('CG-1006', '2026-11-27', 'new', [['m3', 1]], 0);
  assert.equal(S.orderWaitMinutes(orders.concat([fresh]), 'CG-1006'), 21);
});

test('cheapest price is the lowest price a guest can pay today', () => {
  const st = S.seedState();
  assert.equal(Math.min.apply(null, S.MENU.map((m) => m.price)), 200); // Aloo Paratha
  assert.equal(S.cheapestPrice(st), 180); // the chai special undercuts the menu
  assert.equal(S.setSpecials(st, []), true);
  assert.equal(S.cheapestPrice(st), 200); // no specials: the menu minimum
});

test('phone numbers normalise to 03XX-XXXXXXX and validate loosely', () => {
  assert.equal(S.normalizePhone('0301-5550101'), '0301-5550101');
  assert.equal(S.normalizePhone('03015550101'), '0301-5550101');
  assert.equal(S.normalizePhone('0301 555 0101'), '0301-5550101');
  assert.equal(S.normalizePhone('3015550101'), '0301-5550101');
  assert.equal(S.normalizePhone('+92 301 5550101'), '0301-5550101');
  assert.equal(S.normalizePhone('923015550101'), '0301-5550101');
  assert.equal(S.normalizePhone(''), null);
  assert.equal(S.normalizePhone('5550101'), null); // too short
  assert.equal(S.normalizePhone('042-35751234'), null); // landline, not a mobile
  assert.equal(S.normalizePhone('0301-555010'), null); // 10 digits
  assert.equal(S.isValidPhone('0301-5550101'), true);
  assert.equal(S.isValidPhone('hello'), false);
});

test('orders look up by phone, newest first, and seed orders carry one', () => {
  const st = S.seedState();
  assert.ok(st.orders.every((o) => S.isValidPhone(o.phone)));
  const phones = new Set(st.orders.map((o) => o.phone));
  assert.equal(phones.size, st.orders.length);
  const found = S.orderByPhone(st, '03015550105');
  assert.equal(found.ref, 'CG-1045');
  assert.equal(S.orderByPhone(st, '0301-5550199'), null);
  assert.deepEqual(S.ordersByPhone(st, '0301-5550199'), []);
  // A second order on the same phone comes first.
  const again = Object.assign({}, st.orders[4], { ref: 'CG-1047', createdAt: st.orders[4].createdAt + 60000 });
  const list = S.ordersByPhone({ orders: st.orders.concat([again]) }, '0301-5550105');
  assert.equal(list.length, 2);
  assert.equal(list[0].ref, 'CG-1047');
});

test('daily close sums the day: total, orders, average, best, cancelled', () => {
  const orders = [
    order('CG-1001', '2026-11-27', 'collected', [['m3', 1]], 10), // 400
    order('CG-1002', '2026-11-27', 'collected', [['m2', 1]], 5),  // 350
    order('CG-1003', '2026-11-27', 'cancelled', [['m3', 1]], 3),
  ];
  const close = S.dailyClose(orders, menuById, '2026-11-27');
  assert.equal(close.total, 750);
  assert.equal(close.orders, 2);
  assert.equal(close.average, 375);
  assert.equal(close.cancelled, 1);
  assert.equal(close.best.name, 'Café Latte');
});

test('PIN roles resolve to the right role and reject bad PINs', () => {
  assert.equal(S.roleForPin('4821'), 'manager');
  assert.equal(S.roleForPin('7315'), 'barista');
  assert.equal(S.roleForPin('9056'), 'cashier');
  assert.equal(S.roleForPin('1234'), null); // the restaurant system's PINs do not work here
  assert.equal(S.roleForPin(''), null);
  assert.equal(S.roleForPin(' 4821 '), 'manager');
});

test('role permissions: manager does everything, barista only the queue', () => {
  assert.equal(S.roleCan('manager', 'menu'), true);
  assert.equal(S.roleCan('manager', 'close'), true);
  assert.equal(S.roleCan('manager', 'dashboard'), true);
  assert.equal(S.roleCan('barista', 'queue'), true);
  assert.equal(S.roleCan('barista', 'menu'), false);
  assert.equal(S.roleCan('barista', 'dashboard'), false);
  assert.equal(S.roleCan('cashier', 'order'), true);
  assert.equal(S.roleCan('cashier', 'queue'), true);
  assert.equal(S.roleCan('cashier', 'close'), false);
  assert.equal(S.roleCan(null, 'queue'), false);
});

test('menu editor adds, edits price and toggles availability', () => {
  const menu = S.MENU.slice();
  const added = S.addMenuItem(menu, { name: 'Iced Latte', price: 420, category: 'Espresso & Coffee', desc: 'Cold latte over ice' });
  assert.equal(added.length, menu.length + 1);
  const fresh = added.find((m) => m.name === 'Iced Latte');
  assert.equal(fresh.price, 420);
  assert.equal(fresh.available, true);
  assert.equal(menu.length, S.MENU.length); // original untouched

  const edited = S.updateMenuItem(added, 'm1', { price: 275 });
  assert.equal(edited.find((m) => m.id === 'm1').price, 275);
  assert.equal(edited.find((m) => m.id === 'm2').price, 350); // others untouched

  const toggled = S.toggleMenuItem(edited, 'm14');
  assert.equal(toggled.find((m) => m.id === 'm14').available, false);
  const back = S.toggleMenuItem(toggled, 'm14');
  assert.equal(back.find((m) => m.id === 'm14').available, true);
});

test('CSV export quotes commas and quotes, one row per order', () => {
  const orders = [
    { ref: 'CG-1001', date: '2026-11-27', time: '09:05', name: 'Ayesha, "The Regular"', phone: '0301-5550101', type: 'counter',
      items: [{ name: 'Café Latte', price: 400, qty: 2 }], total: 800, status: 'collected' },
    { ref: 'CG-1002', date: '2026-11-27', time: '09:20', name: 'Bilal Ahmed', phone: '', type: 'takeaway',
      items: [{ name: 'Espresso', price: 250, qty: 1 }], total: 250, status: 'new' },
  ];
  const csv = S.ordersToCsv(orders);
  const lines = csv.trim().split('\n');
  assert.equal(lines.length, 3);
  assert.equal(lines[0], 'Order,Date,Time,Customer,Phone,Type,Items,Total (Rs),Status');
  assert.ok(lines[1].includes('"Ayesha, ""The Regular"""'));
  assert.ok(lines[1].includes('0301-5550101'));
  assert.ok(lines[1].includes('2x Café Latte'));
  assert.ok(lines[1].endsWith('collected'));
  assert.ok(lines[2].startsWith('CG-1002,2026-11-27,09:20,Bilal Ahmed,,takeaway,1x Espresso,250,new'));
  assert.equal(S.ordersToCsv([]).trim(), 'Order,Date,Time,Customer,Phone,Type,Items,Total (Rs),Status');
});

test('seed state is consistent: menu priced, orders flow clean', () => {
  const st = S.seedState();
  assert.equal(st.menu.length, 17);
  assert.ok(st.menu.every((m) => m.price > 0 && m.name && m.category));
  assert.ok(st.orders.every((o) => /^CG-\d{4}$/.test(o.ref)));
  assert.ok(st.orders.every((o) => o.total === S.cartTotal(o.items)));
  assert.ok(st.orders.every((o) => o.status === 'cancelled' || S.ORDER_FLOW.includes(o.status)));
  const refs = new Set(st.orders.map((o) => o.ref));
  assert.equal(refs.size, st.orders.length);
});

test('formatRs uses Pakistani grouping', () => {
  assert.equal(S.formatRs(1250), 'Rs 1,250');
  assert.equal(S.formatRs(0), 'Rs 0');
});

test('addDaysStr rolls over month end', () => {
  assert.equal(S.addDaysStr('2026-11-30', 1), '2026-12-01');
  assert.equal(S.addDaysStr('2026-11-27', -1), '2026-11-26');
});

/* The landing page shows these numbers as stats, so they are pinned
   here: if the menu changes, the page must change with it. */
test('landing stats come from the menu data, not thin air', () => {
  assert.equal(S.MENU.length, 17);
  const byCat = {};
  S.MENU.forEach((m) => { byCat[m.category] = (byCat[m.category] || 0) + 1; });
  assert.deepEqual(byCat, { 'Espresso & Coffee': 8, Breakfast: 5, 'Pastry Case': 4 });
  assert.equal(Math.min.apply(null, S.MENU.map((m) => m.price)), 200);
  assert.equal(S.PREP_MIN_PER_ORDER, 7);
  assert.equal(S.CATEGORIES.length, 3);
});

test('seeded specials carry their usual price and saving', () => {
  const st = S.seedState();
  const sp = S.activeSpecials(st);
  assert.equal(sp.length, 2);
  assert.equal(sp[0].name, 'Doodh Patti Chai');
  assert.equal(sp[0].usual, 220);
  assert.equal(sp[0].price, 180);
  assert.equal(sp[0].saving, 40);
  assert.equal(sp[1].name, 'Desi Breakfast');
  assert.equal(sp[1].saving, 60);
});

test('activeSpecials drops a special whose item is sold out', () => {
  const st = S.seedState();
  st.menu = S.toggleMenuItem(st.menu, 'm8');
  const sp = S.activeSpecials(st);
  assert.equal(sp.length, 1);
  assert.equal(sp[0].itemId, 'm12');
});

test('setSpecials replaces the board and ids new specials', () => {
  const st = S.seedState();
  assert.equal(S.setSpecials(st, [{ itemId: 'm3', price: 300, note: 'Latte morning' }]), true);
  const sp = S.activeSpecials(st);
  assert.equal(sp.length, 1);
  assert.equal(sp[0].name, 'Café Latte');
  assert.equal(sp[0].saving, 100);
  assert.equal(sp[0].id, 'sp1');
});

test('setSpecials rejects more than three specials', () => {
  const st = S.seedState();
  const four = ['m1', 'm2', 'm3', 'm4'].map((id) => ({ itemId: id, price: 100 }));
  assert.equal(S.setSpecials(st, four), false);
  assert.equal(S.activeSpecials(st).length, 2); // unchanged
});

test('setSpecials rejects a price at or above the menu price', () => {
  const st = S.seedState();
  assert.equal(S.setSpecials(st, [{ itemId: 'm1', price: 250 }]), false);
  assert.equal(S.setSpecials(st, [{ itemId: 'm1', price: 300 }]), false);
  assert.equal(S.setSpecials(st, [{ itemId: 'm1', price: 0 }]), false);
  assert.equal(S.setSpecials(st, [{ itemId: 'nope', price: 100 }]), false);
  assert.equal(S.activeSpecials(st).length, 2); // unchanged
});

test('setSpecials with an empty list clears the board', () => {
  const st = S.seedState();
  assert.equal(S.setSpecials(st, []), true);
  assert.deepEqual(S.activeSpecials(st), []);
});

/* Every menu item carries a photo, and the file is really in
   assets/ — no item may render text-only on the order page. */
test('every menu item carries a photo file that exists in assets/', () => {
  assert.equal(S.MENU.length, 17);
  const withoutPhoto = S.MENU.filter((m) => !m.photo);
  assert.deepEqual(withoutPhoto.map((m) => m.id), []);
  const missing = S.MENU.filter((m) => !fs.existsSync(path.join(__dirname, '..', m.photo)));
  assert.deepEqual(missing.map((m) => m.id + ' -> ' + m.photo), []);
  S.MENU.forEach((m) => assert.match(m.photo, /^assets\/menu-[a-z-]+\.jpg$/));
});

/* The specials board shows photos too — each active special carries
   its item's photo, and the file exists. */
test('seeded specials carry photos that exist in assets/', () => {
  const st = S.seedState();
  const sp = S.activeSpecials(st);
  assert.equal(sp.length, 2);
  sp.forEach((s) => {
    assert.ok(s.photo, s.name + ' has no photo');
    assert.ok(fs.existsSync(path.join(__dirname, '..', s.photo)), s.name + ' photo missing: ' + s.photo);
  });
  assert.equal(sp[0].photo, 'assets/menu-chai.jpg');
  assert.equal(sp[1].photo, 'assets/menu-desi-breakfast.jpg');
});

/* The sign-in screens must print no PIN digits at all — the demo
   PINs live in the README only. Login itself is unchanged (see the
   roleForPin test above). */
test('sign-in screens print no PINs and point at the README', () => {
  ['counter.html', 'manager.html'].forEach((page) => {
    const html = repoFile(page);
    DEMO_PINS.forEach((pin) => assert.ok(!html.includes(pin), page + ' still prints PIN ' + pin));
    assert.ok(html.includes('README'), page + ' does not point at the README for the demo PINs');
  });
  assert.ok(!repoFile('counter.html').includes('pin-grid'));
});

/* The render paths that a node test cannot execute (they need a DOM)
   are pinned by reading the page scripts: the order menu, the
   landing specials and the manager specials list must all emit an
   <img> from the item's photo. */
test('page scripts render photos: order menu, landing and manager specials', () => {
  const orderJs = repoFile('js/order.js');
  assert.ok(orderJs.includes("'<img src=\"' + esc(photoFor(m))"), 'order.js does not render the item photo');
  const landingJs = repoFile('js/landing.js');
  assert.ok(landingJs.includes("'<img src=\"' + esc(sp.photo)"), 'landing.js does not render the special photo');
  const managerJs = repoFile('js/manager.js');
  assert.ok(managerJs.includes("'<img class=\"thumb\" src=\"' + esc(sp.photo)"), 'manager.js does not render the special thumbnail');
  const indexHtml = repoFile('index.html');
  assert.ok(indexHtml.includes('assets/menu-chai.jpg'), 'landing fallback lacks the chai photo');
  assert.ok(indexHtml.includes('assets/menu-desi-breakfast.jpg'), 'landing fallback lacks the desi breakfast photo');
});

/* The order page must work on a phone: the menu grid used to carry
   an inline `grid-template-columns: 1fr 1fr` that beat the ≤560px
   media query, so cards were ~160px wide with tiny buttons. The grid
   now takes its columns from CSS, and the order panel stacks below
   the menu at tablet widths and under. */
test('order page is single-column on phones: no inline grid, layout stacks', () => {
  const order = repoFile('order.html');
  const menuGrid = order.match(/<div[^>]*id="menu-grid"[^>]*>/);
  assert.ok(menuGrid, 'menu-grid element missing');
  assert.ok(!menuGrid[0].includes('grid-template-columns'), 'menu-grid still carries an inline grid-template-columns');
  assert.ok(order.includes('class="grid-2 order-layout"'), 'order layout lacks its own class');
  const css = repoFile('css/main.css');
  const wide = css.match(/@media \(max-width: 860px\) \{([\s\S]*?)\n\}/);
  assert.ok(wide && wide[1].includes('.order-layout'), 'order layout does not stack at 860px');
  assert.ok(wide[1].includes('grid-template-columns: 1fr'), 'order layout stacking rule missing');
  const narrow = css.match(/@media \(max-width: 560px\) \{([\s\S]*?)\n\}/);
  assert.ok(narrow && narrow[1].includes('.grid-2'), '560px rule does not cover .grid-2');
  assert.ok(narrow[1].includes('grid-template-columns: 1fr'), 'menu grid does not collapse to one column at 560px');
});

/* The ≤860px rule hides every .nav-links a that is not a .btn, so the
   order, track, counter and manager pages were brand-only on a phone.
   Each now keeps one pill: the next step from that page — Track my
   order from the order page, Order now from the track page, Take an
   order from the counter, Counter board from the manager page. The
   landing already had its Order now pill. */
test('every page nav keeps one pill link visible on phones', () => {
  const pills = {
    'index.html': 'order.html',
    'order.html': 'track.html',
    'track.html': 'order.html',
    'counter.html': 'order.html',
    'manager.html': 'counter.html'
  };
  Object.entries(pills).forEach(([page, href]) => {
    const html = repoFile(page);
    const nav = html.slice(html.indexOf('<nav'), html.indexOf('</nav>'));
    assert.ok(new RegExp('class="[^"]*\\bbtn\\b[^"]*" href="' + href + '"').test(nav),
      page + ' nav has no pill link to ' + href + ' for phones');
  });
});

/* The order page rendered its tabs and menu grid from JS only, so with
   JS off it was blank. The tabs and the 8 Espresso & Coffee cards now
   ship in the HTML; the scripts rebuild them when they run. The
   landing's static numbers match the seed: cheapest Rs 180 (the
   morning karak special), 28 minutes from order to cup with 3 orders
   waiting, and the menu section says it shows 6 of 17. */
test('order page menu is in the HTML before JS', () => {
  const html = repoFile('order.html');
  const tabs = html.slice(html.indexOf('id="menu-tabs"'), html.indexOf('id="menu-grid"'));
  ['Espresso &amp; Coffee', 'Breakfast', 'Pastry Case'].forEach((c) => {
    assert.ok(tabs.includes('data-cat="' + c + '"'), 'order tabs miss ' + c);
  });
  const grid = html.slice(html.indexOf('id="menu-grid"'));
  S.MENU.filter((m) => m.category === 'Espresso & Coffee').forEach((m) => {
    assert.ok(grid.includes('<h3>' + m.name + '</h3>'), 'order grid misses ' + m.name);
    assert.ok(grid.includes('Rs ' + m.price), 'order grid misses price for ' + m.name);
  });
});

test('landing static numbers match the seed', () => {
  const html = repoFile('index.html');
  assert.ok(html.includes('id="stat-cheapest" data-count="180">180<'), 'cheapest fallback is not Rs 180');
  assert.ok(html.includes('id="stat-wait" data-count="28">28<'), 'wait fallback is not 28 minutes');
  assert.ok(html.includes('3 orders are ahead of you in the queue right now'), 'queue line has no static fallback');
  assert.ok(!html.includes('Loading the queue'), 'queue line still says Loading');
  assert.ok(html.includes('Showing 6 of 17 items'), 'menu preview is not labelled 6 of 17');
});
