/* Homepage behaviour: the interactive "eight bends", editable content, reviews, forms. */
(function () {
  'use strict';
  const ready = (fn) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn());
  ready(() => {
    const AM = window.AM; const { $, $$, el, esc } = AM;

    const marquee = $('.marquee-wrap');
    const marqueeToggle = $('#marquee-toggle');
    const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
    function updateMarquee() {
      const paused = marquee.hasAttribute('data-paused');
      marqueeToggle.hidden = motionPreference.matches;
      marqueeToggle.setAttribute('aria-label', paused ? 'Resume services ticker' : 'Pause services ticker');
    }
    marquee.classList.add('marquee-ready');
    updateMarquee();
    if (motionPreference.addEventListener) motionPreference.addEventListener('change', updateMarquee);
    else motionPreference.addListener(updateMarquee);
    marqueeToggle.addEventListener('click', () => {
      marquee.toggleAttribute('data-paused');
      updateMarquee();
    });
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
      ['Not enough customers', 'Footfall and enquiries are low or unpredictable.', 'Targeted ads and landing pages that bring steady, ready-to-buy customers from your city.', 'target'],
      ['Ad money burns, sales don’t come', 'Boosted posts eat the budget with nothing to show.', 'Tracked Meta & Google campaigns with the real cost of every lead and sale.', 'wallet'],
      ['Invisible on Google', 'Customers search for what you sell and find competitors.', 'Local SEO and a strong Google Business Profile that put you on page one.', 'search'],
      ['Enquiries don’t turn into sales', 'People ask the price and disappear.', 'Instant WhatsApp replies, follow-ups and a clear offer that close more deals.', 'message'],
      ['Customers buy once, never return', 'Most of the profit is in repeat business.', 'Broadcasts, offers and loyalty campaigns that bring past customers back.', 'refresh'],
      ['Competitors look more trusted', 'An old look and few reviews lose the deal early.', 'A sharp brand, real reviews and quality content that make you the obvious choice.', 'star'],
      ['No time for marketing', 'Posting, editing and ads keep moving to tomorrow.', 'One team that plans, creates and runs it all for you, every month.', 'clock'],
      ['No idea what is working', 'Money goes out with no clear picture of what comes back.', 'A live client dashboard with spend, leads and results in plain numbers.', 'chart'],
    ];
    const grid = $('#bends');
    const bendEntrance = new IntersectionObserver((entries, observer) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        target.setAttribute('data-entered', '');
        observer.unobserve(target);
      }
    }, { threshold: 0.22 });
    BENDS.forEach(([problem, pain, fix, icon], i) => {
      const c = el('article', 'bend-card card card-hover group relative overflow-hidden p-5');
      c.style.setProperty('--bend-delay', `${(i % 4) * 65}ms`);
      c.innerHTML = `
        <div class="flex items-center justify-between"><span class="font-display text-xs font-bold tracking-widest text-saffron-400">BEND ${String(i + 1).padStart(2, '0')}</span>${AM.icon(icon, 'ic h-5 w-5 text-stone-500 transition group-hover:text-saffron-300')}</div>
        <button type="button" class="bend-motion-trigger" aria-label="Straighten bend ${i + 1}: ${esc(problem)}" aria-pressed="false"></button>
        <h3 class="font-display text-lg font-bold text-white">${esc(problem)}</h3>
        <p class="mt-1 text-sm text-stone-400">${esc(pain)}</p>
        <p class="mt-2 text-sm text-stone-300"><span class="font-semibold text-saffron-300">How we fix it:</span> ${esc(fix)}</p>`;
      grid.appendChild(c);
      const button = $('.bend-motion-trigger', c);
      const line = AM.bend(button, {
        mode: 'manual', instant: true, duration: 600, phase: i * 0.8,
        amp: 0.28 + (i % 4) * 0.025, nodes: false, width: 3,
      });
      let preview = false;
      let selected = false;
      function showBend() {
        const active = preview || selected;
        c.toggleAttribute('data-straight', active);
        line.set(active ? 1 : 0);
      }
      c.addEventListener('pointerenter', (event) => {
        if (event.pointerType !== 'mouse') return;
        preview = true;
        showBend();
      });
      c.addEventListener('pointerleave', () => { preview = false; showBend(); });
      button.addEventListener('click', () => {
        preview = false;
        selected = !selected;
        button.setAttribute('aria-pressed', String(selected));
        showBend();
      });
      bendEntrance.observe(c);
    });

    /* ---------- offer bar ---------- */
    try { if (sessionStorage.getItem('am_offer_closed')) $('#offer-bar').remove(); } catch {}
    const oc = $('#offer-close'); if (oc) oc.addEventListener('click', () => { $('#offer-bar').remove(); try { sessionStorage.setItem('am_offer_closed', '1'); } catch {} });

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
