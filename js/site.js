/* Vaishnavi Thite · interaction layer
   Animated wafer background on the home page, and a reading-progress bar on project pages. Everything here is optional: every page still works without it, and motion is
   switched off for visitors who ask their system for reduced motion. */
(function () {
  'use strict';

  var reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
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

  /* ---------- Wafer background (home): a blurred die grid that looks live ---------- */

  function waferBackground() {
    var canvas = el('canvas', 'wafer-bg');
    canvas.setAttribute('aria-hidden', 'true');
    document.body.insertBefore(canvas, document.body.firstChild);
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var SCALE = 0.5;          /* drawn at half size; the browser's upscale plus a CSS blur softens it */
    var PITCH = 15, DIE = 12; /* die pitch and size, in canvas pixels */
    var W, H, cx, cy, R, dies = [], colors = {};

    function readColors() {
      var cs = getComputedStyle(document.documentElement);
      colors.ink = cs.getPropertyValue('--ink-rgb').trim() || '26,24,20';
      colors.accent = cs.getPropertyValue('--accent').trim() || '#b85c30';
      colors.teal = cs.getPropertyValue('--teal').trim() || '#1d7a6b';
      colors.dark = document.documentElement.dataset.theme === 'dark';
    }

    function layout() {
      W = canvas.width = Math.ceil(innerWidth * SCALE);
      H = canvas.height = Math.ceil(innerHeight * SCALE);
      var wide = innerWidth > 820;
      R = wide ? Math.max(W, H) * 0.46 : Math.max(W, H) * 0.52;
      cx = wide ? W * 0.74 : W * 0.6;
      cy = wide ? H * 0.5 : H * 0.36;
      dies = [];
      var n = Math.ceil(R / PITCH) + 1, row = 0;
      for (var j = -n; j <= n; j++, row++) {
        var line = [];
        for (var i = -n; i <= n; i++) {
          var x = cx + i * PITCH, y = cy + j * PITCH;
          var far = Math.max(Math.hypot(x - DIE / 2 - cx, y - DIE / 2 - cy), Math.hypot(x + DIE / 2 - cx, y + DIE / 2 - cy),
                             Math.hypot(x - DIE / 2 - cx, y + DIE / 2 - cy), Math.hypot(x + DIE / 2 - cx, y - DIE / 2 - cy));
          if (far < R - 4) line.push({ x: x - DIE / 2, y: y - DIE / 2, seed: Math.abs(Math.sin(i * 12.9898 + j * 78.233) * 43758.5453) % 1 });
        }
        if (row % 2) line.reverse(); /* the probe walks the wafer row by row, like a tester */
        dies = dies.concat(line);
      }
    }

    function draw(t) {
      ctx.clearRect(0, 0, W, H);

      /* the disc, with a slow iridescent sheen sweeping across it */
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(' + colors.ink + ',' + (colors.dark ? 0.05 : 0.035) + ')';
      ctx.fill();
      ctx.clip();
      var a = t / 9000;
      var sx = cx + Math.cos(a) * R, sy = cy + Math.sin(a) * R;
      var sheen = ctx.createLinearGradient(sx, sy, 2 * cx - sx, 2 * cy - sy);
      sheen.addColorStop(0, 'rgba(0,0,0,0)');
      sheen.addColorStop(0.42, colors.teal);
      sheen.addColorStop(0.5, colors.accent);
      sheen.addColorStop(0.58, colors.teal);
      sheen.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = colors.dark ? 0.16 : 0.12;
      ctx.fillStyle = sheen;
      ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
      ctx.globalAlpha = 1;

      /* dies: a faint base, a probe trail walking the grid, and a few dies pulsing as they are tested */
      var head = (t / 28) % (dies.length + 60);
      for (var k = 0; k < dies.length; k++) {
        var d = dies[k];
        ctx.fillStyle = 'rgba(' + colors.ink + ',' + (colors.dark ? 0.1 : 0.075) + ')';
        ctx.fillRect(d.x, d.y, DIE, DIE);
        var behind = head - k;
        if (behind >= 0 && behind < 60) {
          ctx.globalAlpha = (1 - behind / 60) * 0.9;
          ctx.fillStyle = colors.accent;
          ctx.fillRect(d.x, d.y, DIE, DIE);
          ctx.globalAlpha = 1;
        }
        if (d.seed > 0.93) {
          ctx.globalAlpha = Math.max(0, Math.sin(t / 900 + d.seed * 60)) * 0.55;
          ctx.fillStyle = d.seed > 0.965 ? colors.teal : colors.accent;
          ctx.fillRect(d.x, d.y, DIE, DIE);
          ctx.globalAlpha = 1;
        }
      }
      ctx.restore();

      /* edge ring */
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(' + colors.ink + ',0.18)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    readColors();
    layout();

    if (reduceMotion) {
      draw(20000);
      addEventListener('resize', function () { layout(); draw(20000); });
      new MutationObserver(function () { readColors(); draw(20000); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      return;
    }

    var last = 0;
    function frame(now) {
      requestAnimationFrame(frame);
      if (now - last < 40) return; /* about 25 frames a second is plenty for a background */
      last = now;
      draw(now);
    }
    addEventListener('resize', layout);
    new MutationObserver(readColors).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    requestAnimationFrame(frame);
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

  /* ---------- Email me: choose an email app, Gmail, Outlook or copy the address ---------- */

  function emailMenu() {
    var btn = document.getElementById('email-me');
    var pop = document.getElementById('email-pop');
    if (!btn || !pop) return;
    function close() { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      var open = pop.hidden;
      pop.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
      if (open) pop.querySelector('a').focus();
    });
    document.addEventListener('click', function (e) { if (!pop.hidden && !e.target.closest('.email-menu')) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !pop.hidden) { close(); btn.focus(); } });
    Array.prototype.forEach.call(pop.querySelectorAll('a'), function (a) { a.addEventListener('click', function () { setTimeout(close, 0); }); });
    var copy = pop.querySelector('.email-copy');
    copy.addEventListener('click', function () {
      var addr = copy.getAttribute('data-email');
      function done() { copy.textContent = 'Copied'; setTimeout(function () { copy.textContent = 'Copy address'; }, 1800); }
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(addr).then(done, fallback);
      else fallback();
      function fallback() {
        var t = document.createElement('textarea');
        t.value = addr; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
        document.body.appendChild(t); t.select();
        try { document.execCommand('copy'); done(); } catch (err) { /* address stays visible to copy by hand */ }
        t.remove();
      }
    });
  }

  /* ---------- Every case and project, for the Work menu and the jump palette ---------- */

  var CASES = [
    ['case-studies/capital-planning-workflow-platform.html', 'Capital Planning Workflow Platform', '3 web apps · Design-system pilot · Shipped'],
    ['case-studies/enterprise-design-system.html', 'Enterprise Design System & Design-to-Code', 'Tokens · Design guide · Figma ↔ Angular'],
    ['case-studies/manufacturing-operations-platform.html', 'Manufacturing Operations Platform', 'Legacy to web · 10,000+ users · Deployed'],
    ['case-studies/enterprise-ai-assistant-research.html', 'Enterprise AI Assistant Research', 'Mixed methods · Conversational AI'],
    ['case-studies/site-switcher-utility.html', 'Site Switcher Utility', 'System tray app · Search & filters · Error prevention'],
    ['case-studies/website-usability-ab-testing.html', 'Website Usability & A/B Testing', 'Usability testing · 3 regions · A/B test plan']
  ];
  var PROJECTS = [
    ['projects/washing-machine-niche-market.html', 'Washing Machine for the Indian Niche Market', 'Product design · UI/UX · Field research'],
    ['projects/multi-activity-play-cube.html', 'Multi-Activity Play Cube', 'Toy design · Ages 1+ · 3D model'],
    ['projects/diva-light-design.html', 'Diva - Light Design', 'Light design · Metal & wood · Built by hand'],
    ['projects/kiti-wood-exploration.html', 'Kiti: Wood Exploration', 'Wood exploration · Pine & cord']
  ];
  var logo = document.querySelector('.nav-logo');
  var ROOT = logo ? (logo.getAttribute('href') || '').replace(/index\.html$/, '') : '';
  var IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  function isHere(path) { return location.pathname.replace(/\/$/, '/index.html').slice(-path.length) === path; }
  function num(i) { return (i < 9 ? '0' : '') + (i + 1); }

  function svg(path) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
    s.setAttribute('aria-hidden', 'true'); s.innerHTML = path;
    return s;
  }
  var ICON_SEARCH = '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>';
  var ICON_CHEVRON = '<path d="m6 9 6 6 6-6"/>';
  var ICON_ARROW = '<path d="M5 12h14M13 6l6 6-6 6"/>';

  /* ---------- Work menu: the Work link opens a list of every case and project ---------- */

  function workMenu() {
    var nav = document.querySelector('nav');
    var link = nav && Array.prototype.filter.call(nav.querySelectorAll('.nav-links a'), function (a) { return /#work$/.test(a.getAttribute('href')); })[0];
    if (!link) return;

    var btn = el('button', 'nav-menu-btn');
    btn.type = 'button';
    btn.textContent = 'Work';
    btn.appendChild(svg(ICON_CHEVRON));
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', 'work-menu');
    if (link.hasAttribute('aria-current')) btn.setAttribute('aria-current', 'true');
    link.parentNode.replaceChild(btn, link);

    var panel = el('div', 'work-menu');
    panel.id = 'work-menu';
    panel.hidden = true;
    function group(title, list, offset) {
      var col = el('div', 'work-menu-col');
      col.appendChild(el('p', 'work-menu-label', title));
      list.forEach(function (item, i) {
        var a = el('a', 'work-menu-item');
        a.href = ROOT + item[0];
        if (isHere(item[0])) a.setAttribute('aria-current', 'page');
        a.appendChild(el('span', 'work-menu-num', num(i + offset)));
        var txt = el('span', 'work-menu-txt');
        txt.appendChild(el('span', 'work-menu-title', item[1]));
        txt.appendChild(el('span', 'work-menu-sub', item[2]));
        a.appendChild(txt);
        col.appendChild(a);
      });
      return col;
    }
    var cols = el('div', 'work-menu-cols');
    cols.appendChild(group('Enterprise case studies', CASES, 0));
    cols.appendChild(group('Personal & academic', PROJECTS, CASES.length));
    panel.appendChild(cols);
    var foot = el('div', 'work-menu-foot');
    var all = el('a', 'work-menu-all', 'See all work');
    all.href = ROOT === '' && document.getElementById('work') ? '#work' : ROOT + 'index.html#work';
    all.appendChild(svg(ICON_ARROW));
    var jump = el('button', 'work-menu-jump');
    jump.type = 'button';
    jump.appendChild(svg(ICON_SEARCH));
    jump.appendChild(document.createTextNode('Jump anywhere '));
    jump.appendChild(el('kbd', null, IS_MAC ? '⌘K' : 'Ctrl K'));
    foot.appendChild(all); foot.appendChild(jump);
    panel.appendChild(foot);
    nav.appendChild(panel);

    var timer, openedAt = 0;
    function open() { clearTimeout(timer); if (panel.hidden) openedAt = Date.now(); panel.hidden = false; btn.setAttribute('aria-expanded', 'true'); }
    function close() { clearTimeout(timer); panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
    btn.addEventListener('click', function (e) {
      if (panel.hidden) { open(); if (e.detail === 0) { var first = panel.querySelector('a'); if (first) first.focus(); } }
      else if (Date.now() - openedAt > 600) close(); /* a click right after hovering open keeps it open */
    });
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
      [btn, panel].forEach(function (n) {
        n.addEventListener('mouseenter', open);
        n.addEventListener('mouseleave', function () { timer = setTimeout(close, 220); });
      });
    }
    document.addEventListener('click', function (e) { if (!panel.hidden && !e.target.closest('.work-menu, .nav-menu-btn')) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) { close(); btn.focus(); } });
    panel.addEventListener('click', function (e) { if (e.target.closest('a')) close(); });
    jump.addEventListener('click', function () { close(); openPalette(); });
  }

  /* ---------- Where to next: a search palette (⌘K / Ctrl K) for every page and section ---------- */

  var palette, openPalette = function () {};

  function jumpPalette() {
    if (!window.HTMLDialogElement) return;
    var home = ROOT === '' && document.getElementById('work') ? '' : ROOT + 'index.html';
    var entries = [
      ['Go to', home || '#top', 'Home', ''],
      ['Go to', home + '#work', 'Selected work', 'Enterprise case studies'],
      ['Go to', home + '#projects', 'Personal & academic work', 'Projects'],
      ['Go to', home + '#about', 'About', ''],
      ['Go to', home + '#approach', 'Approach', ''],
      ['Go to', home + '#contact', 'Contact', 'Email me']
    ];
    if (!home) entries[0][1] = 'index.html';
    CASES.forEach(function (c, i) { entries.push(['Case studies', ROOT + c[0], c[1], c[2], num(i), c[0]]); });
    PROJECTS.forEach(function (p, i) { entries.push(['Projects', ROOT + p[0], p[1], p[2], num(i + CASES.length), p[0]]); });

    palette = el('dialog', 'palette');
    palette.setAttribute('aria-label', 'Jump to a page');
    var box = el('div', 'palette-box');
    var head = el('div', 'palette-head');
    head.appendChild(svg(ICON_SEARCH));
    var input = el('input', 'palette-input');
    input.type = 'text';
    input.setAttribute('enterkeyhint', 'go');
    input.placeholder = 'Jump to a case, a project or contact…';
    input.setAttribute('aria-label', 'Search pages');
    input.setAttribute('aria-controls', 'palette-list');
    input.setAttribute('autocomplete', 'off');
    head.appendChild(input);
    head.appendChild(el('kbd', null, 'esc'));
    var list = el('div', 'palette-list');
    list.id = 'palette-list';
    list.setAttribute('role', 'listbox');
    var empty = el('p', 'palette-empty', 'Nothing matches. Try “research”, “dashboard” or “wood”.');
    var hint = el('div', 'palette-hint');
    hint.innerHTML = '<span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>esc</kbd> close</span>';
    box.appendChild(head); box.appendChild(list); box.appendChild(empty); box.appendChild(hint);
    palette.appendChild(box);
    document.body.appendChild(palette);

    var rows = [], active = 0, lastGroup;
    entries.forEach(function (e, i) {
      if (e[0] !== lastGroup) { list.appendChild(el('p', 'palette-group', e[0])); lastGroup = e[0]; }
      var a = el('a', 'palette-item');
      a.href = e[1];
      a.id = 'palette-opt-' + i;
      a.setAttribute('role', 'option');
      a.tabIndex = -1;
      if (e[5] && isHere(e[5])) a.classList.add('is-here');
      a.appendChild(el('span', 'palette-num', e[4] || '→'));
      var t = el('span', 'palette-txt');
      t.appendChild(el('span', 'palette-title', e[2]));
      if (e[3]) t.appendChild(el('span', 'palette-sub', e[3]));
      a.appendChild(t);
      if (a.classList.contains('is-here')) a.appendChild(el('span', 'palette-here', 'You are here'));
      a.dataset.search = (e[2] + ' ' + e[3] + ' ' + e[0]).toLowerCase();
      list.appendChild(a);
      rows.push(a);
    });

    function visible() { return rows.filter(function (r) { return !r.hidden; }); }
    function setActive(i) {
      var v = visible();
      rows.forEach(function (r) { r.setAttribute('aria-selected', 'false'); });
      if (!v.length) { input.removeAttribute('aria-activedescendant'); return; }
      active = (i + v.length) % v.length;
      v[active].setAttribute('aria-selected', 'true');
      input.setAttribute('aria-activedescendant', v[active].id);
      v[active].scrollIntoView({ block: 'nearest' });
    }
    function filter() {
      var q = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      rows.forEach(function (r) { r.hidden = !q.every(function (w) { return r.dataset.search.indexOf(w) > -1; }); });
      Array.prototype.forEach.call(list.querySelectorAll('.palette-group'), function (g) {
        var n = g.nextElementSibling, any = false;
        while (n && !n.classList.contains('palette-group')) { if (!n.hidden) any = true; n = n.nextElementSibling; }
        g.hidden = !any;
      });
      empty.hidden = visible().length > 0;
      setActive(0);
    }
    input.addEventListener('input', filter);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
      else if (e.key === 'Escape') { e.preventDefault(); palette.close(); }
      else if (e.key === 'Enter') { var v = visible()[active]; if (v) { e.preventDefault(); v.click(); } }
    });
    rows.forEach(function (r) {
      r.addEventListener('mousemove', function () { var i = visible().indexOf(r); if (i !== active) setActive(i); });
      r.addEventListener('click', function () { palette.close(); });
    });
    palette.addEventListener('click', function (e) { if (e.target === palette) palette.close(); });

    openPalette = function () {
      if (palette.open) return;
      input.value = '';
      filter();
      palette.showModal();
      input.focus();
    };
    document.addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); palette.open ? palette.close() : openPalette(); }
    });

    /* The "Where to next?" bar at the end of each case and project page */
    var main = document.querySelector('main');
    if (main && ROOT !== '') {
      var sec = el('section', 'where-next');
      sec.appendChild(el('p', 'section-label', 'Where to next?'));
      var bar = el('button', 'jump-bar');
      bar.type = 'button';
      bar.appendChild(svg(ICON_SEARCH));
      bar.appendChild(el('span', null, 'Jump to a case, a project or contact…'));
      bar.appendChild(el('kbd', null, IS_MAC ? '⌘K' : 'Ctrl K'));
      bar.addEventListener('click', openPalette);
      sec.appendChild(bar);
      main.appendChild(sec);
    }
  }

  /* ---------- Selected work: a swipeable row of cards with arrow controls ---------- */

  function carousel() {
    Array.prototype.forEach.call(document.querySelectorAll('.tiles--carousel'), function (track) {
      var cards = track.querySelectorAll('.tile');
      if (cards.length < 2) return;
      var bar = el('div', 'carousel-ctrl');
      var count = el('span', 'carousel-count');
      count.setAttribute('aria-live', 'polite');
      function arrow(dir, label) {
        var b = el('button', 'carousel-btn carousel-btn--' + dir);
        b.type = 'button';
        b.setAttribute('aria-label', label);
        b.setAttribute('aria-controls', track.id);
        b.appendChild(svg(ICON_ARROW));
        return b;
      }
      var prev = arrow('prev', 'Previous case'), next = arrow('next', 'Next case');
      bar.appendChild(count); bar.appendChild(prev); bar.appendChild(next);
      track.parentNode.insertBefore(bar, track);

      function step() { return cards[1].offsetLeft - cards[0].offsetLeft; }
      function update() {
        var max = track.scrollWidth - track.clientWidth - 2;
        prev.disabled = track.scrollLeft <= 2;
        next.disabled = track.scrollLeft >= max;
        var first = Math.round(track.scrollLeft / step());
        var shown = Math.max(1, Math.round(track.clientWidth / step()));
        var last = Math.min(cards.length, first + shown);
        count.textContent = (first + 1 === last ? num(first) : num(first) + '–' + num(last - 1)) + ' of ' + num(cards.length - 1);
      }
      var target = null; /* where a click is heading, so quick repeat clicks keep counting from there */
      function go(dir) {
        var base = target !== null ? target : track.scrollLeft;
        var max = track.scrollWidth - track.clientWidth;
        target = Math.max(0, Math.min(max, (Math.round(base / step()) + dir) * step()));
        track.scrollTo({ left: target, behavior: reduceMotion ? 'auto' : 'smooth' });
      }
      prev.addEventListener('click', function () { go(-1); });
      next.addEventListener('click', function () { go(1); });
      var queued = false, settle;
      track.addEventListener('scroll', function () {
        clearTimeout(settle);
        settle = setTimeout(function () { target = null; }, 160);
        if (!queued) { queued = true; requestAnimationFrame(function () { queued = false; update(); }); }
      }, { passive: true });
      addEventListener('resize', update);
      update();
    });
  }

  /* ---------- More enterprise work: cards pin and stack as you scroll, one at a time ---------- */

  function stackCards() {
    var list = document.querySelector('.mini-grid--stack');
    if (!list) return;
    var cards = Array.prototype.slice.call(list.children);
    var nav = document.querySelector('nav');
    function setTop() {
      var top = (nav ? nav.getBoundingClientRect().height : 64) + 16;
      list.style.setProperty('--stack-top', top + 'px');
    }
    cards.forEach(function (c, i) { c.style.setProperty('--i', i); });
    setTop();
    addEventListener('resize', setTop);
    if (reduceMotion) return;
    var queued = false;
    function update() {
      queued = false;
      var rects = cards.map(function (c) { return c.getBoundingClientRect(); });
      cards.forEach(function (c, i) {
        var cover = 0; /* how much of this card the later cards have slid over, in cards */
        for (var j = i + 1; j < cards.length; j++) {
          var p = (rects[i].bottom - rects[j].top) / rects[i].height;
          cover += Math.max(0, Math.min(1, p));
        }
        c.style.setProperty('--cover', Math.min(cover, 3).toFixed(3));
      });
    }
    addEventListener('scroll', function () { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
    addEventListener('resize', update);
    update();
  }

  /* ---------- Start ---------- */

  if (document.querySelector('.hero')) waferBackground();
  emailMenu();
  jumpPalette();
  workMenu();
  carousel();
  stackCards();

  if (/\/(case-studies|projects)\//.test(location.pathname)) {
    progress();
  }
})();
