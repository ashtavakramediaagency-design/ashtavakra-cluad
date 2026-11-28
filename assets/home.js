/* Homepage behaviour: the interactive "eight bends", editable content, reviews, forms. */
(function () {
  'use strict';
  const ready = (fn) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn());
  ready(() => {
    const AM = window.AM; const { $, $$, el, esc } = AM;

    /* ---------- the eight bends we straighten ---------- */
    const BENDS = [
      ['No clear brand', 'Logo, colours and voice that make you memorable', 'palette'],
      ['Nobody sees you', 'Consistent social content and reels that reach the right people', 'sparkle'],
      ['Ad money wasted', 'Targeted Meta & Google ads tracked down to cost per lead', 'target'],
      ['Slow, old website', 'Fast, mobile-first site built to convert visitors', 'zap'],
      ['Invisible on Google', 'SEO and Google Business Profile that bring local customers', 'search'],
      ['Leads go cold', 'WhatsApp automation and follow-ups that close the loop', 'whatsapp'],
      ['No idea what works', 'GA4 tracking and a live dashboard with real numbers', 'chart'],
      ['No trust online', 'Reviews, reputation and content that build credibility', 'shield'],
    ];
    const grid = $('#bends');
    BENDS.forEach(([problem, fix, icon], i) => {
      const c = el('article', 'card card-hover reveal group relative overflow-hidden p-5');
      c.style.setProperty('--d', `${(i % 4) * 0.06}s`);
      c.tabIndex = 0;
      c.innerHTML = `
        <div class="flex items-center justify-between"><span class="font-display text-xs font-bold tracking-widest text-saffron-400">BEND ${String(i + 1).padStart(2, '0')}</span>${AM.icon(icon, 'ic h-5 w-5 text-stone-500 transition group-hover:text-saffron-300')}</div>
        <div class="relative my-3 h-16" data-mini></div>
        <h3 class="font-display text-lg font-bold text-white">${esc(problem)}</h3>
        <p class="mt-1 text-sm text-stone-400"><span class="font-semibold text-saffron-300">Straightened:</span> ${esc(fix)}</p>`;
      grid.appendChild(c);
      const b = AM.bend($('[data-mini]', c), { mode: 'hover', hoverHost: c, amp: 0.4, nodes: false, width: 3, rise: true });
      c.addEventListener('focus', () => b.set(1)); c.addEventListener('blur', () => b.set(0));
      c.addEventListener('touchstart', () => b.set(b.value > 0.5 ? 0 : 1), { passive: true });
    });
    AM.reveal(grid);

    /* ---------- offer bar ---------- */
    try { if (sessionStorage.getItem('am_offer_closed')) $('#offer-bar').remove(); } catch {}
    const oc = $('#offer-close'); if (oc) oc.addEventListener('click', () => { $('#offer-bar').remove(); try { sessionStorage.setItem('am_offer_closed', '1'); } catch {} });

    /* ---------- stats & counters ---------- */
    function renderStats(stats) {
      const box = $('#stats'); box.textContent = '';
      stats.forEach((s) => {
        const d = el('div');
        const dec = String(s.value).includes('.') ? String(s.value).split('.')[1].length : 0;
        d.innerHTML = `<div class="font-display text-4xl font-extrabold text-white sm:text-5xl"><span class="counter" data-to="${esc(s.value)}" data-dec="${dec}">0</span><span class="grad-text">${esc(s.suffix || '')}</span></div><p class="mt-2 text-sm text-stone-400">${esc(s.label)}</p>`;
        box.appendChild(d);
      });
      const io = new IntersectionObserver((en) => {
        if (!en[0].isIntersecting) return; io.disconnect();
        $$('.counter', box).forEach((c) => {
          const to = parseFloat(c.dataset.to) || 0, dec = +c.dataset.dec; const t0 = performance.now();
          if (AM.reduced) { c.textContent = to.toFixed(dec); return; }
          (function step(now) { const p = Math.min(1, (now - t0) / 1400); c.textContent = (to * (1 - Math.pow(1 - p, 3))).toFixed(dec); if (p < 1) requestAnimationFrame(step); })(t0);
        });
      }, { threshold: 0.3 });
      io.observe(box);
    }
    const DEFAULT_STATS = [
      { value: '30', suffix: '+', label: 'Services under one roof' }, { value: '20', suffix: '%', label: 'Off your first project' },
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
    AM.api('/api/public?action=content').then((c) => {
      if (c.offer && !c.offer.enabled && $('#offer-bar')) $('#offer-bar').remove();
      else if (c.offer && $('#offer-bar')) { $('#offer-text').textContent = c.offer.text; $('#offer-cta').textContent = (c.offer.cta || 'Claim offer') + ' →'; }
      if (c.hero) {
        if (c.hero.eyebrow) $('#hero-eyebrow').textContent = c.hero.eyebrow;
        if (c.hero.title) $('#hero-title').textContent = c.hero.title;
        if (c.hero.highlight) $('#hero-highlight').textContent = c.hero.highlight;
        if (c.hero.subtitle) $('#hero-subtitle').textContent = c.hero.subtitle;
      }
      if (c.contact) {
        const ct = c.contact;
        if (ct.whatsapp) { AM.CONTACT.whatsapp = ct.whatsapp; AM.refreshWa(); }
        if (ct.phone) { $$('.c-phone').forEach((e) => (e.textContent = ct.phone)); $('#c-phone').href = 'tel:' + ct.phone.replace(/[^\d+]/g, ''); }
        if (ct.email) { $$('.c-email').forEach((e) => (e.textContent = ct.email)); $('#c-email').href = 'mailto:' + ct.email; }
        if (ct.instagram) { $$('.c-insta').forEach((e) => (e.textContent = '@' + ct.instagram)); $('#c-insta').href = 'https://instagram.com/' + encodeURIComponent(ct.instagram); }
      }
      if (Array.isArray(c.stats) && c.stats.length) renderStats(c.stats);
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
      else if ((d.phone || '').replace(/\D/g, '').length < 10) msg = 'Please enter a valid phone / WhatsApp number.';
      else if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) msg = 'Please enter a valid email address.';
      if (msg) { err.textContent = msg; err.hidden = false; return; }
      fetch('/api/public', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'lead', source: 'contact-form', ...d }), keepalive: true }).catch(() => {});
      const lines = ['Hi Ashtavakra Media! I would like to start a project.', '', `Name: ${d.name}`, `Phone: ${d.phone}`];
      if (d.email) lines.push(`Email: ${d.email}`); if (d.business) lines.push(`Business: ${d.business}`);
      if (d.service) lines.push(`Service: ${d.service}`); if (d.budget) lines.push(`Monthly budget: ${d.budget}`); if (d.message) lines.push(`Details: ${d.message}`);
      const link = AM.wa(lines.join('\n'));
      $('#lead-retry').href = link;
      window.open(link, '_blank', 'noopener');
      AM.track('generate_lead', { method: 'contact-form', service: d.service || 'unspecified' });
      form.hidden = true; $('#lead-done').hidden = false;
    });

    /* ---------- rating ---------- */
    let rating = 0;
    const stars = $('#stars');
    for (let i = 1; i <= 5; i++) {
      const b = el('button', 'text-stone-700 transition hover:scale-110'); b.type = 'button';
      b.setAttribute('role', 'radio'); b.setAttribute('aria-label', `${i} star${i > 1 ? 's' : ''}`);
      b.innerHTML = AM.icon('star', 'ic h-8 w-8');
      b.addEventListener('click', () => { rating = i; $$('button', stars).forEach((x, j) => { x.classList.toggle('text-gold-400', j < i); x.classList.toggle('text-stone-700', j >= i); x.setAttribute('aria-checked', String(j + 1 === i)); }); });
      stars.appendChild(b);
    }
    $('#fb-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = $('#fb-err'); err.hidden = true;
      if (!rating) { err.textContent = 'Please choose a star rating first.'; err.hidden = false; return; }
      const d = Object.fromEntries(new FormData(e.target).entries());
      const btn = e.target.querySelector('button.btn-primary'); btn.disabled = true;
      try { await AM.api('/api/public', { action: 'feedback', ...d, rating }); }
      catch { window.open(AM.wa(`Feedback: ${'★'.repeat(rating)} (${rating}/5)\n${d.name || ''}\n${d.message || ''}`), '_blank', 'noopener'); }
      $('#fb-wrap').hidden = true; $('#fb-done').hidden = false;
    });

    /* ---------- Razorpay: load only when asked (keeps the page fast) ---------- */
    $('#rzp-load').addEventListener('click', () => {
      const slot = $('#rzp-slot'); slot.textContent = 'Loading secure payment…';
      const s = document.createElement('script');
      s.src = 'https://checkout.razorpay.com/v1/payment-button.js';
      s.dataset.payment_button_id = 'pl_TYrXUbL0b0trLr'; s.async = true;
      s.onload = () => { if (slot.firstChild && slot.firstChild.nodeType === 3) slot.firstChild.remove(); };
      s.onerror = () => { slot.textContent = 'Could not load Razorpay. Please pay via the UPI details in your client dashboard.'; };
      slot.appendChild(s);
    });
  });
})();
