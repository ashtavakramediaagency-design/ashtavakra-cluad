// Show the welcome once per tab. Visitors can skip it immediately or replay it from the homepage.
(() => {
  'use strict';
  const dialog = document.getElementById('am-intro');
  const replay = document.getElementById('replay-welcome');
  if (!dialog || !replay || typeof dialog.showModal !== 'function') return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const storageKey = 'am_welcome_seen';
  let timeout;
  let helices = [];

  function open(automatic) {
    if (dialog.open) return;
    dialog.showModal();
    if (!reduced.matches && window.AMDna) {
      const styles = getComputedStyle(document.documentElement);
      const tone = (name) => 'rgb(' + styles.getPropertyValue(name).trim() + ')';
      helices = Array.from(dialog.querySelectorAll('canvas')).map((canvas, i) => window.AMDna(canvas, {
        colors: [tone('--accent-400'), tone(i === 0 ? '--gold-500' : '--palette-pink')],
        glow: tone('--accent-400'),
        twist: 2.2,
        speed: i === 0 ? 1 : 0.8,
        dots: 24,
      }));
    }
    if (automatic) timeout = setTimeout(() => dialog.close(), 2400);
  }

  dialog.addEventListener('close', () => {
    clearTimeout(timeout);
    helices.forEach((helix) => helix?.destroy());
    helices = [];
  });
  // Let a keyboard user finish navigating the dialog at their own pace.
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') clearTimeout(timeout);
  });
  replay.hidden = false;
  replay.addEventListener('click', () => open(false));

  if (new URLSearchParams(location.search).has('nointro')) return;
  try {
    if (sessionStorage.getItem(storageKey)) return;
    sessionStorage.setItem(storageKey, '1');
  } catch {}
  open(true);
})();
