/* Printable invoice / receipt. Works for the logged-in client, or for the admin (token in this browser). */
(function () {
  'use strict';
  const ready = (fn) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn());
  ready(async () => {
    const AM = window.AM; const { $, esc, inr } = AM;
    const id = new URLSearchParams(location.search).get('id');
    const fail = (msg) => { $('#state').innerHTML = `<p class="font-semibold">${esc(msg)}</p><p class="mt-2"><a class="underline" href="/login?next=/dashboard">Log in</a></p>`; };
    if (!id) return fail('No invoice selected.');

    let inv = null, payment = null;
    try {
      const d = await AM.api('/api/client', { action: 'overview' });
      inv = d.invoices.find((i) => i.id === id); payment = d.payment;
    } catch (e) {
      let token = ''; try { token = localStorage.getItem('ashtavakra_admin_token') || ''; } catch {}
      if (token) {
        try {
          const call = (body) => fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(body) }).then((r) => r.json());
          const [a, s] = await Promise.all([call({ action: 'invoices.list' }), call({ action: 'settings.get' })]);
          inv = (a.invoices || []).find((i) => i.id === id); payment = s.settings && s.settings.payment;
          const back = $('a[href="/dashboard#billing"]'); if (back) { back.href = '/admin'; back.textContent = '← Back to admin'; }
        } catch {}
      }
    }
    if (!inv) return fail('Invoice not found or you are not logged in.');

    const S = inv.seller || {};
    const paid = inv.status === 'paid';
    document.title = `${paid ? 'Receipt' : 'Invoice'} ${inv.number} | Ashtavakra Media`;
    $('#state').remove();
    const sheet = $('#sheet'); sheet.hidden = false;
    sheet.innerHTML = `
      <div class="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full" style="background:radial-gradient(circle,rgba(200,131,74,.18),transparent 70%)"></div>
      ${paid ? '<div class="pointer-events-none absolute right-10 top-36 rotate-[-14deg] rounded-xl border-4 border-emerald-600 px-5 py-1 font-display text-3xl font-extrabold tracking-widest text-emerald-600 opacity-80">PAID</div>' : ''}
      ${inv.status === 'cancelled' ? '<div class="pointer-events-none absolute right-10 top-36 rotate-[-14deg] rounded-xl border-4 border-rose-600 px-5 py-1 font-display text-3xl font-extrabold tracking-widest text-rose-600 opacity-80">CANCELLED</div>' : ''}
      <header class="relative flex flex-wrap items-start justify-between gap-6">
        <div class="flex items-center gap-3"><img src="/assets/img/icon-192.png" alt="" class="h-14 w-14 rounded-xl"><div><p class="font-display text-xl font-bold text-stone-900">${esc(S.name || 'Ashtavakra Media')}</p><p class="text-xs text-stone-500">${esc(S.website || 'ashtavakramedia.agency')}</p></div></div>
        <div class="text-right"><p class="font-display text-3xl font-extrabold text-stone-900">${paid ? 'RECEIPT' : 'INVOICE'}</p><p class="mt-1 text-sm text-stone-500"># ${esc(inv.number)}</p></div>
      </header>
      <div class="mt-3 h-1 w-full rounded-full" style="background:linear-gradient(90deg,#a8622f,#e3b778,#f4dfbd)"></div>
      <section class="mt-8 grid gap-6 text-sm sm:grid-cols-3">
        <div><p class="text-xs font-semibold uppercase tracking-wider text-stone-400">From</p><p class="mt-1 font-semibold text-stone-900">${esc(S.name || 'Ashtavakra Media')}</p><p class="whitespace-pre-line text-stone-600">${esc(S.address || '')}</p><p class="text-stone-600">${esc(S.email || '')}</p><p class="text-stone-600">${esc(S.phone || '')}</p>${S.gstin ? `<p class="text-stone-600">GSTIN: ${esc(S.gstin)}</p>` : ''}</div>
        <div><p class="text-xs font-semibold uppercase tracking-wider text-stone-400">Bill to</p><p class="mt-1 font-semibold text-stone-900">${esc(inv.clientName)}</p>${inv.clientBusiness ? `<p class="text-stone-600">${esc(inv.clientBusiness)}</p>` : ''}<p class="text-stone-600">${esc(inv.clientAddress || '')}</p><p class="text-stone-600">${esc(inv.clientEmail || '')}</p><p class="text-stone-600">${esc(inv.clientPhone || '')}</p></div>
        <div class="sm:text-right"><p class="text-xs font-semibold uppercase tracking-wider text-stone-400">Details</p>
          <p class="mt-1 text-stone-600">Issued: <b class="text-stone-900">${AM.date(inv.issueDate)}</b></p>${inv.dueDate ? `<p class="text-stone-600">Due: <b class="text-stone-900">${AM.date(inv.dueDate)}</b></p>` : ''}
          ${paid ? `<p class="text-stone-600">Paid: <b class="text-stone-900">${AM.date(inv.paidAt)}</b></p><p class="text-stone-600">Via: ${esc(inv.paidVia || '')}${inv.paidRef ? ' · ' + esc(inv.paidRef) : ''}</p>` : ''}</div>
      </section>
      ${inv.title ? `<p class="mt-8 font-semibold text-stone-900">${esc(inv.title)}</p>` : ''}
      <table class="mt-3 w-full text-left text-sm"><thead><tr class="border-b-2 border-stone-200 text-xs uppercase tracking-wider text-stone-400"><th class="py-2 font-semibold">Description</th><th class="py-2 text-right font-semibold">Qty</th><th class="py-2 text-right font-semibold">Rate</th><th class="py-2 text-right font-semibold">Amount</th></tr></thead>
        <tbody>${inv.items.map((it) => `<tr class="border-b border-stone-100"><td class="whitespace-pre-line py-3 pr-4 text-stone-800">${esc(it.desc)}</td><td class="py-3 text-right text-stone-600">${it.qty}</td><td class="py-3 text-right text-stone-600">${inr(it.rate)}</td><td class="py-3 text-right font-medium text-stone-900">${inr(it.qty * it.rate)}</td></tr>`).join('')}</tbody></table>
      <div class="mt-6 flex justify-end"><dl class="w-full max-w-xs space-y-1.5 text-sm">
        <div class="flex justify-between"><dt class="text-stone-500">Subtotal</dt><dd class="text-stone-900">${inr(inv.subtotal)}</dd></div>
        ${inv.discount ? `<div class="flex justify-between"><dt class="text-stone-500">Discount</dt><dd class="text-stone-900">− ${inr(inv.discount)}</dd></div>` : ''}
        ${inv.taxRate ? `<div class="flex justify-between"><dt class="text-stone-500">${esc(inv.taxLabel || 'Tax')} (${inv.taxRate}%)</dt><dd class="text-stone-900">${inr(inv.tax)}</dd></div>` : ''}
        <div class="flex justify-between border-t-2 border-stone-900 pt-2 text-base"><dt class="font-bold text-stone-900">Total (INR)</dt><dd class="font-display font-extrabold text-stone-900">${inr(inv.total)}</dd></div></dl></div>
      ${!paid && inv.status !== 'cancelled' && payment && (payment.upi || payment.accountNo) ? `<section class="mt-10 rounded-xl bg-stone-50 p-5 text-sm"><p class="font-semibold text-stone-900">How to pay</p><div class="mt-2 grid gap-4 sm:grid-cols-2">
        ${payment.upi ? `<div><p class="text-stone-500">UPI</p><p class="font-medium text-stone-900">${esc(payment.upi)}</p></div>` : ''}
        ${payment.accountNo ? `<div><p class="text-stone-500">Bank transfer</p><p class="text-stone-900">${esc(payment.accountName || payment.payee || '')}<br>A/C ${esc(payment.accountNo)} · IFSC ${esc(payment.ifsc)}<br>${esc(payment.bankName || '')}</p></div>` : ''}</div>
        <p class="mt-3 text-xs text-stone-500">Please mention <b>${esc(inv.number)}</b> as the payment reference.</p></section>` : ''}
      ${inv.notes ? `<section class="mt-8 text-sm"><p class="font-semibold text-stone-900">Notes</p><p class="mt-1 whitespace-pre-line text-stone-600">${esc(inv.notes)}</p></section>` : ''}
      ${inv.terms ? `<section class="mt-6 text-xs text-stone-500"><p class="font-semibold text-stone-700">Terms</p><p class="mt-1 whitespace-pre-line">${esc(inv.terms)}</p></section>` : ''}
      <footer class="mt-12 border-t border-stone-200 pt-4 text-center text-xs text-stone-400">Thank you for working with ${esc(S.name || 'Ashtavakra Media')} · This is a computer-generated document.</footer>`;
    $('#print').addEventListener('click', () => window.print());
  });
})();
