/* The Daily Grind Café — shared data layer
   Used by the guest pages (landing, order, track) and the staff pages
   (counter board, manager dashboard): one store, so an order a guest
   places shows up on the counter board and in today's sales at once.

   Storage: localStorage on this device (key daily-grind-v1).
   Order logic is pure and unit tested (test/logic.test.js). */

'use strict';

/* ================= Roles ================= */

/* PINs are shown on the login page, same pattern as the restaurant
   system — this is a single-device demo till, not a security boundary. */
var ROLES = {
  manager: { pin: '4821', label: 'Manager' },
  barista: { pin: '7315', label: 'Barista' },
  cashier: { pin: '9056', label: 'Cashier' }
};

/* Returns 'manager' | 'barista' | 'cashier' for a correct PIN, else null. */
function roleForPin(pin) {
  var keys = Object.keys(ROLES);
  for (var i = 0; i < keys.length; i++) {
    if (ROLES[keys[i]].pin === String(pin).trim()) return keys[i];
  }
  return null;
}

/* What each role may do. Manager does everything; barista works the
   queue; cashier takes orders and works the queue. */
var ROLE_PERMS = {
  manager: ['order', 'queue', 'dashboard', 'menu', 'close'],
  barista: ['queue'],
  cashier: ['order', 'queue']
};

function roleCan(role, perm) {
  return !!role && ROLE_PERMS[role] && ROLE_PERMS[role].indexOf(perm) !== -1;
}

/* ================= Menu ================= */

var MENU = [
  /* Espresso & coffee */
  { id: 'm1', name: 'Espresso', category: 'Espresso & Coffee', price: 250, desc: 'Double shot, thick crema, served straight up', available: true },
  { id: 'm2', name: 'Cappuccino', category: 'Espresso & Coffee', price: 350, desc: 'Espresso, steamed milk and a deep foam cap', available: true },
  { id: 'm3', name: 'Café Latte', category: 'Espresso & Coffee', price: 400, desc: 'Smooth latte, light foam, your choice of milk', available: true },
  { id: 'm4', name: 'Cold Coffee', category: 'Espresso & Coffee', price: 450, desc: 'Chilled espresso blended with milk and ice', available: true },
  { id: 'm5', name: 'Americano', category: 'Espresso & Coffee', price: 300, desc: 'Double shot lengthened with hot water', available: true },
  { id: 'm6', name: 'Mocha', category: 'Espresso & Coffee', price: 450, desc: 'Espresso, chocolate and steamed milk', available: true },
  { id: 'm7', name: 'Hot Chocolate', category: 'Espresso & Coffee', price: 400, desc: 'Rich drinking chocolate, steamed milk, cocoa dust', available: true },
  { id: 'm8', name: 'Doodh Patti Chai', category: 'Espresso & Coffee', price: 220, desc: 'Slow-brewed milk tea, the Lahori way', available: true },
  /* Breakfast */
  { id: 'm9', name: 'Aloo Paratha', category: 'Breakfast', price: 200, desc: 'Whole-wheat paratha, spiced potato filling, butter', available: true },
  { id: 'm10', name: 'Masala Omelette', category: 'Breakfast', price: 250, desc: 'Three eggs, onion, tomato, green chilli, toast', available: true },
  { id: 'm11', name: 'French Toast', category: 'Breakfast', price: 350, desc: 'Egg-dipped brioche, honey and seasonal fruit', available: true },
  { id: 'm12', name: 'Desi Breakfast', category: 'Breakfast', price: 550, desc: 'Paratha, omelette, channay and chai — the full plate', available: true },
  { id: 'm13', name: 'Chicken Sandwich', category: 'Breakfast', price: 450, desc: 'Grilled chicken, garlic mayo, toasted bread', available: true },
  /* Pastry case */
  { id: 'm14', name: 'Butter Croissant', category: 'Pastry Case', price: 300, desc: 'Baked in-house every morning, flaky and warm', available: true },
  { id: 'm15', name: 'Chocolate Brownie', category: 'Pastry Case', price: 250, desc: 'Dark chocolate, walnut, served warm', available: true },
  { id: 'm16', name: 'Banana Bread', category: 'Pastry Case', price: 280, desc: 'A thick slice, toasted, with salted butter', available: true },
  { id: 'm17', name: 'Chocolate Muffin', category: 'Pastry Case', price: 260, desc: 'Cocoa muffin with a molten centre', available: true }
];

var CATEGORIES = ['Espresso & Coffee', 'Breakfast', 'Pastry Case'];

/* ================= Pure logic (unit-tested) ================= */

var ORDER_FLOW = ['new', 'preparing', 'ready', 'collected'];
var PREP_MIN_PER_ORDER = 7; // average minutes the bar adds per order ahead

/* Cart lines: [{ price, qty }] -> total in Rs. */
function cartTotal(lines) {
  return lines.reduce(function (s, l) { return s + (l.price || 0) * (l.qty || 0); }, 0);
}

function newOrderRef(existing) {
  var ref;
  do { ref = 'CG-' + Math.floor(1000 + Math.random() * 9000); }
  while (existing.some(function (o) { return o.ref === ref; }));
  return ref;
}

/* Queue flow: new -> preparing -> ready -> collected. Cancelled and
   collected are terminal. Returns the next status, or null. */
function nextStatus(status) {
  var i = ORDER_FLOW.indexOf(status);
  if (i === -1 || i === ORDER_FLOW.length - 1) return null;
  return ORDER_FLOW[i + 1];
}

function canAdvance(status) { return nextStatus(status) !== null; }

/* Orders still on the board (not collected, not cancelled). */
function activeOrders(orders) {
  return orders.filter(function (o) { return o.status !== 'collected' && o.status !== 'cancelled'; });
}

function ordersForDate(orders, date) {
  return orders.filter(function (o) { return o.date === date; });
}

/* Sales = every non-cancelled order placed that day. Guests pay at the
   till when they order, so an order counts from the moment it is placed. */
function daySales(orders, date) {
  return ordersForDate(orders, date)
    .filter(function (o) { return o.status !== 'cancelled'; })
    .reduce(function (s, o) { return s + (o.total || 0); }, 0);
}

function dayOrderCount(orders, date) {
  return ordersForDate(orders, date).filter(function (o) { return o.status !== 'cancelled'; }).length;
}

function averageBill(orders, date) {
  var n = dayOrderCount(orders, date);
  return n === 0 ? 0 : Math.round(daySales(orders, date) / n);
}

/* Best seller for a date: the item with the most units sold across
   non-cancelled orders. Returns { name, qty, revenue } or null. */
function bestSeller(orders, date) {
  var tally = {};
  ordersForDate(orders, date).forEach(function (o) {
    if (o.status === 'cancelled') return;
    o.items.forEach(function (line) {
      var t = tally[line.name] || { name: line.name, qty: 0, revenue: 0 };
      t.qty += line.qty;
      t.revenue += line.price * line.qty;
      tally[line.name] = t;
    });
  });
  var best = null;
  Object.keys(tally).forEach(function (k) {
    if (!best || tally[k].qty > best.qty) best = tally[k];
  });
  return best;
}

/* Sales split by menu category for a date: { category: { qty, revenue } }. */
function salesByCategory(orders, menuById, date) {
  var out = {};
  ordersForDate(orders, date).forEach(function (o) {
    if (o.status === 'cancelled') return;
    o.items.forEach(function (line) {
      var item = menuById[line.itemId];
      var cat = item ? item.category : 'Other';
      var t = out[cat] || { qty: 0, revenue: 0 };
      t.qty += line.qty;
      t.revenue += line.price * line.qty;
      out[cat] = t;
    });
  });
  return out;
}

/* Estimated wait for an order: orders still ahead of it in the queue
   (new or preparing, placed earlier) x average prep minutes. */
function orderWaitMinutes(orders, ref) {
  var mine = orders.find(function (o) { return o.ref === ref; });
  if (!mine || mine.status !== 'new' && mine.status !== 'preparing') return 0;
  var ahead = orders.filter(function (o) {
    return (o.status === 'new' || o.status === 'preparing') &&
      o.ref !== ref && o.createdAt <= mine.createdAt;
  }).length;
  return ahead * PREP_MIN_PER_ORDER;
}

/* End-of-day summary for a date. */
function dailyClose(orders, menuById, date) {
  var list = ordersForDate(orders, date).filter(function (o) { return o.status !== 'cancelled'; });
  return {
    date: date,
    total: daySales(orders, date),
    orders: list.length,
    average: averageBill(orders, date),
    best: bestSeller(orders, date),
    byCategory: salesByCategory(orders, menuById, date),
    cancelled: ordersForDate(orders, date).filter(function (o) { return o.status === 'cancelled'; }).length
  };
}

/* ---- Menu editor (pure, on arrays) ---- */

function addMenuItem(menu, item) {
  var id = 'm' + Date.now().toString(36);
  var next = menu.slice();
  next.push({
    id: id,
    name: String(item.name || '').trim(),
    category: item.category || 'Espresso & Coffee',
    price: Math.max(0, Math.round(Number(item.price) || 0)),
    desc: String(item.desc || '').trim(),
    available: item.available !== false
  });
  return next;
}

function updateMenuItem(menu, id, patch) {
  return menu.map(function (m) {
    if (m.id !== id) return m;
    var out = Object.assign({}, m);
    if (patch.name !== undefined) out.name = String(patch.name).trim();
    if (patch.category !== undefined) out.category = patch.category;
    if (patch.price !== undefined) out.price = Math.max(0, Math.round(Number(patch.price) || 0));
    if (patch.desc !== undefined) out.desc = String(patch.desc).trim();
    if (patch.available !== undefined) out.available = !!patch.available;
    return out;
  });
}

function toggleMenuItem(menu, id) {
  return menu.map(function (m) {
    return m.id === id ? Object.assign({}, m, { available: !m.available }) : m;
  });
}

/* ---- CSV export ---- */

function csvEscape(v) {
  var s = String(v === undefined || v === null ? '' : v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

/* One row per order: ref, date, time, customer, type, items, total, status. */
function ordersToCsv(orders) {
  var header = ['Order', 'Date', 'Time', 'Customer', 'Type', 'Items', 'Total (Rs)', 'Status'];
  var lines = [header.map(csvEscape).join(',')];
  orders.forEach(function (o) {
    var items = o.items.map(function (l) { return l.qty + 'x ' + l.name; }).join('; ');
    lines.push([
      o.ref, o.date, o.time, o.name, o.type, items, o.total, o.status
    ].map(csvEscape).join(','));
  });
  return lines.join('\n') + '\n';
}

function formatRs(n) { return 'Rs ' + Number(n).toLocaleString('en-PK'); }

function todayStr() {
  var d = new Date();
  return d.getFullYear() + '-' +
    String(d.getMonth() + 1).padStart(2, '0') + '-' +
    String(d.getDate()).padStart(2, '0');
}

function addDaysStr(dateStr, n) {
  var d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return d.getFullYear() + '-' +
    String(d.getMonth() + 1).padStart(2, '0') + '-' +
    String(d.getDate()).padStart(2, '0');
}

function timeNowStr() {
  var d = new Date();
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

/* ================= State ================= */

var STORE_KEY = 'daily-grind-v1';

function menuById(state) {
  var m = {};
  state.menu.forEach(function (item) { m[item.id] = item; });
  return m;
}

function itemById(state, id) {
  return state.menu.find(function (item) { return item.id === id; });
}

function orderByRef(state, ref) {
  return state.orders.find(function (o) { return o.ref === String(ref).toUpperCase().trim(); }) || null;
}

/* ================= Today's specials ================= */

/* A special is a menu item at a kinder price for today, with a note
   for the board. Guests pay the special price at the counter. */
var SEED_SPECIALS = [
  { id: 'sp1', itemId: 'm8', price: 180, note: 'Morning karak, Rs 40 off the usual price' },
  { id: 'sp2', itemId: 'm12', price: 490, note: 'The full desi plate, Rs 60 off today' }
];

/* Specials joined to their menu items, only where the item is still
   on the menu. Each carries its usual price and what it saves. */
function activeSpecials(state) {
  return (state.specials || []).map(function (sp) {
    var item = itemById(state, sp.itemId);
    if (!item || !item.available) return null;
    return { id: sp.id, itemId: sp.itemId, name: item.name, desc: item.desc,
      category: item.category, price: sp.price, usual: item.price,
      saving: item.price - sp.price, note: sp.note || '' };
  }).filter(Boolean);
}

/* Replace the day's specials. At most three, each naming a menu item
   at a price below its menu price. Returns false and changes nothing
   on a bad entry; an empty list clears the board. */
function setSpecials(state, specials) {
  if (!Array.isArray(specials) || specials.length > 3) return false;
  var clean = [];
  for (var i = 0; i < specials.length; i++) {
    var sp = specials[i];
    var item = itemById(state, sp.itemId);
    var price = Math.round(Number(sp.price));
    if (!item || !isFinite(price) || price <= 0 || price >= item.price) return false;
    clean.push({ id: sp.id || ('sp' + (i + 1)), itemId: sp.itemId, price: price, note: String(sp.note || '') });
  }
  state.specials = clean;
  return true;
}

function seedState() {
  var today = todayStr();
  var yesterday = addDaysStr(today, -1);
  var now = Date.now();
  function order(ref, name, type, lines, date, time, status, minutesAgo) {
    return {
      id: 'o-' + ref.toLowerCase(),
      ref: ref, name: name, phone: '', type: type,
      items: lines.map(function (l) {
        var item = MENU.find(function (m) { return m.id === l[0]; });
        return { itemId: item.id, name: item.name, price: item.price, qty: l[1] };
      }),
      total: lines.reduce(function (s, l) {
        return s + MENU.find(function (m) { return m.id === l[0]; }).price * l[1];
      }, 0),
      date: date, time: time, status: status, createdAt: now - minutesAgo * 60000
    };
  }
  return {
    menu: JSON.parse(JSON.stringify(MENU)),
    orders: [
      order('CG-1041', 'Ayesha Khan', 'counter', [['m3', 1], ['m14', 1]], today, '08:12', 'collected', 150),
      order('CG-1042', 'Bilal Ahmed', 'takeaway', [['m2', 2]], today, '08:40', 'collected', 122),
      order('CG-1043', 'Hassan Raza', 'counter', [['m4', 1], ['m15', 2]], today, '09:05', 'ready', 97),
      order('CG-1044', 'Fatima Noor', 'takeaway', [['m3', 1], ['m16', 1]], today, '09:20', 'preparing', 82),
      order('CG-1045', 'Usman Tariq', 'counter', [['m1', 1], ['m9', 1], ['m8', 1]], today, '09:31', 'new', 71),
      order('CG-1046', 'Zain Malik', 'takeaway', [['m6', 1]], today, '09:38', 'new', 64),
      order('CG-1035', 'Danish Iqbal', 'counter', [['m2', 1], ['m11', 1]], yesterday, '17:45', 'collected', 1440 + 300),
      order('CG-1036', 'Maryam Siddiqui', 'takeaway', [['m3', 2], ['m17', 2]], yesterday, '18:20', 'collected', 1440 + 265),
      order('CG-1037', 'Ali Nawaz', 'counter', [['m12', 1], ['m8', 2]], yesterday, '18:55', 'cancelled', 1440 + 230)
    ],
    specials: JSON.parse(JSON.stringify(SEED_SPECIALS)),
    settings: {
      name: 'The Daily Grind Café', city: 'Lahore', area: 'MM Alam Road, Gulberg III',
      phone: '0325-5550100', open: '08:00', close: '23:00'
    }
  };
}

function loadState() {
  try {
    var raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      var s = JSON.parse(raw);
      if (s && Array.isArray(s.menu) && Array.isArray(s.orders)) {
        if (!s.settings) s.settings = seedState().settings;
        if (!Array.isArray(s.specials)) s.specials = JSON.parse(JSON.stringify(SEED_SPECIALS));
        return s;
      }
    }
  } catch (e) { /* fall through to seed */ }
  return seedState();
}

function saveState(state) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* storage full/blocked */ }
}

/* Node export for the logic tests; harmless in the browser. */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    ROLES: ROLES, ROLE_PERMS: ROLE_PERMS, MENU: MENU, CATEGORIES: CATEGORIES,
    ORDER_FLOW: ORDER_FLOW, PREP_MIN_PER_ORDER: PREP_MIN_PER_ORDER,
    roleForPin: roleForPin, roleCan: roleCan,
    cartTotal: cartTotal, newOrderRef: newOrderRef,
    nextStatus: nextStatus, canAdvance: canAdvance,
    activeOrders: activeOrders, ordersForDate: ordersForDate,
    daySales: daySales, dayOrderCount: dayOrderCount, averageBill: averageBill,
    bestSeller: bestSeller, salesByCategory: salesByCategory,
    orderWaitMinutes: orderWaitMinutes, dailyClose: dailyClose,
    addMenuItem: addMenuItem, updateMenuItem: updateMenuItem, toggleMenuItem: toggleMenuItem,
    csvEscape: csvEscape, ordersToCsv: ordersToCsv,
    formatRs: formatRs, todayStr: todayStr, addDaysStr: addDaysStr, timeNowStr: timeNowStr,
    seedState: seedState, menuById: menuById, itemById: itemById, orderByRef: orderByRef,
    SEED_SPECIALS: SEED_SPECIALS, activeSpecials: activeSpecials, setSpecials: setSpecials
  };
}
