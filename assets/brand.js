/* Ashtavakra Media — shared site runtime.
   - AM.bend(): the signature "eight bends → one straight line" animation (Ashtavakra = eight bends;
     "the road may be crooked, the result is straight"). Every page uses it in its own way.
   - Shared header / footer, scroll reveals, toasts, API helper, cookie consent + deferred analytics. */
(function () {
  'use strict';
  const AM = (window.AM = window.AM || {});
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  AM.$ = $; AM.$$ = $$; AM.reduced = reduced;

  /* ---------------- small helpers ---------------- */
  AM.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  AM.icon = (name, cls = 'ic') => `<svg class="${cls}" aria-hidden="true"><use href="/assets/icons.svg#i-${name}"/></svg>`;
  AM.el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  AM.inr = (n) => { const v = Number(n) || 0; return (v < 0 ? '−₹' : '₹') + Math.abs(v).toLocaleString('en-IN', { maximumFractionDigits: 2 }); };
  AM.num = (n) => Number(n || 0).toLocaleString('en-IN');
  AM.date = (v) => {
    if (!v) return '—';
    const d = typeof v === 'number' ? new Date(v) : new Date(String(v).length === 10 ? v + 'T00:00:00' : v);
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  };
  AM.time12 = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  // Phone / WhatsApp are not public: they are shared with a client in the dashboard after the admin approves them.
  AM.CONTACT = { phone: '', whatsapp: '', email: 'info@ashtavakramedia.agency', instagram: 'ashtavakramedia' };
  AM.wa = (text, num) => `https://wa.me/${num || AM.CONTACT.whatsapp}${text ? '?text=' + encodeURIComponent(text) : ''}`;

  AM.api = async (path, body, timeoutMs = 0) => {
    const opt = body === undefined ? { credentials: 'same-origin' } : { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
    const controller = timeoutMs ? new AbortController() : null;
    if (controller) opt.signal = controller.signal;
    const timer = controller && setTimeout(() => controller.abort(), timeoutMs);
    let res, data;
    try {
      res = await fetch(path, opt);
      data = await res.json();
    } catch {
      const message = controller?.signal.aborted ? 'Connection timed out. Please try again.' :
        res ? 'Could not load the response. Please try again.' : 'Network error — check your internet connection';
      throw Object.assign(new Error(message), { status: res?.status || 0 });
    } finally { clearTimeout(timer); }
    if (!res.ok) throw Object.assign(new Error(data?.error || `Something went wrong (${res.status})`), { status: res.status });
    return data;
  };

  let siteContent;
  const publicPage = document.documentElement.hasAttribute('data-site-theme');
  AM.loadSiteContent = () => {
    if (!siteContent) {
      const action = location.pathname === '/' || location.pathname === '/index.html' ? 'content' : 'theme';
      siteContent = AM.api('/api/public?action=' + action).then((content) => {
        if (typeof content.theme === 'string') {
          if (window.AMPublicTheme) window.AMPublicTheme.apply(content.theme);
          else document.documentElement.dataset.siteTheme = content.theme;
        }
        const email = content.contact?.email;
        if (typeof email === 'string' && /^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)) {
          $$('a[href="mailto:info@ashtavakramedia.agency"]').forEach(link => {
            link.href = 'mailto:' + email;
            if (!link.childElementCount) link.textContent = email;
          });
          $$('.c-email').forEach(label => { label.textContent = email; });
          AM.CONTACT.email = email;
          const schema = $('script[type="application/ld+json"]');
          if (schema) schema.textContent = schema.textContent.replace('"info@ashtavakramedia.agency"', JSON.stringify(email));
        }
        return content;
      });
    }
    return siteContent;
  };

  let toastTimer;
  AM.toast = (msg, kind = 'ok') => {
    let t = $('#am-toast');
    if (!t) { t = AM.el('div'); t.id = 'am-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.className = `fixed bottom-5 left-1/2 z-[200] -translate-x-1/2 max-w-[92vw] rounded-2xl px-5 py-3 text-sm font-medium shadow-2xl ${kind === 'err' ? 'bg-rose-500 text-white' : 'bg-stone-100 text-ink-950'}`;
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 3200);
  };

  /* ---------------- the eight-bends line ---------------- */
  let bendSeq = 0;
  const bendJobs = new Set(); let bendRaf = 0, bendLast = 0;
  const lowPower = (navigator.hardwareConcurrency || 4) <= 4 || window.matchMedia('(pointer:coarse)').matches;
  const BEND_FRAME = lowPower ? 1000 / 30 : 1000 / 40;
  function bendTick(now) {
    if (now - bendLast >= BEND_FRAME - 0.5 && !document.hidden) {
      bendLast = now;
      bendJobs.forEach((fn) => fn(now));
    }
    bendRaf = bendJobs.size ? requestAnimationFrame(bendTick) : 0;
  }
  const bendStart = () => { if (!bendRaf) bendRaf = requestAnimationFrame(bendTick); };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const easeIO = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  function smoothPath(pts) {
    let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    return d;
  }
  /**
   * AM.bend(container, options)
   *  mode: 'auto', 'scroll', 'manual' (call .set(p)), 'hover', or 'static'
   *  Auto bends can hold a position with .set(p) and resume cycling with .set(null).
   *  amp: bend size (0..1 of height), rise: final line goes up-right like growth, vertical: run top→bottom,
   *  nodes: show the eight bend markers, width: stroke width, labels: array of 8 strings shown on bends
   */
  AM.bend = (box, o = {}) => {
    const opt = Object.assign({ mode: 'auto', amp: 0.32, rise: true, vertical: false, nodes: true, width: 4, pad: 0.04, period: 8, start: 0, offset: 0 }, o);
    const auto = opt.mode === 'auto';
    const hasFixedPhase = opt.instant && opt.phase !== undefined && !opt.nodes;
    const cssPulse = auto && hasFixedPhase;
    const ns = 'http://www.w3.org/2000/svg';
    const id = 'bg' + ++bendSeq;
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'bend-svg absolute inset-0 h-full w-full');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#a8622f"/><stop offset=".55" stop-color="#e3b778"/><stop offset="1" stop-color="#f4dfbd"/></linearGradient></defs>
      <path class="bend-glow" fill="none" stroke="url(#${id})" stroke-linecap="round" pathLength="1"/>
      <path class="bend-main" fill="none" stroke="url(#${id})" stroke-linecap="round" pathLength="1"/>
      <path class="bend-pulse" fill="none" stroke="#fff7ed" stroke-linecap="round" pathLength="1" stroke-dasharray="0.05 0.95" style="transition:stroke .25s"/>
      <g class="bend-nodes"></g><circle class="bend-end" fill="#f4dfbd"/>`;
    if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
    box.appendChild(svg);
    const [glow, main, pulse] = svg.querySelectorAll('path');
    const grad = svg.querySelector('linearGradient');
    const nodesG = svg.querySelector('.bend-nodes'); const endDot = svg.querySelector('.bend-end');
    const N = 8;
    const nodes = [];
    if (opt.nodes) for (let i = 0; i < N; i++) {
      const g = document.createElementNS(ns, 'g');
      g.innerHTML = `<circle r="7" fill="#0c0c13" stroke="#e3b778" stroke-width="2"/>` + (opt.labels ? `<text text-anchor="middle" dy="4" font-size="9" font-weight="700" fill="#f4dfbd" font-family="Sora, sans-serif">${i + 1}</text>` : '');
      nodesG.appendChild(g); nodes.push(g);
    }
    let W = 0, H = 0, p = opt.start, target = opt.start, t0 = performance.now(), drawn = reduced || opt.instant ? 1 : 0;
    let visible = false, motionStart = t0, motionFrom = p, held = null, paintedProgress;
    const jitter = Array.from({ length: N + 2 }, (_, i) => 0.75 + ((i * 37) % 10) / 40);
    // the travelling light changes colour every time it touches a numbered bend
    const PULSE = ['#fff7ed', '#f59e0b', '#22c55e', '#38bdf8', '#a78bfa', '#f43f5e', '#e3b778', '#2dd4bf', '#fb7185'];
    let pulseIdx = 0, lastHit = -1, hitTick = 0, settled = false;
    function size() {
      // The homepage cards can tilt without changing the line's layout dimensions.
      const r = hasFixedPhase ? { width: box.clientWidth, height: box.clientHeight } : box.getBoundingClientRect();
      const w = Math.max(10, r.width), h = Math.max(10, r.height);
      if (hasFixedPhase && W === w && H === h) return false;
      W = w; H = h;
      paintedProgress = undefined;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const sw = opt.width * (W < 500 ? 0.8 : 1);
      main.setAttribute('stroke-width', sw); glow.setAttribute('stroke-width', sw * 3.2); pulse.setAttribute('stroke-width', sw * 0.7);
      endDot.setAttribute('r', sw * 1.6);
      if (opt.vertical) { grad.setAttribute('x1', 0); grad.setAttribute('y1', 0); grad.setAttribute('x2', 0); grad.setAttribute('y2', H); }
      else { grad.setAttribute('x1', 0); grad.setAttribute('y1', 0); grad.setAttribute('x2', W); grad.setAttribute('y2', 0); }
      return true;
    }
    function points(time) {
      const pts = []; const L = opt.vertical ? H : W, S = opt.vertical ? W : H;
      const pad = L * opt.pad, amp = S * opt.amp * (1 - p);
      const phase = opt.phase ?? time * 1.4;
      for (let i = 0; i <= N + 1; i++) {
        const along = pad + (i * (L - 2 * pad)) / (N + 1);
        const f = i / (N + 1);
        const base = opt.rise ? S * (0.72 - 0.44 * f) : S / 2;
        const wob = reduced && opt.phase === undefined ? 1 : 0.9 + 0.1 * Math.sin(phase + i * 1.7);
        const side = i === 0 || i === N + 1 ? 0 : (i % 2 ? 1 : -1) * amp * jitter[i] * wob;
        const across = base + side;
        pts.push(opt.vertical ? [across, along] : [along, across]);
      }
      return pts;
    }
    function render(now) {
      const time = (now - t0) / 1000;
      if (auto && !reduced) {
        const c = (time / opt.period + opt.offset) % 1;
        target = held ?? (c < 0.3 ? 0 : c < 0.55 ? easeIO((c - 0.3) / 0.25) : c < 0.85 ? 1 : 1 - easeIO((c - 0.85) / 0.15));
      }
      if (!reduced) {
        if (opt.duration) {
          const progress = clamp((now - motionStart) / opt.duration, 0, 1);
          p = motionFrom + (target - motionFrom) * easeIO(progress);
        } else if (auto) p = target;
        else p += (target - p) * 0.08;
      }
      // A CSS-driven highlight can keep moving while the chart's geometry holds still.
      if (hasFixedPhase && p === paintedProgress) return;
      paintedProgress = p;
      if (drawn < 1) drawn = Math.min(1, drawn + 0.012);
      const pts = points(time);
      const d = smoothPath(pts);
      main.setAttribute('d', d); glow.setAttribute('d', d); pulse.setAttribute('d', d);
      main.setAttribute('stroke-dasharray', `${drawn} 1`);
      if (!cssPulse) pulse.setAttribute('stroke-dashoffset', String(-((time * 0.22) % 1)));
      pulse.style.opacity = drawn < 1 ? 0 : 1;
      if (nodes.length && drawn >= 1 && !reduced && !lowPower && (++hitTick % 4 === 0)) {
        try {
          const total = main.getTotalLength(); const f = (time * 0.22) % 1;
          const head = main.getPointAtLength(Math.min(total, (f + 0.05) * total));
          let hit = -1; nodes.forEach((g, i) => { const [x, y] = pts[i + 1]; if (Math.hypot(head.x - x, head.y - y) < 12) hit = i; });
          if (hit >= 0 && hit !== lastHit) {
            pulseIdx = (pulseIdx + 1) % PULSE.length; const col = PULSE[pulseIdx];
            pulse.setAttribute('stroke', col); pulse.style.filter = `drop-shadow(0 0 6px ${col})`;
            const c = nodes[hit].querySelector('circle'); c.setAttribute('stroke', col); c.setAttribute('fill', col + '33');
            setTimeout(() => { c.setAttribute('stroke', '#e3b778'); c.setAttribute('fill', '#0c0c13'); }, 650);
          }
          if (hit >= 0 || f < 0.02) lastHit = hit >= 0 ? hit : -1;
        } catch {}
      }
      nodes.forEach((g, i) => {
        const [x, y] = pts[i + 1];
        g.setAttribute('transform', `translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${(1 - p * 0.6).toFixed(3)})`);
        g.style.opacity = String(Math.max(0, Math.min(drawn * 1.4 - i * 0.08, 1 - p * 0.85)));
      });
      const e = pts[pts.length - 1];
      endDot.setAttribute('cx', e[0]); endDot.setAttribute('cy', e[1]);
      endDot.style.opacity = String(drawn >= 1 ? 0.35 + p * 0.65 : 0);
      box.style.setProperty('--straight', p.toFixed(3));
    }
    function scrollTarget() {
      const r = box.getBoundingClientRect(); const vh = innerHeight;
      target = clamp((vh - r.top) / (vh * 0.9 + r.height * 0.4) - 0.35, 0, 1) * 1.25;
      target = clamp(target, 0, 1);
    }
    function loop(now) {
      if (!box.isConnected) { destroy(); return; }
      if (opt.mode === 'scroll') scrollTarget();
      const finished = opt.duration ? now >= motionStart + opt.duration : Math.abs(target - p) < 0.002;
      if (opt.mode !== 'auto' && drawn >= 1 && finished) {
        if (settled) return;
        settled = true;
        if (opt.mode !== 'scroll') bendJobs.delete(loop);
      } else settled = false;
      render(now);
    }
    function wake() {
      if (visible && !reduced) {
        bendJobs.add(loop);
        bendStart();
      }
    }
    function set(v) {
      const next = auto && v === null ? null : clamp(v, 0, 1);
      if (next === (auto ? held : target)) return;
      motionStart = performance.now();
      motionFrom = p;
      if (auto) held = next;
      else target = next;
      settled = false;
      if (reduced) {
        p = next ?? opt.start;
        render(motionStart);
      } else wake();
    }
    size();
    if (opt.mode === 'static') {
      const paint = () => { size(); drawn = 1; render(t0); };
      paint();
      new ResizeObserver(paint).observe(box);
      return;
    }
    const resize = new ResizeObserver(() => {
      if (!size()) return;
      if (hasFixedPhase && settled) { render(performance.now()); return; }
      settled = false;
      if (reduced) render(performance.now());
      else wake();
    });
    resize.observe(box);
    const intersection = new IntersectionObserver(([entry]) => {
      if (!box.isConnected) { destroy(); return; }
      visible = entry.isIntersecting;
      if (visible && (!settled || opt.mode === 'scroll')) wake();
      else if (!visible) bendJobs.delete(loop);
    }, { rootMargin: cssPulse ? '0px' : '80px' });
    intersection.observe(box);
    function destroy() { bendJobs.delete(loop); resize.disconnect(); intersection.disconnect(); svg.remove(); }
    if (opt.mode === 'hover') { const host = opt.hoverHost || box; host.addEventListener('pointerenter', () => set(1)); host.addEventListener('pointerleave', () => set(0)); }
    if (reduced) p = target = opt.mode === 'manual' || cssPulse ? opt.start : 1;
    if (reduced || opt.instant) {
      render(t0);
      if (hasFixedPhase && !auto) settled = true;
    }
    return {
      set,
      get value() { return p; },
      destroy,
    };
  };

  /* ---------------- header & footer ---------------- */
  function user() { try { return JSON.parse(localStorage.getItem('am_user') || 'null'); } catch { return null; } }
  AM.setUser = (u) => {
    const previous = user();
    try { u ? localStorage.setItem('am_user', JSON.stringify({ name: u.name })) : localStorage.removeItem('am_user'); } catch {}
    if ($('#site-header') && (!!previous !== !!u || previous?.name !== u?.name)) header();
  };

  function header() {
    const slot = $('#am-header') || $('#site-header'); if (!slot) return;
    const u = user();
    const page = location.pathname.replace(/\/$/, '') || '/';
    const link = (href, label) => `<a href="${href}" class="nav-link${page === href ? ' !text-white' : ''}">${label}</a>`;
    slot.outerHTML = `
<header id="site-header" class="sticky top-0 z-50 border-b border-white/[0.06] bg-ink-950/75 backdrop-blur-md no-print">
  <div class="wrap flex h-16 items-center justify-between gap-2 sm:gap-4">
    <a href="/" class="flex min-w-0 items-center gap-2.5" aria-label="Ashtavakra Media home">
      <span class="grid h-9 w-9 place-items-center overflow-hidden rounded-xl bg-white shadow-[0_0_18px_rgba(200,131,74,.35)]"><img src="/assets/img/icon-96.webp" width="36" height="36" alt="" class="h-full w-full object-cover"></span>
      <span class="font-display text-[15px] font-bold leading-none tracking-wide text-white">ASHTAVAKRA <span class="block text-[10px] font-semibold tracking-[0.32em] text-saffron-400">MEDIA</span></span>
    </a>
    <nav class="hidden items-center gap-1 lg:flex" aria-label="Main">
      ${link('/#services', 'Services')}${link('/#work', 'Work')}${link('/#process', 'Process')}${link('/book', 'Book a call')}
    </nav>
    <div class="hidden items-center gap-2 lg:flex">
      ${u ? `<a href="/dashboard" class="btn-ghost btn-sm">${AM.icon('user')} ${AM.esc((u.name || 'My').split(' ')[0])}'s dashboard</a>` : `<a href="/login" class="btn-ghost btn-sm">${AM.icon('lock')} Client login</a><a href="/signup" class="btn-ghost btn-sm">${AM.icon('user')} Sign up</a>`}
      <a href="/#contact" class="btn-primary btn-sm">Start a project ${AM.icon('arrow')}</a>
    </div>
    <div class="flex items-center gap-1.5 lg:hidden">
      ${u ? `<a href="/dashboard" class="btn-primary btn-sm !px-3">${AM.icon('user')} Dashboard</a>` : `<a href="/login" class="btn-ghost btn-sm !px-3">Login</a><a href="/signup" class="btn-primary btn-sm !px-3">Sign up</a>`}
      <button id="am-menu-btn" class="grid h-10 w-10 place-items-center rounded-xl border border-white/10 text-stone-200" aria-label="Open menu" aria-expanded="false">${AM.icon('menu', 'ic h-5 w-5')}</button>
    </div>
  </div>
  <div id="am-menu" class="hidden border-t border-white/5 bg-ink-950 lg:hidden">
    <nav class="wrap flex flex-col gap-1 py-4">
      ${link('/#services', 'Services')}${link('/#work', 'Work')}${link('/#process', 'Process')}${link('/book', 'Book a call')}
      ${u ? link('/dashboard', 'My dashboard') : link('/login', 'Client login')}${u ? '' : link('/signup', 'Create client account')}
      <a href="/#contact" class="btn-primary mt-2">Start a project ${AM.icon('arrow')}</a>
    </nav>
  </div>
</header>`;
    const btn = $('#am-menu-btn'), menu = $('#am-menu');
    const setOpen = (open) => {
      menu.classList.toggle('hidden', !open);
      btn.setAttribute('aria-expanded', String(open));
    };
    btn.setAttribute('aria-controls', menu.id);
    btn.addEventListener('click', () => setOpen(menu.classList.contains('hidden')));
    $$('a', menu).forEach((a) => a.addEventListener('click', () => setOpen(false)));
    $('#site-header').addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !menu.classList.contains('hidden')) {
        setOpen(false);
        btn.focus();
      }
    });
  }

  function footer() {
    const slot = $('#am-footer'); if (!slot) return;
    const y = new Date().getFullYear();
    slot.outerHTML = `
<footer class="relative mt-10 border-t border-white/[0.06] bg-ink-950 no-print">
  <div class="wrap grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-5">
    <div class="lg:col-span-2">
      <a href="/" class="flex items-center gap-2.5"><span class="grid h-9 w-9 place-items-center overflow-hidden rounded-xl bg-white"><img src="/assets/img/icon-96.webp" width="36" height="36" alt="" loading="lazy" class="h-full w-full object-cover"></span><span class="font-display font-bold text-white">Ashtavakra Media</span></a>
      <p class="mt-4 max-w-sm text-sm leading-relaxed text-stone-400">Named after the sage with eight bends whose wisdom ran perfectly straight. The road may be crooked — your results won't be.</p>
      <div class="mt-5 flex gap-2">
        <a href="https://instagram.com/${AM.CONTACT.instagram}" target="_blank" rel="noopener" aria-label="Instagram" class="grid h-10 w-10 place-items-center rounded-full border border-white/10 text-stone-300 hover:border-saffron-400 hover:text-white">${AM.icon('instagram')}</a>
        <a href="#" data-chat="" aria-label="Live chat" class="grid h-10 w-10 place-items-center rounded-full border border-white/10 text-stone-300 hover:border-emerald-400 hover:text-white">${AM.icon('message')}</a>
        <a href="mailto:${AM.CONTACT.email}" aria-label="Email" class="grid h-10 w-10 place-items-center rounded-full border border-white/10 text-stone-300 hover:border-saffron-400 hover:text-white">${AM.icon('mail')}</a>
      </div>
    </div>
    <div><h4 class="text-sm font-semibold text-white">Agency</h4><ul class="mt-3 space-y-2 text-sm text-stone-400">
      <li><a class="hover:text-white" href="/#services">Services</a></li><li><a class="hover:text-white" href="/#work">Our work</a></li>
      <li><a class="hover:text-white" href="/#process">How we work</a></li><li><a class="hover:text-white" href="/#contact">Contact</a></li></ul></div>
    <div><h4 class="text-sm font-semibold text-white">Clients</h4><ul class="mt-3 space-y-2 text-sm text-stone-400">
      <li><a class="hover:text-white" href="/book">Book a meeting</a></li><li><a class="hover:text-white" href="/login">Client login</a></li>
      <li><a class="hover:text-white" href="/signup">Create account</a></li><li><a class="hover:text-white" href="/dashboard">Dashboard</a></li></ul></div>
    <div><h4 class="text-sm font-semibold text-white">Legal</h4><ul class="mt-3 space-y-2 text-sm text-stone-400">
      <li><a class="hover:text-white" href="/privacy">Privacy policy</a></li><li><a class="hover:text-white" href="/terms">Terms of service</a></li>
      <li><a class="hover:text-white" href="/refund">Refund &amp; cancellation</a></li><li><button type="button" class="hover:text-white" id="am-cookie-open">Cookie settings</button></li></ul></div>
  </div>
  <div class="border-t border-white/[0.06]"><div class="wrap flex flex-col items-center justify-between gap-2 py-5 text-xs text-stone-500 sm:flex-row">
    <span>© ${y} Ashtavakra Media. All rights reserved.</span>
    <span class="flex items-center gap-3"><a href="mailto:${AM.CONTACT.email}" class="hover:text-stone-300">${AM.CONTACT.email}</a><span>·</span><span>Made in India</span></span>
  </div></div>
</footer>`;
    const c = $('#am-cookie-open'); if (c) c.addEventListener('click', () => consentBanner(true));
  }

  /* ---------------- reveal on scroll ---------------- */
  AM.reveal = (root = document) => {
    const els = $$('.reveal:not(.in)', root);
    if (reduced || !('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
    const io = new IntersectionObserver((en) => en.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    els.forEach((e) => io.observe(e));
  };

  /* ---------------- premium motion: progress bar, spotlight, tilt, magnetic buttons, word reveals ---------------- */
  AM.fx = () => {
    if (/^\/(admin|invoice|quote)/.test(location.pathname)) return;
    const bar = AM.el('div'); bar.id = 'am-progress'; document.body.appendChild(bar);
    const aur = AM.el('div'); aur.className = 'am-aurora'; aur.setAttribute('aria-hidden', 'true'); aur.innerHTML = '<i></i><i></i><i></i>'; document.body.prepend(aur);
    let tick = false;
    const onScroll = () => { if (tick) return; tick = true; requestAnimationFrame(() => { const h = document.documentElement; const p = h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight); bar.style.transform = `scaleX(${p})`; tick = false; }); };
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
    if (reduced) return;
    const fine = window.matchMedia('(pointer:fine)').matches;
    // word-by-word heading reveal
    $$('h1, .h-section').forEach((h) => {
      if (h.dataset.split) return; h.dataset.split = '1'; let i = 0;
      const wrap = (node) => Array.from(node.childNodes).forEach((n) => {
        if (n.nodeType === 3) { const parts = n.textContent.split(/(\s+)/); const frag = document.createDocumentFragment(); parts.forEach((w) => { if (!w) return; if (/^\s+$/.test(w)) frag.append(w); else { const s2 = AM.el('span', 'w'); s2.style.setProperty('--i', i++); s2.textContent = w; frag.append(s2); } }); n.replaceWith(frag); }
        else if (n.nodeType === 1 && n.tagName !== 'BR') { if (n.classList.contains('grad-text')) { n.classList.add('w'); n.style.setProperty('--i', i++); } else wrap(n); }
      });
      wrap(h); h.classList.add('split');
      if (!('IntersectionObserver' in window)) return h.classList.add('words-in');
      const io = new IntersectionObserver((en) => en.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('words-in'); io.unobserve(e.target); } }), { threshold: 0.2 }); io.observe(h);
    });
    if (!fine) return;
    // spotlight glow that follows the cursor on cards
    document.addEventListener('pointermove', (e) => { const c = e.target.closest && e.target.closest('.card'); if (!c) return; const r = c.getBoundingClientRect(); c.style.setProperty('--mx', e.clientX - r.left + 'px'); c.style.setProperty('--my', e.clientY - r.top + 'px'); }, { passive: true });
    // gentle 3D tilt
    $$('.card-hover').forEach((c) => {
      c.addEventListener('pointermove', (e) => { const r = c.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; c.style.transform = `perspective(900px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg) translateY(-4px)`; });
      c.addEventListener('pointerleave', () => { c.style.transform = ''; });
    });
    // magnetic primary buttons
    $$('.btn-primary').forEach((b) => {
      b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${((e.clientX - r.left - r.width / 2) * 0.12).toFixed(1)}px, ${((e.clientY - r.top - r.height / 2) * 0.18).toFixed(1)}px)`; });
      b.addEventListener('pointerleave', () => { b.style.transform = ''; });
    });
  };

  /* ---------------- consent + analytics (loaded only after consent, off the critical path) ---------------- */
  const GA_ID = 'G-7PQVD168G4';
  function loadGA() {
    if (getConsent() !== 'all') return;
    window['ga-disable-' + GA_ID] = false;
    if (window.__gaLoaded) return; window.__gaLoaded = true;
    const s = document.createElement('script'); s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`; document.head.appendChild(s);
    window.dataLayer = window.dataLayer || []; window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date()); window.gtag('config', GA_ID, { anonymize_ip: true });
  }
  AM.track = (ev, params) => { try { if (getConsent() === 'all' && window.gtag) window.gtag('event', ev, params || {}); } catch {} };
  function getConsent() { try { return localStorage.getItem('am_consent'); } catch { return null; } }
  function setConsent(v) { try { localStorage.setItem('am_consent', v); } catch {} }
  function consentBanner(force) {
    if (!force && getConsent()) return;
    let b = $('#am-consent'); if (b) b.remove();
    b = AM.el('div'); b.id = 'am-consent';
    b.className = 'fixed inset-x-3 bottom-3 z-[105] mx-auto max-w-xl rounded-2xl border border-white/10 bg-ink-800/95 p-3 text-xs sm:p-4 sm:text-sm text-stone-300 shadow-2xl backdrop-blur sm:bottom-5 no-print';
    b.innerHTML = `<p>We use essential cookies to keep you logged in, and — only if you allow — Google Analytics to understand how the site is used. See our <a class="text-saffron-300 underline" href="/privacy">Privacy policy</a>.</p>
      <div class="mt-3 flex flex-wrap justify-end gap-2"><button class="btn-ghost btn-sm" data-c="essential">Essential only</button><button class="btn-primary btn-sm" data-c="all">Allow analytics</button></div>`;
    document.body.appendChild(b);
    $$('button', b).forEach((x) => x.addEventListener('click', () => {
      setConsent(x.dataset.c);
      b.remove();
      if (x.dataset.c === 'all') loadGA();
      else window['ga-disable-' + GA_ID] = true;
    }));
  }
  function startAnalytics() {
    if (/^\/(admin|invoice|quote)/.test(location.pathname)) return; // no analytics on private pages
    if (getConsent() === 'all') {
      const go = () => ('requestIdleCallback' in window ? requestIdleCallback(loadGA, { timeout: 4000 }) : setTimeout(loadGA, 2500));
      document.readyState === 'complete' ? go() : addEventListener('load', go);
    } else if (!getConsent()) setTimeout(() => consentBanner(false), 2500);
  }

  /* ---------------- notifications: soft chime, tab badge, system notification ---------------- */
  let actx = null;
  AM.chime = () => {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const t = actx.currentTime;
      [880, 1320].forEach((f, i) => { const o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + i * 0.12); g.gain.exponentialRampToValueAtTime(0.15, t + i * 0.12 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.12 + 0.35); o.connect(g); g.connect(actx.destination); o.start(t + i * 0.12); o.stop(t + i * 0.12 + 0.4); });
    } catch {}
  };
  const baseTitle = document.title;
  AM.tabBadge = (n) => { document.title = n > 0 ? `(${n}) ${baseTitle}` : baseTitle; };
  AM.notify = (title, body) => {
    AM.chime(); AM.toast(title + (body ? ' — ' + body : ''));
    try { if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification(title, { body: body || '', icon: '/assets/img/icon-192.png' }); } catch {}
  };
  // auto-refresh helper: true when the person is not in the middle of typing or editing
  AM.idle = () => { const a = document.activeElement; const typing = a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) && a.closest('#view'); const drawerOpen = document.querySelector('#drawer:not([hidden]), #pay-modal:not([hidden])'); return !typing && !drawerOpen; };

  /* ---------------- chat attachments: photo, file, voice note ---------------- */
  AM.att = (() => {
    const CHUNK = 600 * 1024;
    const MAX = 5 * 1024 * 1024;
    const kb = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
    // photos are resized to ≤1600 px JPEG so they upload fast on mobile data
    async function shrink(file) {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 350 * 1024) return file;
      try {
        const bmp = await createImageBitmap(file); const r = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
        const c = document.createElement('canvas'); c.width = Math.round(bmp.width * r); c.height = Math.round(bmp.height * r);
        c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
        const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.82));
        return blob && blob.size < file.size ? new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
      } catch { return file; }
    }
    const b64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(blob); });
    async function upload(file, post, onProgress) {
      file = await shrink(file);
      if (file.size > MAX) throw new Error('File is too large (max 5 MB)');
      const data = await b64(file); const total = Math.max(1, Math.ceil(data.length / CHUNK)); let attId = '';
      for (let i = 0; i < total; i++) {
        const r = await post({ action: 'att.upload', index: i, total, attId, name: file.name || 'file', type: file.type || 'application/octet-stream', size: file.size, data: data.slice(i * CHUNK, (i + 1) * CHUNK) });
        attId = r.attId; onProgress && onProgress((i + 1) / total);
      }
      return attId;
    }
    // renders an attachment inside a chat bubble; the file is fetched only when needed
    const cache = new Map();
    function render(att, fetchFile) {
      const box = AM.el('div', 'chat-att');
      const get = async () => { if (!cache.has(att.id)) cache.set(att.id, fetchFile(att.id).then((d) => { const bin = atob(d.data); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return URL.createObjectURL(new Blob([u8], { type: d.type })); })); return cache.get(att.id); };
      if (/^image\//.test(att.type)) {
        box.innerHTML = `<button type="button" class="chat-img" aria-label="Open photo"><span>Loading photo…</span></button>`;
        get().then((u) => { const b = $('.chat-img', box); b.innerHTML = `<img src="${u}" alt="${AM.esc(att.name)}">`; b.onclick = () => window.open(u, '_blank', 'noopener'); }).catch(() => ($('.chat-img span', box).textContent = 'Photo unavailable'));
      } else if (/^audio\//.test(att.type)) {
        box.innerHTML = `<div class="chat-voice">${AM.icon('play')}<span>Voice note · ${kb(att.size)}</span></div>`;
        get().then((u) => { box.innerHTML = `<audio controls preload="metadata" src="${u}"></audio>`; }).catch(() => {});
      } else if (/^video\//.test(att.type)) {
        box.innerHTML = `<div class="chat-voice">${AM.icon('film')}<span>Video · ${kb(att.size)}</span></div>`;
        get().then((u) => { box.innerHTML = `<video controls preload="metadata" playsinline src="${u}"></video>`; }).catch(() => {});
      } else {
        box.innerHTML = `<button type="button" class="chat-file">${AM.icon('file', 'ic h-5 w-5')}<span><b>${AM.esc(att.name)}</b><small>${kb(att.size)} · tap to download</small></span></button>`;
        $('.chat-file', box).onclick = async () => { try { const u = await get(); const a = document.createElement('a'); a.href = u; a.download = att.name; document.body.appendChild(a); a.click(); a.remove(); } catch (e) { AM.toast(e.message || 'Could not download', 'err'); } };
      }
      return box;
    }
    // adds 📎 file, 📷 photo and 🎤 voice buttons to a chat form. send(attId, label) posts the message.
    function composer(form, { post, send }) {
      const bar = AM.el('div', 'chat-tools');
      bar.innerHTML = `<label class="chat-tool" title="Send a photo">${AM.icon('image')}<input type="file" accept="image/*" hidden></label>
        <label class="chat-tool" title="Send a file (PDF, Word, Excel, ZIP…)">${AM.icon('clip')}<input type="file" accept="image/*,audio/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.txt,.csv" hidden></label>
        <button type="button" class="chat-tool chat-mic" title="Record a voice note">${AM.icon('mic')}</button><span class="chat-status" aria-live="polite"></span>`;
      form.prepend(bar);
      const status = $('.chat-status', bar);
      const go = async (file) => {
        if (!file) return;
        status.textContent = 'Uploading…'; form.classList.add('busy');
        try { const id = await upload(file, post, (p) => (status.textContent = `Uploading ${Math.round(p * 100)}%`)); await send(id); status.textContent = ''; }
        catch (e) { status.textContent = ''; AM.toast(e.message || 'Upload failed', 'err'); }
        finally { form.classList.remove('busy'); }
      };
      $$('input[type=file]', bar).forEach((inp) => inp.addEventListener('change', () => { const f = inp.files[0]; inp.value = ''; go(f); }));
      // voice notes: tap to start, tap again to send (max 2 minutes)
      let rec = null, chunks = [], t0 = 0, timer = null;
      const mic = $('.chat-mic', bar);
      mic.addEventListener('click', async () => {
        if (rec) { rec.stop(); return; }
        if (!navigator.mediaDevices || !window.MediaRecorder) return AM.toast('Voice notes need a recent Chrome, Edge or Safari', 'err');
        let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return AM.toast('Microphone permission is needed for voice notes', 'err'); }
        const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
        rec = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 32000 } : undefined); chunks = [];
        rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
        rec.onstop = () => {
          stream.getTracks().forEach((t) => t.stop()); clearInterval(timer); mic.classList.remove('rec'); const secs = (Date.now() - t0) / 1000; rec = null;
          if (secs < 1) { status.textContent = ''; return; }
          const mime = (chunks[0] && chunks[0].type) || type || 'audio/webm'; const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm';
          go(new File(chunks, `voice-note-${new Date().toISOString().slice(11, 19).replace(/:/g, '')}.${ext}`, { type: mime.split(';')[0] }));
        };
        rec.start(); t0 = Date.now(); mic.classList.add('rec');
        timer = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); status.textContent = `● Recording ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} — tap mic to send`; if (s >= 120) rec && rec.stop(); }, 250);
      });
    }
    return { upload, render, composer };
  })();

  /* ---------------- live chat widget (public pages) ---------------- */
  AM.chat = (() => {
    let box, open = false, next = 0, started = false, timer = null, unread = 0, lastCount = 0;
    const fmtT = (t) => new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
    const fetchAtt = async (id) => { const r = await fetch('/api/public?action=att&id=' + encodeURIComponent(id), { credentials: 'same-origin' }); const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Could not load file'); return d; };
    // keep the chat box above the on-screen keyboard on phones
    function fitViewport() {
      if (!box || box.hidden) return; const vv = window.visualViewport; if (!vv || innerWidth > 640) { box.style.removeProperty('--vvh'); box.style.removeProperty('--vvt'); return; }
      box.style.setProperty('--vvh', vv.height + 'px'); box.style.setProperty('--vvt', vv.offsetTop + 'px');
      const log = $('.am-chat-log', box); if (log) log.scrollTop = log.scrollHeight;
    }
    function build() {
      if (box) return;
      const btn = AM.el('button', 'am-chat-btn no-print'); btn.type = 'button'; btn.setAttribute('aria-label', 'Live chat with Ashtavakra Media');
      btn.innerHTML = `${AM.icon('message', 'ic h-6 w-6')}<span class="am-chat-dot" hidden></span><span class="am-chat-tip">Live chat</span>`;
      box = AM.el('section', 'am-chat no-print'); box.hidden = true; box.setAttribute('aria-label', 'Live support chat');
      box.innerHTML = `<header><span class="am-chat-av"><img src="/assets/img/icon-96.webp" alt="" width="36" height="36"></span><div><b>Ashtavakra Media</b><small><i class="am-online"></i> Live support · we usually reply within minutes</small></div><button type="button" class="am-chat-x" aria-label="Close chat">${AM.icon('x')}</button></header>
        <div class="am-chat-log" aria-live="polite"></div>
        <form class="am-chat-start">
          <p>Hi 👋 Tell us a little about you and your question — our team replies right here (and by email if you leave).</p>
          <input name="name" class="field" maxlength="80" placeholder="Your name" autocomplete="name" required>
          <input name="email" type="email" class="field" maxlength="160" placeholder="Email (for our reply)" autocomplete="email" required>
          <textarea name="text" class="field" rows="3" maxlength="2000" placeholder="How can we help?" required></textarea>
          <p class="err" hidden></p><button class="btn-primary w-full">Start chat</button>
        </form>
        <form class="am-chat-send" hidden><textarea name="text" rows="1" class="field" maxlength="2000" placeholder="Type a message…" aria-label="Message"></textarea><button class="btn-primary !px-4" aria-label="Send">${AM.icon('send')}</button></form>`;
      document.body.append(btn, box);
      btn.addEventListener('click', () => toggle(true));
      $('.am-chat-x', box).addEventListener('click', () => toggle(false));
      $('.am-chat-start', box).addEventListener('submit', async (e) => {
        e.preventDefault(); const f = e.target; const err = $('.err', f); err.hidden = true;
        const d = Object.fromEntries(new FormData(f)); const b = $('button', f); b.disabled = true;
        try { await AM.api('/api/public', { action: 'chat.start', ...d, page: location.pathname }); started = true; showThread(); await poll(); AM.track('chat_start'); }
        catch (ex) { err.textContent = ex.message; err.hidden = false; } finally { b.disabled = false; }
      });
      const sf = $('.am-chat-send', box), ta = $('textarea', sf);
      AM.att.composer(sf, { post: (body) => AM.api('/api/public', body), send: async (attId) => { await AM.api('/api/public', { action: 'chat.send', text: '', attId }); await poll(); } });
      if (window.visualViewport) { visualViewport.addEventListener('resize', fitViewport); visualViewport.addEventListener('scroll', fitViewport); }
      ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(120, ta.scrollHeight) + 'px'; });
      ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sf.requestSubmit(); } });
      sf.addEventListener('submit', async (e) => {
        e.preventDefault(); const text = ta.value.trim(); if (!text) return; ta.value = ''; ta.disabled = true;
        try { await AM.api('/api/public', { action: 'chat.send', text }); await poll(); } catch (ex) { AM.toast(ex.message, 'err'); ta.value = text; } finally { ta.disabled = false; ta.focus(); }
      });
      document.addEventListener('click', (e) => { const t = e.target.closest('[data-chat]'); if (!t) return; e.preventDefault(); toggle(true); const q = t.getAttribute('data-chat'); if (q) { const ta2 = started ? $('.am-chat-send textarea', box) : $('.am-chat-start textarea', box); if (ta2 && !ta2.value) ta2.value = q; } });
      poll(true);
    }
    function showThread() { $('.am-chat-start', box).hidden = true; $('.am-chat-send', box).hidden = false; }
    function toggle(v) {
      open = v; box.hidden = !v; document.body.classList.toggle('am-chat-open', v); document.documentElement.classList.toggle('am-chat-lock', v && innerWidth <= 640); fitViewport();
      if (v) { unread = 0; paintDot(); const f = started ? $('.am-chat-send textarea', box) : $('.am-chat-start input', box); setTimeout(() => f && f.focus(), 50); poll(); }
      schedule();
    }
    function paintDot() { const d = $('.am-chat-dot'); if (d) { d.hidden = !unread; d.textContent = unread || ''; } }
    function schedule() { clearTimeout(timer); if (started || open) timer = setTimeout(() => poll(), open ? 4000 : 25000); }
    async function poll(first) {
      try {
        const r = await fetch('/api/public?action=chat&after=' + next, { credentials: 'same-origin' }); const d = await r.json();
        if (d.started) {
          started = true; showThread();
          const log = $('.am-chat-log', box);
          if (first && !next && !d.messages.length) log.innerHTML = '';
          d.messages.forEach((m) => { const mine = m.from === 'client'; const row = AM.el('div', 'am-msg ' + (mine ? 'me' : 'them')); row.innerHTML = `${m.text ? `<p>${AM.esc(m.text)}</p>` : ''}<time>${fmtT(m.at)}</time>`; if (m.att) row.insertBefore(AM.att.render(m.att, fetchAtt), row.firstChild); log.appendChild(row); if (!mine && !first && !open) unread++; });
          if (d.messages.length) { log.scrollTop = log.scrollHeight; next = d.next; }
          if (!d.messages.length && !log.children.length) log.innerHTML = '';
          if (d.messages.some((m) => m.from === 'admin') && !open && !first) { paintDot(); }
          if (d.client) $('.am-chat-start', box).hidden = true;
        }
      } catch {}
      schedule();
    }
    return { init() { if (/^\/(admin|invoice|quote|dashboard)/.test(location.pathname)) return; build(); }, open: () => toggle(true) };
  })();

  /* ---------------- whatsapp links ---------------- */
  AM.refreshWa = () => $$('[data-wa]').forEach((a) => { a.href = AM.wa(a.dataset.wa); a.target = '_blank'; a.rel = 'noopener'; });

  /* ---------------- boot ---------------- */
  function boot() {
    header(); footer(); AM.refreshWa(); startAnalytics(); AM.chat.init();
    window.addEventListener('pageshow', (event) => { if (event.persisted) header(); });
    if (publicPage) AM.loadSiteContent().catch(() => {});
    else { AM.fx(); AM.reveal(); }
    $$('[data-bend]').forEach((el) => { try { el._bend = AM.bend(el, JSON.parse(el.dataset.bend || '{}')); } catch { el._bend = AM.bend(el); } });
    $$('[data-year]').forEach((e) => (e.textContent = new Date().getFullYear()));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
