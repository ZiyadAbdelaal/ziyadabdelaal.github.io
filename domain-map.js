/* Research Domains & Interconnections — interactive force graph (D3 v7)
   - Label-aware collision: boxes (circle + label) never overlap
   - Hover / focus / tap highlights a node and its neighbours, dims the rest
   - Drag to reposition; Reset re-seeds the layout
   - Keyboard accessible, touch friendly, respects reduced motion */
(function () {
  var container = document.getElementById('domainMap');
  if (!container || typeof d3 === 'undefined') return;

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var nodes = [
    { id: 'Als3', r: 30, color: 'coral', desc: 'Cell-surface adhesin of C. albicans \u2014 the central drug target across all projects.' },
    { id: 'Drug Discovery', r: 24, color: 'teal', desc: 'The overarching goal \u2014 turning computational hits into validated antifungal drug candidates.' },
    { id: 'Molecular Docking', r: 22, color: 'teal', desc: 'Structure-based screening of compound libraries (AutoDock Vina, Discovery Studio).' },
    { id: 'Biofilm', r: 18, color: 'sky', desc: 'Als3-driven C. albicans biofilm formation \u2014 the virulence mechanism these candidates aim to block.' },
    { id: 'DFT / Quantum Chemistry', r: 18, color: 'violet', desc: 'HOMO\u2013LUMO and electrostatic potential analysis (VeloxChem, ORCA).' },
    { id: 'MESP', r: 14, color: 'violet', desc: 'Molecular electrostatic potential mapping to visualize reactive sites and binding-relevant charge distribution.' },
    { id: 'Cheminformatics', r: 17, color: 'amber', desc: 'Scaffold classification and library analysis (RDKit, DataWarrior).' },
    { id: 'MD Simulation', r: 16, color: 'sky', desc: 'Molecular dynamics to confirm stable ligand\u2013protein binding.' },
    { id: 'ADMET', r: 15, color: 'violet', desc: 'Predicting drug-likeness and toxicity of top candidates.' }
  ];

  var links = [
    { source: 'Als3', target: 'Molecular Docking' },
    { source: 'Als3', target: 'Biofilm' },
    { source: 'Als3', target: 'Drug Discovery' },
    { source: 'Drug Discovery', target: 'Molecular Docking' },
    { source: 'Drug Discovery', target: 'Biofilm' },
    { source: 'Drug Discovery', target: 'ADMET' },
    { source: 'Molecular Docking', target: 'DFT / Quantum Chemistry' },
    { source: 'Molecular Docking', target: 'Cheminformatics' },
    { source: 'DFT / Quantum Chemistry', target: 'MESP' },
    { source: 'DFT / Quantum Chemistry', target: 'MD Simulation' },
    { source: 'Cheminformatics', target: 'ADMET' },
    { source: 'MD Simulation', target: 'ADMET' }
  ];

  // adjacency (built before d3 turns link ends into objects)
  var nbrs = {};
  nodes.forEach(function (n) { nbrs[n.id] = {}; });
  links.forEach(function (l) { nbrs[l.source][l.target] = true; nbrs[l.target][l.source] = true; });

  // wrap long labels onto two lines at the space nearest the middle
  var LINE_H = 14, LABEL_GAP = 6;
  nodes.forEach(function (n) {
    n.r = Math.round(n.r * 1.15);
    var t = n.id, lines = [t];
    if (t.length > 13) {
      var mid = t.length / 2, best = -1;
      for (var i = 0; i < t.length; i++) {
        if (t[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
      }
      if (best > 0) lines = [t.slice(0, best), t.slice(best + 1)];
    }
    n.lines = lines;
    n.labelH = LABEL_GAP + lines.length * LINE_H;
  });

  var width, height;
  function measure() {
    width = container.clientWidth || 700;
    height = Math.round(Math.max(400, Math.min(540, width * 0.78)));
  }
  measure();

  var svg = d3.select(container).append('svg')
    .attr('class', 'domain-map-svg')
    .attr('viewBox', [0, 0, width, height])
    .attr('width', '100%')
    .attr('height', height)
    .attr('role', 'group')
    .attr('aria-label', 'Interactive map of research domains and how they connect')
    .style('display', 'block');

  var linkGroup = svg.append('g');
  var nodeGroup = svg.append('g');
  var tooltip = document.getElementById('domainMapTooltip');

  function colorVar(name) { return 'var(--' + name + '-ink)'; }

  /* ---------- layout ---------- */
  function seed() {
    var cx = width / 2, cy = height / 2, R = Math.min(width, height) * 0.3;
    var others = nodes.filter(function (n) { return n.id !== 'Als3'; });
    nodes.forEach(function (n) { n.fx = n.fy = null; n.vx = n.vy = 0; });
    nodes[0].x = cx; nodes[0].y = cy;
    others.forEach(function (n, i) {
      var a = (i / others.length) * Math.PI * 2 - Math.PI / 2;
      n.x = cx + Math.cos(a) * R * 1.3 + (Math.random() - 0.5) * 20;
      n.y = cy + Math.sin(a) * R + (Math.random() - 0.5) * 20;
    });
  }

  // rectangular collision: circle + label box
  function boxCollide() {
    var pad = 8;
    function force() {
      for (var i = 0; i < nodes.length; i++) {
        for (var j = i + 1; j < nodes.length; j++) {
          var a = nodes[i], b = nodes[j];
          var ay = a.y + (a.labelH - 0) / 2, by = b.y + (b.labelH - 0) / 2;
          var dx = b.x - a.x, dy = by - ay;
          var ox = a.hw + b.hw + pad - Math.abs(dx);
          var oy = a.hh + b.hh + pad - Math.abs(dy);
          if (ox > 0 && oy > 0) {
            if (ox < oy) {
              var sx = (dx === 0 ? (Math.random() - 0.5) : Math.sign(dx)) * ox * 0.25;
              a.x -= sx; b.x += sx;
            } else {
              var sy = (dy === 0 ? (Math.random() - 0.5) : Math.sign(dy)) * oy * 0.25;
              a.y -= sy; b.y += sy;
            }
          }
        }
      }
    }
    return force;
  }

  function hubX(d) { return d.id === 'Als3' ? 0.25 : 0.045; }
  function hubY(d) { return d.id === 'Als3' ? 0.3 : 0.07; }

  var simulation = d3.forceSimulation(nodes)
    .force('link', d3.forceLink(links).id(function (d) { return d.id; })
      .distance(function (l) {
        var big = (l.source.id === 'Als3' || l.target.id === 'Als3') ? 40 : 0;
        return 95 + big + (l.source.r + l.target.r) * 0.6;
      }).strength(0.35))
    .force('charge', d3.forceManyBody().strength(-520).distanceMax(420))
    .force('x', d3.forceX(width / 2).strength(hubX))
    .force('y', d3.forceY(height / 2).strength(hubY))
    .force('box', boxCollide())
    .stop();

  /* ---------- drawing ---------- */
  var link = linkGroup.selectAll('line').data(links).join('line')
    .attr('class', 'domain-map-link');

  var node = nodeGroup.selectAll('g.domain-map-node').data(nodes).join('g')
    .attr('class', 'domain-map-node')
    .attr('tabindex', 0)
    .attr('role', 'button')
    .attr('aria-label', function (d) { return d.id + '. ' + d.desc; })
    .call(d3.drag()
      .on('start', dragstarted)
      .on('drag', dragged)
      .on('end', dragended));

  var inner = node.append('g').attr('class', 'dm-inner')
    .style('transition-delay', function (d, i) { return (i * 60) + 'ms'; });

  inner.filter(function (d) { return d.id === 'Als3'; })
    .append('circle').attr('class', 'dm-pulse')
    .attr('r', function (d) { return d.r; })
    .attr('fill', function (d) { return colorVar(d.color); });

  inner.append('circle').attr('class', 'dm-body')
    .attr('r', function (d) { return d.r; })
    .attr('fill', function (d) { return colorVar(d.color); });

  inner.append('circle').attr('class', 'dm-shine')
    .attr('r', function (d) { return d.r * 0.42; })
    .attr('cx', function (d) { return -d.r * 0.3; })
    .attr('cy', function (d) { return -d.r * 0.34; });

  var label = inner.append('text')
    .attr('class', function (d) { return 'domain-map-label' + (d.id === 'Als3' ? ' is-main' : ''); })
    .attr('text-anchor', 'middle');
  label.each(function (d) {
    var t = d3.select(this);
    d.lines.forEach(function (line, i) {
      t.append('tspan').attr('x', 0)
        .attr('y', d.r + 16 + i * LINE_H)
        .text(line);
    });
  });

  function measureNodes() {
    node.each(function (d) {
      var tw = 0;
      d3.select(this).selectAll('tspan').each(function () {
        var w = this.getComputedTextLength ? this.getComputedTextLength() : 0;
        if (w > tw) tw = w;
      });
      if (!tw) tw = d.id.length * 6.6;
      d.hw = Math.max(d.r, tw / 2) + 2;
      d.hh = d.r + d.labelH / 2;
    });
  }
  measureNodes();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { measureNodes(); });
  }

  function ticked() {
    nodes.forEach(function (d) {
      d.x = Math.max(d.hw + 4, Math.min(width - d.hw - 4, d.x));
      d.y = Math.max(d.r + 6, Math.min(height - d.r - d.labelH - 6, d.y));
    });
    link
      .attr('x1', function (d) { return d.source.x; })
      .attr('y1', function (d) { return d.source.y; })
      .attr('x2', function (d) { return d.target.x; })
      .attr('y2', function (d) { return d.target.y; });
    node.attr('transform', function (d) { return 'translate(' + d.x + ',' + d.y + ')'; });
  }
  simulation.on('tick', ticked);

  // settle the layout before first paint so it never starts as a tangle
  seed();
  for (var i = 0; i < 320; i++) simulation.tick();
  ticked();

  // entrance animation when scrolled into view
  function reveal() { svg.classed('is-ready', true); }
  if (reduceMotion || !('IntersectionObserver' in window)) {
    reveal();
  } else {
    var io = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) { reveal(); io.disconnect(); }
    }, { threshold: 0.25 });
    io.observe(container);
  }

  /* ---------- highlight, tooltip, selection ---------- */
  var hovered = null, selected = null, active = null;

  function setActive(d) {
    active = d;
    if (!d) {
      svg.classed('is-focus', false);
      node.classed('is-on', false);
      link.classed('is-on', false);
      renderDefault();
      return;
    }
    svg.classed('is-focus', true);
    node.classed('is-on', function (n) { return n === d || nbrs[d.id][n.id]; });
    link.classed('is-on', function (l) { return l.source === d || l.target === d; });
    renderDetail(d);
  }
  var ext = null;   // external focus: { ids: [...], label: '...' }
  function refresh() {
    var d = hovered || selected;
    if (d) setActive(d);
    else if (ext) applyExt();
    else setActive(null);
  }
  function applyExt() {
    active = null;
    svg.classed('is-focus', true);
    node.classed('is-on', function (n) { return ext.ids.indexOf(n.id) > -1; });
    link.classed('is-on', function (l) { return ext.ids.indexOf(l.source.id) > -1 && ext.ids.indexOf(l.target.id) > -1; });
    tooltip.classList.add('has-detail');
    tooltip.innerHTML = '';
    var h = document.createElement('strong'); h.textContent = ext.label;
    var p = document.createElement('p'); p.textContent = 'Highlighted on the map: ' + ext.ids.join(', ') + '.';
    tooltip.appendChild(h); tooltip.appendChild(p);
  }
  function emitSelect() {
    container.dispatchEvent(new CustomEvent('dm:select', { bubbles: true, detail: { id: selected ? selected.id : null } }));
  }
  window.DomainMap = {
    focus: function (ids, label) { ext = ids && ids.length ? { ids: ids, label: label || 'Focus' } : null; selected = null; hovered = null; refresh(); },
    clear: function () { ext = null; selected = null; hovered = null; refresh(); }
  };

  function renderDefault() {
    tooltip.classList.remove('has-detail');
    tooltip.innerHTML = '';
    var p = document.createElement('p');
    p.textContent = 'Hover, tap or focus a node to see what it covers and how it connects.';
    tooltip.appendChild(p);
  }
  function renderDetail(d) {
    var names = Object.keys(nbrs[d.id]);
    tooltip.classList.add('has-detail');
    tooltip.innerHTML = '';
    var h = document.createElement('strong'); h.textContent = d.id;
    var p = document.createElement('p'); p.textContent = d.desc;
    tooltip.appendChild(h); tooltip.appendChild(p);
    if (names.length) {
      var s = document.createElement('small');
      s.textContent = 'Linked to: ' + names.join(', ');
      tooltip.appendChild(s);
    }
  }
  renderDefault();

  node
    .on('pointerenter', function (event, d) {
      if (event.pointerType === 'touch' || dragging) return;
      hovered = d; refresh();
    })
    .on('pointerleave', function (event) {
      if (event.pointerType === 'touch') return;
      hovered = null; refresh();
    })
    .on('focus', function (event, d) { hovered = d; refresh(); })
    .on('blur', function () { hovered = null; refresh(); })
    .on('click', function (event, d) {
      if (event.defaultPrevented) return;      // a drag, not a click
      selected = (selected === d) ? null : d;
      hovered = null; ext = null; refresh(); emitSelect();
    })
    .on('keydown', function (event, d) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        selected = (selected === d) ? null : d; ext = null; refresh(); emitSelect();
      } else if (event.key === 'Escape') {
        selected = null; hovered = null; refresh(); emitSelect();
      }
    });

  svg.on('click', function (event) {
    if (event.target === svg.node()) { selected = null; hovered = null; refresh(); emitSelect(); }
  });

  /* ---------- drag ---------- */
  var dragging = false;
  function dragstarted(event, d) {
    dragging = true;
    if (!event.active) simulation.alphaTarget(0.25).restart();
    d.fx = d.x; d.fy = d.y;
    svg.classed('is-dragging', true);
  }
  function dragged(event, d) {
    d.fx = Math.max(d.hw + 4, Math.min(width - d.hw - 4, event.x));
    d.fy = Math.max(d.r + 6, Math.min(height - d.r - d.labelH - 6, event.y));
  }
  function dragended(event, d) {
    dragging = false;
    if (!event.active) simulation.alphaTarget(0);
    d.fx = null; d.fy = null;
    svg.classed('is-dragging', false);
  }

  /* ---------- reset + resize ---------- */
  var resetBtn = document.getElementById('domainMapReset');
  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      selected = null; hovered = null; ext = null; refresh();
      seed();
      simulation.alpha(1).restart();
    });
  }

  var resizeQueued = false;
  window.addEventListener('resize', function () {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(function () {
      resizeQueued = false;
      var ow = width, oh = height;
      measure();
      if (Math.abs(width - ow) < 2 && height === oh) return;
      nodes.forEach(function (n) { n.x *= width / ow; n.y *= height / oh; });
      svg.attr('viewBox', [0, 0, width, height]).attr('height', height);
      simulation.force('x', d3.forceX(width / 2).strength(hubX))
                .force('y', d3.forceY(height / 2).strength(hubY))
                .alpha(0.4).restart();
    });
  });
})();
