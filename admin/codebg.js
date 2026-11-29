/* Admin login backdrop: columns of code scrolling up and down (pure canvas, no libraries). */
(function () {
  'use strict';
  const SNIPPETS = [
    'const brand = new Ashtavakra({ bends: 8 });', 'await campaign.launch("meta", { budget: 5000 });', 'leads.filter(l => l.status === "new")',
    'function straighten(path) {', '  return path.bends.map(fix);', '}', '<section class="hero">', '  <h1>Straight results.</h1>', '</section>',
    'SELECT * FROM clients WHERE active = 1;', 'git commit -m "ship it"', 'roi = revenue / adSpend;', 'if (ctr > 0.03) scale(adSet);',
    'whatsapp.send(client, "Your report is ready");', 'invoice.status = "paid";', 'npm run build', 'export default Growth;',
    'seo.rank("ashtavakra media") // #1', 'reels.publish({ fps: 30 });', 'const kpi = { leads: 96, cpl: 88 };', '@media (max-width: 640px) {',
    'fetch("/api/admin", { method: "POST" })', 'design.colors = ["copper", "ivory"];', 'while (business.grows) { support(24*7); }',
    'deploy --prod ✓', '// 8 bends → 1 straight line', 'ads.optimize({ goal: "sales" });', 'client.dashboard.refresh();',
  ];
  const COLORS = ['#e3b778', '#c8834a', '#6ee7b7', '#93c5fd', '#f4dfbd', '#a8a29e'];
  window.AMCodeBg = function (canvas) {
    const g = canvas.getContext('2d'); let W = 0, H = 0, cols = [], raf = 0, running = true;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fs = () => (innerWidth < 640 ? 11 : 13);
    function setup() {
      const dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
      canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = W + 'px'; canvas.style.height = H + 'px'; g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cw = innerWidth < 640 ? 210 : 300; const n = Math.ceil(W / cw) + 1;
      cols = Array.from({ length: n }, (_, i) => ({
        x: i * cw + 12, dir: i % 2 ? 1 : -1, speed: 12 + ((i * 7) % 5) * 5, off: Math.random() * 1000,
        lines: Array.from({ length: 60 }, (_, k) => ({ t: SNIPPETS[(i * 11 + k * 7) % SNIPPETS.length], c: COLORS[(i + k * 3) % COLORS.length], a: 0.18 + ((i * 13 + k * 5) % 10) / 22 })),
      }));
    }
    function frame(now) {
      if (!running) return;
      g.clearRect(0, 0, W, H); const size = fs(), lh = size * 1.7; g.font = `${size}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
      cols.forEach((c) => {
        const total = c.lines.length * lh; const y0 = ((c.off + (now / 1000) * c.speed * c.dir) % total + total) % total;
        for (let k = 0; k < c.lines.length; k++) {
          let y = (k * lh - y0 + total) % total; if (y > H + lh) continue;
          const L = c.lines[k]; const edge = Math.min(1, y / (H * 0.25), (H - y) / (H * 0.25));
          g.globalAlpha = Math.max(0, L.a * edge); g.fillStyle = L.c; g.fillText(L.t, c.x, y);
        }
      });
      // a slow scanning highlight line
      const sy = ((now / 1000) * 60) % (H + 200) - 100; const gr = g.createLinearGradient(0, sy - 60, 0, sy + 60);
      gr.addColorStop(0, 'rgba(200,131,74,0)'); gr.addColorStop(0.5, 'rgba(200,131,74,.07)'); gr.addColorStop(1, 'rgba(200,131,74,0)');
      g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(0, sy - 60, W, 120);
      raf = requestAnimationFrame(frame);
    }
    setup(); addEventListener('resize', setup);
    if (reduced) { running = true; frame(0); running = false; } else raf = requestAnimationFrame(frame);
    return { stop() { running = false; cancelAnimationFrame(raf); }, start() { if (!running && !reduced) { running = true; raf = requestAnimationFrame(frame); } } };
  };
})();
