/* Homepage behaviour: the interactive "eight bends", editable content, reviews, forms. */
(function () {
  'use strict';
  let installPrompt;
  window.addEventListener('beforeinstallprompt', (event) => { installPrompt = event; });
  const ready = (fn) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn());
  ready(() => {
    const AM = window.AM; const { $, $$, el, esc } = AM;

    const marquee = $('.marquee-wrap');
    marquee.classList.add('marquee-ready');
    new IntersectionObserver(([entry]) => {
      marquee.classList.toggle('marquee-in-view', entry.isIntersecting);
    }).observe(marquee);

    const scene = $('#growth-scene');
    if (scene && !AM.reduced) {
      const visible = new IntersectionObserver(([entry]) => scene.classList.toggle('scene-visible', entry.isIntersecting));
      visible.observe(scene);
      if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
        let rect, x, y, frame = 0;
        scene.addEventListener('pointerenter', () => { rect = scene.getBoundingClientRect(); });
        scene.addEventListener('pointermove', (event) => {
          if (!rect) return;
          x = (event.clientX - rect.left) / rect.width - .5;
          y = (event.clientY - rect.top) / rect.height - .5;
          if (frame) return;
          frame = requestAnimationFrame(() => {
            scene.style.setProperty('--tilt-y', (x * 14).toFixed(1) + 'deg');
            scene.style.setProperty('--tilt-x', (-y * 12).toFixed(1) + 'deg');
            frame = 0;
          });
        });
        scene.addEventListener('pointerleave', () => {
          cancelAnimationFrame(frame); frame = 0; rect = null;
          scene.style.removeProperty('--tilt-x');
          scene.style.removeProperty('--tilt-y');
        });
      }
    }

    /* ---------- the eight bends we straighten ---------- */
    // The eight real problems business owners tell us about — and how we straighten each one.
    const BENDS = [
      ['Mercury', 'Not enough customers', 'Footfall and enquiries are low or unpredictable.', 'Targeted ads and landing pages that bring steady, ready-to-buy customers from your city.'],
      ['Venus', 'Ad money burns, sales don’t come', 'Boosted posts eat the budget with nothing to show.', 'Tracked Meta & Google campaigns with the real cost of every lead and sale.'],
      ['Earth', 'Invisible on Google', 'Customers search for what you sell and find competitors.', 'Local SEO and a strong Google Business Profile that put you on page one.'],
      ['Mars', 'Enquiries don’t turn into sales', 'People ask the price and disappear.', 'Instant WhatsApp replies, follow-ups and a clear offer that close more deals.'],
      ['Jupiter', 'Customers buy once, never return', 'Most of the profit is in repeat business.', 'Broadcasts, offers and loyalty campaigns that bring past customers back.'],
      ['Saturn', 'Competitors look more trusted', 'An old look and few reviews lose the deal early.', 'A sharp brand, real reviews and quality content that make you the obvious choice.'],
      ['Uranus', 'No time for marketing', 'Posting, editing and ads keep moving to tomorrow.', 'One team that plans, creates and runs it all for you, every month.'],
      ['Neptune', 'No idea what is working', 'Money goes out with no clear picture of what comes back.', 'A live client dashboard with spend, leads and results in plain numbers.'],
    ];
    const grid = $('#bends');
    const drawBends = new Map();
    const bendEntrance = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        target.toggleAttribute('data-in-view', isIntersecting);
        if (!isIntersecting || target.hasAttribute('data-entered')) continue;
        drawBends.get(target)?.();
        drawBends.delete(target);
        target.setAttribute('data-entered', '');
      }
    }, { threshold: 0.12 });
    BENDS.forEach(([planet, problem, pain, fix], i) => {
      const c = el('article', 'bend-card card overflow-hidden p-5');
      c.dataset.planet = planet.toLowerCase();
      c.style.setProperty('--bend-delay', `${(i % 4) * 55}ms`);
      c.innerHTML = `
        <div class="bend-heading">
          <div><span class="bend-number font-display text-xs font-bold tracking-widest">BEND ${String(i + 1).padStart(2, '0')}</span><span class="block font-display text-sm font-semibold text-white">${planet}</span></div>
          <span class="hero-orbit bend-planet" aria-hidden="true"><span class="hero-orbit-core"></span><span class="hero-orbit-rings"><i></i><i></i><i></i></span></span>
        </div>
        <button type="button" class="bend-motion-trigger" aria-label="Hold bend ${i + 1} straight: ${esc(problem)}" aria-pressed="false"></button>
        <h3 class="font-display text-lg font-bold text-white">${esc(problem)}</h3>
        <p class="mt-1 text-sm text-stone-400">${esc(pain)}</p>
        <p class="mt-2 text-sm text-stone-300"><span class="font-semibold text-saffron-300">How we fix it:</span> ${esc(fix)}</p>`;
      grid.appendChild(c);
      const button = $('.bend-motion-trigger', c);
      let line;
      function drawLine() {
        return line ||= AM.bend(button, {
          mode: 'auto', instant: true, duration: 620, phase: i * 0.8,
          offset: i * 0.045, period: 9 + (i % 3) * 0.6,
          amp: 0.30 + (i % 4) * 0.025, nodes: false, width: 3.2,
        });
      }
      let preview = false;
      let selected = false;
      function showBend() {
        const active = preview || selected;
        c.toggleAttribute('data-straight', active);
        if (active || line) drawLine().set(active ? 1 : null);
      }
      c.addEventListener('pointerenter', (event) => {
        if (event.pointerType !== 'mouse') return;
        preview = true;
        showBend();
      });
      c.addEventListener('pointerleave', () => { preview = false; showBend(); });
      c.addEventListener('click', (event) => {
        if (!button.contains(event.target) && document.getSelection()?.isCollapsed === false) return;
        preview = false;
        selected = !selected;
        button.setAttribute('aria-pressed', String(selected));
        showBend();
      });
      drawBends.set(c, drawLine);
      bendEntrance.observe(c);
    });

    /* ---------- offer bar ---------- */
    try { if (sessionStorage.getItem('am_offer_closed')) $('#offer-bar').remove(); } catch {}
    const oc = $('#offer-close'); if (oc) oc.addEventListener('click', () => { $('#offer-bar').remove(); try { sessionStorage.setItem('am_offer_closed', '1'); } catch {} });

    const appBanner = $('#app-download');
    const appInstall = $('#app-install-button');
    const appDownload = $('#app-download-link');
    const appHelp = $('#app-install-help');
    if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) appBanner.hidden = true;
    window.addEventListener('appinstalled', () => { appBanner.hidden = true; installPrompt = null; });
    appInstall.addEventListener('click', async () => {
      const prompt = installPrompt;
      if (prompt) {
        installPrompt = null;
        try { await prompt.prompt(); return; } catch {}
      }
      appHelp.showModal();
    });

    /* ---------- stats ---------- */
    function renderStats(stats) {
      const box = $('#stats'); box.textContent = '';
      stats.forEach((s) => {
        const d = el('div');
        d.innerHTML = `<div class="font-display text-4xl font-extrabold text-white sm:text-5xl">${esc(s.value)}<span class="grad-text">${esc(s.suffix || '')}</span></div><p class="mt-2 text-sm text-stone-400">${esc(s.label)}</p>`;
        box.appendChild(d);
      });
    }
    const DEFAULT_STATS = [
      { value: '30', suffix: '+', label: 'Services under one roof' }, { value: '1', suffix: ':1', label: 'Direct founder access' },
      { value: '2', suffix: ' hrs', label: 'Typical reply time' }, { value: '24', suffix: '/7', label: 'Client dashboard access' },
    ];
    renderStats(DEFAULT_STATS);

    /* ---------- reviews ---------- */
    function renderReviews(list) {
      const g = $('#reviews-grid'); g.textContent = '';
      $('#reviews-empty').hidden = list.length > 0;
      list.forEach((r) => {
        const f = el('figure', 'card p-6');
        f.innerHTML = `<div class="flex gap-0.5 text-gold-400">${Array.from({ length: 5 }, (_, i) => AM.icon('star', 'ic h-4 w-4' + (i < r.rating ? '' : ' opacity-20'))).join('')}</div>
          <blockquote class="mt-4 text-stone-200">${r.message ? '“' + esc(r.message) + '”' : '—'}</blockquote><figcaption class="mt-4 text-sm font-semibold text-saffron-300">${esc(r.name || 'Client')}</figcaption>`;
        g.appendChild(f);
      });
    }

    /* ---------- editable content from admin ---------- */
    AM.loadSiteContent().then((c) => {
      const offerBar = $('#offer-bar');
      if (c.offer?.enabled && c.offer.text && offerBar) {
        $('#offer-text').textContent = c.offer.text;
        $('#offer-cta').textContent = (c.offer.cta || 'Claim offer') + ' →';
        offerBar.hidden = false;
      }
      if (c.apkUrl) {
        try {
          const apk = new URL(c.apkUrl);
          if (apk.protocol === 'https:' && !apk.username && !apk.password) {
            appDownload.href = apk.href;
            if (apk.origin === location.origin) appDownload.setAttribute('download', '');
            $('#app-download-copy').textContent = 'Get the app for Android.';
            appInstall.hidden = true;
            appDownload.hidden = false;
          }
        } catch {}
      }
      if (c.hero) {
        if (c.hero.eyebrow) $('#hero-eyebrow').textContent = c.hero.eyebrow;
        if (c.hero.title) $('#hero-title').textContent = c.hero.title;
        if (c.hero.highlight) $('#hero-highlight').textContent = c.hero.highlight;
        if (c.hero.subtitle) $('#hero-subtitle').textContent = c.hero.subtitle;
      }
      if (c.contact) {
        const ct = c.contact;
        if (ct.email) { $$('.c-email').forEach((e) => (e.textContent = ct.email)); $('#c-email').href = 'mailto:' + ct.email; }
        if (ct.instagram) { $$('.c-insta').forEach((e) => (e.textContent = '@' + ct.instagram)); $('#c-insta').href = 'https://instagram.com/' + encodeURIComponent(ct.instagram); }
      }
      if (Array.isArray(c.stats) && c.stats.length) renderStats(c.stats.filter((stat) => stat && stat.label));
      renderReviews(c.reviews || []);
    }).catch(() => renderReviews([]));

    /* ---------- lead form ---------- */
    const form = $('#lead-form');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(form).entries());
      const err = $('#lead-err'); err.hidden = true;
      let msg = '';
      if (!d.name || d.name.trim().length < 2) msg = 'Please enter your name.';
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email || '')) msg = 'Please enter a valid email address so we can reply.';
      if (msg) { err.textContent = msg; err.hidden = false; return; }
      const btn = form.querySelector('button.btn-primary'); btn.disabled = true;
      AM.api('/api/public', { action: 'lead', source: 'contact-form', ...d }).then(() => {
        AM.track('generate_lead', { method: 'contact-form', service: d.service || 'unspecified' });
        form.hidden = true; $('#lead-done').hidden = false;
      }).catch((ex) => { err.textContent = ex.message || 'Could not send — please try live chat.'; err.hidden = false; }).finally(() => { btn.disabled = false; });
    });

    /* ---------- rating ---------- */
    let rating = 0;
    const stars = $('#stars');
    function chooseRating(value, focus = false) {
      rating = value;
      $$('button', stars).forEach((button, index) => {
        const selected = index + 1 === value;
        button.setAttribute('aria-checked', String(selected));
        button.tabIndex = selected ? 0 : -1;
        button.toggleAttribute('data-filled', index < value);
        if (selected && focus) button.focus();
      });
    }
    for (let i = 1; i <= 5; i++) {
      const b = el('button', 'rounded-lg p-1 transition hover:scale-110'); b.type = 'button';
      b.setAttribute('role', 'radio'); b.setAttribute('aria-label', `${i} star${i > 1 ? 's' : ''}`);
      b.setAttribute('aria-checked', 'false');
      b.tabIndex = i === 1 ? 0 : -1;
      b.innerHTML = AM.icon('star', 'ic h-8 w-8');
      b.addEventListener('click', () => chooseRating(i));
      b.addEventListener('keydown', (event) => {
        const offsets = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
        if (!(event.key in offsets)) return;
        event.preventDefault();
        chooseRating((i - 1 + offsets[event.key] + 5) % 5 + 1, true);
      });
      stars.appendChild(b);
    }
    $('#fb-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = $('#fb-err'); err.hidden = true;
      if (!rating) { err.textContent = 'Please choose a star rating first.'; err.hidden = false; return; }
      const d = Object.fromEntries(new FormData(e.target).entries());
      const btn = e.target.querySelector('button.btn-primary'); btn.disabled = true;
      try { await AM.api('/api/public', { action: 'feedback', ...d, rating }); }
      catch (ex) { err.textContent = ex.message || 'Could not send right now — please try again.'; err.hidden = false; btn.disabled = false; return; }
      $('#fb-wrap').hidden = true; $('#fb-done').hidden = false;
    });

    /* ---------- Razorpay: load only when asked (keeps the page fast) ---------- */
    $('#rzp-load').addEventListener('click', () => {
      const slot = $('#rzp-slot'); slot.textContent = 'Loading secure payment…';
      const s = document.createElement('script');
      s.src = 'https://checkout.razorpay.com/v1/payment-button.js';
      const buttonId = 'pl_TYrXUbL0b0trLr';
      s.dataset.payment_button_id = buttonId; s.async = true;
      const fallback = el('a', 'btn-ghost btn-sm mt-3', 'Open Razorpay payment page');
      fallback.href = 'https://razorpay.com/payment-button/' + buttonId + '/view';
      const status = el('p', 'text-sm text-stone-400', 'Loading secure checkout…');
      status.setAttribute('role', 'status');
      slot.replaceChildren(status);
      slot.after(fallback);
      s.onload = () => { status.remove(); };
      s.onerror = () => { status.textContent = 'The payment widget could not load.'; };
      slot.appendChild(s);
    });
  });
})();
