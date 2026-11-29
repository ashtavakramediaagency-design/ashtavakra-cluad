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
  el.innerHTML = `<div class="ai-bg"></div><canvas class="ai-dna l" aria-hidden="true"></canvas><canvas class="ai-dna r" aria-hidden="true"></canvas><div class="ai-ring">${ITEMS.map(([ic, label], i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2; const side = i % 4; // fly in from top, right, bottom, left in turn
    const from = [['0', '-70vh'], ['80vw', '0'], ['0', '70vh'], ['-80vw', '0']][side];
    return `<div class="ai-chip" style="--x:${Math.cos(a).toFixed(3)};--y:${Math.sin(a).toFixed(3)};--fx:${from[0]};--fy:${from[1]};--d:${(i * 0.07).toFixed(2)}s;--r:${((i % 2 ? 1 : -1) * (20 + (i * 13) % 40))}deg"><svg class="ic"><use href="/assets/icons.svg#i-${ic}"/></svg><span>${label}</span></div>`;
  }).join('')}</div>
    <div class="ai-center">
      <div class="ai-spot"></div>
      <div class="ai-emblem"><svg class="ai-circle" viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="aig" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a8622f"/><stop offset=".5" stop-color="#e3b778"/><stop offset="1" stop-color="#f4dfbd"/></linearGradient></defs><circle cx="60" cy="60" r="56" fill="none" stroke="url(#aig)" stroke-width="2" pathLength="1"/></svg><div class="ai-orbit"><i style="--k:0"></i><i style="--k:1"></i><i style="--k:2"></i><i style="--k:3"></i><i style="--k:4"></i><i style="--k:5"></i><i style="--k:6"></i><i style="--k:7"></i></div><img src="/assets/img/icon-192.png" alt="" width="96" height="96"></div>
      <p class="ai-eyebrow">Namaste 🙏 &nbsp;·&nbsp; Welcome</p>
      <h1 class="ai-word" aria-label="Ashtavakra Media"><span style="--i:0">A</span><span style="--i:1">S</span><span style="--i:2">H</span><span style="--i:3">T</span><span style="--i:4">A</span><span style="--i:5">V</span><span style="--i:6">A</span><span style="--i:7">K</span><span style="--i:8">R</span><span style="--i:9">A</span><small>MEDIA</small></h1>
      <p class="ai-tag">Crooked roads. <span class="grad-text">Straight results.</span></p>
      <div class="ai-rule"></div>
      <p class="ai-greet">We humbly request you all to kindly accept our warm greetings.</p>
      <ul class="ai-feats">
        <li><svg class="ic"><use href="/assets/icons.svg#i-headset"/></svg><span><b>24×7</b> customer support</span></li>
        <li><svg class="ic"><use href="/assets/icons.svg#i-star"/></svg><span><b>Best</b> in-class service</span></li>
        <li><svg class="ic"><use href="/assets/icons.svg#i-trend"/></svg><span><b>Scale</b> your business with us</span></li>
      </ul>
      <button type="button" class="btn-primary ai-enter">Enter website <svg class="ic"><use href="/assets/icons.svg#i-arrow"/></svg></button>
    </div>
    <button type="button" class="ai-skip">Skip intro</button>`;
  if (reduced) el.classList.add('ai-static');
  document.documentElement.classList.add('ai-lock');
  const mount = () => { document.body.appendChild(el); if (window.AMDna) el.querySelectorAll('.ai-dna').forEach((c, i) => window.AMDna(c, { colors: i ? ['#f4dfbd', '#c8834a'] : ['#e3b778', '#a8622f'], twist: 2.2, speed: i ? 0.9 : 1.1 })); };
  document.body ? mount() : document.addEventListener('DOMContentLoaded', mount);
  let closed = false;
  const close = () => { if (closed) return; closed = true; el.classList.add('ai-out'); document.documentElement.classList.remove('ai-lock'); setTimeout(() => el.remove(), 700); removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (['Escape', 'Enter', ' '].includes(e.key)) close(); };
  addEventListener('keydown', onKey);
  el.addEventListener('click', (e) => { if (e.target.closest('.ai-skip, .ai-enter')) close(); });
  setTimeout(close, reduced ? 7000 : 11000);
})();
