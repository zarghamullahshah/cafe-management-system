/* The Daily Grind Café — landing page wiring.
   The menu cards and stats are in the HTML itself; this file only
   wires the live numbers and the queue line — every number it prints
   comes from the store, so the hero, the queue line, the confirmation
   and the counter board can never disagree. */
'use strict';

(function () {
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  var ICONS = {
    tag: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M21.41 11.58l-9-9C12.05 2.22 11.55 2 11 2H4c-1.1 0-2 .9-2 2v7c0 .55.22 1.05.59 1.42l9 9c.36.36.86.58 1.41.58.55 0 1.05-.22 1.41-.59l7-7c.37-.36.59-.86.59-1.41 0-.55-.23-1.06-.59-1.42zM5.5 7C4.67 7 4 6.33 4 5.5S4.67 4 5.5 4 7 4.67 7 5.5 6.33 7 5.5 7z"/></svg>'
  };

  var state = loadState();
  var today = todayStr();

  /* Hero stats — computed from the menu and the queue, never hard-coded.
     (common.js animates .count elements on first view; it reads
     data-count when the element intersects, which happens after this
     script runs, so setting the value here wins.) */
  function setStat(id, value) {
    var el = document.getElementById(id);
    if (!el) return;
    el.setAttribute('data-count', String(value));
    el.textContent = String(value);
  }
  setStat('stat-wait', queueWaitMinutes(state.orders, today));
  setStat('stat-items', state.menu.filter(function (m) { return m.available; }).length);
  setStat('stat-cheapest', cheapestPrice(state));

  /* Today's specials — the manager sets them each morning. */
  var specialsEl = document.getElementById('specials-list');
  if (specialsEl) {
    var specials = activeSpecials(state);
    specialsEl.innerHTML = specials.length ? specials.map(function (sp, i) {
      var img = sp.photo
        ? '<img src="' + esc(sp.photo) + '" alt="' + esc(sp.name) + '" loading="lazy">'
        : '';
      return '<article class="card photo-card rv in" style="--i:' + i + '">' + img +
        '<div class="photo-body">' +
        '<span class="cat">' + ICONS.tag + esc(sp.category) + '</span>' +
        '<div class="row"><h3>' + esc(sp.name) + '</h3><span class="price">' + formatRs(sp.price) +
        ' <s class="muted">' + formatRs(sp.usual) + '</s></span></div>' +
        '<p class="meta">' + esc(sp.desc) + '</p>' +
        (sp.note ? '<p class="meta">' + esc(sp.note) + '</p>' : '') +
        '</div></article>';
    }).join('') : '<p class="lede">No specials today — the full menu is on the board.</p>';
  }

  /* Today's queue line — the same wait number as the hero stat. */
  var line = document.getElementById('queue-line');
  if (line) {
    var waiting = waitingOrders(state.orders, today).length;
    var wait = queueWaitMinutes(state.orders, today);
    line.textContent = waiting === 0
      ? 'The counter is clear right now — order and it will be ready in about ' +
        wait + ' minutes.'
      : waiting + (waiting === 1 ? ' order is' : ' orders are') + ' ahead of you in the queue right now — about ' +
        wait + ' minutes from order to cup.';
  }
})();
