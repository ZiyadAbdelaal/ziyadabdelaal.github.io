/* research.js — connects studies, workflow stages, tool chips and map nodes.
   Select a stage, a chip, a map node or "See in workflow" and the rest of the page responds. */
(function () {
  'use strict';
  var threads = [].slice.call(document.querySelectorAll('.rs-thread'));
  var bar = document.getElementById('rsFocusBar');
  if (!threads.length || !bar || !window.PipelineAPI || !window.DomainMap) return;

  var STAGE_NAMES = ['Target structure', 'Library & scaffolds', 'Docking', 'Pose validation', 'DFT & electrostatics', 'Molecular dynamics', 'ADMET'];
  var STAGE_NODES = [['Als3', 'Biofilm'], ['Cheminformatics'], ['Molecular Docking'], ['Molecular Docking'],
                     ['DFT / Quantum Chemistry', 'MESP'], ['MD Simulation'], ['ADMET']];
  var NODE_STAGE = { 'Als3': 0, 'Biofilm': 0, 'Cheminformatics': 1, 'Molecular Docking': 2,
                     'DFT / Quantum Chemistry': 4, 'MESP': 4, 'MD Simulation': 5, 'ADMET': 6 };

  var studies = threads.map(function (el) {
    return {
      el: el,
      title: el.querySelector('h3').textContent,
      stages: (el.dataset.stages || '').split(',').filter(Boolean).map(Number),
      btn: el.querySelector('.rs-trace')
    };
  });
  var chips = [].slice.call(document.querySelectorAll('.chip-link'));
  var state = null;   // { type:'stage', i } | { type:'study', s }
  var RM = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function nodesFor(stages) {
    var out = [];
    stages.forEach(function (i) { STAGE_NODES[i].forEach(function (n) { if (out.indexOf(n) < 0) out.push(n); }); });
    return out;
  }

  function paint() {
    var focusStudies = [];
    if (state && state.type === 'stage') focusStudies = studies.filter(function (s) { return s.stages.indexOf(state.i) > -1; });
    if (state && state.type === 'study') focusStudies = [state.s];
    studies.forEach(function (s) {
      var on = focusStudies.indexOf(s) > -1;
      s.el.classList.toggle('is-focus', !!state && on);
      s.el.classList.toggle('is-dim', !!state && !on);
      s.btn.setAttribute('aria-pressed', state && state.type === 'study' && state.s === s ? 'true' : 'false');
      s.btn.textContent = state && state.type === 'study' && state.s === s ? 'Clear' : 'See in workflow';
    });
    chips.forEach(function (c) {
      var on = !!state && state.type === 'stage' && +c.dataset.stage === state.i;
      c.classList.toggle('is-on', on); c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    renderBar(focusStudies);
  }

  function renderBar(focusStudies) {
    if (!state) { bar.hidden = true; bar.textContent = ''; return; }
    bar.textContent = '';
    var msg = document.createElement('span'); msg.className = 'rs-fb-msg';
    function b(t) { var e = document.createElement('b'); e.textContent = t; return e; }
    if (state.type === 'stage') {
      msg.appendChild(document.createTextNode('Stage: ')); msg.appendChild(b(STAGE_NAMES[state.i]));
      msg.appendChild(document.createTextNode(' \u2014 used in ')); msg.appendChild(b(focusStudies.length + ' of ' + studies.length));
      msg.appendChild(document.createTextNode(' studies'));
    } else {
      msg.appendChild(document.createTextNode('Study: ')); msg.appendChild(b(state.s.title));
      msg.appendChild(document.createTextNode(' \u2014 passes through ')); msg.appendChild(b(state.s.stages.length + ' of ' + STAGE_NAMES.length));
      msg.appendChild(document.createTextNode(' workflow stages'));
    }
    bar.appendChild(msg);
    var acts = document.createElement('span'); acts.className = 'rs-fb-acts';
    [['Studies', '#scope'], ['Workflow', '#pipelineRoot'], ['Map', '#domainMap']].forEach(function (a) {
      var k = document.createElement('button'); k.type = 'button'; k.textContent = a[0];
      k.addEventListener('click', function () { jump(a[1]); });
      acts.appendChild(k);
    });
    var x = document.createElement('button'); x.type = 'button'; x.className = 'rs-fb-clear'; x.textContent = 'Clear \u00d7';
    x.addEventListener('click', function () { clear(); });
    acts.appendChild(x);
    bar.appendChild(acts);
    bar.hidden = false;
  }

  function jump(sel) {
    var t = document.querySelector(sel); if (!t) return;
    var y = t.getBoundingClientRect().top + window.scrollY - 110;
    window.scrollTo({ top: y, behavior: RM ? 'auto' : 'smooth' });
  }

  function focusStage(i, fromMap) {
    if (state && state.type === 'stage' && state.i === i && !fromMap) { clear(); return; }
    state = { type: 'stage', i: i };
    window.PipelineAPI.select(i);
    window.PipelineAPI.mark(null);
    if (!fromMap) window.DomainMap.focus(STAGE_NODES[i], STAGE_NAMES[i]);
    paint();
  }

  function focusStudy(s) {
    if (state && state.type === 'study' && state.s === s) { clear(); return; }
    state = { type: 'study', s: s };
    window.PipelineAPI.select(s.stages[0]);
    window.PipelineAPI.mark(s.stages);
    window.DomainMap.focus(nodesFor(s.stages), s.title);
    paint();
  }

  function clear(keepMap) {
    state = null;
    window.PipelineAPI.mark(null);
    if (!keepMap) window.DomainMap.clear();
    paint();
  }

  // study buttons
  studies.forEach(function (s) { s.btn.addEventListener('click', function () { focusStudy(s); }); });

  // chips
  chips.forEach(function (c) {
    function go() { focusStage(+c.dataset.stage, false); }
    c.addEventListener('click', go);
    c.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });

  // workflow stage chosen by the visitor
  window.addEventListener('pl:select', function (e) {
    var i = e.detail.i;
    if (state && state.type === 'stage' && state.i === i) { clear(); return; }
    state = { type: 'stage', i: i };
    window.PipelineAPI.mark(null);
    window.DomainMap.focus(STAGE_NODES[i], STAGE_NAMES[i]);
    paint();
  });

  // map node selected by the visitor
  document.getElementById('domainMap').addEventListener('dm:select', function (e) {
    var id = e.detail.id;
    if (id == null) { if (state) clear(true); return; }
    if (NODE_STAGE[id] == null) { if (state) clear(true); return; }
    focusStage(NODE_STAGE[id], true);
  });

  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && state && document.querySelector('.cmdk') && document.querySelector('.cmdk').hidden) clear(); });
})();
