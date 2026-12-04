/* Floating background shapes (hexagons, rings, dots, triangles, plus signs).
   - Fixed canvas behind all page content
   - Uses your theme colours (--teal-ink etc.) and follows the light/dark toggle
   - Gently drifts, rotates, parallaxes on scroll and nudges away from the cursor
   - Pauses when the tab is hidden; draws one still frame if reduced-motion is on */
(function () {
  'use strict';

  var canvas = document.createElement('canvas');
  canvas.id = 'bg-shapes';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(canvas, document.body.firstChild);
  var ctx = canvas.getContext('2d');

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var COLOR_VARS = ['--teal-ink', '--sky-ink', '--violet-ink', '--amber-ink', '--coral-ink'];
  var TYPES = ['hex', 'hex', 'ring', 'dot', 'tri', 'plus'];

  var w = 0, h = 0, dpr = 1;
  var shapes = [];
  var colors = [];
  var alpha = 0.18;
  var mouse = { x: -9999, y: -9999 };
  var scrollY = window.scrollY || 0;
  var running = false, last = 0;

  function readColors() {
    var cs = getComputedStyle(document.documentElement);
    colors = COLOR_VARS.map(function (v) { return cs.getPropertyValue(v).trim() || '#4fd1b5'; });
    alpha = document.documentElement.getAttribute('data-theme') === 'light' ? 0.22 : 0.17;
  }

  function rand(a, b) { return a + Math.random() * (b - a); }

  function makeShape() {
    var size = rand(14, 46);
    return {
      type: TYPES[(Math.random() * TYPES.length) | 0],
      x: Math.random() * w,
      y: Math.random() * h,
      size: size,
      vx: rand(-0.18, 0.18),
      vy: rand(-0.14, 0.14),
      rot: rand(0, Math.PI * 2),
      vr: rand(-0.0006, 0.0006),
      color: (Math.random() * COLOR_VARS.length) | 0,
      depth: rand(0.15, 0.6),           // parallax strength on scroll
      filled: Math.random() < 0.3,
      kek: Math.random() < 0.6,
      lw: rand(1.2, 2.2)
    };
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var target = Math.max(14, Math.min(42, Math.round((w * h) / 42000)));
    while (shapes.length < target) shapes.push(makeShape());
    shapes.length = target;
    if (reduceMotion) draw();
  }

  function path(s) {
    var r = s.size / 2, i, a;
    ctx.beginPath();
    switch (s.type) {
      case 'hex':
        for (i = 0; i < 6; i++) {
          a = Math.PI / 3 * i;
          ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        break;
      case 'tri':
        for (i = 0; i < 3; i++) {
          a = Math.PI * 2 / 3 * i - Math.PI / 2;
          ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        break;
      case 'ring':
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        break;
      case 'dot':
        ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
        break;
      case 'plus':
        ctx.moveTo(-r * 0.6, 0); ctx.lineTo(r * 0.6, 0);
        ctx.moveTo(0, -r * 0.6); ctx.lineTo(0, r * 0.6);
        break;
    }
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    var pad = 80, span = h + pad * 2, i, j;
    for (i = 0; i < shapes.length; i++) {
      var q = shapes[i];
      // vertical parallax with scroll, wrapped so shapes never run out
      q.py = ((q.y - scrollY * q.depth) % span + span) % span - pad;
    }
    // faint "bonds" between neighbouring shapes
    var maxD = 175;
    ctx.lineWidth = 1;
    for (i = 0; i < shapes.length; i++) {
      for (j = i + 1; j < shapes.length; j++) {
        var A = shapes[i], B = shapes[j], ddx = A.x - B.x, ddy = A.py - B.py;
        var dd = ddx * ddx + ddy * ddy;
        if (dd < maxD * maxD) {
          ctx.globalAlpha = alpha * 0.9 * (1 - Math.sqrt(dd) / maxD);
          ctx.strokeStyle = colors[A.color];
          ctx.beginPath(); ctx.moveTo(A.x, A.py); ctx.lineTo(B.x, B.py); ctx.stroke();
        }
      }
    }
    for (i = 0; i < shapes.length; i++) {
      var s = shapes[i], py = s.py;
      ctx.save();
      ctx.translate(s.x, py);
      ctx.rotate(s.rot);
      ctx.strokeStyle = colors[s.color];
      ctx.fillStyle = colors[s.color];
      ctx.lineWidth = s.lw;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = alpha;
      path(s);
      if (s.type === 'dot' || (s.filled && (s.type === 'hex' || s.type === 'tri' || s.type === 'ring'))) {
        ctx.globalAlpha = alpha * (s.type === 'dot' ? 1.6 : 0.5);
        ctx.fill();
        ctx.globalAlpha = alpha;
      }
      if (s.type !== 'dot') ctx.stroke();
      if (s.type === 'hex' && s.kek && !s.filled) {          // benzene-style inner double bonds
        var rr = s.size / 2 * 0.66;
        ctx.beginPath();
        for (var k = 0; k < 6; k += 2) {
          var a1 = Math.PI / 3 * k, a2 = Math.PI / 3 * (k + 1);
          var x1 = Math.cos(a1) * rr, y1 = Math.sin(a1) * rr, x2 = Math.cos(a2) * rr, y2 = Math.sin(a2) * rr;
          var mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
          ctx.moveTo(mx + (x1 - mx) * 0.72, my + (y1 - my) * 0.72);
          ctx.lineTo(mx + (x2 - mx) * 0.72, my + (y2 - my) * 0.72);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function step(dt) {
    for (var i = 0; i < shapes.length; i++) {
      var s = shapes[i];
      s.x += s.vx * dt * 0.06;
      s.y += s.vy * dt * 0.06;
      s.rot += s.vr * dt;

      // soft push away from the cursor
      var py = ((s.y - scrollY * s.depth) % (h + 160) + (h + 160)) % (h + 160) - 80;
      var dx = s.x - mouse.x, dy = py - mouse.y;
      var d2 = dx * dx + dy * dy;
      if (d2 < 22500 && d2 > 1) {           // within 150px
        var d = Math.sqrt(d2), f = (150 - d) / 150 * 0.35;
        s.x += dx / d * f * dt * 0.06 * 8;
        s.y += dy / d * f * dt * 0.06 * 8;
      }

      // wrap horizontally
      if (s.x < -60) s.x = w + 60;
      else if (s.x > w + 60) s.x = -60;
    }
  }

  function frame(t) {
    if (!running) return;
    var dt = Math.min(t - last, 50);
    last = t;
    step(dt);
    draw();
    requestAnimationFrame(frame);
  }

  function start() {
    if (running || reduceMotion) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }
  function stop() { running = false; }

  window.addEventListener('resize', resize);
  var heroEl = document.querySelector('.hero');
  function fadeForHero() {
    if (!heroEl) return;
    var hh = Math.max(heroEl.offsetHeight, 1);
    canvas.style.opacity = String(Math.min(1, 0.3 + 0.7 * (scrollY / (hh * 0.8))));
  }
  window.addEventListener('scroll', function () {
    scrollY = window.scrollY || 0;
    fadeForHero();
    if (reduceMotion) draw();
  }, { passive: true });
  window.addEventListener('mousemove', function (e) { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
  window.addEventListener('mouseleave', function () { mouse.x = mouse.y = -9999; });
  document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });

  // re-read colours when the theme toggle flips data-theme
  new MutationObserver(function () { readColors(); if (reduceMotion) draw(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  readColors();
  resize();
  fadeForHero();
  start();
})();
