/* The Daily Grind Café — counter board: PIN login, live queue,
   new -> preparing -> ready -> collected. */
'use strict';

(function () {
  var state = loadState();
  var today = todayStr();
  var loginEl = document.getElementById('login');
  var boardEl = document.getElementById('board');
  var loginForm = document.getElementById('login-form');
  var pinInput = document.getElementById('pin');
  var loginError = document.getElementById('login-error');

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function enter(role) {
    setStaffRole(role);
    loginEl.style.display = 'none';
    boardEl.style.display = '';
    document.getElementById('role-label').textContent =
      ROLES[role].label + ' — signed in';
    render();
  }

  loginForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var role = roleForPin(pinInput.value);
    if (!role) {
      loginError.style.display = '';
      loginError.textContent = 'That PIN does not match any role. Check the list on this page.';
      pinInput.select();
      return;
    }
    loginError.style.display = 'none';
    enter(role);
    showToast('Signed in as ' + ROLES[role].label + '.');
  });

  document.getElementById('sign-out').addEventListener('click', function () {
    setStaffRole(null);
    boardEl.style.display = 'none';
    loginEl.style.display = '';
    pinInput.value = '';
  });

  function advance(id) {
    var order = state.orders.find(function (o) { return o.id === id; });
    if (!order) return;
    var next = nextStatus(order.status);
    if (!next) return;
    order.status = next;
    saveState(state);
    render();
    showToast(order.ref + ' moved to ' + next + '.');
  }

  function cancel(id) {
    var order = state.orders.find(function (o) { return o.id === id; });
    if (!order || order.status === 'collected' || order.status === 'cancelled') return;
    if (!window.confirm('Cancel ' + order.ref + ' (' + order.name + ', ' + formatRs(order.total) + ')?')) return;
    order.status = 'cancelled';
    saveState(state);
    render();
    showToast(order.ref + ' cancelled.');
  }

  function render() {
    var todays = state.orders.filter(function (o) { return o.date === today; });
    var active = activeOrders(todays).sort(function (a, b) { return a.createdAt - b.createdAt; });
    var done = todays.filter(function (o) { return o.status === 'collected'; });

    document.getElementById('q-count').textContent = active.length;
    document.getElementById('q-ready').textContent =
      todays.filter(function (o) { return o.status === 'ready'; }).length;
    document.getElementById('q-sales').textContent = formatRs(daySales(state.orders, today));
    document.getElementById('q-wait').textContent = '~' + queueWaitMinutes(state.orders, today) + ' min';

    var list = document.getElementById('queue-list');
    if (!active.length) {
      list.innerHTML = '<p class="muted">Queue is clear. New orders will appear here as guests place them.</p>';
    } else {
      list.innerHTML = active.map(function (o, i) {
        var next = nextStatus(o.status);
        var action = next
          ? '<button type="button" class="mini-btn primary" data-advance="' + o.id + '">Mark ' + next + '</button>'
          : '';
        var cancelBtn = '<button type="button" class="mini-btn" data-cancel="' + o.id + '">Cancel</button>';
        return '<div class="queue-item"><div><span class="order-ref">' + o.ref + '</span> ' +
          '<span class="status ' + o.status + '">' + o.status + '</span><br>' +
          '<span class="muted small">' + esc(o.name) + (o.phone ? ' · ' + esc(o.phone) : '') +
          ' · ' + (o.type === 'takeaway' ? 'Takeaway' : 'Dine-in') +
          ' · ' + o.time + ' · ' + o.items.map(function (l) { return l.qty + '× ' + esc(l.name); }).join(', ') +
          ' — <b>' + formatRs(o.total) + '</b></span></div>' +
          '<div>' + action + cancelBtn + '</div></div>';
      }).join('');
    }
    list.querySelectorAll('[data-advance]').forEach(function (b) {
      b.addEventListener('click', function () { advance(b.getAttribute('data-advance')); });
    });
    list.querySelectorAll('[data-cancel]').forEach(function (b) {
      b.addEventListener('click', function () { cancel(b.getAttribute('data-cancel')); });
    });

    var doneEl = document.getElementById('done-list');
    doneEl.innerHTML = done.length ? done.map(function (o) {
      return '<div class="queue-item"><div><span class="order-ref">' + o.ref + '</span> ' +
        '<span class="status collected">collected</span><br>' +
        '<span class="muted small">' + esc(o.name) + ' · ' + o.time + ' — ' + formatRs(o.total) + '</span></div></div>';
    }).join('') : '<p class="muted">Nothing collected yet today.</p>';

    /* Keep the board fresh: a guest order on another tab shows up. */
    if (!render._timer) {
      render._timer = setInterval(function () {
        var fresh = loadState();
        if (JSON.stringify(fresh.orders) !== JSON.stringify(state.orders)) {
          state = fresh;
          render();
        }
      }, 5000);
    }
  }

  /* Already signed in this tab? Go straight to the board. */
  var role = staffRole();
  if (role && roleCan(role, 'queue')) enter(role);
})();
