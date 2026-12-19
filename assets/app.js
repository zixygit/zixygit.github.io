(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var canView = window.CSS && CSS.supports && CSS.supports('animation-timeline: view()');
  var canScroll = window.CSS && CSS.supports && CSS.supports('animation-timeline: scroll()');

  /* 1. Scroll progress bar fallback (browsers without CSS scroll timelines) */
  var bar = document.getElementById('scroll-progress');
  var toTop = document.getElementById('to-top');
  var ticking = false;
  function onScroll() {
    ticking = false;
    var doc = document.documentElement;
    var max = doc.scrollHeight - window.innerHeight;
    var y = window.scrollY || doc.scrollTop || 0;
    if (bar && !canScroll && !reduce) {
      bar.classList.add('manual');
      bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0) + ')';
    }
    if (toTop) {
      if (y > 520) { toTop.classList.add('show'); } else { toTop.classList.remove('show'); }
    }
  }
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; window.requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  /* 2. Scroll reveal fallback (browsers without CSS view timelines) */
  if (!reduce && !canView && 'IntersectionObserver' in window) {
    var items = document.querySelectorAll('.reveal');
    items.forEach(function (el) { el.classList.add('reveal-js'); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    items.forEach(function (el) { io.observe(el); });
  }

  /* 3. Active section in the nav */
  var navLinks = document.querySelectorAll('.nav-links a[data-nav]');
  if ('IntersectionObserver' in window && navLinks.length) {
    var map = {};
    navLinks.forEach(function (a) { map[a.getAttribute('data-nav')] = a; });
    var navIo = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var link = map[entry.target.id];
        if (!link) return;
        if (entry.isIntersecting) {
          navLinks.forEach(function (a) { a.classList.remove('active'); });
          link.classList.add('active');
        }
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    ['about', 'projects', 'contact'].forEach(function (id) {
      var sec = document.getElementById(id);
      if (sec) navIo.observe(sec);
    });
  }

  /* 4. Spotlight glow that follows the pointer on cards */
  if (!reduce && window.matchMedia && window.matchMedia('(hover: hover)').matches) {
    document.querySelectorAll('.card').forEach(function (card) {
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        card.style.setProperty('--my', (e.clientY - r.top) + 'px');
      }, { passive: true });
    });
  }

  /* 5. Count-up stats when they come into view */
  var counters = document.querySelectorAll('[data-count]');
  if (!reduce && counters.length && 'IntersectionObserver' in window) {
    var countIo = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        countIo.unobserve(el);
        var target = parseInt(el.getAttribute('data-count'), 10) || 0;
        var start = null;
        function step(ts) {
          if (start === null) start = ts;
          var p = Math.min(1, (ts - start) / 900);
          var eased = 1 - Math.pow(1 - p, 3);
          el.textContent = String(Math.round(target * eased));
          if (p < 1) window.requestAnimationFrame(step);
        }
        el.textContent = '0';
        window.requestAnimationFrame(step);
      });
    }, { threshold: 0.6 });
    counters.forEach(function (el) { countIo.observe(el); });
  }

  /* 6. Typewriter for the hero code card */
  var codeTarget = document.getElementById('code-target');
  var caret = document.getElementById('code-caret');
  if (!reduce && codeTarget && caret) {
    var CODE = [
      [['k', 'const'], ['', ' developer = {']],
      [['', '\n  '], ['p', 'name'], ['', ': '], ['s', '"Click Himself"'], ['', ',']],
      [['', '\n  '], ['p', 'role'], ['', ': '], ['s', '"Full-Stack Developer"'], ['', ',']],
      [['', '\n  '], ['p', 'stack'], ['', ': ['], ['s', '"JS"'], ['', ', '], ['s', '"React"'], ['', ', '], ['s', '"Node"'], ['', '],']],
      [['', '\n  '], ['p', 'also'], ['', ': ['], ['s', '"Canvas"'], ['', ', '], ['s', '"Electron"'], ['', ', '], ['s', '"Tauri"'], ['', '],']],
      [['', '\n  '], ['p', 'ships'], ['', ': '], ['n', 'true']],
      [['', '\n};']]
    ];
    var flat = [];
    CODE.forEach(function (line) {
      line.forEach(function (tok) { flat.push(tok); });
    });
    codeTarget.textContent = '';
    codeTarget.appendChild(caret);
    var tokIndex = 0;
    function type() {
      if (tokIndex >= flat.length) return;
      var tok = flat[tokIndex];
      var el = document.createElement('span');
      if (tok[0]) el.className = tok[0];
      codeTarget.insertBefore(el, caret);
      var chars = tok[1];
      var i = 0;
      function tick() {
        i += 1;
        el.textContent = chars.slice(0, i);
        if (i < chars.length) {
          window.setTimeout(tick, 11);
        } else {
          tokIndex += 1;
          window.setTimeout(type, 22);
        }
      }
      tick();
    }
    window.setTimeout(type, 450);
  }
})();
