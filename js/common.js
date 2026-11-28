/* The Daily Grind Café — shared page behaviour (playbook motion)
   Scroll reveals, animated counters, sticky nav, scroll progress,
   toast confirmations. Loaded on every page after store.js. */
'use strict';

(function () {
  /* One-shot reveals, ~24px rise, small stagger via --i. */
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.rv').forEach(function (el) { io.observe(el); });

  /* Animated counters: easeOutCubic, 1400ms, on first view.
     data-count holds the true value (7, 17, 220, or a decimal like
     4.9); the decimals are read off the value itself, so a counter
     can never render 49.0 for a 4.9 rating again. */
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function animateCount(el) {
    var raw = el.getAttribute('data-count') || '0';
    var target = parseFloat(raw);
    var decimals = raw.indexOf('.') === -1 ? 0 : raw.split('.')[1].length;
    if (reduced) { el.textContent = target.toFixed(decimals); return; }
    var start = null, dur = 1400;
    function frame(t) {
      if (!start) start = t;
      var p = Math.min((t - start) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = (target * eased).toFixed(decimals);
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  var cio = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { animateCount(e.target); cio.unobserve(e.target); }
    });
  }, { threshold: 0.4 });
  document.querySelectorAll('.count').forEach(function (el) { cio.observe(el); });

  /* Sticky nav + scroll progress via a 1px sentinel, not a scroll listener. */
  var nav = document.getElementById('nav');
  var bar = document.getElementById('scroll-progress');
  var sentinel = document.createElement('div');
  sentinel.style.cssText = 'position:absolute;top:1px;left:0;width:1px;height:1px;';
  document.body.prepend(sentinel);
  var nio = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (nav) nav.classList.toggle('scrolled', !e.isIntersecting);
    });
  });
  nio.observe(sentinel);
  function onScroll() {
    if (!bar) return;
    var h = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.transform = 'scaleX(' + (h > 0 ? window.scrollY / h : 0) + ')';
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
})();

/* Toast confirmation, slides up and dismisses itself. */
var toastTimer = null;
function showToast(msg) {
  var t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { t.classList.remove('show'); }, 3200);
}

/* Staff session: role kept for this browser tab only. */
function staffRole() {
  try { return sessionStorage.getItem('daily-grind-role') || null; } catch (e) { return null; }
}
function setStaffRole(role) {
  try {
    if (role) sessionStorage.setItem('daily-grind-role', role);
    else sessionStorage.removeItem('daily-grind-role');
  } catch (e) { /* ignore */ }
}
