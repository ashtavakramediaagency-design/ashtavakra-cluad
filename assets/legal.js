/* Legal pages: a reading-progress line that straightens as you read, plus an auto table of contents. */
(function () {
  'use strict';
  const ready = (fn) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn());
  ready(() => {
    const AM = window.AM; const { $, $$ } = AM;
    const bar = $('#read-line');
    if (bar) {
      const line = AM.bend(bar, { mode: 'manual', amp: 0.42, rise: false, nodes: true, width: 3 });
      const doc = $('#doc');
      const upd = () => { const r = doc.getBoundingClientRect(); line.set(Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight * 0.6)))); };
      addEventListener('scroll', upd, { passive: true }); upd();
    }
    const toc = $('#toc');
    if (toc) $$('#doc h2').forEach((h, i) => {
      h.id = h.id || 's' + (i + 1);
      const a = document.createElement('a'); a.href = '#' + h.id; a.textContent = h.textContent; a.className = 'block py-1 text-stone-400 hover:text-white';
      toc.appendChild(a);
    });
  });
})();
