// Quotations: our fees (+GST), the advertising budget, scope, timeline and payment terms.
// Sent to a registered client (shows in their dashboard) or to a prospect by email (private link with a token).
const crypto = require('node:crypto');
const { clean, cleanMultiline, num } = require('./_lib');

const QUOTE_STATUSES = ['draft', 'sent', 'viewed', 'accepted', 'declined', 'expired'];
const AD_MODES = ['direct', 'via-us'];

function calcQuote(src, defaults) {
  const fees = (Array.isArray(src.fees) ? src.fees : []).slice(0, 40).map((it) => ({
    desc: cleanMultiline(it && it.desc, 300), sac: clean(it && it.sac, 10).replace(/\D/g, '') || defaults.sac || '',
    qty: num(it && it.qty, 0, 1e6), rate: Math.round(num(it && it.rate, 0, 1e10) * 100) / 100, unit: clean(it && it.unit, 20),
  })).filter((it) => it.desc);
  const ads = (Array.isArray(src.ads) ? src.ads : []).slice(0, 20).map((a) => ({
    platform: clean(a && a.platform, 60), goal: clean(a && a.goal, 120),
    monthly: Math.round(num(a && a.monthly, 0, 1e10) * 100) / 100, months: Math.max(1, Math.round(num(a && a.months, 1, 60))),
  })).filter((a) => a.platform && a.monthly > 0);
  const feeSubtotal = Math.round(fees.reduce((s, it) => s + it.qty * it.rate, 0) * 100) / 100;
  const discount = Math.min(feeSubtotal, num(src.discount, 0, 1e10));
  const taxRate = num(src.taxRate ?? defaults.taxRate, 0, 50);
  const tax = Math.round((feeSubtotal - discount) * taxRate) / 100;
  const feeTotal = Math.round((feeSubtotal - discount + tax) * 100) / 100;
  const adTotal = Math.round(ads.reduce((s, a) => s + a.monthly * a.months, 0) * 100) / 100;
  const adsMode = AD_MODES.includes(src.adsMode) ? src.adsMode : 'direct';
  const grandTotal = Math.round((feeTotal + (adsMode === 'via-us' ? adTotal : 0)) * 100) / 100;
  return { fees, ads, feeSubtotal, discount, taxRate, tax, feeTotal, adTotal, adsMode, grandTotal };
}

function cleanQuoteText(src) {
  return {
    title: clean(src.title, 140) || 'Proposal',
    intro: cleanMultiline(src.intro, 1500),
    scope: (Array.isArray(src.scope) ? src.scope : String(src.scope || '').split('\n')).map((s) => clean(s, 200)).filter(Boolean).slice(0, 40),
    timeline: cleanMultiline(src.timeline, 1000),
    paymentTerms: cleanMultiline(src.paymentTerms, 800),
    notes: cleanMultiline(src.notes, 1500),
    terms: cleanMultiline(src.terms, 1500),
    validUntil: /^\d{4}-\d{2}-\d{2}$/.test(src.validUntil || '') ? src.validUntil : new Date(Date.now() + 15 * 864e5).toISOString().slice(0, 10),
  };
}

const newToken = () => crypto.randomBytes(18).toString('base64url');
// what clients / prospects may see (never the private admin note)
function publicQuote(q) { const { internalNote, token, ...rest } = q; return rest; }
const expired = (q) => q.validUntil && q.validUntil < new Date().toISOString().slice(0, 10) && !['accepted', 'declined'].includes(q.status);

module.exports = { QUOTE_STATUSES, calcQuote, cleanQuoteText, newToken, publicQuote, expired };
