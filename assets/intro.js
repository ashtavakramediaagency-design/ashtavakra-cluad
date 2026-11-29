/* Welcome intro: creative pieces of the agency's work fly in from every side, form a ring,
   then the logo and the greeting appear. Shown once per visit (browser session); "Skip" or any key closes it. */
(function () {
  'use strict';
  let seen = false; try { seen = sessionStorage.getItem('am_intro') === '1'; } catch {}
  if (seen || /[?&]nointro\b/.test(location.search) || navigator.webdriver && !/[?&]intro\b/.test(location.search)) return;
  try { sessionStorage.setItem('am_intro', '1'); } catch {}
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ITEMS = [
    ['palette', 'Branding'], ['sparkle', 'Social media'], ['film', 'Reels & video'], ['target', 'Meta ads'], ['google', 'Google ads'], ['code', 'Websites'],
    ['layers', 'Apps'], ['search', 'SEO'], ['whatsapp', 'WhatsApp API'], ['megaphone', 'Campaigns'], ['chart', 'Analytics'], ['edit', 'Content'],
    ['star', 'Reviews'], ['trend', 'Lead generation'], ['globe', 'Global reach'], ['zap', 'Automation'],
  ];
  const el = document.createElement('div');
  el.id = 'am-intro'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Welcome to Ashtavakra Media');
  const n = ITEMS.length;
  el.innerHTML = `<div class="ai-bg"></div><div class="ai-ring">${ITEMS.map(([ic, label], i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2; const side = i % 4; // fly in from top, right, bottom, left in turn
    const from = [['0', '-70vh'], ['80vw', '0'], ['0', '70vh'], ['-80vw', '0']][side];
    return `<div class="ai-chip" style="--x:${Math.cos(a).toFixed(3)};--y:${Math.sin(a).toFixed(3)};--fx:${from[0]};--fy:${from[1]};--d:${(i * 0.07).toFixed(2)}s;--r:${((i % 2 ? 1 : -1) * (20 + (i * 13) % 40))}deg"><svg class="ic"><use href="/assets/icons.svg#i-${ic}"/></svg><span>${label}</span></div>`;
  }).join('')}</div>
    <div class="ai-center">
      <div class="ai-logo"><img src="/assets/img/logo-600.webp" alt="Ashtavakra Media" width="300" height="150"></div>
      <h1 class="ai-title">Welcome to <span class="grad-text">Ashtavakra Media</span></h1>
      <p class="ai-greet">We humbly request you all to accept our warm greetings, Sir / Ma’am 🙏</p>
      <div class="ai-badges"><span>24×7 customer support</span><span>Best service</span><span>Scale your business with Ashtavakra Media</span></div>
      <button type="button" class="btn-primary ai-enter">Enter website →</button>
    </div>
    <button type="button" class="ai-skip">Skip intro</button>`;
  if (reduced) el.classList.add('ai-static');
  document.documentElement.classList.add('ai-lock');
  document.body ? document.body.appendChild(el) : document.addEventListener('DOMContentLoaded', () => document.body.appendChild(el));
  let closed = false;
  const close = () => { if (closed) return; closed = true; el.classList.add('ai-out'); document.documentElement.classList.remove('ai-lock'); setTimeout(() => el.remove(), 700); removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (['Escape', 'Enter', ' '].includes(e.key)) close(); };
  addEventListener('keydown', onKey);
  el.addEventListener('click', (e) => { if (e.target.closest('.ai-skip, .ai-enter')) close(); });
  setTimeout(close, reduced ? 6000 : 9500);
})();
