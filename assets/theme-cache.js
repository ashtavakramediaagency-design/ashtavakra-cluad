// Reuse the last server-published palette before the public stylesheet paints.
(() => {
  'use strict';
  const key = 'am_public_theme';
  const root = document.documentElement;
  const meta = document.querySelector('meta[name="theme-color"]');
  const isTheme = (theme) => typeof theme === 'string' && /^[a-z][a-z0-9-]{0,31}$/.test(theme);
  const isColor = (color) => typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color);

  function remember(theme, palette) {
    if (!isTheme(theme)) return;
    const rgb = getComputedStyle(palette).getPropertyValue('--ink-950').trim();
    const channels = rgb.match(/^\d{1,3} \d{1,3} \d{1,3}$/) ? rgb.split(' ').map(Number) : [];
    const color = channels.length === 3 && channels.every((channel) => channel <= 255)
      ? '#' + channels.map((channel) => channel.toString(16).padStart(2, '0')).join('')
      : null;
    try { localStorage.setItem(key, JSON.stringify({ theme, color })); } catch {}
    return color;
  }

  if (root.hasAttribute('data-site-theme')) {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (isTheme(saved?.theme)) {
        root.dataset.siteTheme = saved.theme;
        if (isColor(saved.color)) meta?.setAttribute('content', saved.color);
      }
    } catch {}
  }

  window.AMPublicTheme = {
    remember,
    apply(theme) {
      if (!isTheme(theme)) return;
      if (root.dataset.siteTheme !== theme) root.dataset.siteTheme = theme;
      const color = remember(theme, root);
      if (isColor(color)) meta?.setAttribute('content', color);
    },
  };
})();
