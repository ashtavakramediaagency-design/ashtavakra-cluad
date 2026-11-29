/* Printable payment request / GST tax invoice. Works for the logged-in client, or for the admin (token in this browser).
   Before payment it is a "Payment request"; once the admin approves the payment it becomes a numbered "Tax invoice". */
(function () {
  'use strict';
  const ready = (fn) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn());
  const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = (n) => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : ''));
  const three = (n) => (n >= 100 ? ONES[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' : '') : '') + (n % 100 ? two(n % 100) : '');
  function inWords(amount) {
    const v = Math.round((Number(amount) || 0) * 100); let r = Math.floor(v / 100); const p = v % 100; const parts = [];
    const cr = Math.floor(r / 1e7); r %= 1e7; const lk = Math.floor(r / 1e5); r %= 1e5; const th = Math.floor(r / 1000); r %= 1000;
    if (cr) parts.push(three(cr) + ' Crore'); if (lk) parts.push(two(lk) + ' Lakh'); if (th) parts.push(two(th) + ' Thousand'); if (r) parts.push(three(r));
    return 'Rupees ' + (parts.join(' ') || 'Zero') + (p ? ' and ' + two(p) + ' Paise' : '') + ' Only';
  }
  ready(async () => {
    const AM = window.AM; const { $, esc } = AM;
    const money = (n) => '₹' + (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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
          const back = $('a[href="/dashboard#billing"]'); if (back) { back.href = '/admin#billing'; back.textContent = '← Back to admin'; }
        } catch {}
      }
    }
    if (!inv) return fail('Invoice not found or you are not logged in.');

    const S = inv.seller || {};
    const paid = inv.status === 'paid', cancelled = inv.status === 'cancelled';
    const docTitle = paid ? 'TAX INVOICE' : 'PAYMENT REQUEST';
    const docNo = paid && inv.taxNo ? inv.taxNo : inv.number;
    const gst = inv.gst || {};
    const half = (inv.taxRate || 0) / 2;
    document.title = `${paid ? 'Tax invoice' : 'Payment request'} ${docNo} | ${S.name || 'Ashtavakra Media'}`;
    $('#state').remove();
    const sheet = $('#sheet'); sheet.hidden = false;
    const showPay = !paid && !cancelled && payment && (payment.upi || payment.accountNo);
    const upiUrl = payment && payment.upi ? `upi://pay?pa=${encodeURIComponent(payment.upi)}&pn=${encodeURIComponent(payment.payee || S.name || 'Ashtavakra Media')}&am=${(inv.total || 0).toFixed(2)}&cu=INR&tn=${encodeURIComponent(inv.number)}` : '';
    sheet.innerHTML = `
      <div class="inv-band">
        <div class="inv-brand"><img src="/assets/img/icon-192.png" alt="" width="54" height="54"><div><p class="inv-name">${esc((S.name || 'Ashtavakra Media').toUpperCase())}</p><p class="inv-tag">Crooked roads. Straight results.</p></div></div>
        <div class="inv-doc"><p class="inv-title">${docTitle}</p><p class="inv-no"># ${esc(docNo)}</p>${paid && inv.taxNo && inv.taxNo !== inv.number ? `<p class="inv-sub">Against request ${esc(inv.number)}</p>` : ''}</div>
      </div>
      <div class="inv-rule"></div>
      <section class="inv-parties">
        <div><p class="inv-k">From</p><p class="inv-v"><b>${esc(S.name || 'Ashtavakra Media')}</b></p><p class="inv-small whitespace-pre-line">${esc(S.address || '')}</p>${S.state ? `<p class="inv-small">State: ${esc(S.state)}</p>` : ''}${S.gstin ? `<p class="inv-small"><b>GSTIN:</b> ${esc(S.gstin)}</p>` : ''}<p class="inv-small">${esc(S.email || '')}${S.website ? ' · ' + esc(String(S.website).replace(/^https?:\/\//, '')) : ''}</p></div>
        <div><p class="inv-k">Bill to</p><p class="inv-v"><b>${esc(inv.clientName)}</b></p>${inv.clientBusiness ? `<p class="inv-small">${esc(inv.clientBusiness)}</p>` : ''}<p class="inv-small">${esc(inv.clientAddress || '')}</p>${inv.clientGstin ? `<p class="inv-small"><b>GSTIN:</b> ${esc(inv.clientGstin)}</p>` : ''}<p class="inv-small">${esc(inv.clientEmail || '')}</p></div>
        <div class="inv-meta">
          <p><span>${paid ? 'Invoice date' : 'Request date'}</span><b>${AM.date(paid && inv.taxDate ? inv.taxDate : inv.issueDate)}</b></p>
          ${!paid && inv.dueDate ? `<p><span>Due date</span><b>${AM.date(inv.dueDate)}</b></p>` : ''}
          ${inv.placeOfSupply ? `<p><span>Place of supply</span><b>${esc(inv.placeOfSupply)}</b></p>` : ''}
          ${paid ? `<p><span>Paid on</span><b>${AM.date(inv.paidAt)}</b></p><p><span>Mode</span><b>${esc(inv.paidVia || '')}</b></p>${inv.paidRef ? `<p><span>Reference</span><b>${esc(inv.paidRef)}</b></p>` : ''}` : ''}
        </div>
      </section>
      ${inv.title ? `<p class="inv-subject">Subject: <b>${esc(inv.title)}</b></p>` : ''}
      <table class="inv-table"><thead><tr><th>#</th><th>Service / description</th><th>SAC</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead>
        <tbody>${inv.items.map((it, i) => `<tr><td>${i + 1}</td><td class="whitespace-pre-line">${esc(it.desc)}</td><td>${esc(it.sac || '')}</td><td class="r">${it.qty}</td><td class="r">${money(it.rate)}</td><td class="r"><b>${money(it.qty * it.rate)}</b></td></tr>`).join('')}</tbody></table>
      <section class="inv-bottom">
        <div class="inv-words">${paid ? '<div class="inv-stamp ok">PAID</div>' : ''}${cancelled ? '<div class="inv-stamp no">CANCELLED</div>' : ''}${inv.status === 'verifying' ? '<div class="inv-stamp wait">VERIFYING PAYMENT</div>' : ''}<p class="inv-k">Amount in words</p><p><b>${esc(inWords(inv.total))}</b></p>
          ${inv.notes ? `<p class="inv-k mt">Notes</p><p class="whitespace-pre-line inv-small">${esc(inv.notes)}</p>` : ''}</div>
        <dl class="inv-totals">
          <div><dt>Taxable value</dt><dd>${money((inv.subtotal || 0) - (inv.discount || 0))}</dd></div>
          ${inv.discount ? `<div><dt>Discount</dt><dd>− ${money(inv.discount)}</dd></div>` : ''}
          ${gst.cgst ? `<div><dt>CGST @ ${half}%</dt><dd>${money(gst.cgst)}</dd></div><div><dt>SGST @ ${half}%</dt><dd>${money(gst.sgst)}</dd></div>` : ''}
          ${gst.igst ? `<div><dt>IGST @ ${inv.taxRate}%</dt><dd>${money(gst.igst)}</dd></div>` : ''}
          ${!gst.cgst && !gst.igst && inv.tax ? `<div><dt>${esc(inv.taxLabel || 'GST')} @ ${inv.taxRate}%</dt><dd>${money(inv.tax)}</dd></div>` : ''}
          <div class="grand"><dt>${paid ? 'Total paid' : 'Total payable'}</dt><dd>${money(inv.total)}</dd></div>
        </dl>
      </section>
      ${showPay ? `<section class="inv-pay">
        <div><p class="inv-k">How to pay</p>
          ${payment.upi ? `<p><span>UPI ID</span><b>${esc(payment.upi)}</b></p>` : ''}
          ${payment.accountNo ? `<p><span>Account name</span><b>${esc(payment.accountName || payment.payee || '')}</b></p><p><span>Account no.</span><b>${esc(payment.accountNo)}</b></p><p><span>IFSC</span><b>${esc(payment.ifsc)}</b></p>${payment.bankName ? `<p><span>Bank</span><b>${esc(payment.bankName)}</b></p>` : ''}` : ''}
          <p class="inv-small mt">Please use <b>${esc(inv.number)}</b> as the payment note, then click “I have paid” in your dashboard. Your tax invoice is emailed once we confirm the payment.</p></div>
        ${upiUrl ? '<div class="inv-qr" id="inv-qr"><span>Scan to pay with any UPI app</span></div>' : ''}
      </section>` : ''}
      ${paid ? `<section class="inv-paidbox">✓ Payment of <b>${money(inv.total)}</b> received on ${AM.date(inv.paidAt)}${inv.paidVia ? ' via ' + esc(inv.paidVia) : ''}. Thank you!</section>` : ''}
      <section class="inv-foot">
        <div>${inv.terms ? `<p class="inv-k">Terms</p><p class="whitespace-pre-line inv-small">${esc(inv.terms)}</p>` : ''}${paid && inv.taxRate && S.gstin ? '<p class="inv-small mt">Tax is not payable on reverse charge basis.</p>' : ''}</div>
        <div class="inv-sign"><p class="inv-small">For <b>${esc(S.name || 'Ashtavakra Media')}</b></p><div class="inv-sigline"></div><p class="inv-small">Authorised signatory</p></div>
      </section>
      <footer class="inv-end">This is a computer-generated ${paid ? 'invoice' : 'payment request'} and does not need a physical signature · ${esc(String(S.website || 'ashtavakramedia.agency').replace(/^https?:\/\//, ''))}</footer>`;
    if (upiUrl && $('#inv-qr')) {
      const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js'; s.onload = () => { try { const q = window.qrcode(0, 'M'); q.addData(upiUrl); q.make(); const box = $('#inv-qr'); box.insertAdjacentHTML('afterbegin', q.createSvgTag({ cellSize: 4, margin: 2, scalable: true })); } catch {} }; document.head.appendChild(s);
    }
    $('#print').addEventListener('click', () => window.print());
  });
})();
