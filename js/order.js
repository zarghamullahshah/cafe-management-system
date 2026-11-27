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
  var doneEl = document.getElementById('order-done');
  var formEl = document.getElementById('order-form');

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
        '" data-cat="' + esc(c) + '">' + esc(c) + '</button>';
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
      return '<div class="card menu-card' + (m.available ? '' : ' off') + '">' +
        '<div class="row"><h3>' + esc(m.name) + '</h3><span class="price">' + formatRs(m.price) + '</span></div>' +
        '<p class="meta">' + esc(m.desc) + '</p>' +
        '<div class="row"><span class="meta">' + (qty ? qty + ' in your order' : '&nbsp;') + '</span>' + addBtn + '</div></div>';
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
    var lines = cartLines();
    if (!lines.length) { showToast('Add something from the menu first.'); return; }
    if (!name) { showToast('Please add your name so we can call your order.'); nameInput.focus(); return; }
    var order = {
      id: 'o-' + Date.now().toString(36),
      ref: newOrderRef(state.orders),
      name: name,
      phone: '',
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
    document.getElementById('track-link').href = 'track.html?ref=' + order.ref;
    doneEl.style.display = '';
    doneEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  renderTabs();
  renderMenu();
  renderCart();
})();
