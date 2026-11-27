/* The Daily Grind Café — track an order by its CG-#### number. */
'use strict';

(function () {
  var state = loadState();
  var form = document.getElementById('track-form');
  var input = document.getElementById('track-ref');
  var result = document.getElementById('track-result');
  var empty = document.getElementById('track-empty');

  var STEPS = [
    { key: 'new', title: 'Order received', note: 'Your order is in the queue at the counter.' },
    { key: 'preparing', title: 'Being prepared', note: 'The barista is on it — coffee brewing, pastry warming.' },
    { key: 'ready', title: 'Ready to collect', note: 'Come to the counter and give your order number.' },
    { key: 'collected', title: 'Collected', note: 'Enjoy — see you tomorrow.' }
  ];

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function show(order) {
    var idx = ORDER_FLOW.indexOf(order.status);
    result.style.display = '';
    empty.style.display = 'none';
    document.getElementById('t-ref').textContent = order.ref;
    document.getElementById('t-name').textContent = order.name;
    document.getElementById('t-type').textContent = order.type === 'takeaway' ? 'Takeaway' : 'Dine-in at the counter';
    document.getElementById('t-total').textContent = formatRs(order.total);
    document.getElementById('t-items').textContent =
      order.items.map(function (l) { return l.qty + ' × ' + l.name; }).join(', ');
    var wait = document.getElementById('t-wait');
    if (order.status === 'cancelled') {
      wait.textContent = 'This order was cancelled at the counter.';
    } else if (order.status === 'collected') {
      wait.textContent = 'Collected — thank you.';
    } else if (order.status === 'ready') {
      wait.textContent = 'Ready now — please collect it from the counter.';
    } else {
      var mins = orderWaitMinutes(state.orders, order.ref);
      wait.textContent = 'About ' + mins + ' minutes until it is ready.';
    }
    document.getElementById('t-status').textContent =
      order.status.charAt(0).toUpperCase() + order.status.slice(1);
    document.getElementById('t-status').className = 'status ' + order.status;

    var tl = document.getElementById('t-timeline');
    if (order.status === 'cancelled') {
      tl.innerHTML = '<li class="now"><span class="dot">✕</span><div><b>Cancelled</b><span>This order was cancelled at the counter.</span></div></li>';
    } else {
      tl.innerHTML = STEPS.map(function (s, i) {
        var cls = i < idx ? 'done' : (i === idx ? 'now' : '');
        var mark = i < idx ? '✓' : (i + 1);
        return '<li class="' + cls + '"><span class="dot">' + mark + '</span><div><b>' + s.title + '</b><span>' + s.note + '</span></div></li>';
      }).join('');
    }
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var order = orderByRef(state, input.value);
    if (!order) {
      result.style.display = 'none';
      empty.style.display = '';
      empty.textContent = 'No order found for ' + input.value.toUpperCase() +
        '. Check the number on your receipt — it looks like CG-1041.';
      return;
    }
    show(order);
  });

  /* Deep link from the order confirmation page: track.html?ref=CG-1045 */
  var params = new URLSearchParams(location.search);
  var ref = params.get('ref');
  if (ref) {
    input.value = ref.toUpperCase();
    var order = orderByRef(state, ref);
    if (order) show(order);
  }
})();
