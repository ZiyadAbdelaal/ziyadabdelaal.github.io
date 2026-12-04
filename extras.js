/* extras.js — pipeline explorer, quick-jump palette, citation buttons.
   Each feature only activates on pages where its markup exists. */
(function () {
  'use strict';
  var RM = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  /* ---------- toast + copy ---------- */
  var toastEl, toastT;
  function toast(msg) {
    if (!toastEl) {
      toastEl = el('div', 'toast');
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('visible');
    clearTimeout(toastT);
    toastT = setTimeout(function () { toastEl.classList.remove('visible'); }, 1800);
  }
  function copy(text, msg) {
    function fallback() {
      var ta = el('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); toast(msg); } catch (e) { toast('Copy failed'); }
      ta.remove();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(msg); }, fallback);
    } else fallback();
  }

  /* =====================================================
     1. PIPELINE: target -> lead
     ===================================================== */
  var STAGES = [
    { k: 'Target', t: 'Target structure', c: 'coral',
      b: 'Start from the crystal structure of the C. albicans Als3 adhesin (PDB 4LEB) \u2014 the shared target behind every project.',
      tools: ['PDB 4LEB', 'Als3 adhesin'] },
    { k: 'Library', t: 'Library curation & scaffolds', c: 'amber',
      b: 'Filter and group natural-product and synthetic libraries by scaffold so activity trends can be rationalized.',
      tools: ['RDKit', 'DataWarrior', 'ClassyFire', 'Murcko decomposition'] },
    { k: 'Docking', t: 'Consensus docking', c: 'teal',
      b: 'Dock with two independent engines and keep what they agree on, to build confidence in the predicted binding poses.',
      tools: ['AutoDock Vina', 'PharmaCoNet', 'Discovery Studio'],
      stat: ['2', 'docking engines in the consensus framework'],
      result: 'In the Molecular Diversity paper, mangicrocin bound Als3 more than twice as tightly as the reference inhibitor rutin.' },
    { k: 'Validation', t: 'Pose validation & interactions', c: 'teal',
      b: 'Check poses with Python-based RMSD validation and review the protein\u2013ligand interaction diagrams.',
      tools: ['Python', 'RMSD'], stat: ['228', 'interaction diagrams analyzed'] },
    { k: 'Quantum', t: 'DFT & electrostatics', c: 'violet',
      b: 'HOMO\u2013LUMO and molecular electrostatic potential (MESP) analysis to rationalize reactivity and binding-relevant charge distribution.',
      tools: ['VeloxChem', 'ORCA', 'HOMO\u2013LUMO', 'MESP'], stat: ['36', 'compounds in the DFT dataset'] },
    { k: 'Dynamics', t: 'Molecular dynamics', c: 'sky',
      b: 'Confirm that ligand\u2013protein binding stays stable over time.',
      tools: ['MD simulation'] },
    { k: 'ADMET', t: 'Drug-likeness & ADMET', c: 'violet',
      b: 'Predict drug-likeness and toxicity of the top candidates before taking them any further.',
      tools: ['ADMET prediction'] }
  ];

  function initPipeline() {
    var root = $('#pipelineRoot');
    if (!root) return;
    var n = STAGES.length, active = 0, userTouched = false, hovering = false, timer = null;

    var track = el('div', 'pl-track');
    track.setAttribute('role', 'tablist');
    track.setAttribute('aria-label', 'Research workflow stages');
    var steps = STAGES.map(function (s, i) {
      var b = el('button', 'pl-step');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.style.setProperty('--c', 'var(--' + s.c + '-ink)');
      b.appendChild(el('span', 'pl-dot', String(i + 1)));
      b.appendChild(el('span', 'pl-name', s.k));
      b.addEventListener('click', function () { userTouched = true; stopAuto(); set(i); });
      track.appendChild(b);
      return b;
    });
    track.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault(); userTouched = true; stopAuto();
      set((active + d + n) % n); steps[active].focus();
    });

    var canvas = el('canvas', 'pl-flow');
    canvas.setAttribute('aria-hidden', 'true');
    var detail = el('div', 'pl-detail');
    detail.setAttribute('role', 'tabpanel');
    detail.setAttribute('aria-live', 'polite');
    var note = el('p', 'pl-note', 'Schematic \u2014 the dots above illustrate how candidates are narrowed at each stage, not real counts.');

    root.appendChild(track); root.appendChild(canvas); root.appendChild(detail); root.appendChild(note);

    function render() {
      var s = STAGES[active];
      detail.style.setProperty('--c', 'var(--' + s.c + '-ink)');
      detail.textContent = '';
      var head = el('div', 'pl-head');
      head.appendChild(el('span', 'pl-badge', 'Stage ' + (active + 1) + ' / ' + n));
      head.appendChild(el('h3', 'pl-title', s.t));
      detail.appendChild(head);
      detail.appendChild(el('p', 'pl-body', s.b));
      var chips = el('div', 'pl-chips');
      s.tools.forEach(function (t) { chips.appendChild(el('span', 'pl-chip', t)); });
      detail.appendChild(chips);
      if (s.stat) {
        var st = el('div', 'pl-stat');
        st.appendChild(el('strong', null, s.stat[0]));
        st.appendChild(el('span', null, s.stat[1]));
        detail.appendChild(st);
      }
      if (s.result) {
        var r = el('p', 'pl-result');
        r.appendChild(el('span', 'pl-result-k', 'Result \u00b7 '));
        r.appendChild(document.createTextNode(s.result + ' '));
        var a = el('a', null, 'See the paper \u2192'); a.href = 'publications.html';
        r.appendChild(a);
        detail.appendChild(r);
      }
      detail.style.animation = 'none'; void detail.offsetWidth; detail.style.animation = '';
    }

    function set(i) {
      active = i;
      steps.forEach(function (b, k) {
        b.classList.toggle('is-active', k === i);
        b.classList.toggle('is-done', k <= i);
        b.setAttribute('aria-selected', k === i ? 'true' : 'false');
        b.tabIndex = k === i ? 0 : -1;
      });
      var b = steps[i];
      track.scrollTo({ left: b.offsetLeft - (track.clientWidth - b.offsetWidth) / 2, behavior: RM ? 'auto' : 'smooth' });
      render();
      if (flow) flow.setActive(i);
    }

    function startAuto() {
      if (RM || userTouched || timer) return;
      timer = setInterval(function () { if (!hovering) set((active + 1) % n); }, 3800);
    }
    function stopAuto() { clearInterval(timer); timer = null; }
    root.addEventListener('pointerenter', function () { hovering = true; });
    root.addEventListener('pointerleave', function () { hovering = false; });

    var flow = RM ? null : makeFlow(canvas, n, function () {
      return STAGES.map(function (s) { return getComputedStyle(document.documentElement).getPropertyValue('--' + s.c + '-ink').trim() || '#4fd1b5'; });
    });
    set(0);

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        var vis = es[0].isIntersecting;
        if (vis) { startAuto(); flow && flow.start(); } else { stopAuto(); flow && flow.stop(); }
      }, { threshold: 0.3 }).observe(root);
    } else { startAuto(); flow && flow.start(); }
  }

  function makeFlow(canvas, n, getColors) {
    var ctx = canvas.getContext('2d');
    var W = 0, H = 0, parts = [], acc = 0, last = 0, running = false, act = 0, colors = getColors();
    var SURVIVE = 0.7;
    function size() {
      var r = canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width; H = r.height;
      canvas.width = Math.max(1, W * dpr); canvas.height = Math.max(1, H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function xs(i) { return (i + 0.5) / n * W; }
    function spawn() {
      parts.push({ x: -4, y: H * (0.12 + Math.random() * 0.76), v: W / 15000 * (0.85 + Math.random() * 0.3),
                   stage: -1, dead: false, a: 1 });
    }
    function step(dt) {
      for (var i = parts.length - 1; i >= 0; i--) {
        var p = parts[i];
        p.x += p.v * dt;
        while (!p.dead && p.stage + 1 < n && p.x >= xs(p.stage + 1)) {
          p.stage++;
          if (Math.random() > SURVIVE) p.dead = true;
        }
        if (p.dead) { p.y += 0.035 * dt; p.a -= dt * 0.0016; p.x -= p.v * dt * 0.5; }
        else p.y += (H / 2 - p.y) * 0.0007 * dt;           // funnel toward the centre line
        if (p.a <= 0 || p.x > W + 8 || p.y > H + 6) parts.splice(i, 1);
      }
    }
    function draw() {
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < n; i++) {
        ctx.globalAlpha = i === act ? 0.5 : 0.16;
        ctx.strokeStyle = colors[i]; ctx.lineWidth = i === act ? 2 : 1;
        ctx.beginPath(); ctx.moveTo(xs(i), 6); ctx.lineTo(xs(i), H - 6); ctx.stroke();
      }
      for (var j = 0; j < parts.length; j++) {
        var p = parts[j], c = colors[Math.max(0, p.stage)];
        ctx.globalAlpha = Math.max(0, p.a) * (p.dead ? 0.55 : 0.9);
        ctx.fillStyle = c;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.dead ? 2 : 2.2 + Math.max(0, p.stage) * 0.3, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    function frame(t) {
      if (!running) return;
      var dt = Math.min(t - last, 50); last = t; acc += dt;
      while (acc > 130) { acc -= 130; spawn(); }
      step(dt); draw(); requestAnimationFrame(frame);
    }
    window.addEventListener('resize', size);
    new MutationObserver(function () { colors = getColors(); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    document.addEventListener('visibilitychange', function () { if (document.hidden) running = false; });
    size();
    return {
      start: function () { if (running) return; size(); running = true; last = performance.now(); requestAnimationFrame(frame); },
      stop: function () { running = false; },
      setActive: function (i) { act = i; }
    };
  }

  /* =====================================================
     2. QUICK-JUMP PALETTE  (Ctrl/Cmd+K  or  /)
     ===================================================== */
  function initPalette() {
    var overlay = el('div', 'cmdk'); overlay.hidden = true;
    overlay.innerHTML =
      '<div class="cmdk-backdrop"></div>' +
      '<div class="cmdk-box" role="dialog" aria-modal="true" aria-label="Quick navigation">' +
      '<input class="cmdk-input" type="text" placeholder="Jump to a page, section or action\u2026" aria-label="Search" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="cmdkList">' +
      '<ul class="cmdk-list" id="cmdkList" role="listbox"></ul>' +
      '<div class="cmdk-foot"><span><kbd>\u2191</kbd><kbd>\u2193</kbd> navigate</span><span><kbd>\u21b5</kbd> select</span><span><kbd>esc</kbd> close</span></div>' +
      '</div>';
    document.body.appendChild(overlay);
    var input = $('.cmdk-input', overlay), list = $('.cmdk-list', overlay);
    var items = [], shown = [], idx = 0, lastFocus = null;

    function collect() {
      var out = [], seen = {};
      function add(g, t, run) { var key = g + t; if (!seen[key]) { seen[key] = 1; out.push({ g: g, t: t, run: run }); } }
      var hasHome = false;
      $$('.navlinks a').forEach(function (a) {
        var href = a.getAttribute('href');
        if (/index\.html/.test(href)) hasHome = true;
        add('Page', a.textContent.trim(), function () { location.href = href; });
      });
      if (!hasHome) add('Page', 'Home', function () { location.href = 'index.html'; });
      $$('main section[id], header.hero[id]').forEach(function (s) {
        var lab = $('.eyebrow', s) || $('h2', s);
        var text = lab ? lab.textContent.trim() : '';
        if (!text) return;
        add('Section', text, function () {
          s.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });
          history.replaceState(null, '', '#' + s.id);
        });
      });
      var themeBtn = $('#themeToggle');
      if (themeBtn) add('Action', 'Toggle light / dark theme', function () { themeBtn.click(); });
      var mail = $('[data-copy]');
      if (mail) add('Action', 'Copy email address', function () { copy(mail.getAttribute('data-copy'), 'Email copied'); });
      var cv = $('a[href*="CV"]');
      if (cv) add('Action', 'Open CV (PDF)', function () { window.open(cv.href, '_blank', 'noopener'); });
      $$('.social-row a[aria-label]').forEach(function (a) {
        add('Link', a.getAttribute('aria-label'), function () { window.open(a.href, '_blank', 'noopener'); });
      });
      add('Action', 'Back to top', function () { window.scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' }); });
      return out;
    }

    function score(q, t) {
      t = t.toLowerCase();
      if (!q) return 1;
      if (t.indexOf(q) === 0) return 3;
      if (t.indexOf(q) > -1) return 2;
      var i = 0;
      for (var k = 0; k < t.length && i < q.length; k++) if (t[k] === q[i]) i++;
      return i === q.length ? 1 : 0;
    }
    function render() {
      var q = input.value.trim().toLowerCase();
      shown = items.map(function (it) { return { it: it, s: score(q, it.t) }; })
        .filter(function (x) { return x.s > 0; })
        .sort(function (a, b) { return b.s - a.s; })
        .map(function (x) { return x.it; });
      if (idx >= shown.length) idx = Math.max(0, shown.length - 1);
      list.textContent = '';
      if (!shown.length) { list.appendChild(el('li', 'cmdk-empty', 'No matches')); return; }
      shown.forEach(function (it, i) {
        var li = el('li', 'cmdk-item' + (i === idx ? ' is-active' : ''));
        li.id = 'cmdk-opt-' + i; li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', i === idx ? 'true' : 'false');
        li.appendChild(el('span', 'cmdk-t', it.t));
        li.appendChild(el('span', 'cmdk-g', it.g));
        li.addEventListener('mousemove', function () { if (idx !== i) { idx = i; render(); } });
        li.addEventListener('click', function () { run(i); });
        list.appendChild(li);
      });
      input.setAttribute('aria-activedescendant', 'cmdk-opt-' + idx);
      var a = $('.is-active', list); if (a && a.scrollIntoView) a.scrollIntoView({ block: 'nearest' });
    }
    function run(i) { var it = shown[i]; if (!it) return; close(); setTimeout(it.run, 30); }
    function open() {
      if (!overlay.hidden) return;
      lastFocus = document.activeElement;
      items = collect(); idx = 0; input.value = '';
      overlay.hidden = false; document.body.classList.add('cmdk-open');
      render(); input.focus();
    }
    function close() {
      overlay.hidden = true; document.body.classList.remove('cmdk-open');
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    input.addEventListener('input', function () { idx = 0; render(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); idx = Math.min(shown.length - 1, idx + 1); render(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); idx = Math.max(0, idx - 1); render(); }
      else if (e.key === 'Enter') { e.preventDefault(); run(idx); }
      else if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'Tab') { e.preventDefault(); }
    });
    $('.cmdk-backdrop', overlay).addEventListener('click', close);

    function typing(t) { return t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable); }
    document.addEventListener('keydown', function (e) {
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) { e.preventDefault(); overlay.hidden ? open() : close(); }
      else if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !typing(e.target)) { e.preventDefault(); open(); }
    });

    // small hint button in the nav
    var themeBtn = $('#themeToggle');
    if (themeBtn && themeBtn.parentNode) {
      var mac = /Mac|iPhone|iPad/.test(navigator.platform || '');
      var hint = el('button', 'cmdk-hint');
      hint.type = 'button';
      hint.setAttribute('aria-label', 'Open quick navigation');
      hint.title = 'Quick navigation';
      hint.appendChild(el('kbd', null, mac ? '\u2318K' : 'Ctrl K'));
      hint.addEventListener('click', open);
      themeBtn.parentNode.insertBefore(hint, themeBtn);
    }
  }

  /* =====================================================
     3. CITE BUTTONS (publications page)
     ===================================================== */
  function initCite() {
    var pubs = $$('.pub');
    if (!pubs.length || !$('.pub-venue')) return;
    function initials(tok) { return tok.split('').map(function (c) { return c + '.'; }).join(' '); }
    function parseAuthors(txt) {
      return txt.split(',').map(function (a) {
        var p = a.trim().split(/\s+/);
        return { ini: initials(p[0]), sur: p.slice(1).join(' ') };
      }).filter(function (a) { return a.sur; });
    }
    pubs.forEach(function (pub) {
      var body = $('.pub-body', pub);
      if (!body) return;
      var h3 = $('h3', body), venueEl = $('.pub-venue', body), auEl = $('.authors', body), st = $('.badge-status', pub);
      if (!h3 || !venueEl || !auEl) return;

      var titleHtml = h3.innerHTML;
      var title = h3.textContent.trim().replace(/\s+/g, ' ');
      var texTitle = titleHtml.replace(/<em>(.*?)<\/em>/g, '\\textit{$1}').replace(/<[^>]+>/g, '').replace(/&amp;/g, '\\&').replace(/\s+/g, ' ').trim();
      var venue = venueEl.textContent.replace(/\u2013/g, '-').trim();
      var vm = venue.match(/^(.+?),\s*(\d+)(?:\((\d+)\))?,\s*(.+)$/);
      var journal = vm ? vm[1] : venue, vol = vm ? vm[2] : '', num = vm ? vm[3] : '', pages = vm ? vm[4] : '';
      var year = (st && st.textContent.match(/(20\d\d)/) || [])[1] || '';
      var mon = (st && st.textContent.match(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/) || [])[1];
      var authors = parseAuthors(auEl.textContent);
      var key = (authors[0] ? authors[0].sur.toLowerCase().replace(/\W/g, '') : 'pub') + year +
                (title.split(/\s+/)[0] || '').toLowerCase().replace(/\W/g, '');

      function bibtex() {
        var L = ['@article{' + key + ',',
          '  author  = {' + authors.map(function (a) { return a.sur + ', ' + a.ini; }).join(' and ') + '},',
          '  title   = {{' + texTitle + '}},',
          '  journal = {' + journal + '},',
          '  year    = {' + year + '},'];
        if (mon) L.push('  month   = {' + mon.toLowerCase() + '},');
        if (vol) L.push('  volume  = {' + vol + '},');
        if (num) L.push('  number  = {' + num + '},');
        if (pages) L.push('  pages   = {' + pages.replace(/-/g, '--') + '},');
        L.push('}');
        return L.join('\n');
      }
      function apa() {
        var au = authors.map(function (a) { return a.sur + ', ' + a.ini; });
        var names = au.length > 1 ? au.slice(0, -1).join(', ') + ', & ' + au[au.length - 1] : au[0] || '';
        var s = names + ' (' + year + '). ' + title.replace(/\.$/, '') + '. ' + journal;
        if (vol) s += ', ' + vol;
        if (num) s += '(' + num + ')';
        if (pages) s += ', ' + pages.replace(/-/g, '\u2013');
        return s + '.';
      }

      var row = el('div', 'pub-cite');
      row.appendChild(el('span', 'pub-cite-k', 'Cite'));
      [['BibTeX', bibtex, 'BibTeX copied'], ['APA', apa, 'APA citation copied']].forEach(function (d) {
        var b = el('button', 'pub-cite-btn', d[0]);
        b.type = 'button';
        b.addEventListener('click', function (e) { e.stopPropagation(); copy(d[1](), d[2]); });
        row.appendChild(b);
      });
      body.appendChild(row);
    });
  }

  /* =====================================================
     4. RECOGNITION: compact summary + "show details"
     ===================================================== */
  function initRecognition() {
    var sec = $('#about');
    var cards = $$('.about-card', sec || document);
    var wrapEl = sec && $('.about-cards', sec);
    if (!sec || !cards.length || !wrapEl) return;

    var summary = el('div', 'rec-summary');
    cards.forEach(function (c) {
      var names = $$('.cc-title', c).map(function (t) { return (t.childNodes[0] ? t.childNodes[0].textContent : t.textContent).trim(); });
      var tile = el('div', 'rec-tile');
      tile.style.setProperty('--c', c.style.getPropertyValue('--card-color-ink') || 'var(--teal-ink)');
      var head = el('div', 'rec-head');
      head.appendChild(el('h3', null, ($('h3', c) || {}).textContent || ''));
      head.appendChild(el('span', 'rec-count', String(names.length)));
      tile.appendChild(head);
      var ul = el('ul', 'rec-list');
      names.slice(0, 3).forEach(function (n) { ul.appendChild(el('li', null, n)); });
      tile.appendChild(ul);
      if (names.length > 3) tile.appendChild(el('div', 'rec-more', '+ ' + (names.length - 3) + ' more'));
      summary.appendChild(tile);
    });
    var btn = el('button', 'rec-toggle');
    btn.type = 'button';
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', 'recDetails');
    btn.textContent = 'Show all details';
    wrapEl.id = 'recDetails';
    wrapEl.parentNode.insertBefore(summary, wrapEl);
    wrapEl.parentNode.insertBefore(btn, wrapEl);

    function setOpen(open) {
      sec.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.textContent = open ? 'Hide details' : 'Show all details';
      if (open) requestAnimationFrame(function () { window.dispatchEvent(new Event('resize')); });
    }
    btn.addEventListener('click', function () { setOpen(!sec.classList.contains('is-open')); });
    if (location.hash === '#about') setOpen(true);
  }

  /* =====================================================
     5. IDENTITY STRIP on inner pages (pages without the home hero)
     ===================================================== */
  function initIdentity() {
    var main = $('main');
    if (!main || $('header.hero') || $('.id-strip')) return;
    var LINKS = [
      ['Google Scholar', 'https://scholar.google.com/citations?user=3E9q8EMAAAAJ&hl=en'],
      ['ORCID', 'https://orcid.org/0009-0007-3720-7805'],
      ['ResearchGate', 'https://www.researchgate.net/profile/Ziyad-Abdelaal'],
      ['GitHub', 'https://github.com/ZiyadAbdelaal'],
      ['LinkedIn', 'https://www.linkedin.com/in/ziyad-abdelaal'],
      ['Email', 'mailto:ziyadabdelaal1@gmail.com']
    ];
    var strip = el('div', 'id-strip');
    var wrap = el('div', 'wrap');
    var top = el('div', 'id-top');

    var who = el('a', 'id-who'); who.href = 'index.html#top';
    var img = el('img', 'id-photo'); img.src = 'assets/profile.jpg'; img.alt = '';
    img.addEventListener('error', function () { img.style.display = 'none'; });
    who.appendChild(img);
    var txt = el('span', 'id-text');
    txt.appendChild(el('strong', null, 'Ziyad Abdelaal'));
    txt.appendChild(el('span', null, 'M.Sc. student \u00b7 Computational medicinal chemistry \u00b7 Yeungnam University'));
    who.appendChild(txt);
    top.appendChild(who);

    var links = el('nav', 'id-links'); links.setAttribute('aria-label', 'Profile links');
    LINKS.forEach(function (l) {
      var a = el('a', null, l[0]); a.href = l[1];
      if (/^https?:/.test(l[1]) || /\.pdf$/.test(l[1])) { a.target = '_blank'; a.rel = 'noopener'; }
      links.appendChild(a);
    });
    top.appendChild(links);
    wrap.appendChild(top);

    var avail = el('p', 'id-avail');
    avail.appendChild(el('span', 'id-dot'));
    avail.appendChild(document.createTextNode('Open to PhD positions in computational drug discovery \u00b7 starting Fall 2027 '));
    var m = el('a', null, 'Email me \u2192');
    m.href = 'mailto:ziyadabdelaal1@gmail.com?subject=PhD%20opportunity%20%E2%80%94%20computational%20drug%20discovery';
    avail.appendChild(m);
    wrap.appendChild(avail);

    strip.appendChild(wrap);
    main.insertBefore(strip, main.firstChild);
  }

  /* CV button that stays in the nav on every page */
  function initNavCv() {
    if ($('.nav-cv')) return;
    var anchor = $('.cmdk-hint') || $('#themeToggle');
    if (!anchor || !anchor.parentNode) return;
    var a = el('a', 'nav-cv', 'CV');
    a.href = 'assets/Ziyad_Abdelaal_CV.pdf'; a.target = '_blank'; a.rel = 'noopener';
    a.setAttribute('aria-label', 'Open CV (PDF)');
    anchor.parentNode.insertBefore(a, anchor);
  }

  initIdentity();
  initPipeline();
  initPalette();
  initNavCv();
  initCite();
  initRecognition();
})();
