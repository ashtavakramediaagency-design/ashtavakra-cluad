/* Admin login backdrop: a "hacker" rain of binary digits (0 1 00 10 …) streaming up and down. Pure canvas. */
(function () {
  'use strict';
  window.AMCodeBg = function (canvas) {
    const g = canvas.getContext('2d'); let W = 0, H = 0, size = 16, cols = [], raf = 0, running = true, last = 0;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const DIG = '0101010011010120';
    function setup() {
      const dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; size = W < 640 ? 13 : 16;
      canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = W + 'px'; canvas.style.height = H + 'px'; g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.ceil(W / size);
      cols = Array.from({ length: n }, (_, i) => ({
        y: Math.random() * H, dir: i % 3 === 1 ? -1 : 1, speed: 0.35 + Math.random() * 0.9, len: 8 + Math.floor(Math.random() * 22),
        amber: Math.random() < 0.12, chars: Array.from({ length: 40 }, () => DIG[Math.floor(Math.random() * DIG.length)]),
      }));
      g.fillStyle = '#030503'; g.fillRect(0, 0, W, H);
    }
    function frame(now) {
      if (!running) return;
      if (now - last < 33) { raf = requestAnimationFrame(frame); return; } // ~30 fps is plenty and saves battery
      last = now;
      g.fillStyle = 'rgba(3,5,3,0.16)'; g.fillRect(0, 0, W, H); // fade → glowing trails
      g.font = `600 ${size}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`; g.textAlign = 'center';
      cols.forEach((c, i) => {
        const x = i * size + size / 2;
        c.y += c.speed * size * 0.5 * c.dir;
        if (c.dir > 0 && c.y - c.len * size > H) { c.y = -Math.random() * H * 0.3; c.speed = 0.35 + Math.random() * 0.9; }
        if (c.dir < 0 && c.y + c.len * size < 0) { c.y = H + Math.random() * H * 0.3; c.speed = 0.35 + Math.random() * 0.9; }
        if (Math.random() < 0.08) c.chars[Math.floor(Math.random() * c.chars.length)] = DIG[Math.floor(Math.random() * DIG.length)];
        for (let k = 0; k < c.len; k++) {
          const y = c.y - k * size * c.dir; if (y < -size || y > H + size) continue;
          const head = k === 0; const a = 1 - k / c.len;
          if (head) { g.shadowColor = c.amber ? '#f5b971' : '#4ade80'; g.shadowBlur = 12; g.fillStyle = c.amber ? '#fff1d6' : '#eafff0'; }
          else { g.shadowBlur = 0; g.fillStyle = c.amber ? `rgba(227,170,100,${a * 0.85})` : `rgba(34,197,94,${a * 0.9})`; }
          g.fillText(c.chars[(k + i) % c.chars.length], x, y);
        }
      });
      g.shadowBlur = 0;
      raf = requestAnimationFrame(frame);
    }
    setup(); addEventListener('resize', setup);
    if (reduced) { for (let i = 0; i < 40; i++) frame(i * 40); running = false; } else raf = requestAnimationFrame(frame);
    return { stop() { running = false; cancelAnimationFrame(raf); }, start() { if (!running && !reduced) { running = true; raf = requestAnimationFrame(frame); } } };
  };
})();
