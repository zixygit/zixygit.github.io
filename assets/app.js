(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Test hook: open the page with ?motion=1 to see the animations when the
  // system asks for reduced motion. Without it, reduced motion is respected.
  if (/[?&]motion=1(&|$)/.test(window.location.search)) reduce = false;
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
    ['about', 'objectives', 'current', 'projects', 'contact'].forEach(function (id) {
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

  /* 5. Vapour text effect for the hero highlight line.
        Port of the "Vapour Text Effect" component by Jatin Yadav (21st.dev).
        The text burns into particles, then the next phrase fades in. */
  var vapourLine = document.querySelector('[data-vapour-texts]');
  if (vapourLine && !reduce) {
    var vCanvas = document.createElement('canvas');
    var vCtx = vCanvas.getContext && vCanvas.getContext('2d', { willReadFrequently: true });
    if (vCtx) {
      var vHasSpacing = 'letterSpacing' in vCtx;
      var vTexts = vapourLine.getAttribute('data-vapour-texts').split('|').map(function (s) { return s.trim(); }).filter(Boolean);
      if (!vTexts.length) vTexts = [vapourLine.textContent.trim()];
      var V = {
        spread: 5,
        vaporizeMs: 2000,
        fadeInMs: 1000,
        waitMs: 500,
        direction: 'left-to-right',
        dpr: (window.devicePixelRatio || 1) * 1.5
      };
      // Density 5 on a 0-10 scale maps to 0.65 (same curve as the original).
      var densityFactor = 0.65;

      var vSr = document.createElement('span');
      vSr.className = 'vapour-sr';
      vSr.textContent = vTexts[0];
      vCanvas.className = 'vapour-canvas';
      vCanvas.setAttribute('aria-hidden', 'true');
      vapourLine.classList.remove('grad');
      vapourLine.classList.add('is-live');
      vapourLine.textContent = '';
      vapourLine.appendChild(vSr);
      vapourLine.appendChild(vCanvas);

      var vState = 'static';
      var vIndex = 0;
      var vProgress = 0;
      var vFade = 0;
      var vParticles = [];
      var vBounds = { left: 0, right: 0, width: 0 };
      var vFont = { size: 50, weight: 800, family: 'sans-serif', spacing: 0 };
      var vMultiply = 5;
      var vScale = 1;
      var vCssW = 0;
      var vCssH = 0;
      var vRaf = 0;
      var vWait = 0;
      var vLast = 0;
      var vInView = false;
      var vColors = { a: '#8aa4c8', b: '#b9cbe3', c: '#5f7fa8' };

      function spreadFor(size) {
        var table = [{ s: 20, v: 0.2 }, { s: 50, v: 0.5 }, { s: 100, v: 1.5 }];
        if (size <= table[0].s) return table[0].v;
        if (size >= table[table.length - 1].s) return table[table.length - 1].v;
        var i = 0;
        while (i < table.length - 1 && table[i + 1].s < size) i++;
        var a = table[i], b = table[i + 1];
        return a.v + (size - a.s) * (b.v - a.v) / (b.s - a.s);
      }

      function readColors() {
        var root = getComputedStyle(document.documentElement);
        vColors.a = root.getPropertyValue('--accent').trim() || '#8aa4c8';
        vColors.b = root.getPropertyValue('--accent-2').trim() || '#b9cbe3';
        vColors.c = root.getPropertyValue('--accent-3').trim() || '#5f7fa8';
      }

      function fontOf() {
        var cs = getComputedStyle(vapourLine);
        var spacing = parseFloat(cs.letterSpacing);
        return {
          size: parseFloat(cs.fontSize) || 50,
          weight: cs.fontWeight || '800',
          family: cs.fontFamily || 'sans-serif',
          spacing: isNaN(spacing) ? 0 : spacing
        };
      }

      function measureAll(size) {
        vCtx.font = vFont.weight + ' ' + size + 'px ' + vFont.family;
        if (vHasSpacing) vCtx.letterSpacing = (vFont.spacing * size / vFont.size) + 'px';
        var max = 0;
        for (var i = 0; i < vTexts.length; i++) {
          var w = vCtx.measureText(vTexts[i]).width;
          if (w > max) max = w;
        }
        return max;
      }

      function setup() {
        var cssW = vapourLine.clientWidth;
        if (!cssW) return false;
        var base = fontOf();
        vFont = { size: base.size, weight: base.weight, family: base.family, spacing: base.spacing };
        var max = measureAll(base.size);
        if (max > cssW) vFont.size = base.size * (cssW / max);
        vMultiply = spreadFor(vFont.size) * V.spread;
        vCssW = cssW;
        vCssH = Math.round(vFont.size * 1.25);
        vCanvas.style.width = cssW + 'px';
        vCanvas.style.height = vCssH + 'px';
        vCanvas.width = Math.max(1, Math.floor(cssW * V.dpr));
        vCanvas.height = Math.max(1, Math.floor(vCssH * V.dpr));
        vScale = vCanvas.width / cssW;
        return true;
      }

      function makeGradient(width) {
        var g = vCtx.createLinearGradient(0, 0, width, 0);
        g.addColorStop(0, vColors.a);
        g.addColorStop(0.45, vColors.b);
        g.addColorStop(0.7, vColors.c);
        g.addColorStop(1, vColors.b);
        return g;
      }

      function buildParticles(index) {
        var W = vCanvas.width, H = vCanvas.height;
        var text = vTexts[index] || vTexts[0];
        vCtx.clearRect(0, 0, W, H);
        vCtx.font = vFont.weight + ' ' + (vFont.size * vScale) + 'px ' + vFont.family;
        if (vHasSpacing) vCtx.letterSpacing = (vFont.spacing * vScale) + 'px';
        vCtx.textAlign = 'left';
        vCtx.textBaseline = 'middle';
        vCtx.imageSmoothingEnabled = true;
        if ('fontKerning' in vCtx) vCtx.fontKerning = 'normal';
        var width = vCtx.measureText(text).width;
        var x = Math.max(0, Math.round((W - width) / 2));
        var y = Math.round(H / 2);
        vCtx.fillStyle = makeGradient(Math.max(1, width));
        vBounds = { left: x, right: x + width, width: width };
        vCtx.fillText(text, x, y);
        var data = vCtx.getImageData(0, 0, W, H).data;
        var step = Math.max(1, Math.round(vScale / 3));
        var list = [];
        for (var py = 0; py < H; py += step) {
          for (var px = 0; px < W; px += step) {
            var idx = (py * W + px) * 4;
            var a = data[idx + 3];
            if (a > 0) {
              var opacity = (a / 255) * (step / vScale);
              list.push({
                x: px, y: py, ox: px, oy: py,
                rgb: data[idx] + ', ' + data[idx + 1] + ', ' + data[idx + 2],
                opacity: opacity, originalAlpha: opacity,
                vx: 0, vy: 0, speed: 0, fast: false
              });
            }
          }
        }
        vCtx.clearRect(0, 0, W, H);
        vParticles = list;
      }

      function resetParticles() {
        for (var i = 0; i < vParticles.length; i++) {
          var p = vParticles[i];
          p.x = p.ox; p.y = p.oy; p.opacity = p.originalAlpha; p.speed = 0; p.vx = 0; p.vy = 0;
        }
      }

      function drawMode(mode, fade) {
        var W = vCanvas.width, H = vCanvas.height;
        vCtx.clearRect(0, 0, W, H);
        vCtx.save();
        vCtx.scale(vScale, vScale);
        for (var i = 0; i < vParticles.length; i++) {
          var p = vParticles[i];
          var a, x, y;
          if (mode === 'vapour') {
            if (p.opacity <= 0) continue;
            a = p.opacity; x = p.x; y = p.y;
          } else if (mode === 'fade') {
            a = Math.min(fade, 1) * p.originalAlpha; x = p.ox; y = p.oy;
          } else {
            a = p.originalAlpha; x = p.ox; y = p.oy;
          }
          if (a <= 0) continue;
          vCtx.fillStyle = 'rgba(' + p.rgb + ', ' + a + ')';
          vCtx.fillRect(x / vScale, y / vScale, 1, 1);
        }
        vCtx.restore();
      }

      function updateParticles(cutoff, dt) {
        var allDone = true;
        var spread = vMultiply;
        var fadeRate = 0.25 * (2000 / V.vaporizeMs);
        for (var i = 0; i < vParticles.length; i++) {
          var p = vParticles[i];
          var passed = V.direction === 'left-to-right' ? p.ox <= cutoff : p.ox >= cutoff;
          if (!passed) { allDone = false; continue; }
          if (p.speed === 0) {
            var angle = Math.random() * Math.PI * 2;
            p.speed = (Math.random() * 1 + 0.5) * spread;
            p.vx = Math.cos(angle) * p.speed;
            p.vy = Math.sin(angle) * p.speed;
            p.fast = Math.random() > densityFactor;
          }
          if (p.fast) {
            p.opacity = Math.max(0, p.opacity - dt);
          } else {
            var dx = p.ox - p.x, dy = p.oy - p.y;
            var dist = Math.sqrt(dx * dx + dy * dy);
            var damp = Math.max(0.95, 1 - dist / (100 * spread));
            var jitter = spread * 3;
            p.vx = (p.vx + (Math.random() - 0.5) * jitter + dx * 0.002) * damp;
            p.vy = (p.vy + (Math.random() - 0.5) * jitter + dy * 0.002) * damp;
            var maxSpeed = spread * 2;
            var sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
            if (sp > maxSpeed) { p.vx *= maxSpeed / sp; p.vy *= maxSpeed / sp; }
            p.x += p.vx * dt * 20;
            p.y += p.vy * dt * 10;
            p.opacity = Math.max(0, p.opacity - dt * fadeRate);
          }
          if (p.opacity > 0.01) allDone = false;
        }
        return allDone;
      }

      function stop() {
        if (vRaf) { cancelAnimationFrame(vRaf); vRaf = 0; }
        if (vWait) { clearTimeout(vWait); vWait = 0; }
      }

      function frame(now) {
        vRaf = 0;
        var dt = vLast ? Math.min(0.05, (now - vLast) / 1000) : 0.016;
        vLast = now;
        if (vState === 'vaporizing') {
          vProgress += dt * 100 / (V.vaporizeMs / 1000);
          var p = Math.min(100, vProgress);
          var cutoff = V.direction === 'left-to-right'
            ? vBounds.left + vBounds.width * p / 100
            : vBounds.right - vBounds.width * p / 100;
          var done = updateParticles(cutoff, dt);
          drawMode('vapour');
          if (vProgress >= 100 && done) {
            vIndex = (vIndex + 1) % vTexts.length;
            buildParticles(vIndex);
            vState = 'fadingIn';
            vFade = 0;
          }
          vRaf = requestAnimationFrame(frame);
          return;
        }
        if (vState === 'fadingIn') {
          vFade += dt * 1000 / V.fadeInMs;
          drawMode('fade', vFade);
          if (vFade >= 1) {
            vState = 'waiting';
            vWait = window.setTimeout(function () {
              vWait = 0;
              if (vState === 'waiting' && vInView) {
                vState = 'vaporizing';
                vProgress = 0;
                vLast = 0;
                vRaf = requestAnimationFrame(frame);
              } else {
                vState = 'static';
              }
            }, V.waitMs);
            return;
          }
          vRaf = requestAnimationFrame(frame);
          return;
        }
        drawMode('full');
      }

      function start() {
        if (!vCssW || !vParticles.length) return;
        if (vState === 'waiting' || vState === 'static') {
          vState = 'vaporizing';
          vProgress = 0;
          resetParticles();
        }
        if (!vRaf) { vLast = 0; vRaf = requestAnimationFrame(frame); }
      }

      function pause() {
        stop();
        vState = 'static';
        vProgress = 0;
        vFade = 0;
        resetParticles();
        drawMode('full');
      }

      function redraw() {
        stop();
        readColors();
        if (!setup()) return;
        buildParticles(vIndex);
        vState = 'static';
        vProgress = 0;
        vFade = 0;
        drawMode('full');
        if (vInView) start();
      }

      redraw();

      if ('ResizeObserver' in window) {
        new ResizeObserver(function () {
          var w = vapourLine.clientWidth;
          if (!w || Math.abs(w - vCssW) < 1) return;
          redraw();
        }).observe(vapourLine);
      }

      if (window.matchMedia) {
        var vMq = window.matchMedia('(prefers-color-scheme: dark)');
        var onTheme = function () { redraw(); };
        if (vMq.addEventListener) vMq.addEventListener('change', onTheme);
        else if (vMq.addListener) vMq.addListener(onTheme);
      }

      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              if (!vInView) { vInView = true; start(); }
            } else if (vInView) {
              vInView = false;
              pause();
            }
          });
        }, { threshold: 0, rootMargin: '50px' }).observe(vapourLine);
      } else {
        vInView = true;
        start();
      }
    }
  }

  /* 6. Typewriter for the hero code card */
  var codeTarget = document.getElementById('code-target');
  var caret = document.getElementById('code-caret');
  if (!reduce && codeTarget && caret) {
    var CODE = [
      [['k', 'const'], ['', ' developer = {']],
      [['', '\n  '], ['p', 'name'], ['', ': '], ['s', '"Click"'], ['', ',']],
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
    // the code card sits in the About section, so start typing when it scrolls into view
    if ('IntersectionObserver' in window) {
      var codeIo = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) { codeIo.disconnect(); window.setTimeout(type, 400); }
        });
      }, { threshold: 0.3 });
      codeIo.observe(codeTarget);
    } else {
      window.setTimeout(type, 450);
    }
  }

  /* 7. Animated shader background for the hero (dark mode only).
        Port of the "Animated Shader Hero" component by ravikatiyar162 (21st.dev).
        The original shader is by Matthias Hurrle (@atzedent). */
  (function () {
    var hero = document.querySelector('header.hero');
    var canvas = document.getElementById('hero-shader');
    if (!hero || !canvas || reduce) return;
    var gl = null;
    try {
      gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
    } catch (e) {
      gl = null;
    }
    if (!gl) return;

    var VERT = [
      '#version 300 es',
      'precision highp float;',
      'in vec4 position;',
      'void main(){ gl_Position = position; }'
    ].join('\n');

    // Same smoke and light streak math as the original, with the smoke and
    // streaks tinted to match this site's blue palette.
    var FRAG = [
      '#version 300 es',
      'precision highp float;',
      'out vec4 O;',
      'uniform vec2 resolution;',
      'uniform float time;',
      'uniform vec3 smoke;',
      'uniform vec3 tint;',
      '#define FC gl_FragCoord.xy',
      '#define T time',
      '#define R resolution',
      '#define MN min(R.x, R.y)',
      'float rnd(vec2 p) {',
      '  p = fract(p * vec2(12.9898, 78.233));',
      '  p += dot(p, p + 34.56);',
      '  return fract(p.x * p.y);',
      '}',
      'float noise(in vec2 p) {',
      '  vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);',
      '  float a = rnd(i),',
      '        b = rnd(i + vec2(1, 0)),',
      '        c = rnd(i + vec2(0, 1)),',
      '        d = rnd(i + 1.);',
      '  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);',
      '}',
      'float fbm(vec2 p) {',
      '  float t = .0, a = 1.; mat2 m = mat2(1., -.5, .2, 1.2);',
      '  for (int i = 0; i < 5; i++) {',
      '    t += a * noise(p);',
      '    p *= 2. * m;',
      '    a *= .5;',
      '  }',
      '  return t;',
      '}',
      'float clouds(vec2 p) {',
      '  float d = 1., t = .0;',
      '  for (float i = .0; i < 3.; i++) {',
      '    float a = d * fbm(i * 10. + p.x * .2 + .2 * (1. + i) * p.y + d + i * i + p);',
      '    t = mix(t, d, a);',
      '    d = a;',
      '    p *= 2. / (i + 1.);',
      '  }',
      '  return t;',
      '}',
      'void main(void) {',
      '  vec2 uv = (FC - .5 * R) / MN, st = uv * vec2(2, 1);',
      '  vec3 col = vec3(0);',
      '  float bg = clouds(vec2(st.x + T * .5, -st.y));',
      '  uv *= 1. - .3 * (sin(T * .2) * .5 + .5);',
      '  for (float i = 1.; i < 12.; i++) {',
      '    uv += .1 * cos(i * vec2(.1 + .01 * i, .8) + i * i + T * .5 + .1 * uv.x);',
      '    vec2 p = uv;',
      '    float d = length(p);',
      '    col += .00125 / d * (cos(sin(i) * vec3(1, 2, 3)) + 1.) * tint;',
      '    float b = noise(i + p + bg * 1.731);',
      '    col += .002 * b / length(max(p, vec2(b * p.x * .02, p.y)));',
      '    col = mix(col, smoke * bg, d);',
      '  }',
      '  O = vec4(col, 1);',
      '}'
    ].join('\n');

    function compile(type, src) {
      var sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }
    var vs = compile(gl.VERTEX_SHADER, VERT);
    var fs = vs ? compile(gl.FRAGMENT_SHADER, FRAG) : null;
    if (!vs || !fs) return;
    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, 1, -1, -1, 1, 1, 1, -1]), gl.STATIC_DRAW);
    var locPos = gl.getAttribLocation(prog, 'position');
    gl.enableVertexAttribArray(locPos);
    gl.vertexAttribPointer(locPos, 2, gl.FLOAT, false, 0, 0);
    var locRes = gl.getUniformLocation(prog, 'resolution');
    var locTime = gl.getUniformLocation(prog, 'time');
    gl.uniform3f(gl.getUniformLocation(prog, 'smoke'), 0.07, 0.10, 0.19);
    gl.uniform3f(gl.getUniformLocation(prog, 'tint'), 0.62, 0.72, 0.90);

    var darkMq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    var raf = 0;
    var running = false;
    var inView = true;

    function isDark() { return darkMq ? darkMq.matches : true; }

    function resize() {
      var w = hero.clientWidth;
      var h = hero.clientHeight;
      if (!w || !h) return;
      var dpr = window.devicePixelRatio || 1;
      var s = Math.min(Math.max(1, dpr * 0.5), Math.max(0.6, Math.sqrt(1800000 / (w * h))));
      var cw = Math.max(1, Math.round(w * s));
      var ch = Math.max(1, Math.round(h * s));
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      gl.viewport(0, 0, cw, ch);
    }

    function draw(now) {
      raf = 0;
      gl.uniform2f(locRes, canvas.width, canvas.height);
      gl.uniform1f(locTime, now * 0.001);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (running) raf = window.requestAnimationFrame(draw);
    }

    function startLoop() {
      if (running || !isDark() || !inView) return;
      resize();
      running = true;
      raf = window.requestAnimationFrame(draw);
    }

    function stopLoop() {
      running = false;
      if (raf) { window.cancelAnimationFrame(raf); raf = 0; }
    }

    function apply() {
      var on = isDark() && inView;
      hero.classList.toggle('shader-on', on);
      if (on) startLoop();
      else stopLoop();
    }

    canvas.addEventListener('webglcontextlost', function (e) {
      e.preventDefault();
      stopLoop();
      hero.classList.remove('shader-on');
    });

    document.addEventListener('visibilitychange', function () { apply(); });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          inView = entry.isIntersecting;
          apply();
        });
      }, { rootMargin: '60px' }).observe(hero);
    } else {
      apply();
    }

    if (darkMq) {
      var onScheme = function () { apply(); };
      if (darkMq.addEventListener) darkMq.addEventListener('change', onScheme);
      else if (darkMq.addListener) darkMq.addListener(onScheme);
    }

    if ('ResizeObserver' in window) {
      new ResizeObserver(function () {
        if (running) resize();
      }).observe(hero);
    } else {
      window.addEventListener('resize', function () {
        if (running) resize();
      });
    }
  })();

  /* 8. Asteroid belt planet for the featured section.
        Port of the "Asteroid Belt Planet" component by Kedhareswer Naidu (21st.dev).
        A cratered planet ringed by a tilted belt of drifting rocks, drawn as a
        monochrome stipple on a 2D canvas with no 3D library. */
  (function () {
    var canvas = document.getElementById('planet-canvas');
    var wrap = canvas ? canvas.closest('.planet-wrap') : null;
    if (!canvas || !wrap) return;
    var ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return;

    var seed = 20261223;
    function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    var TAU = Math.PI * 2;
    // Light direction in view space (towards the viewer, upper left).
    var LX = -0.52, LY = -0.42, LZ = 0.74;
    var ll = Math.sqrt(LX * LX + LY * LY + LZ * LZ);
    LX /= ll; LY /= ll; LZ /= ll;

    // Planet: dots on a unit sphere (Fibonacci spiral) with crater shading.
    var planet = [];
    var PN = 5200, i;
    for (i = 0; i < PN; i++) {
      var sy = 1 - (i + 0.5) * 2 / PN;
      var rr = Math.sqrt(Math.max(0, 1 - sy * sy));
      var th = i * 2.399963229728653;
      var sx = Math.cos(th) * rr;
      var sz = Math.sin(th) * rr;
      var n = Math.sin(sx * 6.3 + 0.7) * Math.cos(sz * 5.1 - sy * 3.3) + Math.sin(sy * 8.1 + sx * 2.7) * 0.6;
      var crater = n > 0.55 ? 0.3 : (n > 0.42 ? 1.3 : 1); // dark pit, bright rim, plain
      planet.push({ x: sx, y: sy, z: sz, s: 0.65 + rnd() * 0.8, c: crater * (0.72 + rnd() * 0.4) });
    }

    // Belt: rocks and dust on circular orbits; Kepler speeds shear clumps apart.
    var belt = [];
    var BN = 1400;
    for (i = 0; i < BN; i++) {
      var dust = i >= 980;
      var r = 1.52 + 0.95 * Math.pow(rnd(), 0.7) + 0.05 * Math.sin(i * 0.7);
      belt.push({
        r: r,
        a: rnd() * TAU,
        w: 0.36 / Math.pow(r, 1.5),
        h: (rnd() - 0.5) * (dust ? 0.18 : 0.10),
        dust: dust,
        size: dust ? 0.5 + rnd() * 0.5 : 0.85 + rnd() * 1.25,
        dots: dust ? 1 : 2 + Math.floor(rnd() * 3),
        rot: rnd() * TAU,
        spin: (rnd() - 0.5) * 2.6,
        seed: rnd(),
        tone: 0.55 + rnd() * 0.45
      });
    }

    // Tilt the belt: first around X (open ellipse), then around Z (rotated).
    var TX = 1.13, TZ = -0.42;
    var cTX = Math.cos(TX), sTX = Math.sin(TX), cTZ = Math.cos(TZ), sTZ = Math.sin(TZ);
    // Planet axis tilt.
    var PZ = -0.34, PX = 0.20;
    var cPZ = Math.cos(PZ), sPZ = Math.sin(PZ), cPX = Math.cos(PX), sPX = Math.sin(PX);

    var W = 0, H = 0, dpr = 1, cx = 0, cy = 0, R = 90;
    // Dots are batched into alpha buckets so each frame needs only a few fills.
    var ALPHAS = [0.07, 0.14, 0.22, 0.32, 0.44, 0.58, 0.72, 0.86, 0.98];
    var buckets = [[], [], [], [], [], [], [], [], []];
    function addDot(x, y, size, a) {
      if (a < 0.05) return;
      var b = Math.min(8, Math.floor(a * 9));
      buckets[b].push(x, y, size);
    }
    function flushDots() {
      for (var b = 0; b < 9; b++) {
        var arr = buckets[b];
        if (!arr.length) continue;
        ctx.fillStyle = 'rgba(233, 228, 216, ' + ALPHAS[b] + ')';
        ctx.beginPath();
        for (var k = 0; k < arr.length; k += 3) ctx.rect(arr[k], arr[k + 1], arr[k + 2], arr[k + 2]);
        ctx.fill();
        arr.length = 0;
      }
    }

    function layout() {
      W = wrap.clientWidth;
      H = wrap.clientHeight;
      if (!W || !H) return false;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx = W * 0.5;
      cy = H * 0.5;
      R = Math.min(W / 5.1, H / 2.5);
      return true;
    }

    // Position of a belt object in planet radii (x right, y down, z to viewer).
    function beltPos(o, ang) {
      var px = o.r * Math.cos(ang);
      var py = o.r * Math.sin(ang);
      var pz = o.h;
      var y1 = py * cTX - pz * sTX;
      var z1 = py * sTX + pz * cTX;
      var x2 = px * cTZ - y1 * sTZ;
      var y2 = px * sTZ + y1 * cTZ;
      return [x2, y2, z1];
    }

    function drawPlanet(t) {
      var spin = t * 0.05;
      var cs = Math.cos(spin), ss = Math.sin(spin);
      var ps = Math.max(0.85, R / 74);
      // rotate around Z by PZ, then around X by PX
      for (var k = 0; k < planet.length; k++) {
        var p = planet[k];
        // spin around the vertical axis
        var x1 = p.x * cs + p.z * ss;
        var z1 = -p.x * ss + p.z * cs;
        var y1 = p.y;
        // tilt around Z
        var x2 = x1 * cPZ - y1 * sPZ;
        var y2 = x1 * sPZ + y1 * cPZ;
        var z2 = z1;
        // tilt around X
        var y3 = y2 * cPX - z2 * sPX;
        var z3 = y2 * sPX + z2 * cPX;
        if (z3 <= 0.02) continue;
        var ndl = x2 * LX + y3 * LY + z3 * LZ;
        if (ndl <= 0.02) continue;
        var bright = Math.pow(ndl, 1.35) * p.c;
        // limb darkening: the dot is dimmer at the edge of the disk
        var edge = Math.pow(z3, 0.32);
        var a = Math.min(1, bright * edge * 1.8);
        if (a < 0.05) continue;
        var ds = p.s * ps * (0.7 + 0.5 * z3);
        addDot(cx + x2 * R, cy + y3 * R, ds, a);
      }
      flushDots();
    }

    function drawBelt(t, near) {
      var ps = Math.max(0.8, R / 76);
      for (var k = 0; k < belt.length; k++) {
        var o = belt[k];
        var pos = beltPos(o, o.a + t * o.w);
        var bx = pos[0], by = pos[1], bz = pos[2];
        if (near ? bz < 0 : bz >= 0) continue;
        // Hide rocks that pass behind the planet's disk (only possible at the rim).
        if (bz < 0) {
          var dx0 = bx, dy0 = by;
          if (dx0 * dx0 + dy0 * dy0 < 1) continue;
        } else {
          var dx1 = bx, dy1 = by;
          var d2 = dx1 * dx1 + dy1 * dy1;
          if (d2 < 1 && bz < Math.sqrt(1 - d2)) continue;
        }
        // Planet shadow: points behind the planet as seen from the light go dark.
        var dot = bx * LX + by * LY + bz * LZ;
        var shade = 1;
        if (dot < 0) {
          var perp2 = bx * bx + by * by + bz * bz - dot * dot;
          if (perp2 < 1) shade = 0.1;
        }
        var ndl = (bx * LX + by * LY + bz * LZ) / o.r; // -1..1
        var lit = (0.42 + 0.58 * (0.5 + 0.5 * ndl)) * o.tone * shade;
        if (o.dust) { lit *= 0.62; }
        var px = cx + bx * R, py = cy + by * R;
        if (o.dust) {
          var da = 0.34 * lit;
          if (da < 0.05) continue;
          addDot(px, py, o.size * ps * 0.8, da);
        } else {
          var rot = o.rot + t * o.spin;
          var base = o.size * ps;
          for (var d = 0; d < o.dots; d++) {
            var a2 = rot + d * 2.4 + o.seed * 6.3;
            var dist = base * (0.35 + 0.55 * ((d * 37 + o.seed * 100) % 10) / 10);
            var rx = px + Math.cos(a2) * dist;
            var ry = py + Math.sin(a2) * dist * 0.85;
            var rs = base * (0.55 + 0.35 * (((d * 53 + o.seed * 70) % 10) / 10));
            var ra = Math.min(1, lit * (1.05 - 0.25 * d));
            addDot(rx, ry, rs, ra);
          }
        }
      }
      flushDots();
    }

    var t = 0, raf = 0, running = false, inView = true, last = 0;

    function render() {
      ctx.clearRect(0, 0, W, H);
      drawBelt(t, false);   // far side of the belt
      drawPlanet(t);        // planet covers the rocks behind it
      drawBelt(t, true);    // near side of the belt
    }

    function frame(now) {
      raf = 0;
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      if (!reduce) t += dt;
      render();
      if (running && !reduce) raf = window.requestAnimationFrame(frame);
    }

    function start() {
      if (reduce || running || !inView || document.hidden) return;
      running = true;
      last = 0;
      raf = window.requestAnimationFrame(frame);
    }

    function stop() {
      running = false;
      if (raf) { window.cancelAnimationFrame(raf); raf = 0; }
    }

    if (!layout()) return;
    wrap.classList.add('is-live');
    render();
    start();

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          inView = entry.isIntersecting;
          if (inView) start(); else stop();
        });
      }, { rootMargin: '80px' }).observe(wrap);
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else start();
    });
    function relayout() {
      if (!layout()) return;
      render();
    }
    if ('ResizeObserver' in window) new ResizeObserver(relayout).observe(wrap);
    else window.addEventListener('resize', relayout);
  })();

  /* 9. Particle agent for the process section.
        Port of the "Particle Agent" component by Ahmed Raza / movin (21st.dev).
        A faceless figure made of particles. The head follows the cursor while it
        is idle; each state button changes how the particles move. */
  (function () {
    var canvas = document.getElementById('agent-canvas');
    var stage = canvas ? canvas.parentElement : null;
    var buttons = document.querySelectorAll('[data-agent-state]');
    if (!canvas || !stage) return;
    var ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return;

    var seed = 77003;
    function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    var TAU = Math.PI * 2;

    // Half width of the neck and shoulders at height y (shape units).
    function halfWidth(y) {
      if (y < 0.84) { var k0 = (y - 0.58) / 0.26; return 0.21 + 0.05 * k0 * k0; }
      if (y < 1.42) { return 0.26 + 0.84 * Math.pow((y - 0.84) / 0.58, 0.72); }
      return 1.10 + 0.04 * (y - 1.42);
    }

    var HRX = 0.56, HRY = 0.70, HCY = 0.04;
    var parts = [];
    var i, p;

    // Head: an ellipse with a narrower jaw and a denser, brighter rim.
    for (i = 0; i < 1250; i++) {
      var rim = i < 260;
      var ang = rnd() * TAU;
      var rad = rim ? 0.94 + rnd() * 0.06 : Math.sqrt(rnd()) * 0.94;
      var px = Math.cos(ang) * rad * HRX;
      var py = Math.sin(ang) * rad * HRY + HCY;
      if (py > HCY) px *= 1 - 0.2 * (py - HCY) / HRY;
      parts.push({
        x: px, y: py, rim: rim, head: 1,
        e: rim ? 0.95 : 0.16 + rnd() * 0.42,
        s: rim ? 1.25 : 0.75 + rnd() * 0.55,
        ph: rnd() * TAU
      });
    }
    // Neck and shoulders.
    for (i = 0; i < 1950; i++) {
      var y = 0.60 + Math.pow(rnd(), 0.85) * 1.60;
      var w = halfWidth(y);
      var edge = i < 330;
      var x = edge ? (rnd() < 0.5 ? -1 : 1) * w * (0.97 + rnd() * 0.05) : (rnd() * 2 - 1) * w;
      parts.push({
        x: x, y: y, rim: edge, head: 0,
        e: edge ? 0.9 : 0.14 + rnd() * 0.4,
        s: edge ? 1.25 : 0.75 + rnd() * 0.55,
        ph: rnd() * TAU
      });
    }

    var COLORS = ['rgba(255,255,255,0.22)', 'rgba(255,255,255,0.38)', 'rgba(255,249,238,0.62)', 'rgba(255,255,255,0.95)'];
    var rects = [[], [], [], []];

    var state = 'idle';
    var t = 0, last = 0, raf = 0, running = false, inView = true;
    var mx = 0, my = 0, tx = 0, ty = 0; // eased head follow
    var W = 0, H = 0, S = 1, OX = 0, OY = 0, dpr = 1;

    function layout() {
      W = stage.clientWidth;
      H = stage.clientHeight;
      if (!W || !H) return false;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      S = Math.min(H / 2.94, W / 2.36);
      OX = W * 0.5;
      OY = (H - 2.86 * S) * 0.5 + 0.66 * S;
      return true;
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      rects[0].length = 0; rects[1].length = 0; rects[2].length = 0; rects[3].length = 0;
      var scanY = -0.7 + ((t * 0.5) % 1) * 3.0;
      var scale = S / 160;
      for (var k = 0; k < parts.length; k++) {
        var q = parts[k];
        var x = q.x, y = q.y;
        var e = q.e;
        var wob = Math.sin(t * 1.4 + q.ph) * 0.006;
        if (state === 'idle') {
          var f = q.head ? 1 : Math.max(0, 1 - (y - 0.6));
          x += mx * (q.head ? 0.085 : 0.02 * f);
          y += my * (q.head ? 0.05 : 0.012 * f);
        } else if (state === 'listening') {
          // slow ripples pass over the figure from the sides
          var side = q.head ? Math.abs(q.x) / HRX : (y - 0.6) * 0.8;
          var pulse = 0.5 + 0.5 * Math.sin(t * 3.2 - side * 5.5);
          x += (q.x < 0 ? -1 : 1) * 0.014 * pulse;
          e = q.e * (0.72 + 0.6 * pulse);
        } else if (state === 'thinking') {
          // particles drift in a slow orbit around the head
          var ddx = x, ddy = y - 0.04;
          var a2 = 0.16 * Math.sin(t * 0.9 + ddy * 1.1) * (q.head ? 1 : 0.45);
          var ca = Math.cos(a2), sa = Math.sin(a2);
          x = ddx * ca - ddy * sa;
          y = ddx * sa + ddy * ca + 0.04;
          e = q.e * (0.62 + 0.6 * (0.5 + 0.5 * Math.sin(t * 2.4 + q.ph)));
        } else if (state === 'voice') {
          // sound ripples leave the chest and spread through the figure
          var md = Math.sqrt(x * x + (y - 0.2) * (y - 0.2));
          var vib = Math.sin(md * 16 - t * 11) * 0.03 / (0.6 + md);
          x *= 1 + vib;
          y = 0.2 + (y - 0.2) * (1 + vib);
          e = q.e * (0.7 + 0.6 * (0.5 + 0.5 * Math.sin(md * 16 - t * 11)));
        } else if (state === 'research') {
          // a scan line sweeps down the figure
          var dl = y - scanY;
          if (dl > -0.10 && dl < 0.10) {
            var kk = 1 - Math.abs(dl) / 0.10;
            x += (x < 0 ? -1 : 1) * 0.05 * kk;
            e = Math.max(e, 0.86 * kk + 0.2);
          }
        } else if (state === 'review') {
          // alternate rows light up like lines of a review
          var rowPos = (y + 0.7) / 0.17;
          var local = rowPos - Math.floor(rowPos);
          if (local > 0.35 && local < 0.62) e = Math.min(1, e * 1.7);
        } else if (state === 'analyse') {
          // columns rise and fall like bars on a chart
          var bin = Math.round(x / 0.22);
          var amp = 0.5 + 0.5 * Math.sin(t * 2.2 + bin * 0.9);
          x += Math.sin(t * 1.6 + bin) * 0.012;
          y -= amp * 0.055 * (q.head ? 0.2 : 1);
          e = Math.min(1, q.e + amp * 0.4);
        }
        var sx = OX + (x + wob) * S;
        var sy = OY + y * S;
        if (sy < -8 || sy > H + 8) continue;
        var b = e > 0.74 ? 3 : e > 0.5 ? 2 : e > 0.33 ? 1 : 0;
        var sz = Math.max(1, q.s * scale + 0.45);
        var arr = rects[b];
        arr.push(sx, sy, sz);
      }
      for (var b2 = 0; b2 < 4; b2++) {
        var list = rects[b2];
        if (!list.length) continue;
        ctx.fillStyle = COLORS[b2];
        ctx.beginPath();
        for (var j = 0; j < list.length; j += 3) ctx.rect(list[j], list[j + 1], list[j + 2], list[j + 2]);
        ctx.fill();
      }
    }

    function frame(now) {
      raf = 0;
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      t += dt;
      mx += (tx - mx) * Math.min(1, dt * 6);
      my += (ty - my) * Math.min(1, dt * 6);
      draw();
      if (running && !reduce) raf = window.requestAnimationFrame(frame);
    }

    function start() {
      if (reduce || running || !inView || document.hidden) return;
      running = true;
      last = 0;
      raf = window.requestAnimationFrame(frame);
    }

    function stop() {
      running = false;
      if (raf) { window.cancelAnimationFrame(raf); raf = 0; }
    }

    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state = btn.getAttribute('data-agent-state') || 'idle';
        buttons.forEach(function (b) {
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
      });
    });

    if (!layout()) return;
    stage.classList.add('is-live');

    if (reduce) {
      // Still show the static figure, but the state buttons need motion.
      buttons.forEach(function (b) { b.disabled = true; });
      draw();
      return;
    }

    // The head follows the pointer while idle.
    window.addEventListener('pointermove', function (e) {
      var r = canvas.getBoundingClientRect();
      var nx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      var ny = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      tx = Math.max(-1, Math.min(1, nx));
      ty = Math.max(-1, Math.min(1, ny));
    }, { passive: true });
    document.addEventListener('pointerleave', function () { tx = 0; ty = 0; });

    draw();
    start();

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          inView = entry.isIntersecting;
          if (inView) start(); else stop();
        });
      }, { rootMargin: '80px' }).observe(stage);
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else start();
    });
    function relayout() {
      if (!layout()) return;
      draw();
    }
    if ('ResizeObserver' in window) new ResizeObserver(relayout).observe(stage);
    else window.addEventListener('resize', relayout);
  })();

  /* 10. ASCII fluid field for the contact panel.
        Port of the "ASCII Fluid Field" component by ReactHive (21st.dev).
        Characters appear where the cursor has just been and flow and fade along
        the trail. A small density grid is advected and drawn as glyphs on a 2D canvas. */
  (function () {
    var box = document.querySelector('.contact-box');
    var canvas = document.getElementById('ascii-canvas');
    if (!box || !canvas || reduce) return;
    var ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return;

    var CELL = 10;
    var cols = 0, rows = 0, W = 0, H = 0, dpr = 1;
    var d, nd, ux, uy, nux, nuy;
    var chars = ' .,:;-~+*x0O#%@';
    var c0 = [41, 66, 255], c1 = [140, 92, 255], c2 = [219, 209, 255];
    var palette = [];
    for (var b = 0; b < 12; b++) {
      var k = (b + 1) / 12;
      var a0 = k < 0.5 ? c0 : c1, a1 = k < 0.5 ? c1 : c2, m = k < 0.5 ? k / 0.5 : (k - 0.5) / 0.5;
      var pr = Math.round(a0[0] + (a1[0] - a0[0]) * m);
      var pg = Math.round(a0[1] + (a1[1] - a0[1]) * m);
      var pb = Math.round(a0[2] + (a1[2] - a0[2]) * m);
      palette.push('rgba(' + pr + ',' + pg + ',' + pb + ',' + (0.36 + 0.64 * k).toFixed(2) + ')');
    }

    function layout() {
      W = box.clientWidth; H = box.clientHeight;
      if (!W || !H) return false;
      dpr = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(W / CELL) + 1;
      rows = Math.ceil(H / CELL) + 1;
      var n = cols * rows;
      d = new Float32Array(n); nd = new Float32Array(n);
      ux = new Float32Array(n); uy = new Float32Array(n);
      nux = new Float32Array(n); nuy = new Float32Array(n);
      return true;
    }

    function splat(gx, gy, vx, vy, amount) {
      if (!d) return;
      var ix = Math.floor(gx), iy = Math.floor(gy);
      for (var oy = -1; oy <= 1; oy++) {
        for (var ox = -1; ox <= 1; ox++) {
          var X = ix + ox, Y = iy + oy;
          if (X < 1 || Y < 1 || X >= cols - 1 || Y >= rows - 1) continue;
          var dx = X + 0.5 - gx, dy = Y + 0.5 - gy;
          var w = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / 1.6);
          if (w <= 0) continue;
          var idx = Y * cols + X;
          d[idx] = Math.min(1, d[idx] + amount * w);
          ux[idx] += vx * w;
          uy[idx] += vy * w;
        }
      }
    }

    var ptr = { x: 0, y: 0, has: false, movedAt: -1e9 };
    box.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      var r = box.getBoundingClientRect();
      var x = e.clientX - r.left, y = e.clientY - r.top;
      if (!ptr.has) { ptr.x = x; ptr.y = y; ptr.has = true; return; }
      var dx = x - ptr.x, dy = y - ptr.y;
      var steps = Math.max(1, Math.min(24, Math.ceil(Math.sqrt(dx * dx + dy * dy) / 3)));
      for (var s = 1; s <= steps; s++) {
        var sxp = ptr.x + dx * s / steps, syp = ptr.y + dy * s / steps;
        splat(sxp / CELL, syp / CELL, Math.max(-2, Math.min(2, dx / steps / CELL)), Math.max(-2, Math.min(2, dy / steps / CELL)), 0.62);
      }
      ptr.x = x; ptr.y = y; ptr.movedAt = performance.now();
      wake();
    }, { passive: true });
    box.addEventListener('pointerleave', function () { ptr.has = false; });

    function step(dt) {
      var f = dt * 60;
      var decay = Math.pow(0.976, f);
      var vdecay = Math.pow(0.92, f);
      var x, y, idx;
      for (y = 0; y < rows; y++) {
        for (x = 0; x < cols; x++) {
          idx = y * cols + x;
          var vx = ux[idx], vy = uy[idx];
          var sx = x - vx, sy = y - vy;
          var val = 0;
          if (sx > 0 && sy > 0 && sx < cols - 1 && sy < rows - 1) {
            var x0 = Math.floor(sx), y0 = Math.floor(sy);
            var fx = sx - x0, fy = sy - y0;
            var i00 = y0 * cols + x0;
            val = (d[i00] * (1 - fx) + d[i00 + 1] * fx) * (1 - fy) +
                  (d[i00 + cols] * (1 - fx) + d[i00 + cols + 1] * fx) * fy;
          }
          nd[idx] = val * decay;
          nux[idx] = vx * vdecay;
          nuy[idx] = vy * vdecay;
        }
      }
      for (y = 1; y < rows - 1; y++) {
        for (x = 1; x < cols - 1; x++) {
          idx = y * cols + x;
          var avg = (nd[idx - 1] + nd[idx + 1] + nd[idx - cols] + nd[idx + cols]) * 0.25;
          d[idx] = nd[idx] + (avg - nd[idx]) * 0.16;
          ux[idx] = nux[idx];
          uy[idx] = nuy[idx];
        }
      }
    }

    function render() {
      ctx.clearRect(0, 0, W, H);
      ctx.font = '700 ' + CELL + 'px "Cascadia Code", Consolas, ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var lastB = -1;
      for (var y = 1; y < rows - 1; y++) {
        for (var x = 1; x < cols - 1; x++) {
          var v = d[y * cols + x];
          if (v < 0.03) continue;
          var vv = Math.min(1, v * 1.25);
          var b = Math.min(11, Math.floor(Math.min(1, v * 1.35) * 12));
          var ci = Math.max(1, Math.min(chars.length - 1, Math.round(vv * (chars.length - 1))));
          if (b !== lastB) { ctx.fillStyle = palette[b]; lastB = b; }
          ctx.fillText(chars.charAt(ci), x * CELL + CELL / 2, y * CELL + CELL / 2);
        }
      }
    }

    var t = 0, raf = 0, running = false, inView = true, last = 0, gx = -1, gy = -1;

    function frame(now) {
      raf = 0;
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      t += dt;
      // Idle wander: when the pointer rests, a slow trail walks across the panel.
      if (now - ptr.movedAt > 2600) {
        var wx = (0.5 + 0.42 * Math.sin(t * 0.21) * Math.cos(t * 0.07)) * cols;
        var wy = (0.5 + 0.34 * Math.sin(t * 0.29 + 1.3)) * rows;
        if (gx >= 0) {
          splat(wx, wy, Math.max(-1.5, Math.min(1.5, (wx - gx) * 1.2)), Math.max(-1.5, Math.min(1.5, (wy - gy) * 1.2)), 0.54);
        }
        gx = wx; gy = wy;
      } else {
        gx = -1; gy = -1;
      }
      step(dt);
      render();
      if (running && !reduce) raf = window.requestAnimationFrame(frame);
    }

    function start() {
      if (reduce || running || !inView || document.hidden) return;
      running = true;
      last = 0;
      raf = window.requestAnimationFrame(frame);
    }

    function stop() {
      running = false;
      if (raf) { window.cancelAnimationFrame(raf); raf = 0; }
    }

    function wake() { start(); }

    if (!layout()) return;
    start();

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          inView = entry.isIntersecting;
          if (inView) start(); else stop();
        });
      }, { rootMargin: '60px' }).observe(box);
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else start();
    });
    if ('ResizeObserver' in window) {
      new ResizeObserver(function () {
        if (layout()) render();
      }).observe(box);
    }
  })();

  /* 9. Rotating dotted globe for the Current projects section. */
  (function () {
    var canvas = document.getElementById('globe-canvas');
    if (!canvas) return;
    var ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return;
    var wrap = canvas.parentElement;
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (/[?&]motion=1(&|$)/.test(window.location.search)) reduceMotion = false;

    // Fibonacci sphere points
    var N = 700;
    var pts = [];
    var golden = Math.PI * (3 - Math.sqrt(5));
    for (var i = 0; i < N; i++) {
      var y = 1 - (i / (N - 1)) * 2;
      var r = Math.sqrt(Math.max(0, 1 - y * y));
      var th = golden * i;
      pts.push({ x: Math.cos(th) * r, y: y, z: Math.sin(th) * r });
    }

    var W = 0, H = 0, dpr = 1, cx = 0, cy = 0, R = 0;
    function layout() {
      W = wrap.clientWidth; H = wrap.clientHeight;
      if (!W || !H) return false;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx = W / 2; cy = H / 2;
      R = Math.min(W, H) * 0.38;
      return true;
    }

    var ang = 0;
    var raf = 0;
    function draw() {
      if (!W) { if (!layout()) { raf = requestAnimationFrame(draw); return; } }
      ctx.clearRect(0, 0, W, H);
      // faint rim
      ctx.strokeStyle = 'rgba(138, 164, 200, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();

      var cosA = Math.cos(ang), sinA = Math.sin(ang);
      // rotate around Y, slight tilt
      var tilt = 0.35;
      var cosT = Math.cos(tilt), sinT = Math.sin(tilt);
      var projected = [];
      for (var k = 0; k < pts.length; k++) {
        var p = pts[k];
        // rotate Y
        var x1 = p.x * cosA + p.z * sinA;
        var z1 = -p.x * sinA + p.z * cosA;
        // tilt X
        var y2 = p.y * cosT - z1 * sinT;
        var z2 = p.y * sinT + z1 * cosT;
        // perspective
        var persp = 1 / (1 + z2 * 0.35);
        var sx = cx + x1 * R * persp;
        var sy = cy + y2 * R * persp;
        projected.push({ x: sx, y: sy, z: z2, p: persp });
      }
      // sort by z (back to front)
      projected.sort(function (a, b) { return a.z - b.z; });
      for (var j = 0; j < projected.length; j++) {
        var q = projected[j];
        var alpha = 0.25 + (q.z + 1) * 0.35;
        if (alpha < 0.05) alpha = 0.05;
        if (alpha > 1) alpha = 1;
        var size = 1 + (q.z + 1) * 0.6;
        ctx.fillStyle = 'rgba(185, 203, 227, ' + alpha + ')';
        ctx.beginPath();
        ctx.arc(q.x, q.y, size, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!reduceMotion) {
        ang += 0.004;
        raf = requestAnimationFrame(draw);
      }
    }

    function start() {
      if (!layout()) return;
      draw();
      if (!reduceMotion && !raf) raf = requestAnimationFrame(draw);
    }

    if ('ResizeObserver' in window) {
      new ResizeObserver(function () { if (layout()) draw(); }).observe(wrap);
    } else {
      window.addEventListener('resize', function () { if (layout()) draw(); });
    }
    // start when visible
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) start();
        });
      }, { threshold: 0.1 }).observe(wrap);
    } else {
      start();
    }
  })();
})();
