/* DNA double helix (two twisting strands with rungs) drawn on a canvas — used on the welcome intro and admin login.
   window.AMDna(canvas, { colors: [strandA, strandB], rung, vertical, speed, twist }) → { stop() } */
(function () {
  'use strict';
  window.AMDna = function (canvas, o) {
    const opt = Object.assign({ colors: ['#e3b778', '#a8622f'], rung: 'rgba(227,183,120,.35)', vertical: true, speed: 1, twist: 2.6, glow: '#c8834a', dots: 34 }, o || {});
    const g = canvas.getContext('2d'); let W = 0, H = 0, raf = 0, running = true, last = 0;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function size() {
      const r = canvas.getBoundingClientRect(); const dpr = Math.min(2, devicePixelRatio || 1);
      W = Math.max(10, r.width); H = Math.max(10, r.height); canvas.width = W * dpr; canvas.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function frame(now) {
      if (!running || !canvas.isConnected) return;
      raf = requestAnimationFrame(frame);
      if (now - last < 33) return; last = now; // 30 fps is smooth enough and light on phones
      const t = (now / 1000) * opt.speed;
      g.clearRect(0, 0, W, H);
      const L = opt.vertical ? H : W, S = opt.vertical ? W : H, n = opt.dots, amp = S * 0.34, mid = S / 2;
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const along = (i / n) * L; const a = (i / n) * Math.PI * 2 * opt.twist - t * 1.6;
        // gentle snake-like sway of the whole helix
        const sway = Math.sin(t * 0.8 + i / n * Math.PI * 2) * S * 0.06;
        const z1 = Math.cos(a), z2 = Math.cos(a + Math.PI);
        pts.push([along, mid + sway + Math.sin(a) * amp, z1, mid + sway + Math.sin(a + Math.PI) * amp, z2]);
      }
      const P = (al, ac) => (opt.vertical ? [ac, al] : [al, ac]);
      // rungs (base pairs)
      pts.forEach(([al, c1, z1, c2], i) => { if (i % 2) return; const [x1, y1] = P(al, c1), [x2, y2] = P(al, c2); g.strokeStyle = opt.rung; g.lineWidth = 1.4; g.globalAlpha = 0.35 + 0.35 * Math.abs(z1); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); });
      // strands: back half first, then front half, so it looks 3D
      for (const front of [false, true]) {
        pts.forEach(([al, c1, z1, c2, z2]) => {
          [[c1, z1, opt.colors[0]], [c2, z2, opt.colors[1]]].forEach(([c, z, col]) => {
            if ((z > 0) !== front) return;
            const [x, y] = P(al, c); const r = 2 + (z + 1) * 2.2;
            g.globalAlpha = 0.35 + (z + 1) * 0.32; g.fillStyle = col; g.shadowColor = opt.glow; g.shadowBlur = front ? 10 : 0;
            g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
          });
        });
      }
      g.globalAlpha = 1; g.shadowBlur = 0;
    }
    size(); addEventListener('resize', size);
    if (reduced) { frame(performance.now() + 1000); running = false; } else raf = requestAnimationFrame(frame);
    return { stop() { running = false; cancelAnimationFrame(raf); }, start() { if (!running && !reduced) { running = true; raf = requestAnimationFrame(frame); } } };
  };
})();
