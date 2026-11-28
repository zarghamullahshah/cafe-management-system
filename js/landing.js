/* The Daily Grind Café — landing page wiring.
   The menu cards and stats are in the HTML itself; this file only
   wires the live queue line and the light nav over the photo hero. */
'use strict';

(function () {
  var state = loadState();
  var today = todayStr();

  /* Light nav text while the photo hero fills the screen; common.js
     swaps it to the solid bar once the page is scrolled. */
  var nav = document.getElementById('nav');
  if (nav) nav.classList.add('on-photo');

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
