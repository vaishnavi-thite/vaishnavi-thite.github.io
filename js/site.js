/* Vaishnavi Thite · interaction layer
   Wafer index on the home page, redaction reveal on confidential screens, and a reading-progress bar
   on project pages. Everything here is optional: every page still works without it, and motion is
   switched off for visitors who ask their system for reduced motion. */
(function () {
  'use strict';

  var reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SVG = 'http://www.w3.org/2000/svg';

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  }

  function svg(tag, attrs) {
    var node = document.createElementNS(SVG, tag);
    for (var k in attrs) node.setAttribute(k, attrs[k]);
    return node;
  }

  /* Run cb once, the first time each element scrolls into view. */
  function onView(nodes, cb, threshold) {
    if (!('IntersectionObserver' in window)) { nodes.forEach(cb); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        io.unobserve(entry.target);
        cb(entry.target);
      });
    }, { threshold: threshold || 0.2 });
    nodes.forEach(function (node) { io.observe(node); });
  }

  /* ---------- Wafer index: one lit die per project ---------- */

  var BINS = {
    product: 'Product design',
    system: 'Design system',
    research: 'Research',
    personal: 'Personal'
  };

  /* Grid position (column, row from the wafer centre) of each project's die, by project number. */
  var PLACES = { '01': [-5, -4], '02': [1, -6], '03': [4, -1], '04': [-3, 0], '05': [0, 3], '06': [5, 4], '07': [-4, 5] };

  function readProjects() {
    return Array.prototype.map.call(document.querySelectorAll('.tile[data-bin]'), function (tile) {
      return {
        href: tile.getAttribute('href'),
        num: tile.querySelector('.case-num').textContent.trim(),
        title: tile.querySelector('.tile-title').textContent.trim(),
        sub: tile.querySelector('.tile-sub').textContent.trim(),
        chips: Array.prototype.map.call(tile.querySelectorAll('.tile-chip'), function (c) { return c.textContent.trim(); }),
        bin: tile.dataset.bin
      };
    });
  }

  function buildWafer(host) {
    var projects = readProjects();
    if (!projects.length) return;

    var C = 200, R = 186, FLAT = C + R - 14, W = 18, H = 14, PX = 20, PY = 16;
    var half = Math.sqrt(R * R - (FLAT - C) * (FLAT - C));
    var discPath = 'M' + (C - half) + ' ' + FLAT + ' A' + R + ' ' + R + ' 0 1 1 ' + (C + half) + ' ' + FLAT + ' Z';

    var byPlace = {};
    projects.forEach(function (p) { var at = PLACES[p.num]; if (at) byPlace[at[0] + ',' + at[1]] = p; });

    var root = svg('svg', { viewBox: '0 0 400 400', class: 'wafer-svg', role: 'presentation', focusable: 'false' });
    var defs = svg('defs', {});
    var clip = svg('clipPath', { id: 'wafer-clip' });
    clip.appendChild(svg('path', { d: discPath }));
    defs.appendChild(clip);
    root.appendChild(defs);
    root.appendChild(svg('path', { d: discPath, class: 'wafer-disc' }));

    var dies = svg('g', { class: 'wafer-dies' });
    var order = 0, projectDies = [];

    for (var j = -11; j <= 11; j++) {
      var row = [];
      for (var i = -9; i <= 9; i++) {
        var cx = C + i * PX, cy = C + j * PY;
        var x0 = cx - W / 2, y0 = cy - H / 2, x1 = cx + W / 2, y1 = cy + H / 2;
        var inside = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].every(function (pt) {
          var dx = pt[0] - C, dy = pt[1] - C;
          return dx * dx + dy * dy < (R - 5) * (R - 5) && pt[1] < FLAT - 4;
        });
        if (inside) row.push([i, cx, cy, x0, y0]);
      }
      if (j % 2) row.reverse(); /* the probe walks the wafer row by row, like a tester */
      row.forEach(function (d) {
        var key = d[0] + ',' + j;
        var project = byPlace[key];
        var g = svg('g', { class: project ? 'die die-p bin-' + project.bin : 'die' + (((d[0] * 7 + j * 13) % 11 === 0) ? ' die-x' : '') });
        g.style.setProperty('--i', order++);
        g.appendChild(svg('rect', { x: d[3], y: d[4], width: W, height: H, rx: 2 }));
        if (project) {
          g.appendChild(svg('rect', { class: 'die-hit', x: d[1] - 17, y: d[2] - 14, width: 34, height: 28 }));
          var label = svg('text', { x: d[1], y: d[2] + 3 });
          label.textContent = project.num;
          g.appendChild(label);
          g.dataset.num = project.num;
          g.dataset.cx = d[1];
          g.dataset.cy = d[2];
          g.dataset.coord = 'X' + (d[0] >= 0 ? '+' : '') + d[0] + ' · Y' + (-j >= 0 ? '+' : '') + (-j);
          projectDies.push(g);
        }
        dies.appendChild(g);
      });
    }
    root.appendChild(dies);

    var probe = svg('g', { class: 'wafer-probe', 'clip-path': 'url(#wafer-clip)' });
    var lineX = svg('line', { x1: 0, x2: 400, y1: 0, y2: 0 });
    var lineY = svg('line', { x1: 0, x2: 0, y1: 0, y2: 400 });
    var ring = svg('circle', { r: 7, cx: 0, cy: 0 });
    probe.appendChild(lineX); probe.appendChild(lineY); probe.appendChild(ring);
    root.appendChild(probe);

    /* Readout panel */
    var stage = el('div', 'wafer-stage');
    stage.appendChild(root);
    var readout = el('div', 'wafer-readout');
    var coord = el('p', 'wafer-coord', projects.length + ' dies · one per project');
    var num = el('p', 'wafer-num', 'Wafer index');
    var title = el('h3', 'wafer-title', 'Probe a lit die');
    var sub = el('p', 'wafer-sub', 'Each highlighted die is a project. Hover or tap one to inspect it, then open the case study.');
    var chips = el('div', 'wafer-chips');
    var open = el('a', 'wafer-open', 'Open project');
    open.tabIndex = -1;
    open.hidden = true;
    var legend = el('ul', 'wafer-legend');
    Object.keys(BINS).forEach(function (bin) {
      var count = projects.filter(function (p) { return p.bin === bin; }).length;
      if (!count) return;
      var li = el('li', 'bin-' + bin);
      li.dataset.bin = bin;
      li.appendChild(el('span', 'wafer-swatch'));
      li.appendChild(document.createTextNode(BINS[bin]));
      li.appendChild(el('b', '', String(count)));
      legend.appendChild(li);
    });
    [coord, num, title, sub, chips, open, legend].forEach(function (n) { readout.appendChild(n); });
    host.appendChild(stage);
    host.appendChild(readout);

    var current = null;
    function select(g) {
      if (current === g) return;
      if (current) current.classList.remove('is-on');
      current = g;
      g.classList.add('is-on');
      var p = projects.filter(function (x) { return x.num === g.dataset.num; })[0];
      coord.textContent = 'Die ' + g.dataset.coord + ' · ' + BINS[p.bin];
      num.textContent = 'Project ' + p.num;
      title.textContent = p.title;
      sub.textContent = p.sub;
      chips.textContent = '';
      p.chips.forEach(function (c) { chips.appendChild(el('span', 'wafer-chip', c)); });
      open.href = p.href;
      open.textContent = p.num === '07' ? 'Open project' : 'Open case study';
      open.hidden = false;
      readout.classList.remove('is-swap');
      void readout.offsetWidth; /* restart the swap animation */
      readout.classList.add('is-swap');
    }

    function toSvg(evt) {
      var pt = root.createSVGPoint();
      pt.x = evt.clientX; pt.y = evt.clientY;
      return pt.matrixTransform(root.getScreenCTM().inverse());
    }

    function moveProbe(x, y) {
      lineX.setAttribute('y1', y); lineX.setAttribute('y2', y);
      lineY.setAttribute('x1', x); lineY.setAttribute('x2', x);
      ring.setAttribute('cx', x); ring.setAttribute('cy', y);
    }

    var lastPointer = 'mouse';
    root.addEventListener('pointerdown', function (e) { lastPointer = e.pointerType; });
    root.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var g = e.target.closest('.die-p');
      if (g) { moveProbe(+g.dataset.cx, +g.dataset.cy); select(g); }
      else { var p = toSvg(e); moveProbe(p.x, p.y); }
      host.classList.add('is-probing');
    });
    root.addEventListener('pointerleave', function () { host.classList.remove('is-probing'); });
    root.addEventListener('click', function (e) {
      var g = e.target.closest('.die-p');
      if (!g) return;
      var p = projects.filter(function (x) { return x.num === g.dataset.num; })[0];
      if (lastPointer === 'mouse' || current === g) { location.href = p.href; return; }
      select(g);
    });

    legend.addEventListener('pointerover', function (e) {
      var li = e.target.closest('li');
      host.dataset.focusBin = li ? li.dataset.bin : '';
    });
    legend.addEventListener('pointerleave', function () { host.dataset.focusBin = ''; });

    if (reduceMotion) host.classList.add('is-tested');
    else onView([host], function () { host.classList.add('is-tested'); }, 0.35);
  }

  /* ---------- Redaction reveal on confidential screens ---------- */

  function redact(figure) {
    var img = figure.querySelector('img');
    if (!img) return;
    var cover = el('span', 'redact');
    cover.setAttribute('aria-hidden', 'true');
    for (var n = 0; n < 6; n++) {
      var bar = el('span', 'redact-bar');
      bar.style.setProperty('--n', n);
      cover.appendChild(bar);
    }
    cover.appendChild(el('span', 'redact-label', 'Redacted · NDA'));
    figure.appendChild(cover);

    function place() {
      cover.style.top = img.offsetTop + 'px';
      cover.style.left = img.offsetLeft + 'px';
      cover.style.width = img.offsetWidth + 'px';
      cover.style.height = img.offsetHeight + 'px';
    }
    place();
    var ro = 'ResizeObserver' in window ? new ResizeObserver(place) : null;
    if (ro) ro.observe(img); else window.addEventListener('resize', place);

    onView([figure], function () {
      setTimeout(function () { figure.classList.add('is-unredacted'); }, 250);
      setTimeout(function () { if (ro) ro.disconnect(); cover.remove(); }, 2200);
    }, 0.45);
  }

  /* ---------- Reading progress on project pages ---------- */

  function progress() {
    var bar = el('div', 'read-progress');
    bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);
    var queued = false;
    function update() {
      queued = false;
      var max = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, scrollY / max) : 0) + ')';
    }
    addEventListener('scroll', function () { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
    addEventListener('resize', update);
    update();
  }

  /* ---------- Start ---------- */

  var waferHost = document.querySelector('[data-wafer]');
  if (waferHost) buildWafer(waferHost);

  if (/\/(case-studies|projects)\//.test(location.pathname)) {
    progress();
    if (!reduceMotion && location.pathname.indexOf('/case-studies/') > -1) {
      Array.prototype.forEach.call(document.querySelectorAll('.case-figure'), redact);
    }
  }
})();
