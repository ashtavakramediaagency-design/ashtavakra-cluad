/* Quotation page: our fees (+GST), advertising budget, scope, timeline, payment terms — with Accept / Decline.
   Opens for the logged-in client, for a prospect with the private link (?t=…), or for the admin. */
(function () {
  'use strict';
  const ready = (fn) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn());
  ready(async () => {
    const AM = window.AM; const { $, esc } = AM;
    const money = (n) => '₹' + (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const qs = new URLSearchParams(location.search); const id = qs.get('id'), tok = qs.get('t');
    const fail = (msg) => { $('#state').innerHTML = `<p class="font-semibold">${esc(msg)}</p><p class="mt-2"><a class="underline" href="/login?next=/dashboard%23quotes">Log in</a></p>`; };
    if (!id) return fail('No quotation selected.');

    let q = null, mode = '';
    if (tok) {
      try { const r = await fetch(`/api/public?action=quote&id=${encodeURIComponent(id)}&t=${encodeURIComponent(tok)}`); const d = await r.json(); if (r.ok) { q = d.quote; mode = 'prospect'; } } catch {}
    }
    if (!q) { try { q = (await AM.api('/api/client', { action: 'quote.view', id })).quote; mode = 'client'; } catch {} }
    if (!q) {
      let token = ''; try { token = localStorage.getItem('ashtavakra_admin_token') || ''; } catch {}
      if (token) { try { const r = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ action: 'quotes.list' }) }).then((x) => x.json()); q = (r.quotes || []).find((x) => x.id === id); mode = 'admin'; } catch {} }
    }
    if (!q) return fail('Quotation not found, the link has changed, or you are not logged in.');
    const back = $('#back'); if (mode === 'admin') { back.href = '/admin#quotes'; back.textContent = '← Back to admin'; } else if (mode === 'prospect') { back.href = '/'; back.textContent = '← Ashtavakra Media'; }

    const S = q.seller || {};
    const canRespond = mode !== 'admin' && ['sent', 'viewed'].includes(q.status);
    document.title = `Quotation ${q.number} | ${S.name || 'Ashtavakra Media'}`;
    $('#state').remove();
    const sheet = $('#sheet'); sheet.hidden = false;
    const adsBilled = q.adsMode === 'via-us';
    const stamp = { accepted: '<div class="inv-stamp ok">ACCEPTED</div>', declined: '<div class="inv-stamp no">DECLINED</div>', expired: '<div class="inv-stamp no">EXPIRED</div>' }[q.status] || '';
    sheet.innerHTML = `
      <div class="inv-band">
        <div class="inv-brand"><img src="/assets/img/icon-192.png" alt="" width="54" height="54"><div><p class="inv-name">${esc((S.name || 'Ashtavakra Media').toUpperCase())}</p><p class="inv-tag">Crooked roads. Straight results.</p></div></div>
        <div class="inv-doc"><p class="inv-title">QUOTATION</p><p class="inv-no"># ${esc(q.number)}</p></div>
      </div>
      <div class="inv-rule"></div>
      <section class="inv-parties">
        <div><p class="inv-k">From</p><p class="inv-v"><b>${esc(S.name || 'Ashtavakra Media')}</b></p><p class="inv-small whitespace-pre-line">${esc(S.address || '')}</p>${S.gstin ? `<p class="inv-small"><b>GSTIN:</b> ${esc(S.gstin)}</p>` : ''}<p class="inv-small">${esc(S.email || '')}</p></div>
        <div><p class="inv-k">Prepared for</p><p class="inv-v"><b>${esc(q.clientName)}</b></p>${q.clientBusiness ? `<p class="inv-small">${esc(q.clientBusiness)}</p>` : ''}${q.clientAddress ? `<p class="inv-small">${esc(q.clientAddress)}</p>` : ''}<p class="inv-small">${esc(q.clientEmail || '')}</p></div>
        <div class="inv-meta"><p><span>Date</span><b>${AM.date(q.sentAt || q.createdAt)}</b></p><p><span>Valid until</span><b>${AM.date(q.validUntil)}</b></p><p><span>Status</span><b>${esc(q.status.replace(/^./, (c) => c.toUpperCase()))}</b></p></div>
      </section>
      <p class="inv-subject">Subject: <b>${esc(q.title)}</b></p>
      ${q.intro ? `<p class="q-intro whitespace-pre-line">${esc(q.intro)}</p>` : ''}

      <h3 class="q-h">1 · Our fees</h3>
      <table class="inv-table"><thead><tr><th>#</th><th>Service</th><th>SAC</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead>
        <tbody>${q.fees.map((f, i) => `<tr><td>${i + 1}</td><td class="whitespace-pre-line">${esc(f.desc)}</td><td>${esc(f.sac || '')}</td><td class="r">${f.qty}${f.unit ? ' ' + esc(f.unit) : ''}</td><td class="r">${money(f.rate)}</td><td class="r"><b>${money(f.qty * f.rate)}</b></td></tr>`).join('')}</tbody></table>
      <section class="inv-bottom"><div></div><dl class="inv-totals">
        <div><dt>Subtotal</dt><dd>${money(q.feeSubtotal)}</dd></div>${q.discount ? `<div><dt>Discount</dt><dd>− ${money(q.discount)}</dd></div>` : ''}
        ${q.tax ? `<div><dt>GST @ ${q.taxRate}%</dt><dd>${money(q.tax)}</dd></div>` : ''}
        <div class="sub"><dt>Our fee (incl. GST)</dt><dd>${money(q.feeTotal)}</dd></div></dl></section>

      ${q.ads.length ? `<h3 class="q-h">2 · Advertising budget</h3>
      <table class="inv-table"><thead><tr><th>Platform</th><th>Goal</th><th class="r">Per month</th><th class="r">Months</th><th class="r">Budget</th></tr></thead>
        <tbody>${q.ads.map((a) => `<tr><td><b>${esc(a.platform)}</b></td><td>${esc(a.goal || '—')}</td><td class="r">${money(a.monthly)}</td><td class="r">${a.months}</td><td class="r"><b>${money(a.monthly * a.months)}</b></td></tr>`).join('')}</tbody></table>
      <p class="q-note">${adsBilled ? 'The ad budget is billed by us and spent on your campaigns; every rupee is reported live in your client dashboard.' : 'The ad budget is paid by you directly to the platforms (Meta / Google) from your own ad account — it is not part of our fee. You can see the spend live in your client dashboard.'}</p>` : ''}

      <div class="q-total"><div><p>${q.ads.length ? 'Total investment' : 'Total'}</p><small>${q.ads.length ? `Our fee ${money(q.feeTotal)} + ad budget ${money(q.adTotal)}` : 'Including GST'}</small></div><b>${money(q.feeTotal + (q.adTotal || 0))}</b></div>

      ${q.scope.length ? `<h3 class="q-h">${q.ads.length ? 3 : 2} · What you get</h3><ul class="q-scope">${q.scope.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
      <section class="q-grid">
        ${q.timeline ? `<div><p class="inv-k">Timeline</p><p class="whitespace-pre-line">${esc(q.timeline)}</p></div>` : ''}
        ${q.paymentTerms ? `<div><p class="inv-k">Payment terms</p><p class="whitespace-pre-line">${esc(q.paymentTerms)}</p></div>` : ''}
      </section>
      ${q.notes ? `<section class="q-grid"><div><p class="inv-k">Notes</p><p class="whitespace-pre-line">${esc(q.notes)}</p></div></section>` : ''}
      <section class="inv-foot">
        <div>${stamp}${q.terms ? `<p class="inv-k">Terms</p><p class="whitespace-pre-line inv-small">${esc(q.terms)}</p>` : ''}<p class="inv-small mt">Quotation valid until ${AM.date(q.validUntil)}. Prices in Indian Rupees.</p>
          ${q.response ? `<p class="inv-small mt"><b>${esc(q.status === 'accepted' ? 'Accepted' : 'Declined')}</b> by ${esc(q.response.by || q.clientName)} on ${AM.date(q.response.at)}${q.response.comment ? ` — “${esc(q.response.comment)}”` : ''}</p>` : ''}</div>
        <div class="inv-sign"><p class="inv-small">For <b>${esc(S.name || 'Ashtavakra Media')}</b></p><div class="inv-sigline"></div><p class="inv-small">Authorised signatory</p></div>
      </section>
      ${canRespond ? `<section class="q-respond no-print"><p class="font-semibold text-stone-900">Ready to start?</p><textarea id="q-comment" class="q-ta" rows="2" maxlength="1000" placeholder="Message for us (optional)"></textarea><div class="q-btns"><button id="q-accept" class="btn-primary">✓ Accept quotation</button><button id="q-decline" class="q-decline">Decline</button></div><p class="inv-small" id="q-msg"></p></section>` : ''}
      <footer class="inv-end">This quotation is computer-generated · ${esc(String(S.website || 'ashtavakramedia.agency').replace(/^https?:\/\//, ''))}</footer>`;

    const respond = async (decision) => {
      if (decision === 'decline' && !confirm('Decline this quotation?')) return;
      const comment = $('#q-comment').value; const msg = $('#q-msg');
      $$('.q-btns button').forEach((b) => (b.disabled = true));
      try {
        if (mode === 'prospect') { const r = await fetch('/api/public', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'quote.respond', id, t: tok, decision, comment }) }); const d = await r.json(); if (!r.ok) throw new Error(d.error); }
        else await AM.api('/api/client', { action: 'quote.respond', id, decision, comment });
        msg.textContent = decision === 'accept' ? 'Thank you! We have been notified and will send the payment request shortly. 🙏' : 'Thank you for letting us know. We have been notified.';
        setTimeout(() => location.reload(), 1600);
      } catch (e) { msg.textContent = e.message || 'Something went wrong'; $$('.q-btns button').forEach((b) => (b.disabled = false)); }
    };
    const $$ = (s) => Array.from(document.querySelectorAll(s));
    if (canRespond) { $('#q-accept').addEventListener('click', () => respond('accept')); $('#q-decline').addEventListener('click', () => respond('decline')); }
    $('#print').addEventListener('click', () => window.print());
  });
})();
