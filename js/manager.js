/* The Daily Grind Café — manager dashboard: today's sales, orders inbox,
   menu editor, sales history + CSV export, daily close. Manager PIN only. */
'use strict';

(function () {
  var state = loadState();
  var today = todayStr();
  var loginEl = document.getElementById('login');
  var dashEl = document.getElementById('dashboard');
  var loginForm = document.getElementById('login-form');
  var pinInput = document.getElementById('pin');
  var loginError = document.getElementById('login-error');

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  loginForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var role = roleForPin(pinInput.value);
    if (role !== 'manager') {
      loginError.style.display = '';
      loginError.textContent = role
        ? 'The ' + ROLES[role].label + ' PIN opens the counter board, not the manager dashboard.'
        : 'That PIN does not match any role. Only the Manager PIN opens this page.';
      pinInput.select();
      return;
    }
    loginError.style.display = 'none';
    setStaffRole('manager');
    loginEl.style.display = 'none';
    dashEl.style.display = '';
    render();
    showToast('Signed in as Manager.');
  });

  document.getElementById('sign-out').addEventListener('click', function () {
    setStaffRole(null);
    dashEl.style.display = 'none';
    loginEl.style.display = '';
    pinInput.value = '';
  });

  function render() {
    var menuMap = menuById(state);
    var best = bestSeller(state.orders, today);

    document.getElementById('k-sales').textContent = formatRs(daySales(state.orders, today));
    document.getElementById('k-orders').textContent = dayOrderCount(state.orders, today);
    document.getElementById('k-avg').textContent = formatRs(averageBill(state.orders, today));
    document.getElementById('k-best').textContent = best ? best.name + ' (' + best.qty + ')' : '—';

    /* Orders inbox, newest first. */
    var todays = ordersForDate(state.orders, today)
      .slice().sort(function (a, b) { return b.createdAt - a.createdAt; });
    var inbox = document.getElementById('orders-body');
    inbox.innerHTML = todays.length ? todays.map(function (o) {
      return '<tr><td><b>' + o.ref + '</b></td><td>' + esc(o.name) + '</td><td>' + esc(o.phone || '—') + '</td><td>' + o.time +
        '</td><td>' + (o.type === 'takeaway' ? 'Takeaway' : 'Dine-in') +
        '</td><td>' + o.items.map(function (l) { return l.qty + '× ' + esc(l.name); }).join(', ') +
        '</td><td>' + formatRs(o.total) + '</td><td><span class="status ' + o.status + '">' + o.status + '</span></td></tr>';
    }).join('') : '<tr><td colspan="8" class="muted">No orders yet today.</td></tr>';

    /* Sales history: last 7 days, newest first. */
    var hist = document.getElementById('history-body');
    var rows = [];
    for (var d = 0; d < 7; d++) {
      var date = addDaysStr(today, -d);
      var n = dayOrderCount(state.orders, date);
      if (n === 0 && d > 0) continue;
      rows.push('<tr><td>' + date + '</td><td>' + n + '</td><td>' + formatRs(daySales(state.orders, date)) +
        '</td><td>' + formatRs(averageBill(state.orders, date)) + '</td></tr>');
    }
    hist.innerHTML = rows.join('');

    /* Daily close summary. */
    var close = dailyClose(state.orders, menuMap, today);
    var closeEl = document.getElementById('close-summary');
    var catRows = Object.keys(close.byCategory).map(function (c) {
      return '<div class="row"><span>' + esc(c) + ' (' + close.byCategory[c].qty + ' items)</span><span>' +
        formatRs(close.byCategory[c].revenue) + '</span></div>';
    }).join('');
    closeEl.innerHTML =
      '<div class="row"><span>Total sales today</span><span><b>' + formatRs(close.total) + '</b></span></div>' +
      '<div class="row"><span>Orders</span><span>' + close.orders + '</span></div>' +
      '<div class="row"><span>Average bill</span><span>' + formatRs(close.average) + '</span></div>' +
      '<div class="row"><span>Best seller</span><span>' + (close.best ? esc(close.best.name) + ' × ' + close.best.qty : '—') + '</span></div>' +
      '<div class="row"><span>Cancelled</span><span>' + close.cancelled + '</span></div>' +
      (catRows ? '<div class="row total"><span>By category</span><span></span></div>' + catRows : '');

    renderMenuEditor();
    renderSpecials();
  }

  /* ---- Menu editor ---- */

  function renderMenuEditor() {
    var list = document.getElementById('menu-list');
    list.innerHTML = state.menu.map(function (m) {
      return '<div class="queue-item"><div><b>' + esc(m.name) + '</b> ' +
        '<span class="status ' + (m.available ? 'collected' : 'cancelled') + '">' + (m.available ? 'On the menu' : 'Sold out') + '</span><br>' +
        '<span class="muted small">' + esc(m.category) + ' · ' + esc(m.desc) + '</span></div>' +
        '<div><span class="price" style="font-family:var(--font-display);font-size:1.15rem">' + formatRs(m.price) + '</span> ' +
        '<button type="button" class="mini-btn" data-edit="' + m.id + '">Edit price</button> ' +
        '<button type="button" class="mini-btn" data-toggle="' + m.id + '">' + (m.available ? 'Mark sold out' : 'Back on menu') + '</button></div></div>';
    }).join('');
    list.querySelectorAll('[data-toggle]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.menu = toggleMenuItem(state.menu, b.getAttribute('data-toggle'));
        saveState(state);
        render();
        showToast('Menu updated.');
      });
    });
    list.querySelectorAll('[data-edit]').forEach(function (b) {
      b.addEventListener('click', function () {
        var item = itemById(state, b.getAttribute('data-edit'));
        var price = window.prompt('New price for ' + item.name + ' (Rs):', String(item.price));
        if (price === null) return;
        var n = Math.round(Number(price));
        if (!isFinite(n) || n <= 0) { showToast('That is not a valid price.'); return; }
        state.menu = updateMenuItem(state.menu, item.id, { price: n });
        saveState(state);
        render();
        showToast(item.name + ' is now ' + formatRs(n) + '.');
      });
    });
  }

  document.getElementById('add-item-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var name = document.getElementById('new-name').value.trim();
    var price = Math.round(Number(document.getElementById('new-price').value));
    var category = document.getElementById('new-category').value;
    var desc = document.getElementById('new-desc').value.trim();
    if (!name) { showToast('Give the item a name.'); return; }
    if (!isFinite(price) || price <= 0) { showToast('Give the item a price in Rs.'); return; }
    state.menu = addMenuItem(state.menu, { name: name, price: price, category: category, desc: desc });
    saveState(state);
    e.target.reset();
    render();
    showToast(name + ' added to the menu.');
  });

  /* ---- Today's specials ---- */

  function renderSpecials() {
    var list = document.getElementById('specials-list');
    var specials = activeSpecials(state);
    list.innerHTML = specials.length ? specials.map(function (sp) {
      var img = sp.photo
        ? '<img class="thumb" src="' + esc(sp.photo) + '" alt="' + esc(sp.name) + '" loading="lazy">'
        : '';
      return '<div class="queue-item"><div class="qi-main">' + img + '<div><b>' + esc(sp.name) + '</b> ' +
        '<span class="status collected">Save ' + formatRs(sp.saving) + '</span><br>' +
        '<span class="muted small">' + esc(sp.category) + ' · ' + esc(sp.note || sp.desc) + '</span></div></div>' +
        '<div><span class="price" style="font-family:var(--font-display);font-size:1.15rem">' + formatRs(sp.price) +
        '</span> <s class="muted">' + formatRs(sp.usual) + '</s> ' +
        '<button type="button" class="mini-btn" data-remove-special="' + sp.id + '">Remove</button></div></div>';
    }).join('') : '<p class="muted">No specials today — add one below and it shows on the website at once.</p>';
    list.querySelectorAll('[data-remove-special]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-remove-special');
        state.specials = (state.specials || []).filter(function (sp) { return sp.id !== id; });
        saveState(state);
        render();
        showToast('Special removed.');
      });
    });
    var sel = document.getElementById('special-item');
    var current = activeSpecials(state).map(function (sp) { return sp.itemId; });
    sel.innerHTML = state.menu.filter(function (m) { return m.available && current.indexOf(m.id) === -1; })
      .map(function (m) { return '<option value="' + m.id + '">' + esc(m.name) + ' — ' + formatRs(m.price) + '</option>'; }).join('');
  }

  document.getElementById('add-special-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var itemId = document.getElementById('special-item').value;
    var price = Math.round(Number(document.getElementById('special-price').value));
    var note = document.getElementById('special-note').value.trim();
    var item = itemById(state, itemId);
    if (!item) { showToast('Pick a menu item first.'); return; }
    if (!isFinite(price) || price <= 0 || price >= item.price) {
      showToast('A special must cost less than the menu price (' + formatRs(item.price) + ').');
      return;
    }
    var next = (state.specials || []).slice();
    next.push({ id: 'sp' + Date.now().toString(36), itemId: itemId, price: price, note: note });
    if (!setSpecials(state, next)) { showToast('At most three specials — remove one first.'); return; }
    saveState(state);
    e.target.reset();
    render();
    showToast(item.name + ' is today\'s special at ' + formatRs(price) + '.');
  });

  /* ---- CSV export ---- */

  document.getElementById('export-csv').addEventListener('click', function () {
    var todays = ordersForDate(state.orders, today)
      .slice().sort(function (a, b) { return a.createdAt - b.createdAt; });
    var csv = ordersToCsv(todays);
    var blob = new Blob([csv], { type: 'text/csv' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'daily-grind-sales-' + today + '.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast('Sales CSV downloaded (' + todays.length + ' orders).');
  });

  /* Already signed in as manager this tab? Go straight in. */
  if (staffRole() === 'manager') {
    loginEl.style.display = 'none';
    dashEl.style.display = '';
    render();
  }
})();
