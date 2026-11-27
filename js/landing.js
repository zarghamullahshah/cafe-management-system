/* The Daily Grind Café — landing page wiring. */
'use strict';

(function () {
  var state = loadState();
  var today = todayStr();

  /* Hero mockup: the live counter board, cropped at the fold. */
  var board = document.getElementById('mockup-list');
  if (board) {
    var active = activeOrders(state.orders.filter(function (o) { return o.date === today; }))
      .sort(function (a, b) { return a.createdAt - b.createdAt; })
      .slice(0, 3);
    var label = { new: 'New order', preparing: 'Brewing now', ready: 'Ready to collect' };
    var pillClass = { new: '', preparing: 'now', ready: 'done' };
    board.innerHTML = active.length ? active.map(function (o) {
      return '<div class="mockup-card"><div class="who"><b>' + o.ref + ' · ' + esc(o.name) +
        '</b><span>' + o.items.map(function (l) { return l.qty + '× ' + esc(l.name); }).join(', ') +
        ' — ' + formatRs(o.total) + '</span></div><span class="pill ' +
        (pillClass[o.status] || '') + '">' + (label[o.status] || o.status) + '</span></div>';
    }).join('') : '<div class="mockup-card"><div class="who"><b>No orders in the queue</b><span>Fresh morning — the first order is yours.</span></div></div>';
    var q = document.getElementById('mockup-queue');
    if (q) q.textContent = active.length;
    var ready = state.orders.filter(function (o) { return o.date === today && o.status === 'ready'; }).length;
    var r = document.getElementById('mockup-ready');
    if (r) r.textContent = ready;
  }

  /* Menu preview on the landing page. */
  var grid = document.getElementById('menu-grid');
  if (grid) {
    var picks = state.menu.filter(function (m) { return m.available; }).slice(0, 6);
    grid.innerHTML = picks.map(function (m, i) {
      return '<div class="card menu-card rv" style="--i:' + (i % 3) + '">' +
        '<span class="cat">' + esc(m.category) + '</span>' +
        '<div class="row"><h3>' + esc(m.name) + '</h3><span class="price">' + formatRs(m.price) + '</span></div>' +
        '<p class="meta">' + esc(m.desc) + '</p></div>';
    }).join('');
  }

  /* Today's queue line. */
  var line = document.getElementById('queue-line');
  if (line) {
    var n = activeOrders(state.orders.filter(function (o) { return o.date === today; })).length;
    line.textContent = n === 0
      ? 'The counter is clear right now — order and it will be ready in about 7 minutes.'
      : n + (n === 1 ? ' order is' : ' orders are') + ' in the queue right now — about ' +
        (n * PREP_MIN_PER_ORDER) + ' minutes from order to cup.';
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
})();
