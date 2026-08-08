/* Friends of Badger Supports — site-v3 shared script.
   JS enhances only; every page is complete without it.
   Motion is gated by prefers-reduced-motion. */

(function () {
  var root = document.documentElement;
  root.classList.add('js');
  var motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (motion) root.classList.add('motion');

  /* Fade-reveals, with a safety net: everything reveals after 2s regardless. */
  var rvs = document.querySelectorAll('.rv');
  function allIn () { rvs.forEach(function (el) { el.classList.add('in'); }); }
  if (motion && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
    rvs.forEach(function (el) { io.observe(el); });
    setTimeout(allIn, 2000);
  } else { allIn(); }

  /* Quick exit — button lives in the crisis bar on every page; Escape also leaves. */
  function leave () {
    try { window.top.location.replace('https://www.google.com'); }
    catch (err) { location.replace('https://www.google.com'); }
  }
  var q = document.getElementById('qexit');
  if (q) q.addEventListener('click', leave);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') leave(); });
})();

/* Wall of Support — reads the same Google Sheet that serves the wall on
   badgersupports.org. The 8 notes in the HTML are the no-JS state; with JS,
   each visit deals a random 8 from the sheet's full pool. Read-only. */
(function () {
  var wallEl = document.getElementById('wall');
  if (!wallEl) return;
  var NOTES_URL = 'https://script.google.com/macros/s/AKfycbxOWoKOECxZBcSb3arMnfidHdaWlTLXzr70D5KHEtbIGPnxN7TqmpUwtPYWL4ezasClcQ/exec';
  var SHOWN = matchMedia('(max-width: 480px)').matches ? 4 : 8;
  var shuffleBtn = document.getElementById('wall-shuffle');
  var pool = Array.prototype.map.call(wallEl.querySelectorAll('.sticky'), function (el) {
    return el.textContent.trim();
  });
  var current = [];
  var swapTimer = null;
  var motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;

  function shuffled (list) {
    var copy = list.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = copy[i]; copy[i] = copy[j]; copy[j] = t;
    }
    return copy;
  }
  function pick () {
    var candidates = pool.filter(function (n) { return current.indexOf(n) === -1; });
    if (candidates.length < SHOWN) candidates = pool;
    return shuffled(candidates).slice(0, SHOWN);
  }
  function render (notes) {
    current = notes;
    wallEl.innerHTML = '';
    notes.forEach(function (text, i) {
      var s = document.createElement('div');
      s.className = 'sticky c' + ((i % 8) + 1);
      s.tabIndex = 0;
      s.setAttribute('role', 'button');
      s.appendChild(document.createTextNode(text));
      var b = document.createElement('div');
      b.className = 'burst';
      b.setAttribute('aria-hidden', 'true');
      b.innerHTML = '<span class="b1">💛</span><span class="b2">✨</span><span class="b3">🤍</span><span class="b4">💫</span><span class="b5">🎉</span>';
      s.appendChild(b);
      wallEl.appendChild(s);
    });
  }
  function swap () {
    clearTimeout(swapTimer);
    if (!motion) { render(pick()); return; }
    wallEl.classList.add('is-swapping');
    swapTimer = setTimeout(function () {
      render(pick());
      wallEl.classList.remove('is-swapping');
    }, 180);
  }
  function burstFrom (target) {
    var s = target.closest ? target.closest('.sticky') : null;
    if (!s) return false;
    s.classList.remove('is-bursting');
    void s.offsetWidth;
    s.classList.add('is-bursting');
    setTimeout(function () { s.classList.remove('is-bursting'); }, 650);
    return true;
  }
  wallEl.addEventListener('click', function (e) { burstFrom(e.target); });
  wallEl.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { if (burstFrom(e.target)) e.preventDefault(); }
  });
  if (shuffleBtn) shuffleBtn.addEventListener('click', swap);

  fetch(NOTES_URL)
    .then(function (r) { return r.json(); })
    .then(function (data) {
      if (data && data.notes && data.notes.length) pool = data.notes;
      render(pick());
    })
    .catch(function () { render(pick()); });
})();

/* ============ v4 signature layer (all gated; pages complete without JS) ============ */

/* Count-up stats: <b data-n="76" data-suf="%"> — static text is the no-JS state. */
(function () {
  var els = document.querySelectorAll('[data-n]');
  if (!els.length) return;
  var motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!motion || !('IntersectionObserver' in window)) return;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      var el = e.target, n = parseInt(el.getAttribute('data-n'), 10), suf = el.getAttribute('data-suf') || '';
      var t0 = null;
      function tick (t) {
        if (!t0) t0 = t;
        var p = Math.min(1, (t - t0) / 500);
        el.textContent = Math.round(n * (0.4 + 0.6 * p)) + suf;
        if (p < 1) requestAnimationFrame(tick); else el.textContent = n + suf;
      }
      requestAnimationFrame(tick);
    });
  }, { threshold: 0.6 });
  els.forEach(function (el) { io.observe(el); });
})();

/* Dot grid: 100 dots, 49 filled. Static 49 without motion; staggered fill with. */
(function () {
  var dots = document.getElementById('dots');
  if (!dots) return;
  var motion = document.documentElement.classList.contains('motion');
  var frag = document.createDocumentFragment();
  for (var i = 0; i < 100; i++) {
    var d = document.createElement('i');
    if (i < 49 && !motion) d.className = 'on';
    frag.appendChild(d);
  }
  dots.appendChild(frag);
  if (motion && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (es, io) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(dots);
        for (var j = 0; j < 49; j++) (function (j) {
          setTimeout(function () { dots.children[j].classList.add('on'); }, j * 12);
        })(j);
      });
    }, { threshold: 0.4 }).observe(dots);
  }
})();

/* Showpiece steps light as they enter. */
(function () {
  var steps = document.querySelectorAll('.step');
  if (!steps.length) return;
  if (!('IntersectionObserver' in window)) { steps.forEach(function (s) { s.classList.add('active'); }); return; }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { e.target.classList.toggle('active', e.isIntersecting); });
  }, { threshold: 0.6 });
  steps.forEach(function (s) { io.observe(s); });
})();

/* The One-Line thread: draws with scroll, coral traveler rides the tip (home only).
   Without JS or with reduced motion, the CSS shows the complete static line. */
(function () {
  var rail = document.getElementById('threadrail');
  var wrap = document.querySelector('.threadwrap');
  if (!rail || !wrap) return;
  var motion = document.documentElement.classList.contains('motion');
  if (!motion) return;
  var path = rail.querySelector('.prog');
  var tip = document.getElementById('tip');
  var L = path.getTotalLength();
  var ticking = false;
  function draw () {
    var r = wrap.getBoundingClientRect();
    var vh = innerHeight;
    var prog = Math.min(1, Math.max(0, (vh * 0.75 - r.top) / r.height));
    path.style.strokeDashoffset = String(1 - prog);
    if (tip) {
      if (prog > 0.004 && prog < 0.996) {
        var pt = path.getPointAtLength(prog * L);
        var sr = rail.getBoundingClientRect();
        tip.style.left = (pt.x / 40 * 40 - 7) + 'px';
        tip.style.top = (pt.y / 1000 * r.height - 7) + 'px';
        tip.style.opacity = '1';
      } else { tip.style.opacity = '0'; }
    }
    ticking = false;
  }
  addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(draw); } }, { passive: true });
  addEventListener('resize', function () { if (!ticking) { ticking = true; requestAnimationFrame(draw); } }, { passive: true });
  draw();
})();
