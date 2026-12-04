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
    document.getElementById('t-phone').textContent = order.phone
      ? 'Ordered with ' + order.phone
      : '';
    document.getElementById('t-total').textContent = formatRs(order.total);
    document.getElementById('t-items').textContent =
      order.items.map(function (l) { return l.qty + ' × ' + l.name; }).join(', ');
    /* Other orders on the same phone, newest first — tap one to track it. */
    var othersEl = document.getElementById('t-others');
    var others = order.phone ? ordersByPhone(state, order.phone)
      .filter(function (o) { return o.ref !== order.ref; }) : [];
    othersEl.innerHTML = others.length ? '<p class="small muted" style="margin: 1rem 0 .25rem">Your other orders on this number:</p>' +
      others.map(function (o) {
        return '<p class="small" style="margin: 0 0 .25rem"><a href="track.html?ref=' + o.ref + '">' + o.ref +
          '</a> · ' + o.date + ' · ' + formatRs(o.total) + ' · ' + o.status + '</p>';
      }).join('') : '';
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

  /* One box, two ways in: an order number (CG-1045) or the phone
     number the order was placed with. A phone shows the latest
     order on that number. */
  function lookup(raw) {
    var phone = normalizePhone(raw);
    if (phone) return orderByPhone(state, phone);
    return orderByRef(state, raw);
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var order = lookup(input.value);
    if (!order) {
      result.style.display = 'none';
      empty.style.display = '';
      empty.textContent = normalizePhone(input.value)
        ? 'No order found for ' + normalizePhone(input.value) +
          '. Check the number you ordered with.'
        : 'No order found for ' + input.value.toUpperCase() +
          '. Check the number on your receipt — it looks like CG-1041 — or try the phone number you ordered with.';
      return;
    }
    show(order);
  });

  /* Deep links: track.html?ref=CG-1045 from the confirmation page,
     or track.html?phone=0301-5550105 from a texted link. */
  var params = new URLSearchParams(location.search);
  var ref = params.get('ref');
  var phoneParam = params.get('phone');
  if (phoneParam) {
    input.value = normalizePhone(phoneParam) || phoneParam;
    var byPhone = orderByPhone(state, phoneParam);
    if (byPhone) show(byPhone);
  } else if (ref) {
    input.value = ref.toUpperCase();
    var order = orderByRef(state, ref);
    if (order) show(order);
  }
})();
