/* The Daily Grind Café — landing page wiring.
   The menu cards and stats are in the HTML itself; this file only
   wires the live queue line. */
'use strict';

(function () {
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  var state = loadState();
  var today = todayStr();

  /* Today's specials — the manager sets them each morning. */
  var specialsEl = document.getElementById('specials-list');
  if (specialsEl) {
    var specials = activeSpecials(state);
    specialsEl.innerHTML = specials.length ? specials.map(function (sp, i) {
      return '<article class="card rv in">' +
        '<span class="cat">' + esc(sp.category) + '</span>' +
        '<div class="row"><h3>' + esc(sp.name) + '</h3><span class="price">' + formatRs(sp.price) +
        ' <s class="muted">' + formatRs(sp.usual) + '</s></span></div>' +
        '<p class="meta">' + esc(sp.desc) + '</p>' +
        (sp.note ? '<p class="meta">' + esc(sp.note) + '</p>' : '') +
        '</article>';
    }).join('') : '<p class="lede">No specials today — the full menu is on the board.</p>';
  }

  /* Today's queue line. */
  var line = document.getElementById('queue-line');
  if (line) {
    var n = activeOrders(state.orders.filter(function (o) { return o.date === today; })).length;
    line.textContent = n === 0
      ? 'The counter is clear right now — order and it will be ready in about ' +
        PREP_MIN_PER_ORDER + ' minutes.'
      : n + (n === 1 ? ' order is' : ' orders are') + ' in the queue right now — about ' +
        (n * PREP_MIN_PER_ORDER) + ' minutes from order to cup.';
  }
})();
