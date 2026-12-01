/* The Daily Grind Café — unit tests for the order logic (node --test). */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../js/store.js');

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

test('wait estimate counts orders ahead at 7 minutes each', () => {
  const orders = [
    order('CG-1001', '2026-11-27', 'preparing', [['m3', 1]], 20),
    order('CG-1002', '2026-11-27', 'new', [['m2', 1]], 10),
    order('CG-1003', '2026-11-27', 'ready', [['m3', 1]], 5),   // ready: not ahead
    order('CG-1004', '2026-11-27', 'collected', [['m3', 1]], 30), // done: not ahead
  ];
  assert.equal(S.orderWaitMinutes(orders, 'CG-1002'), 7); // one ahead
  assert.equal(S.orderWaitMinutes(orders, 'CG-1001'), 0); // first in line
  assert.equal(S.orderWaitMinutes(orders, 'CG-1003'), 0); // ready: no wait
  assert.equal(S.orderWaitMinutes(orders, 'CG-9999'), 0); // unknown ref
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
    { ref: 'CG-1001', date: '2026-11-27', time: '09:05', name: 'Ayesha, "The Regular"', type: 'counter',
      items: [{ name: 'Café Latte', price: 400, qty: 2 }], total: 800, status: 'collected' },
    { ref: 'CG-1002', date: '2026-11-27', time: '09:20', name: 'Bilal Ahmed', type: 'takeaway',
      items: [{ name: 'Espresso', price: 250, qty: 1 }], total: 250, status: 'new' },
  ];
  const csv = S.ordersToCsv(orders);
  const lines = csv.trim().split('\n');
  assert.equal(lines.length, 3);
  assert.equal(lines[0], 'Order,Date,Time,Customer,Type,Items,Total (Rs),Status');
  assert.ok(lines[1].includes('"Ayesha, ""The Regular"""'));
  assert.ok(lines[1].includes('2x Café Latte'));
  assert.ok(lines[1].endsWith('collected'));
  assert.ok(lines[2].startsWith('CG-1002,2026-11-27,09:20,Bilal Ahmed,takeaway,1x Espresso,250,new'));
  assert.equal(S.ordersToCsv([]).trim(), 'Order,Date,Time,Customer,Type,Items,Total (Rs),Status');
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
