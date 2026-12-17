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

  /* ---------- Start ---------- */

  if (document.querySelector('.hero')) waferBackground();
  emailMenu();

  if (/\/(case-studies|projects)\//.test(location.pathname)) {
    progress();
  }
})();
