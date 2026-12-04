/* The Daily Grind Café — order flow: menu -> cart -> order CG-####. */
'use strict';

(function () {
  var state = loadState();
  var cart = {}; /* itemId -> qty */
  var activeCat = CATEGORIES[0];
  var orderType = 'counter';

  var tabsEl = document.getElementById('menu-tabs');
  var gridEl = document.getElementById('menu-grid');
  var cartEl = document.getElementById('cart-lines');
  var totalEl = document.getElementById('cart-total');
  var emptyEl = document.getElementById('cart-empty');
  var placeBtn = document.getElementById('place-order');
  var nameInput = document.getElementById('cust-name');
  var phoneInput = document.getElementById('cust-phone');
  var doneEl = document.getElementById('order-done');
  var formEl = document.getElementById('order-form');

  /* Inline icons (24px, fill currentColor) — one per menu board. */
  var CAT_ICONS = {
    'Espresso & Coffee': '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 3H4v10c0 2.21 1.79 4 4 4h6c2.21 0 4-1.79 4-4v-3h2c1.11 0 2-.89 2-2V5c0-1.11-.89-2-2-2zm0 5h-2V5h2v3zM4 19h16v2H4z"/></svg>',
    'Breakfast': '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.76 4.84l-1.8-1.79-1.41 1.41 1.79 1.79 1.42-1.41zM4 10.5H1v2h3v-2zm9-9.95h-2V3.5h2V.55zm7.45 3.91l-1.41-1.41-1.79 1.79 1.41 1.41 1.79-1.79zm-3.21 13.7l1.79 1.8 1.41-1.41-1.8-1.79-1.4 1.4zM20 10.5v2h3v-2h-3zm-8-5c-3.31 0-6 2.69-6 6s2.69 6 6 6 6-2.69 6-6-2.69-6-6-6zm-1 16.95h2V19.5h-2v2.95zm-7.45-3.91l1.41 1.41 1.79-1.79-1.41-1.41-1.79 1.79z"/></svg>',
    'Pastry Case': '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6c1.11 0 2-.9 2-2 0-.38-.1-.73-.29-1.03L12 0l-1.71 2.97c-.19.3-.29.65-.29 1.03 0 1.1.9 2 2 2zm4.6 9.99l-1.07-1.07-1.08 1.07c-1.3 1.3-3.58 1.31-4.89 0l-1.07-1.07-1.09 1.07C6.75 16.64 5.88 17 4.96 17c-.73 0-1.4-.23-1.96-.61V21c0 .55.45 1 1 1h16c.55 0 1-.45 1-1v-4.61c-.56.38-1.23.61-1.96.61-.92 0-1.79-.36-2.44-1.01zM18 9h-5V7h-2v2H6c-1.66 0-3 1.34-3 3v1.54c0 1.08.88 1.96 1.96 1.96.52 0 1.02-.2 1.38-.57l2.14-2.13 2.13 2.13c.74.74 1.94.74 2.68 0l2.14-2.13 2.13 2.13c.37.37.86.57 1.38.57 1.08 0 1.96-.88 1.96-1.96V12C21 10.34 19.66 9 18 9z"/></svg>'
  };

  /* A menu item's own photo, or its board's photo for items added
     in the manager (which carry no photo of their own). */
  var CATEGORY_PHOTO = {
    'Espresso & Coffee': 'assets/menu-espresso.jpg',
    'Breakfast': 'assets/menu-french-toast.jpg',
    'Pastry Case': 'assets/menu-croissant.jpg'
  };
  function photoFor(m) { return m.photo || CATEGORY_PHOTO[m.category] || ''; }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function cartLines() {
    return Object.keys(cart).map(function (id) {
      var item = itemById(state, id);
      return { itemId: id, name: item.name, price: item.price, qty: cart[id] };
    });
  }

  function renderTabs() {
    tabsEl.innerHTML = CATEGORIES.map(function (c) {
      return '<button type="button" class="tab' + (c === activeCat ? ' on' : '') +
        '" data-cat="' + esc(c) + '">' + (CAT_ICONS[c] || '') + esc(c) + '</button>';
    }).join('');
    tabsEl.querySelectorAll('.tab').forEach(function (b) {
      b.addEventListener('click', function () { activeCat = b.getAttribute('data-cat'); renderTabs(); renderMenu(); });
    });
  }

  function renderMenu() {
    var items = state.menu.filter(function (m) { return m.category === activeCat; });
    gridEl.innerHTML = items.map(function (m) {
      var qty = cart[m.id] || 0;
      var addBtn = m.available
        ? '<button type="button" class="mini-btn primary" data-add="' + m.id + '">' + (qty ? 'Add another' : 'Add to order') + '</button>'
        : '<span class="status cancelled">Sold out</span>';
      var img = photoFor(m)
        ? '<img src="' + esc(photoFor(m)) + '" alt="' + esc(m.name) + '" loading="lazy">'
        : '';
      return '<div class="card photo-card menu-card' + (m.available ? '' : ' off') + '">' + img +
        '<div class="photo-body">' +
        '<div class="row"><h3>' + esc(m.name) + '</h3><span class="price">' + formatRs(m.price) + '</span></div>' +
        '<p class="meta">' + esc(m.desc) + '</p>' +
        '<div class="row"><span class="meta">' + (qty ? qty + ' in your order' : '&nbsp;') + '</span>' + addBtn + '</div></div></div>';
    }).join('');
    gridEl.querySelectorAll('[data-add]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-add');
        cart[id] = (cart[id] || 0) + 1;
        renderMenu();
        renderCart();
      });
    });
  }

  function renderCart() {
    var lines = cartLines();
    if (!lines.length) {
      cartEl.innerHTML = '';
      emptyEl.style.display = '';
      totalEl.textContent = formatRs(0);
      placeBtn.disabled = true;
      return;
    }
    emptyEl.style.display = 'none';
    cartEl.innerHTML = lines.map(function (l) {
      return '<div class="row"><span>' + l.qty + ' × ' + esc(l.name) + '</span>' +
        '<span><button type="button" class="qty-btn" data-dec="' + l.itemId + '" aria-label="Remove one">−</button> ' +
        formatRs(l.price * l.qty) + ' <button type="button" class="qty-btn" data-inc="' + l.itemId + '" aria-label="Add one">+</button></span></div>';
    }).join('');
    totalEl.textContent = formatRs(cartTotal(lines));
    placeBtn.disabled = false;
    cartEl.querySelectorAll('[data-inc]').forEach(function (b) {
      b.addEventListener('click', function () { cart[b.getAttribute('data-inc')]++; renderMenu(); renderCart(); });
    });
    cartEl.querySelectorAll('[data-dec]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-dec');
        cart[id]--;
        if (cart[id] <= 0) delete cart[id];
        renderMenu();
        renderCart();
      });
    });
  }

  document.querySelectorAll('[data-type]').forEach(function (b) {
    b.addEventListener('click', function () {
      orderType = b.getAttribute('data-type');
      document.querySelectorAll('[data-type]').forEach(function (x) {
        x.classList.toggle('on', x === b);
      });
    });
  });

  formEl.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = nameInput.value.trim();
    var phone = normalizePhone(phoneInput.value);
    var lines = cartLines();
    if (!lines.length) { showToast('Add something from the menu first.'); return; }
    if (!name) { showToast('Please add your name so we can call your order.'); nameInput.focus(); return; }
    if (!phone) {
      showToast('Add your mobile number (03XX-XXXXXXX) so you can track your order.');
      phoneInput.focus();
      return;
    }
    var order = {
      id: 'o-' + Date.now().toString(36),
      ref: newOrderRef(state.orders),
      name: name,
      phone: phone,
      type: orderType,
      items: lines,
      total: cartTotal(lines),
      date: todayStr(),
      time: timeNowStr(),
      status: 'new',
      createdAt: Date.now()
    };
    state.orders.push(order);
    saveState(state);
    cart = {};
    formEl.style.display = 'none';
    document.getElementById('done-ref').textContent = order.ref;
    document.getElementById('done-total').textContent = formatRs(order.total);
    document.getElementById('done-wait').textContent =
      'About ' + orderWaitMinutes(state.orders, order.ref) + ' minutes — we will call ' + order.ref + ' when it is ready.';
    document.getElementById('done-phone').textContent =
      'Track it with your phone number ' + order.phone + ' on the Track page — or use your order number.';
    document.getElementById('track-link').href = 'track.html?ref=' + order.ref;
    doneEl.style.display = '';
    doneEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  renderTabs();
  renderMenu();
  renderCart();
})();
