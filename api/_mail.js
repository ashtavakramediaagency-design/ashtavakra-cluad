// GoDaddy Titan takes priority for the active business mailbox. Keep the legacy sender for existing installations.
const titan = require('./_titan');
const { redis, getSettings, getContent } = require('./_lib');

const env = () => (typeof process !== 'undefined' && process.env) || {};
const mailFrom = settings => settings?.activeMailbox ? `Ashtavakra Media <${settings.activeMailbox}>` : env().MAIL_FROM;
const mailReady = settings => Boolean(env().RESEND_API_KEY && mailFrom(settings));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inr = (n) => { const v = Number(n) || 0; return (v < 0 ? '−₹' : '₹') + Math.abs(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
const site = () => String(env().SITE_URL || 'https://ashtavakramedia.agency').replace(/\/$/, '');

/* ---------- Indian rupees in words ---------- */
const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
function two(n) { return n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : ''); }
function three(n) { return (n >= 100 ? ONES[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' : '') : '') + (n % 100 ? two(n % 100) : ''); }
function inWords(amount) {
  const v = Math.round((Number(amount) || 0) * 100); let r = Math.floor(v / 100); const p = v % 100;
  if (!r && !p) return 'Zero Rupees Only';
  const parts = []; const crore = Math.floor(r / 1e7); r %= 1e7; const lakh = Math.floor(r / 1e5); r %= 1e5; const th = Math.floor(r / 1000); r %= 1000;
  if (crore) parts.push(three(crore) + ' Crore'); if (lakh) parts.push(two(lakh) + ' Lakh'); if (th) parts.push(two(th) + ' Thousand'); if (r) parts.push(three(r));
  return 'Rupees ' + (parts.join(' ') || 'Zero') + (p ? ' and ' + two(p) + ' Paise' : '') + ' Only';
}

/* ---------- layout ---------- */
function layout({ title, preheader, body, cta, ctaUrl, business }) {
  const B = business || {};
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)}</title></head>
<body style="margin:0;background:#f4efe9;font-family:Segoe UI,Helvetica,Arial,sans-serif;color:#292524">
<span style="display:none;max-height:0;overflow:hidden">${esc(preheader || '')}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4efe9;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;background:#ffffff;border-radius:18px;overflow:hidden;box-shadow:0 10px 30px rgba(41,37,36,.08)">
<tr><td style="background:#141210;padding:22px 28px"><table width="100%"><tr>
<td><img src="${site()}/assets/img/icon-192.png" width="40" height="40" alt="" style="border-radius:10px;background:#fff;vertical-align:middle"> <span style="color:#fff;font-weight:800;letter-spacing:.12em;font-size:15px;vertical-align:middle;margin-left:8px">ASHTAVAKRA</span><span style="color:#c8834a;font-weight:600;letter-spacing:.3em;font-size:10px;vertical-align:middle;margin-left:6px">MEDIA</span></td>
</tr></table></td></tr>
<tr><td style="height:4px;background:linear-gradient(90deg,#a8622f,#e3b778,#f4dfbd)"></td></tr>
<tr><td style="padding:28px 28px 8px"><h1 style="margin:0 0 14px;font-size:22px;color:#1c1917">${esc(title)}</h1>${body}
${cta && ctaUrl ? `<p style="margin:26px 0 8px"><a href="${esc(ctaUrl)}" style="display:inline-block;background:#c8834a;color:#1c1917;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:999px">${esc(cta)}</a></p>` : ''}
</td></tr>
<tr><td style="padding:22px 28px 28px;color:#78716c;font-size:12px;line-height:1.6;border-top:1px solid #f0e9e1">
<b style="color:#44403c">${esc(B.name || 'Ashtavakra Media')}</b>${B.gstin ? ' · GSTIN ' + esc(B.gstin) : ''}<br>${esc(String(B.address || '').replace(/\n/g, ', '))}<br>
<a href="${site()}" style="color:#a8622f">${esc(B.website || site()).replace(/^https?:\/\//, '')}</a> · Reply to this email or use Live support in your dashboard.</td></tr>
</table></td></tr></table></body></html>`;
}
const p = (t) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.6">${t}</p>`;

function itemsTable(inv, totalLabel = 'Total payable') {
  const rows = (inv.items || []).map((it) => `<tr><td style="padding:10px 0;border-bottom:1px solid #f0e9e1;font-size:14px">${esc(it.desc)}${it.sac ? `<br><span style="color:#a8a29e;font-size:11px">SAC ${esc(it.sac)}</span>` : ''}</td><td align="right" style="padding:10px 0;border-bottom:1px solid #f0e9e1;font-size:14px;white-space:nowrap">${it.qty} × ${inr(it.rate)}</td><td align="right" style="padding:10px 0 10px 12px;border-bottom:1px solid #f0e9e1;font-size:14px;font-weight:600;white-space:nowrap">${inr(it.qty * it.rate)}</td></tr>`).join('');
  const line = (l, v, bold) => `<tr><td colspan="2" align="right" style="padding:4px 0;font-size:${bold ? 16 : 14}px;${bold ? 'font-weight:800;color:#1c1917' : 'color:#57534e'}">${l}</td><td align="right" style="padding:4px 0 4px 12px;font-size:${bold ? 16 : 14}px;${bold ? 'font-weight:800' : ''};white-space:nowrap">${v}</td></tr>`;
  const tax = inv.gst || {};
  return `<table width="100%" cellpadding="0" cellspacing="0" style="margin:14px 0">${rows}
  ${line('Subtotal', inr(inv.subtotal))}${inv.discount ? line('Discount', '− ' + inr(inv.discount)) : ''}
  ${tax.igst ? line(`IGST ${inv.taxRate}%`, inr(tax.igst)) : ''}${tax.cgst ? line(`CGST ${inv.taxRate / 2}%`, inr(tax.cgst)) + line(`SGST ${inv.taxRate / 2}%`, inr(tax.sgst)) : ''}
  ${!tax.igst && !tax.cgst && inv.tax ? line(`${esc(inv.taxLabel || 'GST')} ${inv.taxRate}%`, inr(inv.tax)) : ''}
  ${line(totalLabel, inr(inv.total), true)}</table><p style="margin:0 0 12px;color:#78716c;font-size:12px">${esc(inWords(inv.total))}</p>`;
}

/* ---------- templates ---------- */
const T = {
  paymentRequest: (inv, S) => ({
    subject: `Payment request ${inv.number} · ${inr(inv.total)} — ${S.business.name}`,
    title: 'Payment request', preheader: `${inr(inv.total)} for ${inv.title}`,
    body: p(`Dear ${esc(inv.clientName)},`) + p(`Please find the payment request for <b>${esc(inv.title)}</b>. The services, charges and GST are listed below.`) + itemsTable(inv)
      + (S.payment.upi || S.payment.accountNo ? p(`<b>How to pay</b><br>${S.payment.upi ? `UPI: <b>${esc(S.payment.upi)}</b><br>` : ''}${S.payment.accountNo ? `Bank: ${esc(S.payment.accountName || S.payment.payee)} · A/C ${esc(S.payment.accountNo)} · IFSC ${esc(S.payment.ifsc)}${S.payment.bankName ? ' · ' + esc(S.payment.bankName) : ''}` : ''}`) : '')
      + p(`After paying, open your dashboard and click <b>“I have paid”</b> with the UPI reference / UTR. Once we confirm the payment, your GST tax invoice is emailed to you automatically.`)
      + (inv.dueDate ? p(`<span style="color:#a16207">Due date: <b>${esc(inv.dueDate)}</b></span>`) : ''),
    cta: 'View & pay in your dashboard', ctaUrl: `${site()}/dashboard#billing`,
  }),
  taxInvoice: (inv, S) => ({
    subject: `Tax invoice ${inv.taxNo || inv.number} · payment received — ${S.business.name}`,
    title: 'Payment received — thank you!', preheader: `Your tax invoice ${inv.taxNo || inv.number}`,
    body: p(`Dear ${esc(inv.clientName)},`) + p(`We have received your payment of <b>${inr(inv.total)}</b>${inv.paidRef ? ` (ref. ${esc(inv.paidRef)})` : ''}. Your GST tax invoice <b>${esc(inv.taxNo || inv.number)}</b> is below — you can also download it as a PDF from your dashboard at any time.`) + itemsTable(inv, 'Total paid')
      + p(`Thank you for trusting ${esc(S.business.name)}. 🙏`),
    cta: 'Download tax invoice (PDF)', ctaUrl: `${site()}/invoice?id=${encodeURIComponent(inv.id)}`,
  }),
  claimToAdmin: (inv, S) => ({
    subject: `Verify payment: ${inv.clientName} says ${inr(inv.total)} paid (${inv.number})`,
    title: 'A client marked a payment as paid', preheader: `${inv.claim && inv.claim.method} · ${inv.claim && inv.claim.ref}`,
    body: p(`<b>${esc(inv.clientName)}</b> says they paid <b>${inr(inv.total)}</b> for ${esc(inv.number)}.`) + p(`Method: <b>${esc(inv.claim && inv.claim.method)}</b><br>Reference / UTR: <b>${esc(inv.claim && inv.claim.ref)}</b>`) + p('Check your bank / UPI app, then approve it in Admin → Billing. The tax invoice is emailed to the client automatically.'),
    cta: 'Open billing', ctaUrl: `${site()}/admin#billing`,
  }),
  claimRejected: (inv, S) => ({
    subject: `We could not confirm your payment for ${inv.number}`,
    title: 'Payment not found yet', preheader: 'Please check the reference number',
    body: p(`Dear ${esc(inv.clientName)},`) + p(`We could not find the payment for <b>${esc(inv.number)}</b> (${inr(inv.total)}) with the reference you shared. It may still be on its way — please check the UPI reference / UTR and submit it again, or message us in Live support.`),
    cta: 'Open billing', ctaUrl: `${site()}/dashboard#billing`,
  }),
  progress: (proj, S, extra) => {
    const done = (proj.deliverables || []).filter((d) => d.done).length, all = (proj.deliverables || []).length;
    const ups = (proj.updates || []).slice(-5).reverse().map((u) => `<li style="margin:0 0 8px">${esc(u.text)} <span style="color:#a8a29e;font-size:12px">· ${new Date(u.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span></li>`).join('');
    const camps = proj.showAds ? (proj.campaigns || []) : [];
    const spend = camps.reduce((a, c) => a + (+c.spend || 0), 0), leads = camps.reduce((a, c) => a + (+c.leads || 0), 0);
    return {
      subject: `Progress report: ${proj.title} — ${proj.progress || 0}% complete`,
      title: `Progress report · ${proj.title}`, preheader: `${proj.progress || 0}% complete`,
      body: p(`Dear ${esc(extra.name)},`) + p(`Here is the latest on <b>${esc(proj.title)}</b>.`)
        + `<table width="100%" style="margin:6px 0 16px"><tr><td style="background:#f7f2ec;border-radius:12px;padding:14px"><div style="font-size:12px;color:#78716c">Overall progress</div><div style="font-size:26px;font-weight:800;color:#1c1917">${proj.progress || 0}%</div><div style="height:8px;background:#eae2d9;border-radius:9px;margin-top:8px"><div style="height:8px;width:${Math.min(100, proj.progress || 0)}%;background:#c8834a;border-radius:9px"></div></div><div style="font-size:12px;color:#78716c;margin-top:8px">Status: ${esc(proj.status)}${all ? ` · Deliverables ${done}/${all}` : ''}</div></td></tr></table>`
        + (ups ? `<p style="margin:0 0 6px;font-weight:700">Latest updates</p><ul style="padding-left:18px;margin:0 0 14px;font-size:14px;line-height:1.5">${ups}</ul>` : '')
        + (camps.length ? p(`<b>Ads so far:</b> spend ${inr(spend)} · ${leads} leads${leads ? ` · ${inr(spend / leads)} per lead` : ''}`) : ''),
      cta: 'Open your dashboard', ctaUrl: `${site()}/dashboard#projects`,
    };
  },
  meeting: (m, S) => ({
    subject: `Meeting confirmed: ${m.date} at ${m.time} IST — ${S.business.name}`,
    title: 'Your meeting is confirmed', preheader: `${m.date} ${m.time} IST`,
    body: p(`Dear ${esc(m.name)},`) + p(`Your call with ${esc(S.business.name)} is confirmed for <b>${esc(m.date)} at ${esc(m.time)} IST</b> (${m.duration || 30} minutes).`) + (m.meetLink ? p(`Join on Google Meet: <a href="${esc(m.meetLink)}" style="color:#a8622f">${esc(m.meetLink)}</a>`) : ''),
    cta: m.meetLink ? 'Join Google Meet' : 'Open your dashboard', ctaUrl: m.meetLink || `${site()}/dashboard#meetings`,
  }),
  welcome: (u, S) => ({
    subject: `Welcome to ${S.business.name}, ${u.name.split(' ')[0]}!`,
    title: `Namaste ${u.name.split(' ')[0]} 🙏`, preheader: 'Your client dashboard is ready',
    body: p('Thank you for creating your client account. From your dashboard you can request work, follow projects and ad results live, pay invoices, book Google Meet calls and chat with our team.') + p('Reply to this email any time — a real person reads it.'),
    cta: 'Open your dashboard', ctaUrl: `${site()}/dashboard`,
  }),
  quote: (q, S) => {
    const row = (l, r, bold) => `<tr><td style="padding:8px 0;border-bottom:1px solid #f0e9e1;font-size:14px;${bold ? 'font-weight:800' : ''}">${l}</td><td align="right" style="padding:8px 0;border-bottom:1px solid #f0e9e1;font-size:14px;white-space:nowrap;${bold ? 'font-weight:800' : ''}">${r}</td></tr>`;
    const fees = (q.fees || []).map((f) => row(`${esc(f.desc)}<br><span style="color:#a8a29e;font-size:11px">${f.qty} × ${inr(f.rate)}${f.unit ? ' / ' + esc(f.unit) : ''}</span>`, inr(f.qty * f.rate))).join('');
    const ads = (q.ads || []).map((a) => row(`${esc(a.platform)} ads${a.goal ? ' — ' + esc(a.goal) : ''}<br><span style="color:#a8a29e;font-size:11px">${inr(a.monthly)} / month × ${a.months} month${a.months > 1 ? 's' : ''}</span>`, inr(a.monthly * a.months))).join('');
    return {
      subject: `Quotation ${q.number} · ${q.title} — ${S.business.name}`,
      title: `Your quotation: ${q.title}`, preheader: `Our fee ${inr(q.feeTotal)}${q.adTotal ? ' + ad budget ' + inr(q.adTotal) : ''}`,
      body: p(`Dear ${esc(q.clientName)},`) + (q.intro ? p(esc(q.intro).replace(/\n/g, '<br>')) : p(`Thank you for considering ${esc(S.business.name)}. Here is our quotation for <b>${esc(q.title)}</b>.`))
        + `<p style="margin:16px 0 4px;font-weight:700;color:#a8622f;font-size:12px;letter-spacing:.1em">OUR FEES</p><table width="100%" cellpadding="0" cellspacing="0">${fees}${row('Subtotal', inr(q.feeSubtotal))}${q.discount ? row('Discount', '− ' + inr(q.discount)) : ''}${q.tax ? row(`GST ${q.taxRate}%`, inr(q.tax)) : ''}${row('Our fee (incl. GST)', inr(q.feeTotal), true)}</table>`
        + (ads ? `<p style="margin:18px 0 4px;font-weight:700;color:#a8622f;font-size:12px;letter-spacing:.1em">ADVERTISING BUDGET</p><table width="100%" cellpadding="0" cellspacing="0">${ads}${row(q.adsMode === 'via-us' ? 'Ad budget (billed by us)' : 'Ad budget (paid directly to the platforms)', inr(q.adTotal), true)}</table>` : '')
        + `<table width="100%" style="margin:16px 0"><tr><td style="background:#141210;color:#fff;border-radius:12px;padding:14px 16px;font-size:15px"><b>${q.adsMode === 'via-us' || !q.adTotal ? 'Total investment' : 'Total incl. ad budget'}</b></td><td align="right" style="background:#141210;color:#f4dfbd;border-radius:12px;padding:14px 16px;font-size:18px;font-weight:800">${inr(q.feeTotal + (q.adTotal || 0))}</td></tr></table>`
        + ((q.scope || []).length ? `<p style="margin:0 0 6px;font-weight:700">What you get</p><ul style="padding-left:18px;margin:0 0 14px;font-size:14px;line-height:1.6">${q.scope.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : '')
        + (q.timeline ? p(`<b>Timeline:</b> ${esc(q.timeline)}`) : '') + (q.paymentTerms ? p(`<b>Payment terms:</b> ${esc(q.paymentTerms)}`) : '')
        + p(`<span style="color:#78716c;font-size:13px">This quotation is valid until <b>${esc(q.validUntil)}</b>. Click below to view the full quotation, download it as a PDF and accept it in one click.</span>`),
      cta: 'View & accept quotation', ctaUrl: q.link,
    };
  },
  quoteResponse: (q, S) => ({
    subject: `${q.status === 'accepted' ? '✅ Accepted' : '❌ Declined'}: quotation ${q.number} — ${q.clientName}`,
    title: `${q.clientName} ${q.status} your quotation`, preheader: q.title,
    body: p(`<b>${esc(q.clientName)}</b> has <b>${esc(q.status)}</b> quotation <b>${esc(q.number)}</b> (${esc(q.title)}) worth ${inr(q.feeTotal)}.`) + (q.response && q.response.comment ? p(`Their message: “${esc(q.response.comment)}”`) : '') + (q.status === 'accepted' ? p('Next step: open the quotation in Admin → Quotations and click “Create payment request”.') : ''),
    cta: 'Open quotations', ctaUrl: `${site()}/admin#quotes`,
  }),
  lead: lead => ({
    subject: 'New website enquiry', title: 'New website enquiry',
    body: p(`${esc(lead.name)} submitted an enquiry${lead.service ? ' about ' + esc(lead.service) : ''}.`) + p('Open Leads to view the message and contact details.'),
    cta: 'Open leads', ctaUrl: site() + '/admin#leads',
  }),
  custom: (x, S) => ({ subject: x.subject, title: x.subject, body: String(x.text || '').split(/\n{2,}/).map((t) => p(esc(t).replace(/\n/g, '<br>'))).join(''), cta: x.cta, ctaUrl: x.ctaUrl }),
};

async function sendMail(kind, to, data, extra, S = null) {
  S ||= await getSettings();
  const mail = (S.mail || {});
  if (mail[kind] === false) return { skipped: 'turned off' };
  const t = T[kind](data, S, extra || {});
  const html = layout({ ...t, business: S.business });
  const entry = { kind, to, subject: t.subject, at: Date.now() };
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) { entry.status = 'no email'; await logMail(entry); return { skipped: 'no email address' }; }
  if (S.activeMailbox) {
    try {
      const value = await titan.read();
      if (value) {
        await titan.send(value, {to, subject:t.subject, html, text:t.subject + '\n\n' + (t.ctaUrl || '')});
        entry.status = 'sent';
      }
    } catch {
      // Never expose SMTP responses or retry accepted messages through another provider.
      entry.status = 'failed: check Titan connection and recipient';
    }
    if (entry.status) { await logMail(entry); return entry; }
  }
  if (!mailReady(S)) { entry.status = 'not set up'; await logMail(entry); return { skipped: 'Connect Titan in Admin Settings' }; }
  try {
    const replyTo = S.business.email || (await getContent()).contact.email;
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: `Bearer ${env().RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: mailFrom(S), to: [to], subject: t.subject, html, reply_to: replyTo || undefined, text: t.subject + '\n\n' + (t.ctaUrl || '') }),
    });
    const d = await r.json().catch(() => ({}));
    entry.status = r.ok ? 'sent' : 'failed: ' + (d.message || r.status);
  } catch (e) { entry.status = 'failed: ' + e.message; }
  await logMail(entry);
  return entry;
}
async function logMail(entry) { try { await redis(['LPUSH', 'mail:log', JSON.stringify(entry)]); await redis(['LTRIM', 'mail:log', '0', '199']); } catch {} }
// fire-and-forget helper so a slow email never blocks the request
function queueMail(kind, to, data, extra) { return sendMail(kind, to, data, extra).catch(() => {}); }

module.exports = { sendMail, queueMail, mailReady, mailFrom, inWords, TEMPLATES: Object.keys(T) };
