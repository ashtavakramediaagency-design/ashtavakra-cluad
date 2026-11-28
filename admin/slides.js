/* Ashtavakra Slides — a PowerPoint-style presentation maker that runs in the browser.
   Decks are saved in IndexedDB. Export: native .pptx (PptxGenJS), PDF (print), PNG (html2canvas), .amdeck backup. */
'use strict';

/* ============================ helpers ============================ */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const clone = (o) => JSON.parse(JSON.stringify(o));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function mk(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
let toastT; function toast(m, ms = 2600) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), ms); }
const hexA = (hex, a) => { const h = (hex || '#000000').replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
function loadScript(src) { return new Promise((res, rej) => { if ($(`script[src="${src}"]`)) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src)); document.head.appendChild(s); }); }
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); }
const slug = (s) => (s || 'presentation').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'presentation';

/* ============================ constants ============================ */
const SIZES = { '16:9': [1920, 1080, 'Widescreen 16:9'], '4:3': [1440, 1080, 'Standard 4:3'], '1:1': [1080, 1080, 'Square (Instagram)'], '4:5': [1080, 1350, 'Portrait (Instagram 4:5)'], '9:16': [1080, 1920, 'Story / Reel 9:16'], 'A4': [1754, 1240, 'A4 landscape'] };
const FONT_GROUPS = {
  'Sans serif': ['Inter', 'Sora', 'Poppins', 'Montserrat', 'Plus Jakarta Sans', 'Roboto', 'Open Sans', 'Lato', 'Nunito', 'Raleway', 'Rubik', 'Work Sans', 'DM Sans', 'Manrope', 'Outfit', 'Urbanist', 'Space Grotesk', 'Barlow', 'Kanit', 'Josefin Sans', 'Quicksand', 'Exo 2'],
  'Serif': ['Lora', 'Playfair Display', 'Merriweather', 'Cormorant Garamond', 'DM Serif Display', 'Libre Baskerville', 'Crimson Pro', 'Cinzel', 'Prata'],
  'Display & bold': ['Oswald', 'Bebas Neue', 'Anton', 'Archivo Black', 'Abril Fatface', 'Alfa Slab One', 'Righteous', 'Bungee', 'Russo One', 'Black Ops One', 'Teko', 'Orbitron', 'Monoton'],
  'Handwriting & script': ['Pacifico', 'Dancing Script', 'Great Vibes', 'Lobster', 'Caveat', 'Satisfy', 'Kaushan Script', 'Sacramento', 'Permanent Marker', 'Shadows Into Light'],
  'Hindi (Devanagari)': ['Noto Sans Devanagari', 'Hind', 'Mukta', 'Poppins', 'Baloo 2', 'Yatra One', 'Rozha One', 'Kalam', 'Teko', 'Martel', 'Tiro Devanagari Hindi', 'Amita'],
  'Monospace': ['JetBrains Mono', 'Space Mono', 'Fira Code'],
  'System': ['Arial', 'Georgia', 'Times New Roman', 'Courier New', 'Verdana', 'Trebuchet MS', 'Impact'],
};
const FONTS = [...new Set(Object.values(FONT_GROUPS).flat())];
const SYSTEM_FONTS = new Set(FONT_GROUPS.System);
function loadFonts() {
  if ($('#gfonts')) return;
  const fam = FONTS.filter((f) => !SYSTEM_FONTS.has(f) && f !== 'Inter' && f !== 'Sora').map((f) => 'family=' + f.replace(/ /g, '+') + (/Script|Vibes|Lobster|Caveat|Satisfy|Sacramento|Marker|Shadows|Pacifico|Monoton|Bungee|Black Ops|Russo|Righteous|Alfa|Abril|Archivo Black|Anton|Bebas|Yatra|Rozha|Amita|Prata|DM Serif/.test(f) ? '' : ':wght@400;700'));
  // split into a few requests so each URL stays short
  for (let i = 0; i < fam.length; i += 18) { const l = document.createElement('link'); l.rel = 'stylesheet'; if (!i) l.id = 'gfonts'; l.href = 'https://fonts.googleapis.com/css2?' + fam.slice(i, i + 18).join('&') + '&display=swap'; document.head.appendChild(l); }
}
function fontSelect(sel, current) {
  sel.textContent = '';
  Object.entries(FONT_GROUPS).forEach(([g, list]) => { const og = document.createElement('optgroup'); og.label = g; list.forEach((f) => { const o = new Option(f, f, false, f === current); o.style.fontFamily = `'${f}'`; og.appendChild(o); }); sel.appendChild(og); });
  if (current && !FONTS.includes(current)) sel.appendChild(new Option(current, current, false, true));
  sel.value = current || 'Inter';
}
const WEIGHTS = [['300', 'Light'], ['400', 'Regular'], ['500', 'Medium'], ['600', 'Semi-bold'], ['700', 'Bold'], ['800', 'Extra-bold'], ['900', 'Black']];
const DASHES = [['solid', 'Solid'], ['dash', 'Dashed'], ['dot', 'Dotted'], ['dashdot', 'Dash-dot'], ['long', 'Long dash'], ['double', 'Double']];
const PALETTE = ['#000000', '#ffffff', '#f97316', '#f5b829', '#ea580c', '#0f172a', '#1e293b', '#64748b', '#e2e8f0', '#7c3aed', '#06b6d4', '#16a34a', '#dc2626', '#2563eb', '#db2777', '#0d9488', '#fde68a', '#fef3c7', '#111827', '#9a3412'];
const CHART_COLORS = ['#f97316', '#0ea5e9', '#22c55e', '#a855f7', '#f43f5e', '#eab308', '#14b8a6', '#64748b'];
const TRANSITIONS = [['none', 'None'], ['morph', 'Morph (smooth move between slides)'], ['fade', 'Fade'], ['slide', 'Slide'], ['push', 'Push up'], ['wipe', 'Wipe'], ['zoom', 'Zoom'], ['flip', 'Flip'], ['reveal', 'Reveal'], ['curtain', 'Curtain'], ['origami', 'Origami fold'], ['cube', 'Cube'], ['blur', 'Blur']];
const ANIMS = [['none', 'None'],
  ['fade', 'Entrance · Fade in'], ['up', 'Entrance · Fly in from bottom'], ['left', 'Entrance · Fly in from left'], ['right', 'Entrance · Fly in from right'], ['zoom', 'Entrance · Zoom in'], ['pop', 'Entrance · Pop'], ['wipe', 'Entrance · Wipe'], ['spin', 'Entrance · Spin in'], ['drop', 'Entrance · Drop & bounce'], ['blur', 'Entrance · Blur in'], ['typing', 'Entrance · Typewriter'],
  ['e-pulse', 'Emphasis · Pulse'], ['e-shake', 'Emphasis · Shake'], ['e-grow', 'Emphasis · Grow'], ['e-spin', 'Emphasis · Spin'], ['e-flash', 'Emphasis · Flash'], ['e-glow', 'Emphasis · Glow'],
  ['x-fade', 'Exit · Fade out'], ['x-down', 'Exit · Fly out down'], ['x-left', 'Exit · Fly out left'], ['x-zoom', 'Exit · Zoom out'],
  ['p-right', 'Motion path · Right'], ['p-left', 'Motion path · Left'], ['p-up', 'Motion path · Up'], ['p-down', 'Motion path · Down'], ['p-arc', 'Motion path · Arc'], ['p-loop', 'Motion path · Loop'], ['p-zigzag', 'Motion path · Zig-zag']];
const isEntrance = (t) => t && t !== 'none' && !/^(e|x|p)-/.test(t);
const SHAPES = [['rect', 'fa-square'], ['round', 'fa-square-full'], ['ellipse', 'fa-circle'], ['triangle', 'fa-play fa-rotate-270'], ['rtriangle', 'fa-caret-down fa-rotate-45'], ['diamond', 'fa-diamond'], ['pentagon', 'fa-shield'], ['hexagon', 'fa-cube'], ['star', 'fa-star'], ['arrow', 'fa-arrow-right'], ['larrow', 'fa-arrow-left'], ['chevron', 'fa-chevron-right'], ['line', 'fa-minus'], ['arrowline', 'fa-arrow-right-long'], ['plus', 'fa-plus'], ['callout', 'fa-comment'], ['parallelogram', 'fa-square fa-flip-horizontal'], ['heart', 'fa-heart']];
const ICONS = ['fa-solid fa-star', 'fa-solid fa-check', 'fa-solid fa-xmark', 'fa-solid fa-arrow-right', 'fa-solid fa-arrow-trend-up', 'fa-solid fa-chart-line', 'fa-solid fa-chart-pie', 'fa-solid fa-bullseye', 'fa-solid fa-rocket', 'fa-solid fa-lightbulb', 'fa-solid fa-users', 'fa-solid fa-user', 'fa-solid fa-phone', 'fa-solid fa-envelope', 'fa-solid fa-location-dot', 'fa-solid fa-globe', 'fa-solid fa-cart-shopping', 'fa-solid fa-indian-rupee-sign', 'fa-solid fa-sack-dollar', 'fa-solid fa-gem', 'fa-solid fa-heart', 'fa-solid fa-bolt', 'fa-solid fa-gear', 'fa-solid fa-shield-halved', 'fa-solid fa-clock', 'fa-solid fa-calendar', 'fa-solid fa-camera', 'fa-solid fa-video', 'fa-solid fa-palette', 'fa-solid fa-pen-nib', 'fa-solid fa-code', 'fa-solid fa-mobile-screen', 'fa-solid fa-magnifying-glass', 'fa-solid fa-trophy', 'fa-solid fa-thumbs-up', 'fa-solid fa-handshake', 'fa-brands fa-whatsapp', 'fa-brands fa-instagram', 'fa-brands fa-facebook', 'fa-brands fa-google', 'fa-brands fa-youtube', 'fa-brands fa-linkedin'];

const THEMES = {
  ashtavakra: { name: 'Ashtavakra', bg: { type: 'gradient', color: '#0b0b12', color2: '#1c1208', angle: 135 }, title: { font: 'Sora', color: '#ffffff' }, body: { font: 'Inter', color: '#d6d3d1' }, accent: '#f97316', accent2: '#f5b829', card: '#16161f' },
  light: { name: 'Clean light', bg: { type: 'color', color: '#ffffff' }, title: { font: 'Poppins', color: '#0f172a' }, body: { font: 'Inter', color: '#475569' }, accent: '#f97316', accent2: '#0ea5e9', card: '#f1f5f9' },
  ocean: { name: 'Ocean', bg: { type: 'gradient', color: '#0c4a6e', color2: '#082f49', angle: 160 }, title: { font: 'Montserrat', color: '#ffffff' }, body: { font: 'Inter', color: '#bae6fd' }, accent: '#38bdf8', accent2: '#fbbf24', card: '#0b3b57' },
  forest: { name: 'Forest', bg: { type: 'color', color: '#052e16' }, title: { font: 'Playfair Display', color: '#f0fdf4' }, body: { font: 'Lora', color: '#bbf7d0' }, accent: '#4ade80', accent2: '#fde047', card: '#14532d' },
  corporate: { name: 'Corporate', bg: { type: 'color', color: '#f8fafc' }, title: { font: 'Roboto', color: '#1e3a8a' }, body: { font: 'Roboto', color: '#334155' }, accent: '#2563eb', accent2: '#16a34a', card: '#e2e8f0' },
  bold: { name: 'Bold red', bg: { type: 'color', color: '#111111' }, title: { font: 'Anton', color: '#ffffff' }, body: { font: 'Montserrat', color: '#e5e5e5' }, accent: '#ef4444', accent2: '#facc15', card: '#262626' },
  sunset: { name: 'Sunset', bg: { type: 'gradient', color: '#f97316', color2: '#db2777', angle: 120 }, title: { font: 'Poppins', color: '#ffffff' }, body: { font: 'Poppins', color: '#fff7ed' }, accent: '#fde68a', accent2: '#ffffff', card: '#c2410c' },
  minimal: { name: 'Minimal mono', bg: { type: 'color', color: '#f5f5f4' }, title: { font: 'Bebas Neue', color: '#1c1917' }, body: { font: 'Lora', color: '#44403c' }, accent: '#1c1917', accent2: '#f97316', card: '#e7e5e4' },
};

/* ============================ storage ============================ */
const DB = {
  db: null,
  open() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((res, rej) => { const r = indexedDB.open('ashtavakra-slides', 1); r.onupgradeneeded = () => r.result.createObjectStore('decks', { keyPath: 'id' }); r.onsuccess = () => res((this.db = r.result)); r.onerror = () => rej(r.error); });
  },
  async tx(mode, fn) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction('decks', mode); const q = fn(t.objectStore('decks')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); },
  all() { return this.tx('readonly', (s) => s.getAll()); },
  get(id) { return this.tx('readonly', (s) => s.get(id)); },
  put(d) { return this.tx('readwrite', (s) => s.put(d)); },
  del(id) { return this.tx('readwrite', (s) => s.delete(id)); },
};

/* ============================ html sanitizer ============================ */
const OK_TAGS = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'BR', 'DIV', 'P', 'UL', 'OL', 'LI', 'SPAN', 'FONT']);
function sanitize(html) {
  const tpl = document.createElement('template'); tpl.innerHTML = String(html || '');
  const walk = (node) => {
    Array.from(node.childNodes).forEach((n) => {
      if (n.nodeType === 3) return;
      if (n.nodeType !== 1 || !OK_TAGS.has(n.tagName)) {
        if (n.nodeType === 1 && !['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'TEMPLATE'].includes(n.tagName)) { walk(n); n.replaceWith(...n.childNodes); } else n.remove();
        return;
      }
      const color = n.tagName === 'FONT' ? n.getAttribute('color') : n.style && n.style.color;
      const fw = n.style && n.style.fontWeight, fs = n.style && n.style.fontStyle, td = n.style && n.style.textDecorationLine;
      Array.from(n.attributes).forEach((a) => n.removeAttribute(a.name));
      let el = n;
      if (n.tagName === 'FONT') { el = document.createElement('span'); el.append(...n.childNodes); n.replaceWith(el); }
      if (color && /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\))$/i.test(color.trim())) el.style.color = color.trim();
      if (fw && /^(bold|[5-9]00)$/.test(fw)) el.style.fontWeight = fw;
      if (fs === 'italic') el.style.fontStyle = 'italic';
      if (td && /underline|line-through/.test(td)) el.style.textDecorationLine = td;
      walk(el);
    });
  };
  walk(tpl.content);
  return tpl.innerHTML;
}
const plain = (html) => { const d = document.createElement('div'); d.innerHTML = String(html || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li)>/gi, '\n'); return d.textContent.replace(/​/g, '').replace(/\n+$/, ''); };

/* ============================ model factories ============================ */
let deck = null;
const W = () => deck.w, H = () => deck.h;
const theme = () => THEMES[deck.theme] || THEMES.ashtavakra;
const NO_ANIM = () => ({ type: 'none', dur: 0.7, delay: 0, order: 0, start: 'click' });
function baseEl(type, x, y, w, h, extra = {}) {
  return Object.assign({ id: uid(), type, x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), rot: 0, opacity: 1, locked: false, shadow: false, anim: NO_ANIM() }, extra);
}
function textEl(x, y, w, h, html, s = {}, role) {
  const th = theme(); const isTitle = role === 'title';
  return baseEl('text', x, y, w, h, {
    role, html: sanitize(html),
    font: s.font || (isTitle ? th.title.font : th.body.font), size: s.size || (isTitle ? 88 : 40), color: s.color || (isTitle ? th.title.color : th.body.color),
    bold: s.bold ?? isTitle, italic: !!s.italic, underline: false, align: s.align || 'left', valign: s.valign || 'top', lh: s.lh || 1.25, ls: s.ls || 0, upper: !!s.upper,
    bg: s.bg || '', bgA: s.bgA ?? 1, pad: s.pad ?? 8, radius: s.radius || 0, border: s.border || '', borderW: s.borderW || 0,
  });
}
function shapeEl(shape, x, y, w, h, s = {}) {
  const th = theme(); const isLine = shape === 'line' || shape === 'arrowline';
  return baseEl('shape', x, y, w, h, { shape, fill: s.fill ?? (isLine ? '' : th.accent), fillA: s.fillA ?? 1, stroke: s.stroke ?? (isLine ? th.accent : ''), strokeW: s.strokeW ?? (isLine ? 6 : 0), dash: s.dash || 'solid', radius: s.radius ?? 12, html: s.html || '', font: th.body.font, size: s.size || 36, color: s.color || '#ffffff', bold: !!s.bold, italic: false, underline: false, align: 'center', valign: 'middle', lh: 1.2, ls: 0, pad: 16, role: s.role });
}
function imageEl(asset, x, y, w, h) { return baseEl('image', x, y, w, h, { asset, fit: 'cover', posX: 50, posY: 50, radius: 0, border: '', borderW: 0, flipH: false, flipV: false, f: { brightness: 100, contrast: 100, saturate: 100, grayscale: 0, blur: 0 } }); }
function tableEl(x, y, w, h, rows) {
  const th = theme();
  return baseEl('table', x, y, w, h, { rows: rows || [['Service', 'Detail', 'Price'], ['Website', 'Design + build', '₹25,000'], ['Social media', '12 posts / month', '₹12,000'], ['Ads', 'Meta + Google', '₹10,000']], header: true, font: th.body.font, size: 26, color: th.body.color, headBg: th.accent, headColor: '#ffffff', bodyBg: th.card, stripe: '', borderC: hexA(th.body.color, 0.25), pad: 14, align: 'left' });
}
function chartEl(kind, x, y, w, h) {
  const th = theme(); const pie = kind === 'pie' || kind === 'doughnut';
  return baseEl('chart', x, y, w, h, {
    kind, labels: pie ? ['Instagram', 'Google', 'WhatsApp', 'Referral', 'Other'] : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
    series: pie ? [{ name: 'Leads by source', values: [38, 27, 18, 11, 6], color: th.accent }] : [{ name: 'Leads', values: [42, 58, 71, 88, 102, 130], color: th.accent }, { name: 'Sales', values: [12, 18, 25, 31, 40, 52], color: th.accent2 }],
    legend: true, values: true, grid: true, textColor: th.body.color, size: 22, font: th.body.font,
  });
}
function iconEl(icon, x, y, s) { return baseEl('icon', x, y, s, s, { icon, color: theme().accent }); }
function newSlide(els = [], bg) { return { id: uid(), bg: bg ? clone(bg) : clone(theme().bg), transition: 'fade', notes: '', hidden: false, els }; }

/* ---------- layouts (use current theme) ---------- */
const LAYOUTS = {
  title: { name: 'Title', make: (t = {}) => { const w = W(), h = H(); return [shapeEl('rect', w * 0.08, h * 0.3, Math.round(w / 16), Math.max(6, Math.round(h / 108)), { fill: theme().accent }), textEl(w * 0.08, h * 0.34, w * 0.84, h * 0.3, t.title || 'Presentation title', { size: Math.round(w / 15) }, 'title'), textEl(w * 0.08, h * 0.66, w * 0.7, h * 0.12, t.sub || 'Subtitle · Your name · Date', { size: Math.round(w / 42) }, 'body')]; } },
  content: { name: 'Title + content', make: (t = {}) => { const w = W(), h = H(); return [textEl(w * 0.07, h * 0.08, w * 0.86, h * 0.16, t.title || 'Slide title', { size: Math.round(w / 28) }, 'title'), textEl(w * 0.07, h * 0.28, w * 0.86, h * 0.62, t.body || '<ul><li>First key point</li><li>Second key point</li><li>Third key point</li></ul>', { size: Math.round(w / 44) }, 'body')]; } },
  two: { name: 'Two columns', make: (t = {}) => { const w = W(), h = H(); return [textEl(w * 0.07, h * 0.08, w * 0.86, h * 0.16, t.title || 'Two columns', { size: Math.round(w / 28) }, 'title'), textEl(w * 0.07, h * 0.3, w * 0.41, h * 0.6, t.left || '<b>Left</b><br>Explain the first idea here.', { size: Math.round(w / 48) }, 'body'), textEl(w * 0.52, h * 0.3, w * 0.41, h * 0.6, t.right || '<b>Right</b><br>Explain the second idea here.', { size: Math.round(w / 48) }, 'body')]; } },
  imagetext: { name: 'Image + text', make: (t = {}) => { const w = W(), h = H(); return [shapeEl('round', w * 0.06, h * 0.12, w * 0.42, h * 0.76, { fill: theme().card, radius: 24, html: '<span style="color:#888888">Drop an image here</span>', size: Math.round(w / 60) }), textEl(w * 0.53, h * 0.18, w * 0.41, h * 0.2, t.title || 'Headline', { size: Math.round(w / 30) }, 'title'), textEl(w * 0.53, h * 0.42, w * 0.41, h * 0.45, t.body || 'A short paragraph that explains the image and why it matters to your audience.', { size: Math.round(w / 50) }, 'body')]; } },
  section: { name: 'Section header', make: (t = {}) => { const w = W(), h = H(); return [textEl(w * 0.08, h * 0.2, w * 0.4, h * 0.24, t.num || '01', { size: Math.round(w / 9), color: theme().accent, font: theme().title.font }, 'accent'), textEl(w * 0.08, h * 0.48, w * 0.84, h * 0.2, t.title || 'Section title', { size: Math.round(w / 22) }, 'title'), shapeEl('rect', w * 0.08, h * 0.72, w * 0.12, Math.max(6, Math.round(h / 135)), { fill: theme().accent2 })]; } },
  quote: { name: 'Quote', make: (t = {}) => { const w = W(), h = H(); return [textEl(w * 0.1, h * 0.08, w * 0.2, h * 0.24, '“', { size: Math.round(w / 6), color: theme().accent, font: 'Playfair Display' }, 'accent'), textEl(w * 0.14, h * 0.32, w * 0.72, h * 0.36, t.quote || 'The road may be crooked — the results are straight.', { size: Math.round(w / 30), italic: true, font: 'Playfair Display', align: 'center', valign: 'middle' }, 'title'), textEl(w * 0.14, h * 0.72, w * 0.72, h * 0.08, t.by || '— Ashtavakra Media', { size: Math.round(w / 55), align: 'center' }, 'body')]; } },
  number: { name: 'Big number', make: (t = {}) => { const w = W(), h = H(); return [textEl(w * 0.07, h * 0.14, w * 0.86, h * 0.42, t.num || '3.8×', { size: Math.round(Math.min(w, h * 1.4) / 5), color: theme().accent, align: 'center', valign: 'middle', font: theme().title.font }, 'accent'), textEl(w * 0.12, h * 0.6, w * 0.76, h * 0.22, t.label || 'more leads in 90 days', { size: Math.round(w / 26), align: 'center' }, 'title')]; } },
  stats: { name: 'Three stats', make: (t = {}) => { const w = W(), h = H(); const s = t.stats || [['₹8,450', 'Ad spend'], ['96', 'Leads'], ['₹88', 'Cost per lead']]; const cw = w * 0.26; const out = [textEl(w * 0.07, h * 0.08, w * 0.86, h * 0.16, t.title || 'Results this month', { size: Math.round(w / 28) }, 'title')]; s.forEach(([n, l], i) => { const x = w * 0.07 + i * (cw + w * 0.04); out.push(shapeEl('round', x, h * 0.34, cw, h * 0.46, { fill: theme().card, radius: 28 })); out.push(textEl(x, h * 0.4, cw, h * 0.2, n, { size: Math.round(w / 18), color: theme().accent, align: 'center', valign: 'middle', font: theme().title.font }, 'accent')); out.push(textEl(x, h * 0.62, cw, h * 0.12, l, { size: Math.round(w / 52), align: 'center' }, 'body')); }); return out; } },
  agenda: { name: 'Agenda', make: (t = {}) => { const w = W(), h = H(); const items = t.items || ['Where you are today', 'What we recommend', 'Timeline & budget', 'Next steps']; const out = [textEl(w * 0.07, h * 0.08, w * 0.5, h * 0.16, t.title || 'Agenda', { size: Math.round(w / 28) }, 'title')]; items.forEach((it, i) => { const y = h * 0.3 + i * h * 0.15; out.push(textEl(w * 0.07, y, w * 0.1, h * 0.12, String(i + 1).padStart(2, '0'), { size: Math.round(w / 32), color: theme().accent, font: theme().title.font, valign: 'middle' }, 'accent')); out.push(textEl(w * 0.18, y, w * 0.7, h * 0.12, it, { size: Math.round(w / 40), valign: 'middle' }, 'body')); }); return out; } },
  chart: { name: 'Chart', make: (t = {}) => { const w = W(), h = H(); return [textEl(w * 0.07, h * 0.07, w * 0.86, h * 0.14, t.title || 'Growth over time', { size: Math.round(w / 30) }, 'title'), chartEl(t.kind || 'bar', w * 0.07, h * 0.24, w * 0.86, h * 0.68)]; } },
  thanks: { name: 'Thank you', make: (t = {}) => { const w = W(), h = H(); return [textEl(w * 0.08, h * 0.24, w * 0.84, h * 0.28, t.title || 'Thank you', { size: Math.round(w / 12), align: 'center', valign: 'middle' }, 'title'), textEl(w * 0.15, h * 0.56, w * 0.7, h * 0.18, t.sub || 'ashtavakramedia.agency<br>+91 84629 42003', { size: Math.round(w / 50), align: 'center' }, 'body')]; } },
  process: { name: 'Process steps', smart: true, make: (t = {}) => { const w = W(), h = H(); const steps = t.steps || ['Research', 'Plan', 'Create', 'Launch']; const n = steps.length, gap = w * 0.012, cw = (w * 0.86 - gap * (n - 1)) / n; const out = [textEl(w * 0.07, h * 0.08, w * 0.86, h * 0.16, t.title || 'How we work', { size: Math.round(w / 28) }, 'title')]; steps.forEach((st, i) => { out.push(shapeEl('chevron', w * 0.07 + i * (cw + gap), h * 0.4, cw, h * 0.22, { fill: i % 2 ? theme().accent2 : theme().accent, html: `<b>${esc(st)}</b>`, size: Math.round(w / 60), color: '#ffffff' })); out.push(textEl(w * 0.07 + i * (cw + gap), h * 0.66, cw, h * 0.2, 'Short description of this step.', { size: Math.round(w / 80), align: 'center' }, 'body')); }); return out; } },
  timeline: { name: 'Timeline', smart: true, make: (t = {}) => { const w = W(), h = H(); const items = t.items || [['2022', 'Founded'], ['2023', 'First 50 clients'], ['2024', 'WhatsApp API launch'], ['2025', 'Pan-India team'], ['2026', 'Global clients']]; const out = [textEl(w * 0.07, h * 0.08, w * 0.86, h * 0.16, t.title || 'Our journey', { size: Math.round(w / 28) }, 'title'), shapeEl('line', w * 0.07, h * 0.52, w * 0.86, 20, { stroke: theme().accent, strokeW: 6 })]; const step = (w * 0.86) / (items.length - 1 || 1); items.forEach(([y, l], i) => { const cx = w * 0.07 + i * step, d = Math.round(w / 48); out.push(shapeEl('ellipse', cx - d / 2, h * 0.52 + 10 - d / 2, d, d, { fill: theme().accent2 })); const up = i % 2 === 0; out.push(textEl(cx - w * 0.08, up ? h * 0.3 : h * 0.6, w * 0.16, h * 0.18, `<b>${esc(y)}</b><br>${esc(l)}`, { size: Math.round(w / 70), align: 'center', valign: up ? 'bottom' : 'top' }, 'body')); }); return out; } },
  team: { name: 'Meet the team', smart: true, make: (t = {}) => { const w = W(), h = H(); const ppl = t.people || [['Name Surname', 'Founder'], ['Name Surname', 'Ads lead'], ['Name Surname', 'Designer'], ['Name Surname', 'Developer']]; const n = ppl.length, cw = (w * 0.86) / n, d = Math.min(cw * 0.7, h * 0.32); const out = [textEl(w * 0.07, h * 0.08, w * 0.86, h * 0.16, t.title || 'Meet the team', { size: Math.round(w / 28) }, 'title')]; ppl.forEach(([nm, rl], i) => { const cx = w * 0.07 + cw * i + cw / 2; out.push(shapeEl('ellipse', cx - d / 2, h * 0.3, d, d, { fill: theme().card, html: '<span style="color:#888888">Drop an image</span>', size: Math.round(w / 90), radius: 9999, stroke: theme().accent, strokeW: 6 })); out.push(textEl(cx - cw / 2, h * 0.3 + d + h * 0.03, cw, h * 0.08, `<b>${esc(nm)}</b>`, { size: Math.round(w / 64), align: 'center' }, 'body')); out.push(textEl(cx - cw / 2, h * 0.3 + d + h * 0.1, cw, h * 0.07, esc(rl), { size: Math.round(w / 80), align: 'center', color: theme().accent }, 'accent')); }); return out; } },
  pyramid: { name: 'Pyramid', smart: true, make: (t = {}) => { const w = W(), h = H(); const lv = t.levels || ['Loyal customers', 'Leads', 'Website visitors', 'Ad reach']; const out = [textEl(w * 0.07, h * 0.08, w * 0.86, h * 0.16, t.title || 'Marketing funnel', { size: Math.round(w / 28) }, 'title')]; const lh = (h * 0.64) / lv.length; lv.forEach((l, i) => { const ww = w * (0.24 + (0.56 * (i + 1)) / lv.length); out.push(shapeEl('round', (w - ww) / 2, h * 0.28 + i * lh, ww, lh * 0.88, { fill: i % 2 ? theme().accent2 : theme().accent, radius: 14, html: `<b>${esc(l)}</b>`, size: Math.round(w / 64), color: '#ffffff' })); }); return out; } },
  cycle: { name: 'Cycle', smart: true, make: (t = {}) => { const w = W(), h = H(); const it = t.items || ['Plan', 'Create', 'Publish', 'Measure']; const out = [textEl(w * 0.07, h * 0.06, w * 0.86, h * 0.14, t.title || 'Our growth loop', { size: Math.round(w / 28) }, 'title')]; const cx = w / 2, cy = h * 0.58, R = Math.min(w, h) * 0.26, d = Math.min(w, h) * 0.2; out.push(shapeEl('ellipse', cx - R, cy - R, R * 2, R * 2, { fill: '', stroke: theme().accent, strokeW: 4, dash: 'dash' })); it.forEach((l, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / it.length; out.push(shapeEl('ellipse', cx + R * Math.cos(a) - d / 2, cy + R * Math.sin(a) - d / 2, d, d, { fill: i % 2 ? theme().accent2 : theme().accent, html: `<b>${esc(l)}</b>`, size: Math.round(w / 70), color: '#ffffff' })); }); return out; } },
  compare: { name: 'Compare (pros / cons)', smart: true, make: (t = {}) => { const w = W(), h = H(); return [textEl(w * 0.07, h * 0.08, w * 0.86, h * 0.16, t.title || 'Before vs after', { size: Math.round(w / 28) }, 'title'), shapeEl('round', w * 0.07, h * 0.3, w * 0.41, h * 0.12, { fill: '#dc2626', radius: 18, html: '<b>Before</b>', size: Math.round(w / 50), color: '#ffffff' }), textEl(w * 0.07, h * 0.45, w * 0.41, h * 0.45, '<ul><li>No tracking</li><li>Expensive leads</li><li>Slow website</li></ul>', { size: Math.round(w / 56) }, 'body'), shapeEl('round', w * 0.52, h * 0.3, w * 0.41, h * 0.12, { fill: '#16a34a', radius: 18, html: '<b>After</b>', size: Math.round(w / 50), color: '#ffffff' }), textEl(w * 0.52, h * 0.45, w * 0.41, h * 0.45, '<ul><li>Every rupee tracked</li><li>40% cheaper leads</li><li>1-second website</li></ul>', { size: Math.round(w / 56) }, 'body')]; } },
  blank: { name: 'Blank', make: () => [] },
};

/* ---------- templates ---------- */
const monthYear = () => new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
const TEMPLATES = [
  { id: 'blank', name: 'Blank presentation', size: '16:9', theme: 'light', slides: [['title']] },
  { id: 'pitch', name: 'Agency proposal', size: '16:9', theme: 'ashtavakra', slides: [
    ['title', { title: 'Growth proposal for <span style="color:#f97316">Your Brand</span>', sub: 'Prepared by Ashtavakra Media · ' + monthYear() }],
    ['agenda', {}], ['content', { title: 'Where you are today', body: '<ul><li>Strong product, low online visibility</li><li>Ads running without tracking</li><li>Website slow on mobile</li><li>No follow-up system for leads</li></ul>' }],
    ['section', { num: '02', title: 'Our recommendation' }], ['two', { title: 'The plan', left: '<b>Month 1 — Foundation</b><br>Brand refresh, fast website, GA4 tracking, WhatsApp API.', right: '<b>Month 2–3 — Growth</b><br>Meta + Google ads, reels every week, SEO &amp; Google Maps.' }],
    ['stats', { title: 'What we aim for in 90 days', stats: [['3×', 'More enquiries'], ['−40%', 'Cost per lead'], ['24/7', 'Live dashboard']] }],
    ['chart', { title: 'Projected leads per month' }], ['quote', {}], ['thanks', {}],
  ] },
  { id: 'report', name: 'Monthly ads report', size: '16:9', theme: 'corporate', slides: [
    ['title', { title: 'Monthly performance report', sub: 'Client name · ' + monthYear() }],
    ['stats', { title: 'Headline numbers' }], ['chart', { title: 'Leads vs sales', kind: 'line' }], ['chart', { title: 'Leads by source', kind: 'pie' }],
    ['content', { title: 'What worked', body: '<ul><li>Reels with customer stories had 2× CTR</li><li>Weekend campaigns brought cheaper leads</li></ul>' }],
    ['content', { title: 'Next month', body: '<ol><li>Scale the best ad set by 30%</li><li>Launch Google Maps posts</li><li>Test a new offer</li></ol>' }], ['thanks', {}],
  ] },
  { id: 'carousel', name: 'Instagram carousel', size: '1:1', theme: 'sunset', slides: [
    ['number', { num: '5', label: 'mistakes killing your ads' }], ['section', { num: '01', title: 'No clear offer' }], ['section', { num: '02', title: 'Targeting everyone' }], ['section', { num: '03', title: 'No tracking' }], ['section', { num: '04', title: 'Slow landing page' }], ['section', { num: '05', title: 'No follow-up' }], ['thanks', { title: 'Save &amp; share', sub: '@ashtavakramedia' }],
  ] },
  { id: 'onboarding', name: 'Client onboarding', size: '16:9', theme: 'ocean', slides: [
    ['title', { title: 'Welcome aboard!', sub: 'How we will work together' }], ['agenda', { title: 'What happens next', items: ['Kick-off call', 'Access & assets', 'First deliverables', 'Monthly reviews'] }],
    ['two', { title: 'What we need from you', left: '<ul><li>Logo &amp; brand files</li><li>Ad account access</li></ul>', right: '<ul><li>Product photos</li><li>Offer &amp; prices</li></ul>' }], ['content', { title: 'Your client dashboard', body: '<ul><li>Projects &amp; live ad results</li><li>Invoices &amp; payments</li><li>Meetings &amp; live support</li></ul>' }], ['thanks', {}],
  ] },
];
function makeDeck(tpl) {
  const [w, h] = SIZES[tpl.size] || SIZES['16:9'];
  deck = { id: uid(), name: tpl.id === 'blank' ? 'Untitled presentation' : tpl.name, size: tpl.size, w, h, theme: tpl.theme, assets: {}, slides: [], createdAt: Date.now(), updatedAt: Date.now() };
  deck.slides = tpl.slides.map(([lay, t]) => newSlide(LAYOUTS[lay].make(t || {})));
  return deck;
}

/* ============================ rendering ============================ */
function bgCss(bg) {
  if (!bg) return '#ffffff';
  if (bg.type === 'gradient') return `linear-gradient(${bg.angle ?? 135}deg, ${bg.color}, ${bg.color2})`;
  if (bg.type === 'image' && bg.asset && deck.assets[bg.asset]) return `${bg.dim ? `linear-gradient(rgba(0,0,0,${bg.dim}),rgba(0,0,0,${bg.dim})), ` : ''}url("${deck.assets[bg.asset]}") center/cover no-repeat, ${bg.color || '#000'}`;
  return bg.color || '#ffffff';
}
function shapeSvg(e) {
  const w = e.w, h = e.h, s = e.shape;
  const gid = 'g' + e.id;
  const useGrad = e.fill && e.fill2 && e.fillType === 'gradient';
  const fill = !e.fill ? 'none' : useGrad ? `url(#${gid})` : hexA(e.fill, e.fillA ?? 1);
  const sw = e.strokeW || 0;
  const dash = { dash: `stroke-dasharray="${sw * 3} ${sw * 2}"`, dot: `stroke-dasharray="0.1 ${sw * 2}" stroke-linecap="round"`, dashdot: `stroke-dasharray="${sw * 4} ${sw * 1.6} 0.1 ${sw * 1.6}" stroke-linecap="round"`, long: `stroke-dasharray="${sw * 8} ${sw * 3}"` }[e.dash] || '';
  const st = e.stroke && sw ? `stroke="${e.stroke}" stroke-width="${sw}" ${dash}` : '';
  const P = (d) => `<path d="${d}" fill="${fill}" ${st} stroke-linejoin="round"/>`;
  const poly = (pts) => P('M' + pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' L') + ' Z');
  const reg = (n, r0 = -90) => Array.from({ length: n }, (_, i) => { const a = ((r0 + (360 / n) * i) * Math.PI) / 180; return [w / 2 + (w / 2) * Math.cos(a), h / 2 + (h / 2) * Math.sin(a)]; });
  let inner = '';
  switch (s) {
    case 'rect': inner = `<rect width="${w}" height="${h}" fill="${fill}" ${st}/>`; break;
    case 'round': { const r = Math.min(e.radius ?? 12, w / 2, h / 2); inner = `<rect width="${w}" height="${h}" rx="${r}" fill="${fill}" ${st}/>`; break; }
    case 'ellipse': inner = `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${w / 2}" ry="${h / 2}" fill="${fill}" ${st}/>`; break;
    case 'triangle': inner = poly([[w / 2, 0], [w, h], [0, h]]); break;
    case 'rtriangle': inner = poly([[0, 0], [0, h], [w, h]]); break;
    case 'diamond': inner = poly([[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]]); break;
    case 'pentagon': inner = poly(reg(5)); break;
    case 'hexagon': inner = poly(reg(6, 0)); break;
    case 'star': inner = poly(Array.from({ length: 10 }, (_, i) => { const a = ((-90 + 36 * i) * Math.PI) / 180, r = i % 2 ? 0.42 : 1; return [w / 2 + (w / 2) * r * Math.cos(a), h / 2 + (h / 2) * r * Math.sin(a)]; })); break;
    case 'arrow': inner = poly([[0, h * 0.3], [w * 0.62, h * 0.3], [w * 0.62, 0], [w, h / 2], [w * 0.62, h], [w * 0.62, h * 0.7], [0, h * 0.7]]); break;
    case 'larrow': inner = poly([[w, h * 0.3], [w * 0.38, h * 0.3], [w * 0.38, 0], [0, h / 2], [w * 0.38, h], [w * 0.38, h * 0.7], [w, h * 0.7]]); break;
    case 'chevron': inner = poly([[0, 0], [w * 0.72, 0], [w, h / 2], [w * 0.72, h], [0, h], [w * 0.28, h / 2]]); break;
    case 'plus': inner = poly([[w * 0.35, 0], [w * 0.65, 0], [w * 0.65, h * 0.35], [w, h * 0.35], [w, h * 0.65], [w * 0.65, h * 0.65], [w * 0.65, h], [w * 0.35, h], [w * 0.35, h * 0.65], [0, h * 0.65], [0, h * 0.35], [w * 0.35, h * 0.35]]); break;
    case 'parallelogram': inner = poly([[w * 0.22, 0], [w, 0], [w * 0.78, h], [0, h]]); break;
    case 'callout': { const r = Math.min(24, w / 4, h / 4), bh = h * 0.78; inner = P(`M${r},0 H${w - r} Q${w},0 ${w},${r} V${bh - r} Q${w},${bh} ${w - r},${bh} H${w * 0.38} L${w * 0.2},${h} L${w * 0.24},${bh} H${r} Q0,${bh} 0,${bh - r} V${r} Q0,0 ${r},0 Z`); break; }
    case 'heart': inner = P(`M${w / 2},${h} C${w * 0.1},${h * 0.7} 0,${h * 0.45} 0,${h * 0.28} C0,${h * 0.08} ${w * 0.18},0 ${w * 0.3},0 C${w * 0.4},0 ${w * 0.47},${h * 0.06} ${w / 2},${h * 0.16} C${w * 0.53},${h * 0.06} ${w * 0.6},0 ${w * 0.7},0 C${w * 0.82},0 ${w},${h * 0.08} ${w},${h * 0.28} C${w},${h * 0.45} ${w * 0.9},${h * 0.7} ${w / 2},${h} Z`); break;
    case 'line': inner = `<line x1="0" y1="${h / 2}" x2="${w}" y2="${h / 2}" stroke="${e.stroke || '#000'}" stroke-width="${sw || 4}" ${dash} stroke-linecap="round"/>`; break;
    case 'arrowline': { const lw = sw || 4, hl = Math.min(w * 0.3, lw * 5); inner = `<line x1="0" y1="${h / 2}" x2="${w - hl * 0.8}" y2="${h / 2}" stroke="${e.stroke || '#000'}" stroke-width="${lw}" ${dash} stroke-linecap="round"/><path d="M${w - hl},${h / 2 - hl * 0.6} L${w},${h / 2} L${w - hl},${h / 2 + hl * 0.6} Z" fill="${e.stroke || '#000'}"/>`; break; }
  }
  let defs = '';
  if (useGrad) { const a = (((e.fillAng ?? 90) - 90) * Math.PI) / 180; const x = Math.cos(a) / 2, y = Math.sin(a) / 2; defs = `<defs><linearGradient id="${gid}" x1="${0.5 - x}" y1="${0.5 - y}" x2="${0.5 + x}" y2="${0.5 + y}"><stop offset="0" stop-color="${hexA(e.fill, e.fillA ?? 1)}"/><stop offset="1" stop-color="${hexA(e.fill2, e.fillA ?? 1)}"/></linearGradient></defs>`; }
  // double outline: draw the same outline again, thinner, in the fill colour
  if (e.dash === 'double' && sw >= 3 && e.stroke) inner += inner.replace(/fill="[^"]*"/g, 'fill="none"').replace(/stroke-width="[\d.]+"/g, `stroke-width="${sw / 3}"`).replace(/stroke="[^"]*"/g, `stroke="${e.fill ? hexA(e.fill, 1) : '#ffffff'}"`);
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" style="position:absolute;inset:0;overflow:visible">${defs}${inner}</svg>`;
}
function chartSvg(e) {
  const w = e.w, h = e.h, fs = e.size || 22, tc = e.textColor || '#333333', font = e.font || 'Inter';
  const gridC = /^#/.test(tc) ? hexA(tc, 0.15) : 'rgba(128,128,128,.2)';
  const T = (x, y, t, a = 'middle', extra = '') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${a}" font-size="${fs}" fill="${tc}" font-family="${esc(font)}" ${extra}>${esc(t)}</text>`;
  const S = e.series.length ? e.series : [{ name: 'Series', values: [], color: '#999999' }];
  let out = ''; let top = 10;
  const pie = e.kind === 'pie' || e.kind === 'doughnut';
  if (e.legend && !pie) { let lx = 10; S.forEach((s, i) => { out += `<rect x="${lx}" y="${top}" width="${fs * 0.8}" height="${fs * 0.8}" rx="3" fill="${s.color || CHART_COLORS[i]}"/>` + T(lx + fs * 1.1, top + fs * 0.75, s.name, 'start'); lx += fs * 1.8 + String(s.name).length * fs * 0.6; }); top += fs * 2; }
  if (pie) {
    const vals = S[0].values.map((v) => Math.max(0, +v || 0)); const tot = vals.reduce((a, b) => a + b, 0) || 1;
    const legendW = e.legend ? Math.min(w * 0.42, fs * 12) : 0;
    const r = Math.max(10, Math.min((w - legendW) / 2, h / 2) - 10), cx = (w - legendW) / 2, cy = h / 2; let a0 = -Math.PI / 2;
    vals.forEach((v, i) => {
      const a1 = a0 + (v / tot) * Math.PI * 2; const large = a1 - a0 > Math.PI ? 1 : 0; const col = CHART_COLORS[i % CHART_COLORS.length];
      if (v / tot >= 0.999) out += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${col}"/>`;
      else if (v > 0) out += `<path d="M${cx},${cy} L${cx + r * Math.cos(a0)},${cy + r * Math.sin(a0)} A${r},${r} 0 ${large} 1 ${cx + r * Math.cos(a1)},${cy + r * Math.sin(a1)} Z" fill="${col}"/>`;
      if (e.values && v > 0) { const am = (a0 + a1) / 2, rr = e.kind === 'doughnut' ? r * 0.78 : r * 0.62; out += T(cx + rr * Math.cos(am), cy + rr * Math.sin(am) + fs * 0.35, Math.round((v / tot) * 100) + '%', 'middle', 'font-weight="700" fill="#ffffff"'); }
      a0 = a1;
    });
    if (e.kind === 'doughnut') out = out.replace(/<path d="M([\d.]+),([\d.]+)/g, (m) => m) + '';
    if (e.legend) e.labels.forEach((l, i) => { const y = cy - (e.labels.length * fs * 1.5) / 2 + i * fs * 1.5; out += `<rect x="${w - legendW + 10}" y="${y}" width="${fs * 0.8}" height="${fs * 0.8}" rx="3" fill="${CHART_COLORS[i % CHART_COLORS.length]}"/>` + T(w - legendW + 10 + fs * 1.2, y + fs * 0.75, l, 'start'); });
    const mask = e.kind === 'doughnut' ? `<defs><mask id="m${e.id}"><rect width="${w}" height="${h}" fill="#fff"/><circle cx="${cx}" cy="${cy}" r="${r * 0.55}" fill="#000"/></mask></defs>` : '';
    return `<svg viewBox="0 0 ${w} ${h}" style="position:absolute;inset:0">${mask}<g ${e.kind === 'doughnut' ? `mask="url(#m${e.id})"` : ''}>${out}</g></svg>`;
  }
  const all = S.flatMap((s) => s.values.map((v) => +v || 0)); const max = Math.max(1, ...all) * 1.12;
  const horiz = e.kind === 'hbar';
  const left = horiz ? Math.min(w * 0.3, Math.max(1, ...e.labels.map((l) => String(l).length)) * fs * 0.6 + 16) : fs * 3, right = 16, bottom = horiz ? 10 : fs * 2, pw = Math.max(10, w - left - right), ph = Math.max(10, h - top - bottom);
  const n = e.labels.length || 1;
  if (e.grid) for (let i = 0; i <= 4; i++) {
    const v = (max / 4) * i;
    if (horiz) { const x = left + (v / max) * pw; out += `<line x1="${x}" y1="${top}" x2="${x}" y2="${top + ph}" stroke="${gridC}"/>`; }
    else { const y = top + ph - (v / max) * ph; out += `<line x1="${left}" y1="${y}" x2="${left + pw}" y2="${y}" stroke="${gridC}"/>` + T(left - 8, y + fs * 0.35, Math.round(v), 'end', 'opacity=".7"'); }
  }
  if (e.kind === 'line') {
    S.forEach((s, si) => {
      const col = s.color || CHART_COLORS[si];
      const pts = e.labels.map((_, i) => [left + (pw * (i + 0.5)) / n, top + ph - ((+s.values[i] || 0) / max) * ph]);
      out += `<polyline points="${pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${col}" stroke-width="${Math.max(3, fs / 5)}" stroke-linejoin="round" stroke-linecap="round"/>`;
      pts.forEach((p, i) => { out += `<circle cx="${p[0]}" cy="${p[1]}" r="${Math.max(4, fs / 4)}" fill="${col}"/>`; if (e.values) out += T(p[0], p[1] - fs * 0.6, s.values[i] ?? '', 'middle', 'font-weight="600"'); });
    });
  } else {
    const gw = (horiz ? ph : pw) / n, bw = (gw * 0.72) / S.length;
    e.labels.forEach((l, i) => S.forEach((s, si) => {
      const v = +s.values[i] || 0, len = (v / max) * (horiz ? pw : ph), col = s.color || CHART_COLORS[si];
      if (horiz) { const y = top + i * gw + gw * 0.14 + si * bw; out += `<rect x="${left}" y="${y}" width="${Math.max(0, len)}" height="${bw * 0.9}" rx="4" fill="${col}"/>`; if (e.values) out += T(left + len + 8, y + bw * 0.45 + fs * 0.35, v, 'start', 'font-weight="600"'); }
      else { const x = left + i * gw + gw * 0.14 + si * bw; out += `<rect x="${x}" y="${top + ph - len}" width="${bw * 0.9}" height="${Math.max(0, len)}" rx="4" fill="${col}"/>`; if (e.values) out += T(x + bw * 0.45, top + ph - len - 8, v, 'middle', 'font-weight="600"'); }
    }));
  }
  e.labels.forEach((l, i) => { out += horiz ? T(left - 10, top + i * (ph / n) + ph / n / 2 + fs * 0.35, l, 'end') : T(left + (pw * (i + 0.5)) / n, h - fs * 0.5, l); });
  return `<svg viewBox="0 0 ${w} ${h}" style="position:absolute;inset:0">${out}</svg>`;
}
/* effects shared by every element: custom shadow + glow */
function fxFilter(e) {
  const f = [];
  if (e.shadow) { const sh = e.sh || {}; f.push(`drop-shadow(${sh.x ?? 0}px ${sh.y ?? 14}px ${sh.b ?? 24}px ${hexA(sh.c || '#000000', sh.a ?? 0.35)})`); }
  if (e.glow && e.glow.on) f.push(`drop-shadow(0 0 ${e.glow.s ?? 18}px ${hexA(e.glow.c || '#f97316', e.glow.a ?? 0.9)})`);
  return f.length ? `filter:${f.join(' ')};` : '';
}
function borderCss(c, w, st) { if (!c || !w) return ''; const css = { dash: 'dashed', dot: 'dotted', dashdot: 'dashed', long: 'dashed', double: 'double' }[st] || 'solid'; return `${w}px ${st === 'double' ? 'double' : css} ${c}`; }
function textFx(e) {
  let css = '';
  if (e.tStroke && e.tStrokeW) css += `-webkit-text-stroke:${e.tStrokeW}px ${e.tStroke};paint-order:stroke fill;`;
  if (e.tShadow && e.tShadow.on) { const t = e.tShadow; css += `text-shadow:${t.x ?? 4}px ${t.y ?? 4}px ${t.b ?? 0}px ${hexA(t.c || '#000000', t.a ?? 0.6)};`; }
  if (e.grad && e.grad.on) css += `background:linear-gradient(${e.grad.ang ?? 90}deg, ${e.color}, ${e.grad.c2 || '#f5b829'});-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;`;
  if (e.hl) css += `--hl:${e.hl};`;
  return css;
}
function textCss(e) {
  return `font-family:'${e.font}',sans-serif;font-size:${e.size}px;color:${e.color};font-weight:${e.weight || (e.bold ? 700 : 400)};${textFx(e)}font-style:${e.italic ? 'italic' : 'normal'};text-decoration:${e.underline ? 'underline' : 'none'};text-align:${e.align};line-height:${e.lh};letter-spacing:${e.ls || 0}px;justify-content:${{ top: 'flex-start', middle: 'center', bottom: 'flex-end' }[e.valign] || 'flex-start'};padding:${e.pad ?? 8}px;${e.upper ? 'text-transform:uppercase;' : ''}`;
}
function elNode(e) {
  const d = mk('div', `el t-${e.type}${e.locked ? ' locked' : ''}`);
  d.dataset.id = e.id;
  d.style.cssText = `left:${e.x}px;top:${e.y}px;width:${e.w}px;height:${e.h}px;transform:rotate(${e.rot || 0}deg);opacity:${e.opacity ?? 1};${fxFilter(e)}${e.blend && e.blend !== 'normal' ? `mix-blend-mode:${e.blend};` : ''}`;
  if (e.type === 'text') {
    if (e.bg) d.style.background = hexA(e.bg, e.bgA ?? 1);
    d.style.borderRadius = (e.radius || 0) + 'px';
    if (e.border && e.borderW) d.style.border = borderCss(e.border, e.borderW, e.borderS);
    d.innerHTML = `<div class="tx" style="${textCss(e)}">${e.html}</div>`;
  } else if (e.type === 'shape') {
    d.innerHTML = shapeSvg(e) + (e.html ? `<div class="tx" style="position:absolute;inset:0;${textCss(e)}">${e.html}</div>` : '');
  } else if (e.type === 'image') {
    const f = e.f || {};
    const src = deck.assets[e.asset] || '';
    d.style.borderRadius = (e.radius || 0) + 'px'; d.style.overflow = 'hidden';
    if (e.border && e.borderW) d.style.border = borderCss(e.border, e.borderW, e.borderS);
    d.innerHTML = `<img alt="" src="${src}" style="object-fit:${e.fit};object-position:${e.posX}% ${e.posY}%;filter:brightness(${f.brightness}%) contrast(${f.contrast}%) saturate(${f.saturate}%) grayscale(${f.grayscale}%) blur(${f.blur}px);transform:scale(${e.flipH ? -1 : 1},${e.flipV ? -1 : 1})">`;
  } else if (e.type === 'table') {
    const rows = e.rows.map((r, ri) => `<tr>${r.map((c, ci) => { const head = e.header && ri === 0; const bg = head ? e.headBg : e.stripe && ri % 2 === 0 ? e.stripe : e.bodyBg; return `<td data-r="${ri}" data-c="${ci}" style="padding:${e.pad}px;border:${e.borderW ?? 1}px ${e.borderS === 'dash' ? 'dashed' : e.borderS === 'dot' ? 'dotted' : 'solid'} ${e.borderC};background:${bg || 'transparent'};color:${head ? e.headColor : e.color};font-weight:${head ? 700 : 400};text-align:${e.align}">${c}</td>`; }).join('')}</tr>`).join('');
    d.innerHTML = `<table style="font-family:'${e.font}',sans-serif;font-size:${e.size}px;border-radius:${e.radius || 0}px;overflow:hidden">${rows}</table>`;
  } else if (e.type === 'camera') {
    d.style.borderRadius = e.shape === 'circle' ? '50%' : e.shape === 'round' ? '24px' : '0'; d.style.overflow = 'hidden'; d.style.background = '#111';
    if (e.border && e.borderW) d.style.border = borderCss(e.border, e.borderW, e.borderS);
    d.innerHTML = `<div class="cam-ph"><i class="fa-solid fa-video"></i><span>Live camera<br><small>shows in the slide show</small></span></div>`;
    if (camStream) { const v = document.createElement('video'); v.autoplay = true; v.muted = true; v.playsInline = true; v.srcObject = camStream; v.className = 'cam-v'; if (e.mirror !== false) v.style.transform = 'scaleX(-1)'; d.appendChild(v); }
  } else if (e.type === 'media') {
    const src = deck.assets[e.asset] || '';
    d.style.borderRadius = (e.radius || 0) + 'px'; d.style.overflow = 'hidden';
    if (e.border && e.borderW) d.style.border = borderCss(e.border, e.borderW, e.borderS);
    const frag = e.tStart || e.tEnd ? `#t=${e.tStart || 0}${e.tEnd ? ',' + e.tEnd : ''}` : '';
    d.innerHTML = e.kind === 'audio' ? `<div class="aud-ph"><i class="fa-solid fa-volume-high"></i><span>${esc(e.name || 'Audio')}</span></div><audio preload="metadata" src="${src}${frag}"></audio>` : `<video preload="metadata" muted playsinline src="${src}${frag}" style="width:100%;height:100%;object-fit:${e.fit || 'cover'}"></video>`;
  } else if (e.type === 'zoom') {
    const target = deck.slides.find((x) => x.id === e.target);
    d.style.borderRadius = (e.radius ?? 16) + 'px'; d.style.overflow = 'hidden'; d.style.cursor = 'pointer';
    d.style.border = borderCss(e.border || theme().accent, e.borderW ?? 4, 'solid') || 'none';
    if (target && !renderSlide.depth) { const r = mk('div', 'slide-root'); r.style.boxShadow = 'none'; renderSlide.depth = 1; try { renderSlide(target, r, e.w / W()); } finally { renderSlide.depth = 0; } d.appendChild(r); }
    else d.innerHTML = `<div class="cam-ph"><i class="fa-solid fa-magnifying-glass-plus"></i><span>${target ? 'Slide zoom' : 'Slide deleted'}</span></div>`;
  } else if (e.type === 'chart') {
    if (e.bg) d.style.background = hexA(e.bg, e.bgA ?? 1);
    d.style.borderRadius = (e.radius || 0) + 'px';
    if (e.border && e.borderW) d.style.border = borderCss(e.border, e.borderW, e.borderS);
    d.innerHTML = chartSvg(e);
  } else if (e.type === 'icon') {
    if (e.bg) { d.style.background = hexA(e.bg, e.bgA ?? 1); d.style.borderRadius = (e.radius ?? 999) + 'px'; }
    if (e.border && e.borderW) d.style.border = borderCss(e.border, e.borderW, e.borderS);
    const ist = e.iStroke && e.iStrokeW ? `-webkit-text-stroke:${e.iStrokeW}px ${e.iStroke};` : '';
    const ifill = e.grad && e.grad.on ? `background:linear-gradient(${e.grad.ang ?? 90}deg, ${e.color}, ${e.grad.c2 || '#f5b829'});-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;` : '';
    d.innerHTML = `<div style="width:100%;height:100%;display:grid;place-items:center;color:${e.color};font-size:${Math.min(e.w, e.h) * (e.bg ? 0.56 : 0.86)}px;line-height:1"><i class="${esc(e.icon)}" style="${ist}${ifill}"></i></div>`;
  }
  return d;
}
function renderSlide(s, root, scale = 1) {
  root.style.width = W() + 'px'; root.style.height = H() + 'px';
  root.style.transform = `scale(${scale})`;
  root.style.background = bgCss(s.bg);
  root.textContent = '';
  s.els.forEach((e) => root.appendChild(elNode(e)));
  masterNodes(s).forEach((n) => root.appendChild(n));
  return root;
}
let camStream = null;
function masterNodes(s) {
  const m = deck.master; if (!m || s.noMaster) return [];
  const out = [], pad = Math.round(W() * 0.03), col = m.color || hexA(theme().body.color, 0.75), font = m.font || theme().body.font, fs = Math.round(W() / 90);
  if (m.logo && deck.assets[m.logo]) {
    const img = mk('img', 'master'); img.alt = ''; img.src = deck.assets[m.logo]; const hgt = m.size || 90;
    img.style.cssText = `position:absolute;height:${hgt}px;width:auto;${m.pos && m.pos[0] === 'b' ? 'bottom' : 'top'}:${pad}px;${m.pos && m.pos[1] === 'l' ? 'left' : 'right'}:${pad}px;opacity:${m.logoA ?? 1}`;
    out.push(img);
  }
  const idx = deck.slides.indexOf(s);
  const txt = (html, css) => { const t = mk('div', 'master', html); t.style.cssText = `position:absolute;bottom:${pad * 0.7}px;font:600 ${fs}px '${font}',sans-serif;color:${col};${css}`; return t; };
  if (m.footer) out.push(txt(esc(m.footer), 'left:0;right:0;text-align:center'));
  if (m.numbers && idx >= 0 && !(idx === 0 && m.skipFirst)) out.push(txt(String(idx + 1), m.pos === 'br' ? `left:${pad}px` : `right:${pad}px`));
  if (m.bar) { const b = mk('div', 'master'); b.style.cssText = `position:absolute;left:0;right:0;bottom:0;height:${Math.max(6, Math.round(H() / 120))}px;background:linear-gradient(90deg,${theme().accent},${theme().accent2})`; out.push(b); }
  return out;
}

/* ============================ editor state ============================ */
let cur = 0, sel = new Set(), zoom = 1, fit = true, gridOn = false, editing = null, clipboard = null;
const undoStack = [], redoStack = [];
const slide = () => deck.slides[cur];
const getEl = (id) => slide().els.find((e) => e.id === id);
const selected = () => slide().els.filter((e) => sel.has(e.id));
function snap() { return JSON.stringify({ slides: deck.slides, theme: deck.theme, w: deck.w, h: deck.h, size: deck.size, name: deck.name }); }
function pushHistory() { undoStack.push(snap()); if (undoStack.length > 120) undoStack.shift(); redoStack.length = 0; updUndo(); }
function restore(s) { const o = JSON.parse(s); Object.assign(deck, o); cur = Math.min(cur, deck.slides.length - 1); sel.clear(); fit = true; applyZoom(); refreshAll(); save(); }
function undo() { if (!undoStack.length) return; stopEdit(); redoStack.push(snap()); restore(undoStack.pop()); updUndo(); }
function redo() { if (!redoStack.length) return; stopEdit(); undoStack.push(snap()); restore(redoStack.pop()); updUndo(); }
function updUndo() { $('#undo').disabled = !undoStack.length; $('#redo').disabled = !redoStack.length; }
function commit(fn, opts = {}) { pushHistory(); fn(); if (opts.thumbs !== false) refreshAll(); else { drawStage(); drawOverlay(); renderInspector(); } save(); }
let saveT;
function save() {
  $('#save-status').textContent = 'Saving…';
  clearTimeout(saveT);
  saveT = setTimeout(async () => { if (!deck) return; deck.updatedAt = Date.now(); try { await DB.put(deck); $('#save-status').textContent = 'Saved on this computer'; } catch { $('#save-status').textContent = '⚠ Could not save (storage full or blocked)'; } }, 600);
}
function refreshAll() { renderThumbs(); drawStage(); drawOverlay(); renderInspector(); syncToolbar(); $('#notes').value = slide().notes || ''; $('#deck-name').value = deck.name; }

/* ============================ stage ============================ */
const stage = () => $('#stage');
function computeFit() { const ws = $('#workspace').getBoundingClientRect(); return Math.max(0.05, Math.min((ws.width - 60) / W(), (ws.height - 60) / H())); }
function applyZoom() {
  if (!deck) return;
  if (fit) zoom = computeFit();
  const holder = $('#stage-holder');
  holder.style.width = W() * zoom + 'px'; holder.style.height = H() * zoom + 'px';
  stage().style.transform = `scale(${zoom})`;
  $('#z-val').textContent = Math.round(zoom * 100) + '%';
  drawOverlay();
}
function drawStage() {
  const st = stage();
  renderSlide(slide(), st, zoom);
  if (gridOn) { const g = W() / 24; st.style.backgroundImage = `linear-gradient(rgba(127,127,127,.25) 1px, transparent 1px), linear-gradient(90deg, rgba(127,127,127,.25) 1px, transparent 1px)` + (slide().bg.type !== 'color' ? ', ' + bgCss(slide().bg).replace(/ center\/cover no-repeat, .*$/, ' center/cover no-repeat') : ''); st.style.backgroundSize = `${g}px ${g}px` + (slide().bg.type !== 'color' ? ', cover' : ''); }
  if (editing) { const n = $(`.el[data-id="${editing.id}"]`, st); if (n) beginEditDom(n, editing, true); }
}
function drawOverlay(guides = []) {
  const ov = $('#overlay'); if (!ov || !deck) return; ov.textContent = '';
  const els = selected();
  const boxFor = (e, cls) => { const b = mk('div', cls); b.style.cssText = `left:${e.x * zoom}px;top:${e.y * zoom}px;width:${e.w * zoom}px;height:${e.h * zoom}px;transform:rotate(${e.rot || 0}deg)`; return b; };
  if (els.length === 1 && !editing) {
    const e = els[0]; const box = boxFor(e, 'sel-box');
    if (!e.locked) {
      [['nw', 0, 0], ['n', 50, 0], ['ne', 100, 0], ['e', 100, 50], ['se', 100, 100], ['s', 50, 100], ['sw', 0, 100], ['w', 0, 50]].forEach(([d, px, py]) => {
        if ((e.shape === 'line' || e.shape === 'arrowline') && !['e', 'w'].includes(d)) return;
        const hd = mk('div', 'handle'); hd.dataset.h = d; hd.style.left = px + '%'; hd.style.top = py + '%'; hd.style.cursor = d + '-resize'; box.appendChild(hd);
      });
      const r = mk('div', 'handle rot'); r.dataset.h = 'rot'; r.style.left = '50%'; r.style.top = '-28px'; r.title = 'Rotate (Shift = 15° steps)'; box.appendChild(r);
    }
    ov.appendChild(box);
  } else if (els.length > 1) els.forEach((e) => ov.appendChild(boxFor(e, 'sel-box multi')));
  else if (editing) ov.appendChild(boxFor(editing, 'sel-box multi'));
  guides.forEach((g) => { const d = mk('div', 'guide'); d.style.cssText = g.v != null ? `left:${g.v * zoom}px;top:0;width:1px;height:100%` : `top:${g.h * zoom}px;left:0;height:1px;width:100%`; ov.appendChild(d); });
}

/* ---------- pointer interactions ---------- */
function stagePoint(ev) { const r = $('#stage-holder').getBoundingClientRect(); return [(ev.clientX - r.left) / zoom, (ev.clientY - r.top) / zoom]; }
function bbox(list) { const x = Math.min(...list.map((e) => e.x)), y = Math.min(...list.map((e) => e.y)); return { x, y, w: Math.max(...list.map((e) => e.x + e.w)) - x, h: Math.max(...list.map((e) => e.y + e.h)) - y }; }
function snapMove(boxes, dx, dy) {
  const th = 8 / zoom; const others = slide().els.filter((e) => !sel.has(e.id));
  const xs = [0, W() / 2, W()], ys = [0, H() / 2, H()];
  others.forEach((o) => { xs.push(o.x, o.x + o.w / 2, o.x + o.w); ys.push(o.y, o.y + o.h / 2, o.y + o.h); });
  const bb = bbox(boxes.map((b) => ({ ...b, x: b.x + dx, y: b.y + dy })));
  const guides = []; let bx = null, by = null;
  for (const c of [bb.x, bb.x + bb.w / 2, bb.x + bb.w]) for (const t of xs) { const d = t - c; if (Math.abs(d) < th && (bx == null || Math.abs(d) < Math.abs(bx))) { bx = d; guides[0] = { v: t }; } }
  for (const c of [bb.y, bb.y + bb.h / 2, bb.y + bb.h]) for (const t of ys) { const d = t - c; if (Math.abs(d) < th && (by == null || Math.abs(d) < Math.abs(by))) { by = d; guides[1] = { h: t }; } }
  if (gridOn) { const g = W() / 24; if (bx == null) bx = Math.round(bb.x / g) * g - bb.x; if (by == null) by = Math.round(bb.y / g) * g - bb.y; }
  return { dx: dx + (bx || 0), dy: dy + (by || 0), guides: guides.filter(Boolean) };
}
function bindStage() {
  $('#workspace').addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    const handle = ev.target.closest('.handle');
    if (handle) return startHandle(ev, handle.dataset.h);
    const elDom = ev.target.closest('#stage .el');
    if (editing) { if (elDom && elDom.dataset.id === editing.id) return; stopEdit(); }
    if (ev.target.closest('td[contenteditable="true"]')) return;
    if (!elDom) { if (!ev.shiftKey) sel.clear(); startMarquee(ev); drawOverlay(); renderInspector(); syncToolbar(); return; }
    const id = elDom.dataset.id; const e = getEl(id); if (!e) return;
    if (ev.shiftKey) { sel.has(id) ? sel.delete(id) : sel.add(id); } else if (!sel.has(id)) { sel.clear(); sel.add(id); }
    drawOverlay(); renderInspector(); syncToolbar();
    if (e.locked) return;
    const [sx, sy] = stagePoint(ev); const orig = selected().filter((x) => !x.locked).map((x) => ({ id: x.id, x: x.x, y: x.y, w: x.w, h: x.h }));
    let moved = false;
    const mv = (m) => {
      const [px, py] = stagePoint(m); let dx = px - sx, dy = py - sy;
      if (!moved && Math.hypot(dx, dy) * zoom < 3) return;
      if (!moved) { pushHistory(); moved = true; }
      if (m.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
      const s = m.altKey ? { dx, dy, guides: [] } : snapMove(orig, dx, dy);
      orig.forEach((o) => { const x = getEl(o.id); x.x = Math.round(o.x + s.dx); x.y = Math.round(o.y + s.dy); const n = $(`#stage .el[data-id="${o.id}"]`); if (n) { n.style.left = x.x + 'px'; n.style.top = x.y + 'px'; } });
      drawOverlay(s.guides);
    };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); if (moved) { drawOverlay(); renderInspector(); renderThumb(cur); save(); } };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  });
  $('#workspace').addEventListener('dblclick', (ev) => {
    const elDom = ev.target.closest('#stage .el'); if (!elDom) return;
    const e = getEl(elDom.dataset.id); if (!e || e.locked) return;
    if (e.type === 'text' || e.type === 'shape') startEdit(e);
    else if (e.type === 'table') { const td = ev.target.closest('td'); if (td) editCell(e, td); }
    else if (e.type === 'image') replaceImage(e);
  });
  new ResizeObserver(() => applyZoom()).observe($('#workspace'));
  $('#workspace').addEventListener('wheel', (ev) => { if (ev.ctrlKey || ev.metaKey) { ev.preventDefault(); setZoom(zoom * (ev.deltaY < 0 ? 1.1 : 0.9)); } }, { passive: false });
}
function startMarquee(ev) {
  const [sx, sy] = stagePoint(ev); const m = mk('div', 'marquee'); $('#overlay').appendChild(m); let moved = false; const base = new Set(sel);
  const mv = (e) => {
    const [px, py] = stagePoint(e); moved = true; const x = Math.min(sx, px), y = Math.min(sy, py), w = Math.abs(px - sx), h = Math.abs(py - sy);
    m.style.cssText = `left:${x * zoom}px;top:${y * zoom}px;width:${w * zoom}px;height:${h * zoom}px`;
    sel = new Set(base); if (w > 4 || h > 4) slide().els.forEach((el) => { if (el.x < x + w && el.x + el.w > x && el.y < y + h && el.y + el.h > y) sel.add(el.id); });
  };
  const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); m.remove(); if (moved) { drawOverlay(); renderInspector(); syncToolbar(); } };
  addEventListener('pointermove', mv); addEventListener('pointerup', up);
}
function startHandle(ev, dir) {
  ev.preventDefault(); ev.stopPropagation();
  const e = selected()[0]; if (!e || e.locked) return;
  const o = { x: e.x, y: e.y, w: e.w, h: e.h, rot: e.rot || 0 };
  const cx = o.x + o.w / 2, cy = o.y + o.h / 2; const [sx, sy] = stagePoint(ev); let moved = false;
  const th = (o.rot * Math.PI) / 180, cos = Math.cos(th), sin = Math.sin(th);
  const mv = (m) => {
    if (!moved) { pushHistory(); moved = true; }
    const [px, py] = stagePoint(m);
    if (dir === 'rot') {
      let a = (Math.atan2(py - cy, px - cx) * 180) / Math.PI + 90;
      const stepA = m.shiftKey ? 15 : 0; if (stepA) a = Math.round(a / stepA) * stepA; else { const r90 = Math.round(a / 90) * 90; if (Math.abs(a - r90) < 3) a = r90; }
      e.rot = Math.round(((a % 360) + 540) % 360 - 180);
    } else {
      const dx = px - sx, dy = py - sy; const lx = dx * cos + dy * sin, ly = -dx * sin + dy * cos;
      let w = o.w, h = o.h, sxl = 0, syl = 0;
      if (dir.includes('e')) { w = o.w + lx; sxl = lx / 2; } if (dir.includes('w')) { w = o.w - lx; sxl = lx / 2; }
      if (dir.includes('s')) { h = o.h + ly; syl = ly / 2; } if (dir.includes('n')) { h = o.h - ly; syl = ly / 2; }
      const keep = (m.shiftKey !== (e.type === 'image' || e.type === 'icon')) && dir.length === 2;
      if (keep) { const r = o.w / o.h; if (Math.abs(w / o.w) > Math.abs(h / o.h)) { const nh = w / r; syl = (dir.includes('s') ? 1 : -1) * (nh - o.h) / 2; h = nh; } else { const nw = h * r; sxl = (dir.includes('e') ? 1 : -1) * (nw - o.w) / 2; w = nw; } }
      w = Math.max(8, w); h = Math.max(e.shape === 'line' || e.shape === 'arrowline' ? 2 : 8, h);
      const ncx = cx + sxl * cos - syl * sin, ncy = cy + sxl * sin + syl * cos;
      e.w = Math.round(w); e.h = Math.round(h); e.x = Math.round(ncx - w / 2); e.y = Math.round(ncy - h / 2);
      if (e.type === 'icon') e.h = e.w;
    }
    const n = $(`#stage .el[data-id="${e.id}"]`); if (n) n.replaceWith(elNode(e));
    drawOverlay();
  };
  const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); if (moved) { renderInspector(); renderThumb(cur); save(); } };
  addEventListener('pointermove', mv); addEventListener('pointerup', up);
}

/* ---------- inline text editing ---------- */
function startEdit(e) {
  stopEdit(); editing = e; sel.clear(); sel.add(e.id); editing._before = snap();
  let n = $(`#stage .el[data-id="${e.id}"]`); if (!n) return;
  if (e.type === 'shape' && !$('.tx', n)) { const nn = elNode({ ...e, html: '​' }); n.replaceWith(nn); n = nn; }
  if (e.type === 'shape' && /Drop an image/i.test(e.html)) $('.tx', n).innerHTML = '​';
  beginEditDom(n, e, false);
  drawOverlay(); syncToolbar();
}
function beginEditDom(n, e, keepSelection) {
  const tx = $('.tx', n); if (!tx) return;
  tx.contentEditable = 'true'; tx.spellcheck = true; tx.focus();
  if (!keepSelection) { const r = document.createRange(); r.selectNodeContents(tx); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
}
function stopEdit() {
  if (!editing) return;
  const e = editing; editing = null;
  const n = $(`#stage .el[data-id="${e.id}"] .tx`);
  if (n) {
    const html = sanitize(n.innerHTML.replace(/​/g, ''));
    const clean = plain(html).trim() ? html : '';
    if (clean !== e.html) { if (e._before) { undoStack.push(e._before); redoStack.length = 0; updUndo(); } e.html = clean; }
    n.contentEditable = 'false';
  }
  delete e._before;
  if (e.type === 'text' && !plain(e.html).trim()) { slide().els = slide().els.filter((x) => x.id !== e.id); sel.delete(e.id); }
  if (window.getSelection) getSelection().removeAllRanges();
  drawStage(); drawOverlay(); renderThumb(cur); renderInspector(); syncToolbar(); save();
}
function editCell(e, td) {
  sel.clear(); sel.add(e.id); drawOverlay(); renderInspector();
  const before = snap(); td.contentEditable = 'true'; td.focus();
  const r = document.createRange(); r.selectNodeContents(td); getSelection().removeAllRanges(); getSelection().addRange(r);
  const done = () => { td.contentEditable = 'false'; const html = sanitize(td.innerHTML); const ri = +td.dataset.r, ci = +td.dataset.c; if (html !== e.rows[ri][ci]) { undoStack.push(before); redoStack.length = 0; updUndo(); e.rows[ri][ci] = html; save(); renderThumb(cur); } };
  td.addEventListener('blur', done, { once: true });
  td.addEventListener('keydown', (k) => {
    k.stopPropagation();
    if (k.key === 'Escape' || (k.key === 'Enter' && !k.shiftKey)) { k.preventDefault(); td.blur(); }
    if (k.key === 'Tab') { k.preventDefault(); const nx = td.nextElementSibling || (td.parentElement.nextElementSibling && td.parentElement.nextElementSibling.firstElementChild); td.blur(); if (nx) { const t2 = $(`#stage .el[data-id="${e.id}"] td[data-r="${nx.dataset.r}"][data-c="${nx.dataset.c}"]`); if (t2) editCell(e, t2); } }
  });
}

/* ============================ adding things ============================ */
function addEls(list) { if (!list.length) return; commit(() => { list.forEach((e) => slide().els.push(e)); sel = new Set(list.map((e) => e.id)); }); }
function centered(w, h) { return [Math.round((W() - w) / 2), Math.round((H() - h) / 2)]; }
function addText() { const w = W() * 0.5, h = H() * 0.14; const [x, y] = centered(w, h); const e = textEl(x, y, w, h, 'Your text here', { size: Math.round(W() / 36) }, 'body'); addEls([e]); startEdit(getEl(e.id)); }
function addShape(kind) { const s = Math.round(Math.min(W(), H()) * 0.28); const line = kind === 'line' || kind === 'arrowline'; const w = line ? s * 1.6 : ['arrow', 'larrow', 'chevron', 'parallelogram'].includes(kind) ? s * 1.4 : s; const h = line ? 30 : s; const [x, y] = centered(w, h); addEls([shapeEl(kind, x, y, w, h)]); }
function addCamera() { const s = Math.round(Math.min(W(), H()) * 0.3); addEls([baseEl('camera', W() - s - W() * 0.04, H() - s - H() * 0.06, s, s, { shape: 'circle', border: theme().accent, borderW: 6, borderS: 'solid', mirror: true })]); toast('Cameo added — your webcam appears here during the slide show'); }
async function addMediaFile(file) {
  if (!file) return; const kind = file.type.startsWith('audio') ? 'audio' : file.type.startsWith('video') ? 'video' : null;
  if (!kind) return toast('Choose a video or audio file');
  if (file.size > 40 * 1024 * 1024) return toast('Please use a file under 40 MB (compress it first)');
  toast('Adding ' + kind + '…');
  const data = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
  const id = 'a' + uid(); deck.assets[id] = data;
  const w = kind === 'audio' ? W() * 0.22 : W() * 0.5, h = kind === 'audio' ? H() * 0.1 : (W() * 0.5 * 9) / 16; const [x, y] = centered(w, h);
  addEls([baseEl('media', x, y, w, h, { kind, asset: id, name: file.name.slice(0, 60), autoplay: true, loop: kind === 'audio', muted: false, controls: kind === 'video', fit: 'cover', radius: 0 })]);
}
function addSmartArt(k) { const els = LAYOUTS[k].make(); const out = els.slice(1); addEls(out); }
function addSummaryZoom() {
  const others = deck.slides.filter((x, i) => i !== cur && !x.hidden).slice(0, 12); if (!others.length) return toast('Add more slides first');
  const n = others.length, cols = n <= 3 ? n : n <= 4 ? 2 : n <= 6 ? 3 : 4, rows = Math.ceil(n / cols);
  const gw = W() * 0.86, gh = H() * 0.66, gap = W() * 0.02; const cw = Math.min((gw - gap * (cols - 1)) / cols, ((gh - gap * (rows - 1)) / rows) * (W() / H())), ch = (cw * H()) / W();
  const ox = (W() - (cols * cw + (cols - 1) * gap)) / 2, oy = H() * 0.26;
  commit(() => {
    const els = [textEl(W() * 0.07, H() * 0.06, W() * 0.86, H() * 0.14, 'Summary — click a topic', { size: Math.round(W() / 30) }, 'title')];
    others.forEach((o, i) => els.push(baseEl('zoom', ox + (i % cols) * (cw + gap), oy + Math.floor(i / cols) * (ch + gap), cw, ch, { target: o.id, radius: 16, border: theme().accent, borderW: 4 })));
    deck.slides.splice(cur + 1, 0, newSlide(els)); cur++; sel.clear();
  });
  toast('Summary zoom added — click a thumbnail during the show to jump there, it returns here afterwards');
}
function addTable() { const w = W() * 0.7, h = H() * 0.42; const [x, y] = centered(w, h); addEls([tableEl(x, y, w, h)]); }
function addChart(kind) { const w = W() * 0.7, h = H() * 0.6; const [x, y] = centered(w, h); addEls([chartEl(kind, x, y, w, h)]); }
function addIcon(icon) { const s = Math.round(Math.min(W(), H()) * 0.16); const [x, y] = centered(s, s); addEls([iconEl(icon, x, y, s)]); }
async function fileToAsset(file) {
  const url = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('bad image')); i.src = url; });
  let data = url; const max = 2400;
  if (file.size > 1.5e6 || img.naturalWidth > max || img.naturalHeight > max || !/png|jpe?g/.test(file.type)) {
    const r = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * r)); c.height = Math.max(1, Math.round(img.naturalHeight * r));
    const g = c.getContext('2d'); const keepAlpha = /png|gif|webp|svg/.test(file.type) && file.size < 4e6;
    if (!keepAlpha) { g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height); }
    g.drawImage(img, 0, 0, c.width, c.height); data = keepAlpha ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.88);
  }
  const id = 'a' + uid(); deck.assets[id] = data;
  return { id, w: img.naturalWidth || 800, h: img.naturalHeight || 600 };
}
async function addImages(files, at) {
  const list = Array.from(files).filter((f) => f.type.startsWith('image/')); if (!list.length) return;
  const els = [];
  for (const f of list) {
    try {
      const a = await fileToAsset(f); const r = Math.min((W() * 0.6) / a.w, (H() * 0.6) / a.h, 1.5); const w = Math.round(a.w * r), h = Math.round(a.h * r);
      const [x, y] = at ? [Math.round(at[0] - w / 2), Math.round(at[1] - h / 2)] : centered(w, h); els.push(imageEl(a.id, x + els.length * 30, y + els.length * 30, w, h));
    } catch { toast('Could not read ' + f.name); }
  }
  if (els.length === 1 && at) {
    const ph = slide().els.slice().reverse().find((e) => e.type === 'shape' && /Drop an image/i.test(e.html || '') && at[0] > e.x && at[0] < e.x + e.w && at[1] > e.y && at[1] < e.y + e.h);
    if (ph) { Object.assign(els[0], { x: ph.x, y: ph.y, w: ph.w, h: ph.h, radius: ph.radius || 0 }); commit(() => { const i = slide().els.indexOf(ph); slide().els.splice(i, 1, els[0]); sel = new Set([els[0].id]); }); return; }
  }
  addEls(els);
}
async function removeBg(e, tol = 40) {
  const src = deck.assets[e.asset]; if (!src) return;
  const img = await new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = src; });
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const im = g.getImageData(0, 0, c.width, c.height), d = im.data, Wd = c.width, Hd = c.height;
  const at = (x, y) => (y * Wd + x) * 4; const cs = [at(0, 0), at(Wd - 1, 0), at(0, Hd - 1), at(Wd - 1, Hd - 1)];
  const bg = [0, 1, 2].map((k) => cs.reduce((a, i) => a + d[i + k], 0) / 4);
  // flood fill from the edges so only the outer background is removed
  const seen = new Uint8Array(Wd * Hd), stack = [];
  for (let x = 0; x < Wd; x++) stack.push(x, (Hd - 1) * Wd + x); for (let y = 0; y < Hd; y++) stack.push(y * Wd, y * Wd + Wd - 1);
  while (stack.length) { const p = stack.pop(); if (seen[p]) continue; seen[p] = 1; const i = p * 4; const dist = Math.hypot(d[i] - bg[0], d[i + 1] - bg[1], d[i + 2] - bg[2]); if (dist > tol) continue; d[i + 3] = dist > tol * 0.6 ? Math.round(255 * ((dist - tol * 0.6) / (tol * 0.4))) : 0; const x = p % Wd; if (x > 0) stack.push(p - 1); if (x < Wd - 1) stack.push(p + 1); if (p >= Wd) stack.push(p - Wd); if (p < Wd * (Hd - 1)) stack.push(p + Wd); }
  g.putImageData(im, 0, 0); const id = 'a' + uid(); deck.assets[id] = c.toDataURL('image/png');
  commit(() => { e.asset = id; }); toast('Background removed — works best on plain white or single-colour backgrounds');
}
function replaceImage(e) { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.onchange = async () => { if (!inp.files[0]) return; try { const a = await fileToAsset(inp.files[0]); commit(() => { e.asset = a.id; }); } catch { toast('Could not read that image'); } }; inp.click(); }

/* ============================ clipboard / arrange ============================ */
function copySel(cut) { const els = selected(); if (!els.length) return false; clipboard = clone(els); if (cut) commit(() => { slide().els = slide().els.filter((e) => !sel.has(e.id)); sel.clear(); }); return true; }
function paste() { if (!clipboard) return; const els = clone(clipboard).map((e) => ({ ...e, id: uid(), x: e.x + 30, y: e.y + 30 })); clipboard = clone(els); addEls(els); }
function dupSel() { const els = selected(); if (!els.length) return; addEls(clone(els).map((e) => ({ ...e, id: uid(), x: e.x + 30, y: e.y + 30 }))); }
function delSel() { if (!sel.size) return; commit(() => { slide().els = slide().els.filter((e) => !sel.has(e.id) || e.locked); sel.clear(); }); }
function zorder(dir) {
  if (!sel.size) return;
  commit(() => {
    const els = slide().els; const ids = new Set(sel);
    if (dir === 'front') slide().els = els.filter((e) => !ids.has(e.id)).concat(els.filter((e) => ids.has(e.id)));
    if (dir === 'back') slide().els = els.filter((e) => ids.has(e.id)).concat(els.filter((e) => !ids.has(e.id)));
    if (dir === 'fwd') for (let i = els.length - 2; i >= 0; i--) if (ids.has(els[i].id) && !ids.has(els[i + 1].id)) [els[i], els[i + 1]] = [els[i + 1], els[i]];
    if (dir === 'bwd') for (let i = 1; i < els.length; i++) if (ids.has(els[i].id) && !ids.has(els[i - 1].id)) [els[i], els[i - 1]] = [els[i - 1], els[i]];
  });
}
function alignSel(how) {
  const els = selected().filter((e) => !e.locked); if (!els.length) return;
  const ref = els.length > 1 ? bbox(els) : { x: 0, y: 0, w: W(), h: H() };
  commit(() => els.forEach((e) => {
    if (how === 'left') e.x = ref.x; if (how === 'center') e.x = Math.round(ref.x + ref.w / 2 - e.w / 2); if (how === 'right') e.x = ref.x + ref.w - e.w;
    if (how === 'top') e.y = ref.y; if (how === 'middle') e.y = Math.round(ref.y + ref.h / 2 - e.h / 2); if (how === 'bottom') e.y = ref.y + ref.h - e.h;
  }));
}
function distribute(axis) {
  const els = selected().filter((e) => !e.locked); if (els.length < 3) return toast('Select 3 or more objects');
  commit(() => {
    const k = axis === 'h' ? 'x' : 'y', s = axis === 'h' ? 'w' : 'h';
    els.sort((a, b) => a[k] - b[k]); const first = els[0], last = els[els.length - 1];
    const gap = (last[k] + last[s] - first[k] - els.reduce((a, e) => a + e[s], 0)) / (els.length - 1);
    let pos = first[k]; els.forEach((e) => { e[k] = Math.round(pos); pos += e[s] + gap; });
  });
}

/* ============================ slides panel ============================ */
let thumbT;
function renderThumbs() {
  const list = $('#slide-list'); list.textContent = '';
  deck.slides.forEach((s, i) => {
    const t = mk('div', `thumb${i === cur ? ' on' : ''}${s.hidden ? ' hidden-slide' : ''}`); t.draggable = true; t.dataset.i = i;
    t.innerHTML = `<span class="n">${i + 1}</span><div class="box" style="--ar:${W()}/${H()}"><div class="slide-root"></div>${s.hidden ? '<span class="eye"><i class="fa-solid fa-eye-slash"></i></span>' : ''}</div>`;
    list.appendChild(t);
  });
  requestAnimationFrame(() => $$('.thumb', list).forEach((t) => { const box = $('.box', t); const s = deck.slides[+t.dataset.i]; if (s) renderSlide(s, $('.slide-root', box), box.clientWidth / W()); }));
}
function renderThumb(i) { clearTimeout(thumbT); thumbT = setTimeout(() => { const t = $(`.thumb[data-i="${i}"] .box`); if (t && deck.slides[i]) renderSlide(deck.slides[i], $('.slide-root', t), t.clientWidth / W()); }, 120); }
function goSlide(i) { stopEdit(); cur = clamp(i, 0, deck.slides.length - 1); sel.clear(); refreshAll(); const t = $(`.thumb[data-i="${cur}"]`); if (t) t.scrollIntoView({ block: 'nearest' }); }
function addSlide(layout = 'content', after = cur) { commit(() => { deck.slides.splice(after + 1, 0, newSlide(LAYOUTS[layout].make())); cur = after + 1; sel.clear(); }); }
function bindSlideList() {
  const list = $('#slide-list'); let dragFrom = null;
  list.addEventListener('click', (e) => { const t = e.target.closest('.thumb'); if (t) goSlide(+t.dataset.i); });
  list.addEventListener('contextmenu', (e) => { const t = e.target.closest('.thumb'); if (!t) return; e.preventDefault(); goSlide(+t.dataset.i); slideMenu(e.clientX, e.clientY); });
  list.addEventListener('dragstart', (e) => { const t = e.target.closest('.thumb'); if (!t) return; dragFrom = +t.dataset.i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'slide'); });
  list.addEventListener('dragover', (e) => { if (dragFrom == null) return; e.preventDefault(); $$('.thumb', list).forEach((x) => x.classList.remove('drop-before')); const t = e.target.closest('.thumb'); if (t) t.classList.add('drop-before'); });
  list.addEventListener('drop', (e) => { e.preventDefault(); $$('.thumb', list).forEach((x) => x.classList.remove('drop-before')); const t = e.target.closest('.thumb'); if (!t || dragFrom == null) return; let to = +t.dataset.i; const from = dragFrom; dragFrom = null; if (to === from) return; commit(() => { const [s] = deck.slides.splice(from, 1); if (to > from) to--; deck.slides.splice(to, 0, s); cur = to; }); });
  list.addEventListener('dragend', () => { dragFrom = null; });
  $('#add-slide').onclick = () => addSlide('content');
  const lay = $('#dd-layouts');
  Object.entries(LAYOUTS).forEach(([k, l]) => { const b = mk('button', '', `<div class="lt">${layoutPreview(k)}</div>${l.name}`); b.onclick = () => { closeDD(); addSlide(k); }; lay.appendChild(b); });
}
function layoutPreview(k) {
  const bars = { title: [[8, 40, 70, 14], [8, 62, 50, 6]], content: [[8, 10, 60, 10], [8, 32, 80, 6], [8, 44, 70, 6], [8, 56, 75, 6]], two: [[8, 10, 60, 10], [8, 34, 40, 40], [52, 34, 40, 40]], imagetext: [[6, 12, 40, 76], [52, 20, 40, 10], [52, 40, 40, 30]], section: [[8, 22, 20, 18], [8, 50, 60, 12]], quote: [[15, 35, 70, 22], [35, 70, 30, 6]], number: [[25, 18, 50, 36], [25, 62, 50, 8]], stats: [[8, 10, 50, 10], [8, 36, 26, 44], [37, 36, 26, 44], [66, 36, 26, 44]], agenda: [[8, 10, 30, 10], [8, 32, 70, 7], [8, 46, 70, 7], [8, 60, 70, 7]], chart: [[8, 8, 50, 9], [8, 26, 84, 64]], thanks: [[20, 32, 60, 18], [30, 60, 40, 7]], process: [[8, 10, 50, 10], [6, 40, 20, 20], [28, 40, 20, 20], [50, 40, 20, 20], [72, 40, 20, 20]], timeline: [[8, 10, 40, 10], [6, 52, 88, 3], [10, 34, 12, 10], [44, 34, 12, 10], [78, 34, 12, 10]], team: [[8, 10, 40, 10], [10, 34, 16, 30], [32, 34, 16, 30], [54, 34, 16, 30], [76, 34, 16, 30]], pyramid: [[40, 26, 20, 14], [30, 44, 40, 14], [18, 62, 64, 14]], cycle: [[42, 18, 16, 20], [64, 46, 16, 20], [42, 72, 16, 20], [20, 46, 16, 20]], compare: [[8, 10, 50, 10], [8, 32, 40, 10], [52, 32, 40, 10], [8, 46, 40, 40], [52, 46, 40, 40]], blank: [] }[k] || [];
  return bars.map(([x, y, w, h]) => `<i style="left:${x}%;top:${y}%;width:${w}%;height:${h}%"></i>`).join('');
}
function slideMenu(x, y) {
  closeDD();
  const m = mk('div', 'dd-menu'); m.id = 'ctx'; m.style.left = x + 'px'; m.style.top = y + 'px';
  const s = slide();
  [['fa-plus', 'New slide below', () => addSlide('content')], ['fa-clone', 'Duplicate slide', () => dupSlide()], ['fa-wand-magic-sparkles', 'Duplicate for Morph', () => dupSlide(true)], [s.hidden ? 'fa-eye' : 'fa-eye-slash', s.hidden ? 'Show slide' : 'Hide slide in show', () => commit(() => (s.hidden = !s.hidden))], ['fa-arrow-up', 'Move up', () => moveSlide(-1)], ['fa-arrow-down', 'Move down', () => moveSlide(1)], ['fa-trash', 'Delete slide', delSlide]]
    .forEach(([ic, l, fn]) => { const b = mk('button', '', `<i class="fa-solid ${ic}"></i> ${l}`); b.onclick = () => { m.remove(); fn(); }; m.appendChild(b); });
  document.body.appendChild(m);
  setTimeout(() => addEventListener('pointerdown', function h(e) { if (!m.contains(e.target)) { m.remove(); removeEventListener('pointerdown', h); } }), 0);
}
function dupSlide(forMorph) { commit(() => { const c = clone(slide()); c.id = uid(); c.els.forEach((e) => { e.mid = e.mid || e.id; e.id = uid(); }); if (forMorph) c.transition = 'morph'; deck.slides.splice(cur + 1, 0, c); cur++; sel.clear(); }); if (forMorph) toast('Now move, resize or recolour things on this copy — the show animates between the two slides'); }
function delSlide() { if (deck.slides.length === 1) return toast('A presentation needs at least one slide'); commit(() => { deck.slides.splice(cur, 1); cur = Math.min(cur, deck.slides.length - 1); sel.clear(); }); }
function moveSlide(d) { const to = cur + d; if (to < 0 || to >= deck.slides.length) return; commit(() => { const [s] = deck.slides.splice(cur, 1); deck.slides.splice(to, 0, s); cur = to; }); }

/* ============================ toolbar ============================ */
function closeDD() { $$('.dd-menu').forEach((m) => { if (m.id === 'ctx') m.remove(); else m.hidden = true; }); }
function bindToolbar() {
  $$('[data-dd]').forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation(); const m = $('#dd-' + b.dataset.dd); const open = m.hidden; closeDD(); if (!open) return;
    m.hidden = false; const r = b.getBoundingClientRect(); const up = b.closest('.dd.up');
    m.style.left = Math.max(8, Math.min(r.left, innerWidth - m.offsetWidth - 8)) + 'px'; m.style.top = (up ? r.top - m.offsetHeight - 6 : r.bottom + 6) + 'px';
  }));
  addEventListener('pointerdown', (e) => { if (!e.target.closest('.dd-menu') && !e.target.closest('[data-dd]')) closeDD(); });
  const sh = $('#dd-shapes'); SHAPES.forEach(([k, ic]) => { const b = mk('button', '', `<i class="fa-solid ${ic}"></i>`); b.title = k; b.onclick = () => { closeDD(); addShape(k); }; sh.appendChild(b); });
  const ico = $('#dd-icons'); ICONS.forEach((ic) => { const b = mk('button', '', `<i class="${ic}"></i>`); b.onclick = () => { closeDD(); const e = selected()[0]; if (e && e.type === 'icon') commit(() => (e.icon = ic)); else addIcon(ic); }; ico.appendChild(b); });
  $$('[data-chart]').forEach((b) => (b.onclick = () => { closeDD(); addChart(b.dataset.chart); }));
  $$('[data-add]').forEach((b) => (b.onclick = () => ({ text: addText, table: addTable })[b.dataset.add]()));
  $('#img-in').onchange = (e) => { addImages(e.target.files); e.target.value = ''; };
  loadFonts(); const fsel = $('#tb-font'); fontSelect(fsel, 'Inter');
  const textTargets = () => (editing ? [editing] : selected().filter((e) => ['text', 'shape', 'table'].includes(e.type)));
  const reEdit = (fn) => { const ed = editing; if (ed) { stopEdit(); } fn(); if (ed && getEl(ed.id)) startEdit(getEl(ed.id)); };
  fsel.onchange = () => { const t = textTargets(); if (t.length) reEdit(() => commit(() => t.forEach((e) => (e.font = fsel.value)), { thumbs: false })); renderThumb(cur); };
  $('#tb-size').onchange = (ev) => { const v = clamp(+ev.target.value || 12, 6, 600); const t = textTargets(); if (t.length) reEdit(() => commit(() => t.forEach((e) => (e.size = v)), { thumbs: false })); renderThumb(cur); };
  $('#tb-color').addEventListener('mousedown', () => { colorSel = editing ? saveSelection() : null; });
  $('#tb-color').oninput = (ev) => {
    if (editing && colorSel) { restoreSelection(colorSel); document.execCommand('styleWithCSS', false, true); document.execCommand('foreColor', false, ev.target.value); return; }
    const t = textTargets(); if (!t.length) return; if (!colorPushed) { pushHistory(); colorPushed = true; } t.forEach((e) => (e.color = ev.target.value)); drawStage(); drawOverlay();
  };
  $('#tb-color').onchange = () => { colorPushed = false; save(); renderThumb(cur); renderInspector(); };
  $$('[data-cmd]').forEach((b) => b.addEventListener('mousedown', (ev) => {
    ev.preventDefault(); const cmd = b.dataset.cmd;
    if (editing) { document.execCommand(cmd, false, null); return; }
    const t = textTargets(); if (!t.length) return;
    if (cmd.startsWith('insert')) { if (t[0].type === 'table') return; startEdit(t[0]); document.execCommand(cmd); return; }
    commit(() => t.forEach((e) => (e[cmd] = !e[cmd])), { thumbs: false }); renderThumb(cur); syncToolbar();
  }));
  $$('[data-align]').forEach((b) => b.addEventListener('mousedown', (ev) => { ev.preventDefault(); const t = textTargets(); if (!t.length) return; reEdit(() => commit(() => t.forEach((e) => (e.align = b.dataset.align)), { thumbs: false })); renderThumb(cur); syncToolbar(); }));
  $('#z-in').onclick = () => setZoom(zoom * 1.2); $('#z-out').onclick = () => setZoom(zoom / 1.2); $('#z-fit').onclick = () => { fit = true; applyZoom(); drawStage(); };
  $('#grid-toggle').onclick = (e) => { gridOn = !gridOn; e.currentTarget.classList.toggle('on', gridOn); drawStage(); };
}
let colorSel = null, colorPushed = false;
function saveSelection() { const s = getSelection(); return s.rangeCount ? s.getRangeAt(0).cloneRange() : null; }
function restoreSelection(r) { const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
function setZoom(z) { fit = false; zoom = clamp(z, 0.1, 3); applyZoom(); }
function syncToolbar() {
  const t = editing || selected().find((e) => ['text', 'shape', 'table'].includes(e.type));
  $('#toolbar').classList.toggle('no-text', !t);
  if (!t) return;
  if (![...$('#tb-font').options].some((o) => o.value === t.font)) fontSelect($('#tb-font'), t.font); $('#tb-font').value = t.font; $('#tb-size').value = t.size; $('#tb-color').value = /^#[0-9a-f]{6}$/i.test(t.color) ? t.color : '#000000';
  ['bold', 'italic', 'underline'].forEach((k) => $$(`[data-cmd=${k}]`).forEach((b) => b.classList.toggle('on', !!t[k])));
  $$('[data-align]').forEach((b) => b.classList.toggle('on', t.align === b.dataset.align));
}

/* ============================ inspector ============================ */
let editingInspector = false;
function beginI() { if (!editingInspector) { pushHistory(); editingInspector = true; } }
function endI() { editingInspector = false; save(); renderThumb(cur); }
function live() { drawStage(); drawOverlay(); }
function row(label, input) { const r = mk('div', 'f-row'); r.append(mk('span', 'f-lbl', esc(label)), input); return r; }
function iRange(label, get, set, min, max, step = 1, unit = '') {
  const w = mk('div', 'rng'); const r = document.createElement('input'); r.type = 'range'; r.min = min; r.max = max; r.step = step; r.value = get();
  const n = document.createElement('input'); n.type = 'number'; n.min = min; n.max = max; n.step = step; n.value = get();
  const ap = (v, fin) => { v = clamp(+v, +min, +max); if (Number.isNaN(v)) return; beginI(); set(v); r.value = v; n.value = +(+get()).toFixed(2); live(); if (fin) endI(); };
  r.oninput = () => ap(r.value); r.onchange = () => ap(r.value, true); n.onchange = () => ap(n.value, true);
  w.append(r, n); return row(label + (unit ? ` (${unit})` : ''), w);
}
function iNum(label, get, set) { const n = document.createElement('input'); n.type = 'number'; n.className = 'inp'; n.value = Math.round(get()); n.onchange = () => { beginI(); set(+n.value || 0); live(); endI(); }; return row(label, n); }
function iSel(label, opts, get, set) { const s = document.createElement('select'); s.className = 'inp'; opts.forEach(([v, l]) => s.append(new Option(l, v, false, String(v) === String(get())))); s.onchange = () => { beginI(); set(s.value); live(); endI(); renderInspector(); }; return row(label, s); }
let RECENT = []; try { RECENT = JSON.parse(localStorage.getItem('am-slides-recent') || '[]').slice(0, 10); } catch {}
function rememberColor(c) { if (!/^#[0-9a-f]{6}$/i.test(c)) return; RECENT = [c, ...RECENT.filter((x) => x.toLowerCase() !== c.toLowerCase())].slice(0, 10); try { localStorage.setItem('am-slides-recent', JSON.stringify(RECENT)); } catch {} }
function iColor(label, get, set, allowNone) {
  const top = mk('div'); top.style.cssText = 'display:flex;gap:6px;align-items:center;flex-wrap:wrap';
  const c = document.createElement('input'); c.type = 'color'; c.value = /^#[0-9a-f]{6}$/i.test(get() || '') ? get() : '#000000';
  const hex = document.createElement('input'); hex.className = 'inp hex'; hex.value = get() || ''; hex.placeholder = 'none'; hex.maxLength = 7; hex.title = 'Hex colour, e.g. #f97316';
  const apply = (v, fin) => { beginI(); set(v); if (/^#[0-9a-f]{6}$/i.test(v)) { c.value = v; } hex.value = v; live(); if (fin) { rememberColor(v); endI(); } };
  c.oninput = () => apply(c.value); c.onchange = () => { rememberColor(c.value); endI(); };
  hex.onchange = () => { let v = hex.value.trim(); if (v && v[0] !== '#') v = '#' + v; if (/^#[0-9a-f]{3}$/i.test(v)) v = '#' + v.slice(1).split('').map((x) => x + x).join(''); if (/^#[0-9a-f]{6}$/i.test(v)) apply(v.toLowerCase(), true); else hex.value = get() || ''; };
  top.append(c, hex);
  if (window.EyeDropper) { const ed = mk('button', 'btn', '<i class="fa-solid fa-eye-dropper"></i>'); ed.title = 'Pick a colour from the screen'; ed.style.padding = '4px 8px'; ed.onclick = async () => { try { const r = await new window.EyeDropper().open(); apply(r.sRGBHex, true); } catch {} }; top.append(ed); }
  if (allowNone) { const b = mk('button', 'btn', 'None'); b.style.padding = '4px 8px'; b.onclick = () => { beginI(); set(''); live(); endI(); renderInspector(); }; top.append(b); }
  const sw = mk('div', 'swatches');
  const th = theme(); const brand = [th.accent, th.accent2, th.title.color, th.body.color, th.card];
  [...new Set([...RECENT, ...brand, ...PALETTE])].slice(0, 30).forEach((p) => { const b = mk('button'); b.style.background = p; b.title = p; b.onclick = () => apply(p, true); sw.append(b); });
  const wrap = mk('div'); wrap.append(top, sw); return row(label, wrap);
}
function iFont(label, get, set) { const s = document.createElement('select'); s.className = 'inp'; fontSelect(s, get()); s.style.fontFamily = `'${get()}'`; s.onchange = () => { beginI(); set(s.value); live(); endI(); renderInspector(); syncToolbar(); }; return row(label, s); }
/* ---------- reusable effect panels (used by every element type) ---------- */
function strokePanel(box, title, e, keys, open = false) {
  const [ck, wk, sk] = keys; const s = section(box, title, open);
  s.append(iColor('Colour', () => e[ck], (v) => { e[ck] = v; if (v && !e[wk]) e[wk] = 3; }, true));
  s.append(iRange('Width', () => e[wk] || 0, (v) => (e[wk] = v), 0, 40, 0.5, 'px'));
  if (sk) s.append(iSel('Style', DASHES, () => e[sk] || 'solid', (v) => (e[sk] = v)));
  return s;
}
function effectsPanel(box, e) {
  const s = section(box, 'Shadow & glow', false);
  e.sh = Object.assign({ c: '#000000', a: 0.35, b: 24, x: 0, y: 14 }, e.sh || {});
  e.glow = Object.assign({ on: false, c: theme().accent, s: 18, a: 0.9 }, e.glow || {});
  s.append(iCheck('Drop shadow', () => e.shadow, (v) => (e.shadow = v)));
  if (e.shadow) { s.append(iColor('Shadow colour', () => e.sh.c, (v) => (e.sh.c = v))); s.append(iRange('Blur', () => e.sh.b, (v) => (e.sh.b = v), 0, 120, 1, 'px')); s.append(iRange('Offset X', () => e.sh.x, (v) => (e.sh.x = v), -80, 80, 1, 'px')); s.append(iRange('Offset Y', () => e.sh.y, (v) => (e.sh.y = v), -80, 80, 1, 'px')); s.append(iRange('Strength', () => Math.round(e.sh.a * 100), (v) => (e.sh.a = v / 100), 0, 100, 1, '%')); }
  s.append(iCheck('Glow', () => e.glow.on, (v) => (e.glow.on = v)));
  if (e.glow.on) { s.append(iColor('Glow colour', () => e.glow.c, (v) => (e.glow.c = v))); s.append(iRange('Glow size', () => e.glow.s, (v) => (e.glow.s = v), 1, 120, 1, 'px')); s.append(iRange('Glow strength', () => Math.round(e.glow.a * 100), (v) => (e.glow.a = v / 100), 0, 100, 1, '%')); }
  s.append(iRange('Opacity', () => Math.round((e.opacity ?? 1) * 100), (v) => (e.opacity = v / 100), 0, 100, 1, '%'));
  s.append(iSel('Blend mode', [['normal', 'Normal'], ['multiply', 'Multiply'], ['screen', 'Screen'], ['overlay', 'Overlay'], ['soft-light', 'Soft light'], ['difference', 'Difference'], ['luminosity', 'Luminosity']], () => e.blend || 'normal', (v) => (e.blend = v)));
}
function textEffectsPanel(box, e) {
  const s = section(box, 'Text effects', false);
  s.append(iSel('Weight', WEIGHTS, () => String(e.weight || (e.bold ? 700 : 400)), (v) => { e.weight = +v; e.bold = +v >= 600; }));
  s.append(iColor('Letter outline', () => e.tStroke, (v) => { e.tStroke = v; if (v && !e.tStrokeW) e.tStrokeW = 2; }, true));
  s.append(iRange('Outline width', () => e.tStrokeW || 0, (v) => (e.tStrokeW = v), 0, 20, 0.5, 'px'));
  e.tShadow = Object.assign({ on: false, c: '#000000', a: 0.6, b: 0, x: 4, y: 4 }, e.tShadow || {});
  s.append(iCheck('Text shadow', () => e.tShadow.on, (v) => (e.tShadow.on = v)));
  if (e.tShadow.on) { s.append(iColor('Shadow colour', () => e.tShadow.c, (v) => (e.tShadow.c = v))); s.append(iRange('Blur', () => e.tShadow.b, (v) => (e.tShadow.b = v), 0, 60, 1, 'px')); s.append(iRange('Offset X', () => e.tShadow.x, (v) => (e.tShadow.x = v), -40, 40, 1, 'px')); s.append(iRange('Offset Y', () => e.tShadow.y, (v) => (e.tShadow.y = v), -40, 40, 1, 'px')); }
  e.grad = Object.assign({ on: false, c2: theme().accent2, ang: 90 }, e.grad || {});
  s.append(iCheck('Gradient text', () => e.grad.on, (v) => (e.grad.on = v)));
  if (e.grad.on) { s.append(iColor('Second colour', () => e.grad.c2, (v) => (e.grad.c2 = v))); s.append(iRange('Angle', () => e.grad.ang, (v) => (e.grad.ang = v), 0, 360, 1, '°')); }
  const pre = mk('div', 'chips'); pre.style.marginTop = '8px';
  [['Neon', { tStroke: '', tStrokeW: 0, tShadow: { on: true, c: e.color, a: 1, b: 18, x: 0, y: 0 }, grad: { ...e.grad, on: false } }],
   ['Outline', { tStroke: e.color, tStrokeW: 3, color: '#ffffff00' }],
   ['Pop shadow', { tShadow: { on: true, c: theme().accent, a: 1, b: 0, x: 6, y: 6 } }],
   ['Gold', { color: '#f5b829', grad: { on: true, c2: '#f97316', ang: 90 } }],
   ['Clear', { tStroke: '', tStrokeW: 0, tShadow: { ...e.tShadow, on: false }, grad: { ...e.grad, on: false } }]]
    .forEach(([l, o]) => { const b = mk('button', '', l); b.onclick = () => commit(() => { Object.assign(e, clone(o)); if (e.color === '#ffffff00') e.color = 'transparent'; }); pre.append(b); });
  s.append(mk('p', 'muted small', 'Quick styles')); s.append(pre);
}
function iCheck(label, get, set) { const c = document.createElement('input'); c.type = 'checkbox'; c.checked = !!get(); c.onchange = () => { beginI(); set(c.checked); live(); endI(); }; const l = mk('label', 'check'); l.append(c, document.createTextNode(' ' + label)); return l; }
function section(box, title, open = true) { const d = mk('details'); d.open = open; d.append(mk('summary', '', esc(title))); box.append(d); return d; }
let iTab = 'design', styleClip = null, animClip = null;
const STYLE_KEYS = ['font', 'size', 'color', 'bold', 'weight', 'italic', 'underline', 'align', 'valign', 'lh', 'ls', 'upper', 'pad', 'bg', 'bgA', 'radius', 'border', 'borderW', 'borderS', 'fill', 'fill2', 'fillType', 'fillAng', 'fillA', 'stroke', 'strokeW', 'dash', 'shadow', 'sh', 'glow', 'opacity', 'blend', 'tStroke', 'tStrokeW', 'tShadow', 'grad', 'iStroke', 'iStrokeW', 'f'];
function copyStyle(e) { styleClip = { type: e.type, s: clone(Object.fromEntries(STYLE_KEYS.filter((k) => e[k] !== undefined).map((k) => [k, e[k]]))) }; toast('Style copied — select other objects and click “Paste style”'); }
function pasteStyle(els) { if (!styleClip) return toast('Copy a style first'); commit(() => els.forEach((x) => Object.entries(clone(styleClip.s)).forEach(([k, v]) => { if (k === 'f' && x.type !== 'image') return; if (['fill', 'fill2', 'fillType', 'stroke', 'strokeW', 'dash'].includes(k) && x.type !== 'shape') return; x[k] = v; }))); }
function renderInspector() {
  const box = $('#inspector'); if (!box || !deck) return; box.textContent = '';
  const els = selected();
  if (!els.length) return slidePanel(box);
  const e = els[0];
  const head = mk('div', 'i-head'); head.append(mk('span', 'chip', els.length > 1 ? `${els.length} objects` : e.type), mk('h3', '', els.length > 1 ? 'Multiple selection' : { text: 'Text box', shape: 'Shape', image: 'Image', table: 'Table', chart: 'Chart', icon: 'Icon', camera: 'Cameo', media: e.kind === 'audio' ? 'Audio' : 'Video', zoom: 'Slide zoom' }[e.type]));
  box.append(head);
  const acts = mk('div', 'i-actions');
  [['fa-clone', 'Duplicate', dupSel], ['fa-paintbrush', 'Copy style', () => copyStyle(e)], ['fa-fill-drip', 'Paste style', () => pasteStyle(els)], ['fa-trash', 'Delete', delSel], [e.locked ? 'fa-lock-open' : 'fa-lock', e.locked ? 'Unlock' : 'Lock', () => commit(() => els.forEach((x) => (x.locked = !e.locked)))]]
    .forEach(([ic, l, fn]) => { const b = mk('button', 'btn', `<i class="fa-solid ${ic}"></i>${l}`); b.onclick = fn; acts.append(b); });
  box.append(acts);
  const tabs = mk('div', 'i-tabs'); [['design', 'Design'], ['arrange', 'Arrange'], ['animate', 'Animate']].forEach(([k, l]) => { const b = mk('button', iTab === k ? 'on' : '', l); b.onclick = () => { iTab = k; renderInspector(); }; tabs.append(b); }); box.append(tabs);

  if (iTab === 'arrange') {
    const s = section(box, 'Position & size');
    if (els.length === 1) { s.append(iNum('X', () => e.x, (v) => (e.x = v)), iNum('Y', () => e.y, (v) => (e.y = v)), iNum('Width', () => e.w, (v) => { e.w = Math.max(4, v); if (e.type === 'icon') e.h = e.w; }), iNum('Height', () => e.h, (v) => { e.h = Math.max(2, v); if (e.type === 'icon') e.w = e.h; })); s.append(iRange('Rotation', () => e.rot || 0, (v) => (e.rot = v), -180, 180, 1, '°')); }
    s.append(iRange('Opacity', () => Math.round((e.opacity ?? 1) * 100), (v) => els.forEach((x) => (x.opacity = v / 100)), 0, 100, 1, '%'));
    s.append(iCheck('Drop shadow', () => e.shadow, (v) => els.forEach((x) => (x.shadow = v))));
    const a = section(box, els.length > 1 ? 'Align to selection' : 'Align to slide'); const ag = mk('div', 'align-grid');
    [['left', 'fa-align-left'], ['center', 'fa-align-center'], ['right', 'fa-align-right'], ['top', 'fa-arrow-up-long'], ['middle', 'fa-grip-lines'], ['bottom', 'fa-arrow-down-long']].forEach(([k, ic]) => { const b = mk('button', '', `<i class="fa-solid ${ic}"></i>`); b.title = 'Align ' + k; b.onclick = () => alignSel(k); ag.append(b); });
    a.append(ag);
    if (els.length > 2) { const dd = mk('div', 'chips'); dd.style.marginTop = '8px'; [['h', 'Distribute horizontally'], ['v', 'Distribute vertically']].forEach(([k, l]) => { const b = mk('button', '', l); b.onclick = () => distribute(k); dd.append(b); }); a.append(dd); }
    const z = section(box, 'Layer order'); const zc = mk('div', 'chips'); [['front', 'Bring to front'], ['fwd', 'Forward'], ['bwd', 'Backward'], ['back', 'Send to back']].forEach(([k, l]) => { const b = mk('button', '', l); b.onclick = () => zorder(k); zc.append(b); }); z.append(zc);
    return;
  }
  if (iTab === 'animate') {
    els.forEach((x) => (x.anim = { ...NO_ANIM(), ...(x.anim || {}) }));
    const s = section(box, 'Entrance animation');
    s.append(iSel('Effect', ANIMS, () => e.anim.type, (v) => els.forEach((x) => { x.anim.type = v; if (v !== 'none' && !x.anim.order) x.anim.order = slide().els.filter((y) => y.anim && y.anim.type !== 'none').length; })));
    s.append(iSel('Starts', [['click', 'On click'], ['with', 'With previous'], ['after', 'After previous']], () => e.anim.start || 'click', (v) => els.forEach((x) => (x.anim.start = v))));
    s.append(iRange('Duration', () => e.anim.dur, (v) => els.forEach((x) => (x.anim.dur = v)), 0.2, 3, 0.1, 's'));
    s.append(iRange('Delay', () => e.anim.delay, (v) => els.forEach((x) => (x.anim.delay = v)), 0, 5, 0.1, 's'));
    const b = mk('button', 'btn block', '<i class="fa-solid fa-play"></i> Preview'); b.onclick = () => previewAnim(els); s.append(b);
    const ap = mk('div', 'chips'); ap.style.marginTop = '8px';
    const cpy = mk('button', '', '<i class="fa-solid fa-paintbrush"></i> Copy animation'); cpy.onclick = () => { animClip = clone(e.anim); toast('Animation copied — select other objects and paste'); };
    const pst = mk('button', '', '<i class="fa-solid fa-fill-drip"></i> Paste animation'); pst.onclick = () => { if (!animClip) return toast('Copy an animation first'); commit(() => els.forEach((x, i) => (x.anim = { ...clone(animClip), order: slide().els.filter((y) => y.anim && y.anim.type !== 'none').length + i }))); };
    ap.append(cpy, pst); s.append(ap);
    const ord = section(box, 'Animation order on this slide'); const list = slide().els.filter((x) => x.anim && x.anim.type !== 'none').sort((a2, b2) => (a2.anim.order || 0) - (b2.anim.order || 0));
    ord.append(mk('p', 'muted small', list.length ? 'Objects appear in this order during the show.' : 'No animations on this slide yet.'));
    list.forEach((x, i) => {
      const r = mk('div', 'stat'); r.innerHTML = `<span>${i + 1}. ${esc(x.type === 'text' || x.type === 'shape' ? plain(x.html).slice(0, 22) || x.type : x.type)} · ${esc(x.anim.type)}</span>`;
      if (i > 0) { const up = mk('button', 'btn', '↑'); up.style.padding = '2px 8px'; up.onclick = () => commit(() => { list.forEach((y, j) => (y.anim.order = j)); list[i].anim.order = i - 1; list[i - 1].anim.order = i; }); r.append(up); }
      ord.append(r);
    });
    return;
  }
  if (els.length > 1) { box.append(mk('p', 'muted small', 'Select a single object to edit its style. Use Arrange to align or distribute.')); return; }
  if (e.type === 'text' || e.type === 'shape') {
    if (e.type === 'shape') {
      const s = section(box, 'Fill & outline');
      if (!['line', 'arrowline'].includes(e.shape)) {
        s.append(iSel('Fill type', [['solid', 'Solid colour'], ['gradient', 'Gradient']], () => e.fillType || 'solid', (v) => { e.fillType = v; if (v === 'gradient' && !e.fill2) e.fill2 = theme().accent2; if (!e.fill) e.fill = theme().accent; }));
        s.append(iColor(e.fillType === 'gradient' ? 'From' : 'Fill', () => e.fill, (v) => (e.fill = v), true));
        if (e.fillType === 'gradient') { s.append(iColor('To', () => e.fill2, (v) => (e.fill2 = v))); s.append(iRange('Angle', () => e.fillAng ?? 90, (v) => (e.fillAng = v), 0, 360, 1, '°')); }
        s.append(iRange('Fill opacity', () => Math.round((e.fillA ?? 1) * 100), (v) => (e.fillA = v / 100), 0, 100, 1, '%'));
      }
      s.append(iColor('Outline (stroke)', () => e.stroke, (v) => { e.stroke = v; if (v && !e.strokeW) e.strokeW = 4; }, true)); s.append(iRange('Stroke width', () => e.strokeW, (v) => (e.strokeW = v), 0, 60, 0.5, 'px'));
      s.append(iSel('Stroke style', DASHES, () => e.dash, (v) => (e.dash = v)));
      if (e.shape === 'round') s.append(iRange('Corner radius', () => e.radius, (v) => (e.radius = v), 0, 400, 1, 'px'));
      const sw = section(box, 'Change shape', false); const g = mk('div', 'chips'); SHAPES.forEach(([k, ic]) => { const b = mk('button', e.shape === k ? 'on' : '', `<i class="fa-solid ${ic}"></i>`); b.title = k; b.onclick = () => commit(() => (e.shape = k)); g.append(b); }); sw.append(g);
    }
    const t = section(box, e.type === 'shape' ? 'Text inside shape' : 'Text');
    if (e.type === 'shape') { const b = mk('button', 'btn block', '<i class="fa-solid fa-i-cursor"></i> Edit text (double-click)'); b.onclick = () => startEdit(e); t.append(b); }
    t.append(iFont('Font', () => e.font, (v) => (e.font = v)));
    t.append(iRange('Size', () => e.size, (v) => (e.size = v), 8, 400, 1, 'px'));
    t.append(iColor('Colour', () => e.color, (v) => (e.color = v)));
    t.append(iSel('Vertical', [['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']], () => e.valign, (v) => (e.valign = v)));
    t.append(iRange('Line height', () => e.lh, (v) => (e.lh = v), 0.8, 3, 0.05));
    t.append(iRange('Letter spacing', () => e.ls || 0, (v) => (e.ls = v), -10, 40, 0.5, 'px'));
    t.append(iRange('Padding', () => e.pad ?? 8, (v) => (e.pad = v), 0, 120, 1, 'px'));
    t.append(iCheck('UPPERCASE', () => e.upper, (v) => (e.upper = v)));
    if (e.type === 'text') {
      const b = section(box, 'Box', false);
      b.append(iColor('Background', () => e.bg, (v) => (e.bg = v), true)); b.append(iRange('Bg opacity', () => Math.round((e.bgA ?? 1) * 100), (v) => (e.bgA = v / 100), 0, 100, 1, '%'));
      b.append(iRange('Corner radius', () => e.radius || 0, (v) => (e.radius = v), 0, 200, 1, 'px'));
      b.append(iColor('Border (stroke)', () => e.border, (v) => { e.border = v; if (v && !e.borderW) e.borderW = 3; }, true)); b.append(iRange('Border width', () => e.borderW || 0, (v) => (e.borderW = v), 0, 40, 0.5, 'px')); b.append(iSel('Border style', DASHES, () => e.borderS || 'solid', (v) => (e.borderS = v)));
      const fitB = mk('button', 'btn block', '<i class="fa-solid fa-arrows-up-down"></i> Fit box to text'); fitB.onclick = () => fitText(e); b.append(fitB);
    }
  }
  if (e.type === 'image') {
    const s = section(box, 'Image');
    const rb = mk('button', 'btn block', '<i class="fa-solid fa-arrows-rotate"></i> Replace image'); rb.onclick = () => replaceImage(e); s.append(rb);
    s.append(iSel('Fit', [['cover', 'Fill (crop)'], ['contain', 'Fit (show all)'], ['fill', 'Stretch']], () => e.fit, (v) => (e.fit = v)));
    s.append(iRange('Crop X', () => e.posX, (v) => (e.posX = v), 0, 100, 1, '%')); s.append(iRange('Crop Y', () => e.posY, (v) => (e.posY = v), 0, 100, 1, '%'));
    s.append(iRange('Corner radius', () => e.radius, (v) => (e.radius = v), 0, 1000, 1, 'px'));
    s.append(iColor('Border (stroke)', () => e.border, (v) => { e.border = v; if (v && !e.borderW) e.borderW = 4; }, true)); s.append(iRange('Border width', () => e.borderW || 0, (v) => (e.borderW = v), 0, 60, 0.5, 'px')); s.append(iSel('Border style', DASHES, () => e.borderS || 'solid', (v) => (e.borderS = v)));
    s.append(iCheck('Flip horizontally', () => e.flipH, (v) => (e.flipH = v))); s.append(iCheck('Flip vertically', () => e.flipV, (v) => (e.flipV = v)));
    const f = section(box, 'Adjust', false);
    f.append(iRange('Brightness', () => e.f.brightness, (v) => (e.f.brightness = v), 0, 200, 1, '%')); f.append(iRange('Contrast', () => e.f.contrast, (v) => (e.f.contrast = v), 0, 200, 1, '%'));
    f.append(iRange('Saturation', () => e.f.saturate, (v) => (e.f.saturate = v), 0, 300, 1, '%')); f.append(iRange('Grayscale', () => e.f.grayscale, (v) => (e.f.grayscale = v), 0, 100, 1, '%')); f.append(iRange('Blur', () => e.f.blur, (v) => (e.f.blur = v), 0, 30, 0.5, 'px'));
    const al = document.createElement('input'); al.className = 'inp'; al.value = e.alt || ''; al.placeholder = 'Describe the image (for accessibility)'; al.onchange = () => commit(() => (e.alt = al.value.slice(0, 200)), { thumbs: false }); s.append(row('Alt text', al));
    const rb2 = mk('button', 'btn block', '<i class="fa-solid fa-wand-magic-sparkles"></i> Remove plain background'); rb2.title = 'Makes a white or single-colour background transparent'; rb2.onclick = () => removeBg(e); f.append(rb2);
    const sb = mk('button', 'btn block', '<i class="fa-solid fa-image"></i> Use as slide background'); sb.onclick = () => commit(() => { slide().bg = { type: 'image', asset: e.asset, color: '#000000', dim: 0.25 }; slide().els = slide().els.filter((x) => x.id !== e.id); sel.clear(); }); f.append(sb);
  }
  if (e.type === 'icon') {
    const s = section(box, 'Icon'); s.append(iColor('Colour', () => e.color, (v) => (e.color = v)));
    e.grad = Object.assign({ on: false, c2: theme().accent2, ang: 90 }, e.grad || {});
    s.append(iCheck('Gradient colour', () => e.grad.on, (v) => (e.grad.on = v))); if (e.grad.on) s.append(iColor('Second colour', () => e.grad.c2, (v) => (e.grad.c2 = v)));
    s.append(iColor('Icon outline', () => e.iStroke, (v) => { e.iStroke = v; if (v && !e.iStrokeW) e.iStrokeW = 2; }, true)); s.append(iRange('Outline width', () => e.iStrokeW || 0, (v) => (e.iStrokeW = v), 0, 12, 0.5, 'px'));
    const b = section(box, 'Background badge', false);
    b.append(iColor('Badge colour', () => e.bg, (v) => (e.bg = v), true)); b.append(iRange('Badge opacity', () => Math.round((e.bgA ?? 1) * 100), (v) => (e.bgA = v / 100), 0, 100, 1, '%')); b.append(iRange('Corner radius', () => e.radius ?? 999, (v) => (e.radius = v), 0, 999, 1, 'px'));
    strokePanel(box, 'Badge border (stroke)', e, ['border', 'borderW', 'borderS']);
    s.append(mk('p', 'muted small', 'Pick another icon from the Icon menu while this one is selected.'));
  }
  if (e.type === 'table') {
    const s = section(box, 'Table'); s.append(mk('p', 'muted small', 'Double-click a cell to type. Tab moves to the next cell.'));
    const c = mk('div', 'chips');
    [['+ Row', () => e.rows.push(e.rows[0].map(() => ''))], ['− Row', () => e.rows.length > 1 && e.rows.pop()], ['+ Column', () => e.rows.forEach((r) => r.push(''))], ['− Column', () => e.rows[0].length > 1 && e.rows.forEach((r) => r.pop())]]
      .forEach(([l, fn]) => { const b = mk('button', '', l); b.onclick = () => commit(fn); c.append(b); }); s.append(c);
    s.append(iCheck('Header row', () => e.header, (v) => (e.header = v)));
    s.append(iFont('Font', () => e.font, (v) => (e.font = v))); s.append(iRange('Text size', () => e.size, (v) => (e.size = v), 8, 120, 1, 'px'));
    s.append(iSel('Align', [['left', 'Left'], ['center', 'Center'], ['right', 'Right']], () => e.align, (v) => (e.align = v)));
    s.append(iRange('Cell padding', () => e.pad, (v) => (e.pad = v), 0, 60, 1, 'px'));
    const col = section(box, 'Colours', false);
    col.append(iColor('Header bg', () => e.headBg, (v) => (e.headBg = v))); col.append(iColor('Header text', () => e.headColor, (v) => (e.headColor = v)));
    col.append(iColor('Body bg', () => e.bodyBg, (v) => (e.bodyBg = v), true)); col.append(iColor('Stripes', () => e.stripe, (v) => (e.stripe = v), true));
    col.append(iColor('Text', () => e.color, (v) => (e.color = v))); col.append(iColor('Borders', () => e.borderC, (v) => (e.borderC = v)));
    col.append(iRange('Border width', () => e.borderW ?? 1, (v) => (e.borderW = v), 0, 12, 0.5, 'px')); col.append(iSel('Border style', [['solid', 'Solid'], ['dash', 'Dashed'], ['dot', 'Dotted']], () => e.borderS || 'solid', (v) => (e.borderS = v)));
    col.append(iRange('Corner radius', () => e.radius || 0, (v) => (e.radius = v), 0, 60, 1, 'px'));
  }
  if (e.type === 'camera') {
    const s = section(box, 'Cameo (live camera)');
    s.append(mk('p', 'muted small', 'Your webcam fills this frame during the slide show — great for online pitches.'));
    s.append(iSel('Frame', [['circle', 'Circle'], ['round', 'Rounded'], ['rect', 'Rectangle']], () => e.shape, (v) => { e.shape = v; if (v === 'circle') e.h = e.w; }));
    s.append(iCheck('Mirror (like a selfie)', () => e.mirror !== false, (v) => (e.mirror = v)));
    const t = mk('button', 'btn block', camStream ? '<i class="fa-solid fa-video-slash"></i> Stop preview' : '<i class="fa-solid fa-video"></i> Preview camera here'); t.onclick = async () => { if (camStream) stopCam(); else { try { camStream = await navigator.mediaDevices.getUserMedia({ video: true }); } catch { toast('Camera blocked'); } } drawStage(); renderInspector(); }; s.append(t);
    strokePanel(box, 'Frame border (stroke)', e, ['border', 'borderW', 'borderS'], true);
  }
  if (e.type === 'media') {
    const s = section(box, e.kind === 'audio' ? 'Audio' : 'Video');
    s.append(iCheck('Play automatically', () => e.autoplay !== false, (v) => (e.autoplay = v))); s.append(iCheck('Loop', () => !!e.loop, (v) => (e.loop = v))); s.append(iCheck('Mute', () => !!e.muted, (v) => (e.muted = v)));
    if (e.kind === 'video') { s.append(iCheck('Show controls', () => e.controls !== false, (v) => (e.controls = v))); s.append(iSel('Fit', [['cover', 'Fill (crop)'], ['contain', 'Fit (show all)']], () => e.fit || 'cover', (v) => (e.fit = v))); s.append(iRange('Corner radius', () => e.radius || 0, (v) => (e.radius = v), 0, 400, 1, 'px')); }
    s.append(iNum('Trim start (s)', () => e.tStart || 0, (v) => (e.tStart = Math.max(0, v)))); s.append(iNum('Trim end (s, 0 = full)', () => e.tEnd || 0, (v) => (e.tEnd = Math.max(0, v))));
    if (e.kind === 'video') strokePanel(box, 'Border (stroke)', e, ['border', 'borderW', 'borderS']);
  }
  if (e.type === 'zoom') {
    const s = section(box, 'Slide zoom');
    s.append(iSel('Jumps to', deck.slides.map((x, i) => [x.id, `Slide ${i + 1}: ${plain((x.els.find((y) => y.role === 'title') || x.els.find((y) => y.type === 'text') || {}).html || '').slice(0, 30)}`]), () => e.target, (v) => (e.target = v)));
    s.append(iRange('Corner radius', () => e.radius ?? 16, (v) => (e.radius = v), 0, 200, 1, 'px')); s.append(iColor('Border', () => e.border, (v) => (e.border = v), true)); s.append(iRange('Border width', () => e.borderW ?? 4, (v) => (e.borderW = v), 0, 30, 1, 'px'));
    s.append(mk('p', 'muted small', 'In the slide show: click to zoom into that slide; it returns here when that slide is finished (or press Z).'));
  }
  if (e.type === 'chart') {
    chartPanel(box, e);
    const b = section(box, 'Chart box', false);
    b.append(iColor('Background', () => e.bg, (v) => (e.bg = v), true)); b.append(iRange('Corner radius', () => e.radius || 0, (v) => (e.radius = v), 0, 120, 1, 'px'));
    strokePanel(box, 'Chart border (stroke)', e, ['border', 'borderW', 'borderS']);
  }
  if (e.type === 'text' || e.type === 'shape') textEffectsPanel(box, e);
  effectsPanel(box, e);
}
function chartPanel(box, e) {
  const s = section(box, 'Chart');
  s.append(iSel('Type', [['bar', 'Column'], ['hbar', 'Bar'], ['line', 'Line'], ['pie', 'Pie'], ['doughnut', 'Doughnut']], () => e.kind, (v) => (e.kind = v)));
  s.append(iCheck('Legend', () => e.legend, (v) => (e.legend = v))); s.append(iCheck('Value labels', () => e.values, (v) => (e.values = v))); s.append(iCheck('Grid lines', () => e.grid, (v) => (e.grid = v)));
  s.append(iColor('Text colour', () => e.textColor, (v) => (e.textColor = v))); s.append(iRange('Text size', () => e.size, (v) => (e.size = v), 10, 60, 1, 'px'));
  const d = section(box, 'Data');
  const pie = e.kind === 'pie' || e.kind === 'doughnut';
  const series = pie ? e.series.slice(0, 1) : e.series;
  const t = mk('table', 'data-table');
  t.innerHTML = `<tr><td><input value="Label" disabled></td>${series.map((s2, si) => `<td><input data-sname="${si}" value="${esc(s2.name)}"></td>`).join('')}</tr>` +
    e.labels.map((l, i) => `<tr><td><input data-label="${i}" value="${esc(l)}"></td>${series.map((s2, si) => `<td><input type="number" data-v="${si}:${i}" value="${s2.values[i] ?? 0}"></td>`).join('')}</tr>`).join('');
  t.addEventListener('change', (ev) => {
    const x = ev.target; beginI();
    if (x.dataset.label != null) e.labels[+x.dataset.label] = x.value;
    if (x.dataset.sname != null) e.series[+x.dataset.sname].name = x.value;
    if (x.dataset.v) { const [si, i] = x.dataset.v.split(':').map(Number); e.series[si].values[i] = +x.value || 0; }
    live(); endI();
  });
  d.append(t);
  const c = mk('div', 'chips'); c.style.marginTop = '8px';
  [['+ Row', () => { e.labels.push('New'); e.series.forEach((s2) => s2.values.push(0)); }], ['− Row', () => { if (e.labels.length > 1) { e.labels.pop(); e.series.forEach((s2) => s2.values.pop()); } }]]
    .concat(pie ? [] : [['+ Series', () => e.series.push({ name: 'Series ' + (e.series.length + 1), values: e.labels.map(() => 0), color: CHART_COLORS[e.series.length % CHART_COLORS.length] })], ['− Series', () => e.series.length > 1 && e.series.pop()]])
    .forEach(([l, fn]) => { const b = mk('button', '', l); b.onclick = () => commit(fn); c.append(b); });
  d.append(c);
  if (!pie) series.forEach((s2) => d.append(iColor(s2.name, () => s2.color, (v) => (s2.color = v))));
}
function fitText(e) {
  const n = $(`#stage .el[data-id="${e.id}"] .tx`); if (!n) return;
  const clone2 = n.cloneNode(true); clone2.style.cssText += ';position:absolute;visibility:hidden;height:auto;width:' + e.w + 'px'; n.parentElement.appendChild(clone2);
  const h = clone2.scrollHeight; clone2.remove();
  commit(() => (e.h = Math.max(20, Math.ceil(h) + 2)));
}
function slidePanel(box) {
  const s = slide();
  box.append(Object.assign(mk('div', 'i-head'), { innerHTML: `<span class="chip">slide ${cur + 1}</span><h3>Slide &amp; presentation</h3>` }));
  const bg = section(box, 'Background');
  bg.append(iSel('Type', [['color', 'Solid colour'], ['gradient', 'Gradient'], ['image', 'Image']], () => s.bg.type, (v) => { s.bg.type = v; if (v === 'gradient' && !s.bg.color2) { s.bg.color2 = theme().accent; s.bg.angle = 135; } if (v === 'image' && !s.bg.asset) setTimeout(pickBgImage, 0); }));
  bg.append(iColor(s.bg.type === 'gradient' ? 'From' : 'Colour', () => s.bg.color, (v) => (s.bg.color = v)));
  if (s.bg.type === 'gradient') { bg.append(iColor('To', () => s.bg.color2, (v) => (s.bg.color2 = v))); bg.append(iRange('Angle', () => s.bg.angle ?? 135, (v) => (s.bg.angle = v), 0, 360, 1, '°')); }
  if (s.bg.type === 'image') { const b = mk('button', 'btn block', '<i class="fa-regular fa-image"></i> Choose image'); b.onclick = pickBgImage; bg.append(b); bg.append(iRange('Darken', () => Math.round((s.bg.dim || 0) * 100), (v) => (s.bg.dim = v / 100), 0, 90, 1, '%')); }
  const all = mk('button', 'btn block', 'Apply background to all slides'); all.style.marginTop = '8px'; all.onclick = () => commit(() => deck.slides.forEach((x) => (x.bg = clone(s.bg)))); bg.append(all);
  const tr = section(box, 'Transition');
  tr.append(iSel('Effect', TRANSITIONS, () => s.transition, (v) => (s.transition = v)));
  const ta = mk('button', 'btn block', 'Apply to all slides'); ta.onclick = () => commit(() => deck.slides.forEach((x) => (x.transition = s.transition))); tr.append(ta);
  tr.append(iCheck('Hide this slide when presenting', () => s.hidden, (v) => { s.hidden = v; setTimeout(renderThumbs, 0); }));
  const ms = section(box, 'Slide master (all slides)', !!deck.master);
  deck.master = Object.assign({ logo: '', pos: 'tr', size: Math.round(H() / 12), footer: '', numbers: false, bar: false, color: '', skipFirst: true }, deck.master || {});
  const M = deck.master;
  const lg = mk('div', 'chips');
  const up = mk('button', '', M.logo ? '<i class="fa-solid fa-arrows-rotate"></i> Change logo' : '<i class="fa-solid fa-upload"></i> Add logo'); up.onclick = () => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.onchange = async () => { if (!inp.files[0]) return; try { const a = await fileToAsset(inp.files[0]); commit(() => (M.logo = a.id)); } catch { toast('Could not read that image'); } }; inp.click(); }; lg.append(up);
  if (M.logo) { const rm = mk('button', '', 'Remove logo'); rm.onclick = () => commit(() => (M.logo = '')); lg.append(rm); }
  ms.append(lg);
  if (M.logo) { ms.append(iSel('Logo position', [['tr', 'Top right'], ['tl', 'Top left'], ['br', 'Bottom right'], ['bl', 'Bottom left']], () => M.pos, (v) => (M.pos = v))); ms.append(iRange('Logo size', () => M.size, (v) => (M.size = v), 20, 400, 1, 'px')); }
  const ft = document.createElement('input'); ft.className = 'inp'; ft.value = M.footer; ft.placeholder = 'e.g. Ashtavakra Media · Confidential'; ft.onchange = () => commit(() => (M.footer = ft.value.slice(0, 120))); ms.append(row('Footer', ft));
  ms.append(iCheck('Slide numbers', () => M.numbers, (v) => (M.numbers = v))); ms.append(iCheck('No number on first slide', () => M.skipFirst, (v) => (M.skipFirst = v)));
  ms.append(iCheck('Brand colour bar at bottom', () => M.bar, (v) => (M.bar = v)));
  ms.append(iColor('Footer colour', () => M.color, (v) => (M.color = v), true));
  ms.append(iCheck('Hide master on this slide', () => s.noMaster, (v) => (s.noMaster = v)));
  const tools = section(box, 'Smart tools', true); const tc = mk('div', 'chips');
  [['<i class="fa-solid fa-wand-magic-sparkles"></i> Design ideas', designIdeas], ['<i class="fa-solid fa-universal-access"></i> Check accessibility', checkA11y], ['<i class="fa-solid fa-magnifying-glass-plus"></i> Summary zoom slide', addSummaryZoom], ['<i class="fa-solid fa-clone"></i> Duplicate for Morph', () => dupSlide(true)]].forEach(([l, fn]) => { const b = mk('button', '', l); b.onclick = fn; tc.append(b); });
  tools.append(tc);
  tools.append(iSel('Caption language', [['en-IN', 'English (India)'], ['hi-IN', 'Hindi'], ['en-US', 'English (US)'], ['en-GB', 'English (UK)']], () => deck.capLang || 'en-IN', (v) => (deck.capLang = v)));
  const th = section(box, 'Theme');
  th.append(mk('p', 'muted small', 'Restyles every slide — backgrounds, title and body fonts and colours.'));
  const g = mk('div', 'theme-grid');
  Object.entries(THEMES).forEach(([k, t]) => { const b = mk('button', deck.theme === k ? 'on' : '', `<span style="color:${t.title.color};font-family:'${t.title.font}'">${esc(t.name)}</span><i style="position:absolute;right:6px;top:6px;width:14px;height:14px;border-radius:50%;background:${t.accent}"></i>`); b.style.background = bgCss(t.bg); b.onclick = () => applyTheme(k); g.append(b); });
  th.append(g);
  const sz = section(box, 'Slide size', false);
  sz.append(iSel('Size', Object.entries(SIZES).map(([k, v]) => [k, v[2]]), () => deck.size, (v) => resizeDeck(v)));
  const tip = mk('div', 'tip'); tip.innerHTML = '<b>Slide show keys</b><br>L laser · D pen · H highlighter · E erase ink · C live captions · Z back to summary · B black screen<br><br><b>Tips</b><br>Double-click text to type · Drop or paste images (Ctrl+V) · Shift-drag moves in a straight line · Alt-drag turns off snapping · Right-click a slide thumbnail for more · F5 presents from the start.'; box.append(tip);
}
function pickBgImage() { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.onchange = async () => { if (!inp.files[0]) return; try { const a = await fileToAsset(inp.files[0]); commit(() => { slide().bg = { type: 'image', asset: a.id, color: '#000000', dim: 0.2 }; }); } catch { toast('Could not read that image'); } }; inp.click(); }
function applyTheme(k) {
  commit(() => {
    const old = theme(); deck.theme = k; const t = THEMES[k];
    deck.slides.forEach((s) => {
      s.bg = clone(t.bg);
      s.els.forEach((e) => {
        if (e.type === 'text') { if (e.role === 'title') { e.font = t.title.font; e.color = t.title.color; } else if (e.role === 'accent') { e.color = t.accent; e.font = t.title.font; } else { e.font = t.body.font; e.color = t.body.color; } }
        if (e.type === 'shape') { if (e.fill === old.accent) e.fill = t.accent; else if (e.fill === old.accent2) e.fill = t.accent2; else if (e.fill === old.card) e.fill = t.card; if (e.stroke === old.accent) e.stroke = t.accent; }
        if (e.type === 'table') { e.headBg = t.accent; e.bodyBg = t.card; e.color = t.body.color; e.font = t.body.font; e.borderC = hexA(t.body.color, 0.25); }
        if (e.type === 'chart') { e.textColor = t.body.color; e.font = t.body.font; if (e.series[0]) e.series[0].color = t.accent; if (e.series[1]) e.series[1].color = t.accent2; }
        if (e.type === 'icon' && e.color === old.accent) e.color = t.accent;
      });
    });
  });
  toast(`Theme “${THEMES[k].name}” applied`);
}
function resizeDeck(size) {
  const [nw, nh] = SIZES[size]; const sx = nw / deck.w, sy = nh / deck.h, sf = Math.min(sx, sy);
  deck.slides.forEach((s) => s.els.forEach((e) => { e.x = Math.round(e.x * sx); e.y = Math.round(e.y * sy); e.w = Math.round(e.w * sx); e.h = Math.round(e.h * sy); if (e.size) e.size = Math.round(e.size * sf); if (e.type === 'icon') e.h = e.w; }));
  deck.size = size; deck.w = nw; deck.h = nh; fit = true; setTimeout(() => { applyZoom(); refreshAll(); }, 0);
}
function previewAnim(els) {
  els.forEach((e) => { const n = $(`#stage .el[data-id="${e.id}"]`); if (!n || !e.anim || e.anim.type === 'none') return; n.classList.remove('an-run'); void n.offsetWidth; n.style.animationName = 'an-' + e.anim.type; n.style.animationDuration = e.anim.dur + 's'; n.style.animationDelay = '0s'; n.classList.add('an-run'); setTimeout(() => { n.classList.remove('an-run'); n.style.animationName = ''; }, e.anim.dur * 1000 + 150); });
}

/* ============================ keyboard / paste / drop ============================ */
let pastedImage = false, nudgeT = null;
function bindKeys() {
  addEventListener('keydown', (ev) => {
    if (!$('#show').hidden || $('#app').hidden || !deck) return;
    const tag = (ev.target.tagName || '').toLowerCase();
    if (editing) { if (ev.key === 'Escape') { ev.preventDefault(); stopEdit(); } return; }
    if (['input', 'textarea', 'select'].includes(tag) || ev.target.isContentEditable) return;
    const ctrl = ev.ctrlKey || ev.metaKey, k = ev.key.toLowerCase();
    if (ctrl && k === 'z') { ev.preventDefault(); ev.shiftKey ? redo() : undo(); }
    else if (ctrl && k === 'y') { ev.preventDefault(); redo(); }
    else if (ctrl && k === 'c') copySel(false);
    else if (ctrl && k === 'x') copySel(true);
    else if (ctrl && k === 'v') { pastedImage = false; setTimeout(() => { if (!pastedImage) paste(); }, 60); }
    else if (ctrl && k === 'd') { ev.preventDefault(); dupSel(); }
    else if (ctrl && k === 'a') { ev.preventDefault(); sel = new Set(slide().els.map((e) => e.id)); drawOverlay(); renderInspector(); }
    else if (ctrl && k === 'm') { ev.preventDefault(); addSlide('content'); }
    else if (ctrl && (k === ']' || k === '[')) { ev.preventDefault(); zorder(k === ']' ? (ev.shiftKey ? 'front' : 'fwd') : ev.shiftKey ? 'back' : 'bwd'); }
    else if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); if (sel.size) delSel(); }
    else if (ev.key === 'Escape') { sel.clear(); drawOverlay(); renderInspector(); syncToolbar(); }
    else if (ev.key === 'F5') { ev.preventDefault(); present(ev.shiftKey ? cur : 0); }
    else if (ev.key === 'Enter' && sel.size === 1) { const e = selected()[0]; if (e.type === 'text' || e.type === 'shape') { ev.preventDefault(); startEdit(e); } }
    else if (k === 't' && !ctrl && !ev.altKey) addText();
    else if (ev.key === 'PageDown') goSlide(cur + 1);
    else if (ev.key === 'PageUp') goSlide(cur - 1);
    else if (ev.key.startsWith('Arrow')) {
      if (!sel.size) { if (ev.key === 'ArrowDown' || ev.key === 'ArrowRight') goSlide(cur + 1); else goSlide(cur - 1); return; }
      ev.preventDefault(); const d = ev.shiftKey ? 10 : 1;
      if (!nudgeT) pushHistory(); clearTimeout(nudgeT); nudgeT = setTimeout(() => { nudgeT = null; save(); renderThumb(cur); renderInspector(); }, 500);
      selected().filter((e) => !e.locked).forEach((e) => { if (ev.key === 'ArrowLeft') e.x -= d; if (ev.key === 'ArrowRight') e.x += d; if (ev.key === 'ArrowUp') e.y -= d; if (ev.key === 'ArrowDown') e.y += d; });
      drawStage(); drawOverlay();
    }
  });
  addEventListener('paste', (ev) => {
    if ($('#app').hidden || !deck || editing || ['INPUT', 'TEXTAREA'].includes(ev.target.tagName) || ev.target.isContentEditable) return;
    const files = Array.from((ev.clipboardData && ev.clipboardData.files) || []).filter((f) => f.type.startsWith('image/'));
    if (files.length) { pastedImage = true; ev.preventDefault(); addImages(files); return; }
    const txt = ev.clipboardData && ev.clipboardData.getData('text/plain');
    if (txt && !clipboard) { pastedImage = true; const w = W() * 0.6, h = H() * 0.2; const [x, y] = centered(w, h); addEls([textEl(x, y, w, h, esc(txt).replace(/\n/g, '<br>'), { size: Math.round(W() / 44) }, 'body')]); }
  });
  $('#workspace').addEventListener('dragover', (e) => { if (Array.from(e.dataTransfer.types).includes('Files')) e.preventDefault(); });
  $('#workspace').addEventListener('drop', (e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); addImages(e.dataTransfer.files, stagePoint(e)); });
  $('#stage').addEventListener('keydown', (ev) => { if (!editing) return; const k = ev.key.toLowerCase(); if ((ev.ctrlKey || ev.metaKey) && ['b', 'i', 'u'].includes(k)) { ev.preventDefault(); document.execCommand({ b: 'bold', i: 'italic', u: 'underline' }[k]); } });
}

/* ============================ present mode ============================ */
let show = null;
function present(start = 0, presenterWin = null, opts = {}) {
  stopEdit();
  const order = deck.slides.map((s, i) => i).filter((i) => !deck.slides[i].hidden);
  if (!order.length) return toast('All slides are hidden');
  const pos = Math.max(0, order.indexOf(start));
  show = { order, pos, step: 0, steps: [], pw: presenterWin, t0: Date.now() };
  const box = $('#show'); box.hidden = false;
  if (!presenterWin && box.requestFullscreen) box.requestFullscreen().catch(() => {});
  show.tool = 'none'; $('#show').dataset.mode = 'none'; show.shownIdx = null;
  showSlide(true);
  if (opts.coach) { show.coach = { words: 0, fillers: {}, start: Date.now() }; setTimeout(() => toggleCaptions(true), 300); }
  let hudT; box.onmousemove = () => { box.classList.add('cursor'); clearTimeout(hudT); hudT = setTimeout(() => box.classList.remove('cursor'), 1800); };
}
function animSteps(s) {
  const list = s.els.filter((e) => e.anim && e.anim.type !== 'none').sort((a, b) => (a.anim.order || 0) - (b.anim.order || 0) || s.els.indexOf(a) - s.els.indexOf(b));
  const steps = [];
  list.forEach((e) => { const st = e.anim.start || 'click'; if (st === 'click' || !steps.length) steps.push([e]); else steps[steps.length - 1].push(e); });
  return steps;
}
function showRoot() { const l = $$('#show .tr-layer:not(.end)').pop(); return l && $('.slide-root', l); }
function showSlide(withTransition) {
  const idx = show.order[show.pos], s = deck.slides[idx]; const host = $('#show');
  $$('.end', host).forEach((n) => n.remove());
  const sc = Math.min(innerWidth / W(), innerHeight / H());
  const layer = mk('div', 'tr-layer'); const root = mk('div', 'slide-root');
  renderSlide(s, root, sc);
  root.style.left = (innerWidth - W() * sc) / 2 + 'px'; root.style.top = (innerHeight - H() * sc) / 2 + 'px';
  layer.appendChild(root);
  show.steps = animSteps(s); show.step = 0;
  show.steps.flat().forEach((e) => { const n = $(`.el[data-id="${e.id}"]`, root); if (n && isEntrance(e.anim.type)) n.classList.add('an-wait'); });
  const old = $$('.tr-layer', host);
  const prevS = show.shownIdx != null ? deck.slides[show.shownIdx] : null; show.shownIdx = idx;
  const morph = withTransition && s.transition === 'morph' && prevS && old.length;
  if (withTransition && s.transition && s.transition !== 'none' && !morph) layer.style.animationName = 'tr-' + s.transition;
  host.insertBefore(layer, $('#show-ink'));
  if (morph) morphIn(root, prevS, s, old);
  else if (withTransition && s.transition && s.transition !== 'none') setTimeout(() => old.forEach((o) => o.remove()), 720); else old.forEach((o) => o.remove());
  showLive(root);
  clearInk();
  $('#show-count').textContent = `${show.pos + 1} / ${show.order.length}`;
  updatePresenter();
}
/* Morph: elements that exist on both slides glide from the old position/size/colour to the new one */
function morphIn(root, prevS, s, oldLayers) {
  const key = (e) => e.mid || e.id;
  const pm = new Map(prevS.els.map((e) => [key(e), e]));
  const used = new Set();
  const D = '1s cubic-bezier(.65,0,.25,1)';
  s.els.forEach((e) => {
    const n = $(`.el[data-id="${e.id}"]`, root); if (!n) return;
    let o = pm.get(key(e));
    if (!o) o = prevS.els.find((p) => !used.has(p.id) && p.type === e.type && ((p.html && p.html === e.html) || (p.asset && p.asset === e.asset) || (p.icon && p.icon === e.icon)));
    if (!o) { n.style.opacity = 0; requestAnimationFrame(() => requestAnimationFrame(() => { n.style.transition = 'opacity .6s .45s'; n.style.opacity = e.opacity ?? 1; })); return; }
    used.add(o.id);
    const tx = $('.tx', n), oldNode = elNode(o);
    n.style.transition = 'none'; n.style.left = o.x + 'px'; n.style.top = o.y + 'px'; n.style.width = o.w + 'px'; n.style.height = o.h + 'px'; n.style.transform = `rotate(${o.rot || 0}deg)`; n.style.opacity = o.opacity ?? 1;
    if (tx && o.size) { tx.style.transition = 'none'; tx.style.fontSize = o.size + 'px'; if (o.color) tx.style.color = o.color; }
    if (e.type === 'shape') { const svgOld = $('svg', oldNode), svgNew = $('svg', n); if (svgOld && svgNew && o.fill !== e.fill) { svgOld.style.cssText += ';transition:opacity 1s'; n.insertBefore(svgOld, svgNew); svgNew.style.opacity = 0; requestAnimationFrame(() => requestAnimationFrame(() => { svgNew.style.transition = 'opacity 1s'; svgNew.style.opacity = 1; svgOld.style.opacity = 0; })); } }
    void n.offsetWidth;
    requestAnimationFrame(() => {
      n.style.transition = ['left', 'top', 'width', 'height', 'transform', 'opacity', 'filter'].map((p) => `${p} ${D}`).join(',');
      n.style.left = e.x + 'px'; n.style.top = e.y + 'px'; n.style.width = e.w + 'px'; n.style.height = e.h + 'px'; n.style.transform = `rotate(${e.rot || 0}deg)`; n.style.opacity = e.opacity ?? 1;
      if (tx) { tx.style.transition = `font-size ${D}, color ${D}`; tx.style.fontSize = e.size + 'px'; tx.style.color = e.color; }
    });
  });
  // the old slide: hide what moved, fade out the rest on top of the new slide
  oldLayers.forEach((l) => { const r = $('.slide-root', l); if (!r) return l.remove(); r.style.background = 'transparent'; $$('.el', r).forEach((x) => { const pe = prevS.els.find((p) => p.id === x.dataset.id); if (pe && used.has(pe.id)) x.style.visibility = 'hidden'; }); l.style.animation = 'none'; l.style.zIndex = 2; l.style.transition = 'opacity .5s'; requestAnimationFrame(() => (l.style.opacity = 0)); setTimeout(() => l.remove(), 600); });
  // background crossfade
  root.style.transition = 'none';
}
/* live elements inside the show: webcam cameo, video/audio */
async function showLive(root) {
  $$('.t-media video, .t-media audio', root).forEach((m) => { const e = deck.slides[show.order[show.pos]].els.find((x) => x.id === m.closest('.el').dataset.id); if (!e) return; m.muted = !!e.muted; m.loop = !!e.loop; m.controls = e.controls !== false; if (e.autoplay !== false) m.play().catch(() => {}); });
  const cams = $$('.t-camera', root); if (!cams.length) return;
  try { if (!camStream) camStream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: false }); show && (show.usedCam = true); }
  catch { toast('Camera blocked — allow camera access to show your Cameo'); return; }
  cams.forEach((c) => { if ($('video', c)) return; const e = deck.slides[show.order[show.pos]].els.find((x) => x.id === c.dataset.id); const v = document.createElement('video'); v.autoplay = true; v.muted = true; v.playsInline = true; v.srcObject = camStream; v.className = 'cam-v'; if (!e || e.mirror !== false) v.style.transform = 'scaleX(-1)'; c.appendChild(v); });
}
function stopCam() { if (camStream) { camStream.getTracks().forEach((t) => t.stop()); camStream = null; } }
/* ---------- pen, highlighter, laser ---------- */
function inkCanvas() { const c = $('#show-ink'); if (c.width !== innerWidth || c.height !== innerHeight) { const img = c.width ? c.getContext('2d').getImageData(0, 0, c.width, c.height) : null; c.width = innerWidth; c.height = innerHeight; if (img) c.getContext('2d').putImageData(img, 0, 0); } return c; }
function clearInk() { const c = $('#show-ink'); if (c) c.getContext('2d').clearRect(0, 0, c.width, c.height); }
function setTool(t) {
  if (!show) return; show.tool = show.tool === t ? 'none' : t;
  const host = $('#show'); host.dataset.mode = show.tool;
  $$('#show-hud [data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === show.tool));
  if (show.tool === 'erase') { clearInk(); show.tool = 'none'; host.dataset.mode = 'none'; $$('#show-hud [data-tool]').forEach((b) => b.classList.remove('on')); }
}
function bindInk() {
  const host = $('#show'); const laser = $('#laser'); let drawing = null;
  host.addEventListener('pointermove', (e) => {
    if (!show) return;
    if (show.tool === 'laser') { laser.hidden = false; laser.style.left = e.clientX + 'px'; laser.style.top = e.clientY + 'px'; } else laser.hidden = true;
    if (drawing) { const g = inkCanvas().getContext('2d'); g.lineTo(e.clientX, e.clientY); g.stroke(); }
  });
  host.addEventListener('pointerdown', (e) => {
    if (!show || !['pen', 'hl'].includes(show.tool) || e.target.closest('#show-hud')) return;
    e.preventDefault(); const g = inkCanvas().getContext('2d'); g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = show.tool === 'hl' ? 'rgba(250,204,21,.38)' : show.penColor || '#ef4444'; g.lineWidth = show.tool === 'hl' ? 26 : 5; g.globalCompositeOperation = show.tool === 'hl' ? 'multiply' : 'source-over';
    g.beginPath(); g.moveTo(e.clientX, e.clientY); drawing = true;
  });
  addEventListener('pointerup', () => { drawing = null; });
}
/* ---------- live captions + speaker coach (Chrome / Edge speech recognition) ---------- */
const FILLERS = ['um', 'uh', 'umm', 'hmm', 'like', 'basically', 'actually', 'literally', 'you know', 'so yeah', 'i mean', 'matlab', 'toh', 'na', 'yaani', 'kind of', 'sort of'];
function toggleCaptions(force) {
  if (!show) return;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return toast('Live captions need Chrome or Edge');
  const on = force ?? !show.cap;
  $$('#show-hud [data-s="cc"]').forEach((b) => b.classList.toggle('on', on));
  const box = $('#captions');
  if (!on) { if (show.cap) { show.cap.stop = true; try { show.cap.rec.stop(); } catch {} } show.cap = null; box.hidden = true; return; }
  const rec = new SR(); rec.lang = deck.capLang || 'en-IN'; rec.continuous = true; rec.interimResults = true;
  show.cap = { rec, stop: false }; show.coach = show.coach || { words: 0, fillers: {}, start: Date.now(), long: 0, segments: 0 };
  box.hidden = false; box.textContent = 'Listening…';
  rec.onresult = (ev) => {
    let interim = '', fin = '';
    for (let i = ev.resultIndex; i < ev.results.length; i++) { const r = ev.results[i]; if (r.isFinal) fin += r[0].transcript + ' '; else interim += r[0].transcript; }
    box.textContent = (fin || interim).trim().split(/\s+/).slice(-18).join(' ');
    if (fin) { const c = show.coach; const words = fin.toLowerCase().match(/[\p{L}']+/gu) || []; c.words += words.length; c.segments++; const txt = ' ' + words.join(' ') + ' '; FILLERS.forEach((f) => { const m = txt.split(' ' + f + ' ').length - 1; if (m) c.fillers[f] = (c.fillers[f] || 0) + m; }); updatePresenter(); }
  };
  rec.onerror = (e) => { if (e.error === 'not-allowed') { toast('Microphone blocked — allow it for live captions'); toggleCaptions(false); } };
  rec.onend = () => { if (show && show.cap && !show.cap.stop) try { rec.start(); } catch {} };
  try { rec.start(); } catch {}
}
function coachStats() { const c = show && show.coach; if (!c || !c.words) return null; const mins = Math.max(0.1, (Date.now() - c.start) / 60000); const wpm = Math.round(c.words / mins); const fill = Object.entries(c.fillers).sort((a, b) => b[1] - a[1]); const total = fill.reduce((a, [, n]) => a + n, 0); return { wpm, words: c.words, mins, fill, total }; }
function coachReport(st) {
  if (!st) return;
  const pace = st.wpm < 110 ? 'a little slow — add energy' : st.wpm > 170 ? 'fast — slow down and pause between points' : 'great — easy to follow';
  modal('Speaker Coach report', `<div class="coach"><div><b>${st.wpm}</b><span>words / minute</span><em>${pace}</em></div><div><b>${st.total}</b><span>filler words</span><em>${st.fill.slice(0, 5).map(([f, n]) => `“${esc(f)}” × ${n}`).join(', ') || 'none — excellent!'}</em></div><div><b>${Math.round(st.mins * 10) / 10}</b><span>minutes</span><em>${st.words} words spoken</em></div></div><p class="muted small">Tip: 130–160 words per minute is ideal for a pitch. Replace fillers with a short pause.</p>`);
}
function runStep() {
  const group = show.steps[show.step]; if (!group) return false;
  const root = showRoot(); let acc = 0;
  group.forEach((e, i) => {
    const n = root && $(`.el[data-id="${e.id}"]`, root); if (!n) return;
    const delay = (e.anim.start === 'after' && i > 0 ? acc : 0) + (e.anim.delay || 0);
    n.classList.remove('an-wait'); n.style.animationName = 'an-' + e.anim.type; n.style.animationDuration = e.anim.dur + 's'; n.style.animationDelay = delay + 's'; n.classList.add('an-run');
    acc = delay + e.anim.dur;
  });
  show.step++; updatePresenter(); return true;
}
function next() { if (!show) return; if ($('#show .end')) return exitShow(); if (runStep()) return; if (show.zoomReturn != null) { show.pos = show.zoomReturn; show.zoomReturn = null; showSlide(true); const l = $$('#show .tr-layer').pop(); if (l) l.style.animationName = 'tr-zoomout'; return; } if (show.pos < show.order.length - 1) { show.pos++; showSlide(true); } else endScreen(); }
function zoomTo(id) { const i = deck.slides.findIndex((x) => x.id === id); const pos = show.order.indexOf(i); if (pos < 0) return toast('That slide is hidden'); show.zoomReturn = show.pos; show.pos = pos; showSlide(false); const l = $$('#show .tr-layer').pop(); if (l) l.style.animationName = 'tr-zoomin'; }
function prev() { if (!show) return; if ($('#show .end')) { $$('#show .end').forEach((n) => n.remove()); return; } if (show.pos > 0) { show.pos--; showSlide(false); const root = showRoot(); if (root) $$('.an-wait', root).forEach((n) => n.classList.remove('an-wait')); show.step = show.steps.length; updatePresenter(); } }
function endScreen() { const host = $('#show'); const d = mk('div', 'tr-layer end'); d.style.cssText = 'display:grid;place-items:center;color:#aaa;font:16px Inter,sans-serif;background:#000;animation-name:tr-fade'; d.textContent = 'End of slide show — click or press Esc to exit'; host.insertBefore(d, $('#show-hud')); updatePresenter(); }
function exitShow() {
  if (!show) return; const host = $('#show'); host.hidden = true; $$('.tr-layer', host).forEach((n) => n.remove());
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  const idx = show.order[show.pos]; if (show.pw && !show.pw.closed) show.pw.close();
  toggleCaptions(false); const st = coachStats(); stopCam(); $('#laser').hidden = true; clearInk();
  show = null; goSlide(idx); if (st) coachReport(st);
}
function bindShow() {
  const host = $('#show');
  bindInk();
  host.addEventListener('click', (e) => {
    const tb = e.target.closest('#show-hud [data-tool]'); if (tb) { e.stopPropagation(); setTool(tb.dataset.tool); return; }
    const b = e.target.closest('[data-s]'); if (b) { e.stopPropagation(); ({ prev, next, exit: exitShow, cc: () => toggleCaptions() })[b.dataset.s](); return; }
    if (show && ['pen', 'hl'].includes(show.tool)) return;
    const z = e.target.closest('.t-zoom'); if (z && show) { const el = deck.slides[show.order[show.pos]].els.find((x) => x.id === z.dataset.id); if (el) return zoomTo(el.target); }
    if (e.target.closest('.t-media')) return;
    next();
  });
  host.addEventListener('contextmenu', (e) => { e.preventDefault(); prev(); });
  addEventListener('keydown', (e) => {
    if (host.hidden || !show) return;
    if (['ArrowRight', 'ArrowDown', ' ', 'PageDown', 'Enter', 'n', 'N'].includes(e.key)) { e.preventDefault(); next(); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace', 'p', 'P'].includes(e.key)) { e.preventDefault(); prev(); }
    else if (e.key === 'Escape') exitShow();
    else if (e.key === 'Home') { show.pos = 0; showSlide(false); } else if (e.key === 'End') { show.pos = show.order.length - 1; showSlide(false); }
    else if (e.key === 'b' || e.key === 'B' || e.key === '.') { const l = $$('.tr-layer', host).pop(); if (l) l.style.visibility = l.style.visibility === 'hidden' ? '' : 'hidden'; }
    else if (e.key === 'f' || e.key === 'F') { if (!document.fullscreenElement) host.requestFullscreen().catch(() => {}); }
    else if (e.key === 'l' || e.key === 'L') setTool('laser');
    else if (e.key === 'd' || e.key === 'D') setTool('pen');
    else if (e.key === 'h' || e.key === 'H') setTool('hl');
    else if (e.key === 'e' || e.key === 'E') setTool('erase');
    else if (e.key === 'c' || e.key === 'C') toggleCaptions();
    else if (e.key === 'z' || e.key === 'Z') { if (show.zoomReturn != null) { show.pos = show.zoomReturn; show.zoomReturn = null; showSlide(true); } }
  });
  addEventListener('resize', () => { if (show && !host.hidden) { const st = show.step; showSlide(false); for (let i = 0; i < st; i++) runStep(); } });
}
function openPresenter() {
  const pw = window.open('', 'am-presenter', 'width=1100,height=720');
  if (!pw) return toast('Allow pop-ups to open Presenter view');
  const d = pw.document; d.title = 'Presenter view — ' + deck.name;
  $$('link[rel=stylesheet]').forEach((l) => { const n = d.createElement('link'); n.rel = 'stylesheet'; n.href = l.href; d.head.appendChild(n); });
  const st = d.createElement('style');
  st.textContent = `body{margin:0;background:#0b0b12;color:#eee;font:15px Inter,sans-serif;display:grid;grid-template-columns:1.6fr 1fr;grid-template-rows:1fr 1fr auto;gap:14px;padding:16px;height:100vh;box-sizing:border-box}
    .pv{position:relative;background:#000;border-radius:10px;overflow:hidden}.cur{grid-row:1/3}.notes{background:#15151f;border-radius:10px;padding:14px;overflow:auto;white-space:pre-wrap;font-size:20px;line-height:1.5}
    .bar{grid-column:1/3;display:flex;gap:10px;align-items:center}.bar button{background:#f97316;border:0;color:#111;font-weight:700;padding:10px 18px;border-radius:10px;cursor:pointer;font-size:15px}.t{font:700 28px Sora,monospace;margin-left:auto}.lbl{font-size:12px;color:#999;margin:0 0 6px}`;
  d.head.appendChild(st);
  d.body.innerHTML = `<div class="cur pv" id="pv-cur"></div><div><p class="lbl">Next slide</p><div class="pv" id="pv-next" style="aspect-ratio:${W()}/${H()}"></div></div><div class="notes" id="pv-notes"></div>
    <div class="bar"><button id="pv-prev">◀ Prev</button><button id="pv-next-btn">Next ▶</button><span id="pv-count"></span><button id="pv-end" style="background:#333;color:#eee">End show</button><span class="t" id="pv-time">00:00</span></div>`;
  d.getElementById('pv-prev').onclick = prev; d.getElementById('pv-next-btn').onclick = next; d.getElementById('pv-end').onclick = exitShow;
  d.addEventListener('keydown', (e) => { if (['ArrowRight', ' ', 'PageDown', 'ArrowDown'].includes(e.key)) { e.preventDefault(); next(); } if (['ArrowLeft', 'PageUp', 'ArrowUp'].includes(e.key)) { e.preventDefault(); prev(); } if (e.key === 'Escape') exitShow(); });
  present(cur, pw);
  const timer = setInterval(() => { if (!show || pw.closed) return clearInterval(timer); const s = Math.floor((Date.now() - show.t0) / 1000); d.getElementById('pv-time').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }, 1000);
}
function updatePresenter() {
  if (!show || !show.pw || show.pw.closed) return;
  const d = show.pw.document; const idx = show.order[show.pos]; const nidx = show.order[show.pos + 1];
  const put = (id, s) => { const box = d.getElementById(id); if (!box) return; box.textContent = ''; if (!s) { box.innerHTML = '<p style="padding:20px;color:#777">End of show</p>'; return; } const r = d.createElement('div'); r.className = 'slide-root'; box.appendChild(r); const sc = Math.min(box.clientWidth / W(), box.clientHeight / H()); renderSlide(s, r, sc); r.style.left = Math.max(0, (box.clientWidth - W() * sc) / 2) + 'px'; r.style.top = Math.max(0, (box.clientHeight - H() * sc) / 2) + 'px'; };
  put('pv-cur', deck.slides[idx]); put('pv-next', nidx != null ? deck.slides[nidx] : null);
  d.getElementById('pv-notes').textContent = deck.slides[idx].notes || 'No notes for this slide.';
  const cs = coachStats(); d.getElementById('pv-count').textContent = `Slide ${show.pos + 1} of ${show.order.length}` + (show.steps.length ? ` · animation ${show.step}/${show.steps.length}` : '') + (cs ? ` · ${cs.wpm} wpm · ${cs.total} fillers` : '');
}

/* ============================ modal ============================ */
function modal(title, html, actions = []) {
  const m = mk('div', 'am-modal'); m.innerHTML = `<div class="am-box"><div class="am-head"><h3>${esc(title)}</h3><button class="btn ghost icon" data-x><i class="fa-solid fa-xmark"></i></button></div><div class="am-body"></div><div class="am-acts"></div></div>`;
  const body = $('.am-body', m); if (typeof html === 'string') body.innerHTML = html; else body.append(html);
  actions.forEach(([l, fn, cls]) => { const b = mk('button', 'btn ' + (cls || ''), l); b.onclick = () => { if (fn() !== false) m.remove(); }; $('.am-acts', m).append(b); });
  const close = () => m.remove(); $('[data-x]', m).onclick = close; m.addEventListener('pointerdown', (e) => { if (e.target === m) close(); });
  document.body.appendChild(m); return m;
}
/* ============================ design ideas (auto layout) ============================ */
function designVariants(s) {
  const els = s.els; const texts = els.filter((e) => e.type === 'text'); const title = texts.find((e) => e.role === 'title') || texts.slice().sort((a, b) => b.size - a.size)[0];
  const body = texts.filter((e) => e !== title); const imgs = els.filter((e) => e.type === 'image'); const rest = els.filter((e) => e !== title && !body.includes(e) && !imgs.includes(e) && e.type !== 'shape');
  const w = W(), h = H(), th = theme(); const V = [];
  const place = (e, x, y, ww, hh, extra = {}) => Object.assign(clone(e), { x: Math.round(x), y: Math.round(y), w: Math.round(ww), h: Math.round(hh), rot: 0 }, extra);
  const stackText = (x, y, ww, hh, align) => body.map((b, i) => place(b, x, y + (hh / Math.max(1, body.length)) * i, ww, hh / Math.max(1, body.length) - 10, { align: align || b.align }));
  if (imgs.length) {
    V.push(['Photo left', [place(imgs[0], 0, 0, w * 0.46, h, { radius: 0 }), ...(title ? [place(title, w * 0.52, h * 0.12, w * 0.42, h * 0.24, { align: 'left', valign: 'bottom' })] : []), ...stackText(w * 0.52, h * 0.4, w * 0.42, h * 0.5), ...imgs.slice(1).map((im, i) => place(im, w * 0.52 + i * w * 0.15, h * 0.72, w * 0.13, h * 0.2, { radius: 12 }))]]);
    V.push(['Photo right', [place(imgs[0], w * 0.54, 0, w * 0.46, h, { radius: 0 }), ...(title ? [place(title, w * 0.06, h * 0.12, w * 0.42, h * 0.24, { align: 'left', valign: 'bottom' })] : []), ...stackText(w * 0.06, h * 0.4, w * 0.42, h * 0.5)]]);
    V.push(['Full-bleed photo', [place(imgs[0], 0, 0, w, h, { radius: 0, fit: 'cover' }), shapeEl('rect', 0, 0, w, h, { fill: '#000000', fillA: 0.5 }), ...(title ? [place(title, w * 0.1, h * 0.3, w * 0.8, h * 0.24, { align: 'center', valign: 'middle', color: '#ffffff' })] : []), ...stackText(w * 0.15, h * 0.58, w * 0.7, h * 0.28, 'center').map((b) => ({ ...b, color: '#f1f5f9' }))]]);
    V.push(['Framed card', [shapeEl('round', w * 0.05, h * 0.1, w * 0.5, h * 0.8, { fill: th.card, radius: 32 }), ...(title ? [place(title, w * 0.09, h * 0.16, w * 0.42, h * 0.22, { align: 'left' })] : []), ...stackText(w * 0.09, h * 0.42, w * 0.42, h * 0.42), place(imgs[0], w * 0.6, h * 0.16, w * 0.34, h * 0.68, { radius: 28 })]]);
  } else {
    V.push(['Centred', [...(title ? [place(title, w * 0.1, h * 0.14, w * 0.8, h * 0.22, { align: 'center', valign: 'middle' })] : []), shapeEl('rect', w * 0.46, h * 0.4, w * 0.08, Math.max(6, h / 120), { fill: th.accent }), ...stackText(w * 0.15, h * 0.46, w * 0.7, h * 0.44, 'center')]]);
    V.push(['Accent bar', [shapeEl('rect', 0, 0, w * 0.018, h, { fill: th.accent }), ...(title ? [place(title, w * 0.07, h * 0.08, w * 0.86, h * 0.18, { align: 'left' })] : []), ...stackText(w * 0.07, h * 0.3, w * 0.6, h * 0.6)]]);
    V.push(['Split panel', [shapeEl('rect', 0, 0, w * 0.38, h, { fill: th.accent }), ...(title ? [place(title, w * 0.04, h * 0.3, w * 0.3, h * 0.4, { align: 'left', valign: 'middle', color: '#ffffff' })] : []), ...stackText(w * 0.44, h * 0.14, w * 0.5, h * 0.74)]]);
    V.push(['Big title', [...(title ? [place(title, w * 0.06, h * 0.1, w * 0.88, h * 0.46, { align: 'left', valign: 'bottom', size: Math.round(Math.min(title.size * 1.4, w / 12)) })] : []), shapeEl('rect', w * 0.06, h * 0.6, w * 0.88, 3, { fill: th.accent }), ...stackText(w * 0.06, h * 0.66, w * 0.88, h * 0.26)]]);
  }
  return V.map(([n, list]) => [n, [...list, ...rest.map(clone)]]);
}
function designIdeas() {
  const s = slide(); if (!s.els.length) return toast('Add a title, some text or a photo first — then ask for design ideas');
  const vars = designVariants(s); const grid = mk('div', 'idea-grid');
  const m = modal('Design ideas', grid);
  vars.forEach(([name, els]) => {
    const b = mk('button', 'idea'); const box = mk('div', 'th'); box.style.aspectRatio = `${W()}/${H()}`; const r = mk('div', 'slide-root'); box.append(r); b.append(box, mk('span', '', esc(name))); grid.append(b);
    requestAnimationFrame(() => renderSlide({ ...s, els }, r, box.clientWidth / W()));
    b.onclick = () => { commit(() => { s.els = els.map((e) => ({ ...e, id: e.id || uid() })); sel.clear(); }); m.remove(); toast('Design applied — Ctrl+Z to undo'); };
  });
}
/* ============================ accessibility checker ============================ */
function lum(hex) { const h = String(hex || '#000').replace('#', ''); if (!/^[0-9a-f]{6}/i.test(h)) return null; const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
function contrast(a, b) { const x = lum(a), y = lum(b); if (x == null || y == null) return null; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
function checkA11y() {
  const issues = [];
  deck.slides.forEach((s, i) => {
    const bgc = s.bg.type === 'color' ? s.bg.color : s.bg.type === 'gradient' ? s.bg.color : null;
    if (!s.els.some((e) => e.type === 'text' && plain(e.html).trim())) issues.push([i, 'No text on this slide — add a title so screen readers can name it']);
    s.els.forEach((e) => {
      if (e.type === 'image' && !e.alt) issues.push([i, 'Image without alt text (select it → Image → Alt text)']);
      if (e.type === 'text' && plain(e.html).trim()) {
        const back = e.bg && (e.bgA ?? 1) > 0.6 ? e.bg : bgc; const cr = back && /^#/.test(e.color || '') ? contrast(e.color, back) : null; const big = e.size >= W() / 40;
        if (cr != null && cr < (big ? 3 : 4.5)) issues.push([i, `Low contrast ${cr.toFixed(1)}:1 for “${plain(e.html).slice(0, 30)}” — needs ${big ? 3 : 4.5}:1`]);
        if (e.size < W() / 80) issues.push([i, `Very small text (${e.size}px) “${plain(e.html).slice(0, 24)}” — hard to read on a projector`]);
      }
    });
  });
  const html = issues.length ? `<p>${issues.length} thing${issues.length > 1 ? 's' : ''} to fix:</p><div class="a11y-list">${issues.map(([i, t]) => `<div><button class="btn" data-go="${i}">Slide ${i + 1}</button><span>${esc(t)}</span></div>`).join('')}</div>` : '<p>✅ No problems found — good contrast, readable sizes and every image described.</p>';
  const m = modal('Accessibility check', html); $$('[data-go]', m).forEach((b) => (b.onclick = () => { m.remove(); goSlide(+b.dataset.go); }));
}
/* ============================ outline → presentation ============================ */
function deckFromOutline(text, themeKey, size) {
  const lines = text.replace(/\r/g, '').split('\n');
  const slides = []; let curS = null;
  lines.forEach((raw) => {
    const l = raw.replace(/\s+$/, ''); if (!l.trim()) return;
    const bullet = /^\s*([-*•·]|\d+[.)])\s+/.test(l) || /^\s{2,}\S/.test(l);
    const clean = l.replace(/^\s*([-*•·]|\d+[.)]|#+)\s*/, '').trim();
    if (!bullet) { curS = { title: clean, items: [] }; slides.push(curS); } else { if (!curS) { curS = { title: 'Overview', items: [] }; slides.push(curS); } curS.items.push(clean); }
  });
  if (!slides.length) return null;
  const tpl = { id: 'outline', name: slides[0].title.slice(0, 80), size: size || '16:9', theme: themeKey || 'ashtavakra', slides: [] };
  slides.forEach((sl, i) => {
    if (i === 0) tpl.slides.push(['title', { title: esc(sl.title), sub: esc(sl.items[0] || 'Ashtavakra Media · ' + monthYear()) }]);
    else if (!sl.items.length) tpl.slides.push(['section', { num: String(i).padStart(2, '0'), title: esc(sl.title) }]);
    else if (sl.items.length <= 4 && sl.items.every((it) => /^[-+−]?[₹$]?[\d.,/]+\s*[%x×+kKmMLcr]*\s*[|:–]\s*\S/.test(it))) tpl.slides.push(['stats', { title: esc(sl.title), stats: sl.items.slice(0, 3).map((it) => it.split(/\s*[|:–]\s*/)).map(([a, ...b]) => [esc(a), esc(b.join(' '))]) }]);
    else if (sl.items.length >= 3 && sl.items.length <= 5 && /process|steps|how|plan|roadmap/i.test(sl.title)) tpl.slides.push(['process', { title: esc(sl.title), steps: sl.items.map((x) => x.slice(0, 24)) }]);
    else if (sl.items.length > 6) { const half = Math.ceil(sl.items.length / 2); tpl.slides.push(['two', { title: esc(sl.title), left: '<ul>' + sl.items.slice(0, half).map((x) => `<li>${esc(x)}</li>`).join('') + '</ul>', right: '<ul>' + sl.items.slice(half).map((x) => `<li>${esc(x)}</li>`).join('') + '</ul>' }]); }
    else tpl.slides.push(['content', { title: esc(sl.title), body: '<ul>' + sl.items.map((x) => `<li>${esc(x)}</li>`).join('') + '</ul>' }]);
  });
  tpl.slides.push(['thanks', {}]);
  return makeDeck(tpl);
}
function outlineDialog() {
  const wrap = mk('div'); wrap.innerHTML = `<p class="muted small">Paste notes, a script or an outline. Each normal line becomes a slide title; lines starting with “-” become bullet points. Lines like “3× | More leads” become a stats slide; titles with “steps / process / plan” become a process diagram.</p>
    <textarea id="ol-text" class="inp" rows="12" placeholder="Growth plan for Sharma Sweets\n- Prepared by Ashtavakra Media\nWhere you are today\n- Great product, low visibility\n- No ad tracking\nOur 4-step plan\n- Audit\n- Build\n- Launch\n- Scale\nExpected results\n- 3× | More enquiries\n- -40% | Cost per lead\n- 24/7 | Live dashboard"></textarea>
    <div class="f-row"><span class="f-lbl">Theme</span><select id="ol-theme" class="inp">${Object.entries(THEMES).map(([k, t]) => `<option value="${k}">${esc(t.name)}</option>`).join('')}</select></div>
    <div class="f-row"><span class="f-lbl">Size</span><select id="ol-size" class="inp">${Object.entries(SIZES).map(([k, v]) => `<option value="${k}">${esc(v[2])}</option>`).join('')}</select></div>`;
  modal('Create presentation from outline', wrap, [['<i class="fa-solid fa-wand-magic-sparkles"></i> Create slides', () => { const d = deckFromOutline($('#ol-text').value || $('#ol-text').placeholder, $('#ol-theme').value, $('#ol-size').value); if (!d) { toast('Write at least one line'); return false; } DB.put(d).catch(() => {}).then(() => openDeck(d)); }, 'primary']]);
}
/* ============================ video export (MP4 / WebM) ============================ */
async function exportVideo() {
  stopEdit();
  const per = Math.max(1, Math.min(30, +prompt('Seconds per slide?', '4') || 0)); if (!per) return;
  const fmts = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  const mime = fmts.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)); if (!mime) return toast('Video export needs Chrome or Edge');
  const list = deck.slides.filter((x) => !x.hidden); toast('Preparing slides… (1/' + list.length + ')', 60000);
  const frames = [];
  try { for (let i = 0; i < list.length; i++) { toast(`Preparing slides… (${i + 1}/${list.length})`, 60000); const b = await slidePng(list[i]); frames.push(await createImageBitmap(b)); } }
  catch (e) { return toast('Could not render slides: ' + e.message, 5000); }
  const r = Math.min(1, 1920 / Math.max(W(), H())); const c = document.createElement('canvas'); c.width = Math.round((W() * r) / 2) * 2; c.height = Math.round((H() * r) / 2) * 2; const g = c.getContext('2d');
  const stream = c.captureStream(30); const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8e6 }); const chunks = []; rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise((res) => (rec.onstop = res)); rec.start(500);
  const total = per * frames.length, fade = 0.6, t0 = performance.now();
  await new Promise((res) => { const tick = () => { const t = (performance.now() - t0) / 1000; if (t >= total) return res(); const i = Math.min(frames.length - 1, Math.floor(t / per)), lt = t - i * per; g.globalAlpha = 1; g.drawImage(frames[i], 0, 0, c.width, c.height); if (lt > per - fade && frames[i + 1]) { g.globalAlpha = (lt - (per - fade)) / fade; g.drawImage(frames[i + 1], 0, 0, c.width, c.height); } toast(`Recording video… ${Math.round((t / total) * 100)}%`, 2000); requestAnimationFrame(tick); }; tick(); });
  rec.stop(); await done;
  const blob = new Blob(chunks, { type: mime.split(';')[0] }); download(blob, `${slug(deck.name)}.${mime.includes('mp4') ? 'mp4' : 'webm'}`); toast('Video downloaded');
}
/* ============================ export ============================ */
async function fontsReady() { try { await document.fonts.ready; } catch {} }
function offscreen(s) { const holder = mk('div'); holder.style.cssText = `position:fixed;left:-${W() + 200}px;top:0;width:${W()}px;height:${H()}px;overflow:hidden;z-index:-1`; const r = mk('div', 'slide-root'); r.style.boxShadow = 'none'; holder.appendChild(r); document.body.appendChild(holder); renderSlide(s, r, 1); return holder; }
async function slidePng(s) {
  await loadScript('https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js');
  await fontsReady(); const holder = offscreen(s);
  try { const c = await window.html2canvas(holder.firstChild, { scale: 1, backgroundColor: null, useCORS: true, logging: false, width: W(), height: H() }); return await new Promise((r) => c.toBlob(r, 'image/png')); }
  finally { holder.remove(); }
}
async function exportPng(all) {
  toast('Rendering…', 30000);
  try {
    const list = all ? deck.slides.map((s, i) => [s, i]) : [[slide(), cur]];
    for (const [s, i] of list) { download(await slidePng(s), `${slug(deck.name)}-slide-${i + 1}.png`); await new Promise((r) => setTimeout(r, 300)); }
    toast(all ? `Saved ${list.length} images` : 'Slide saved as PNG');
  } catch (e) { toast('PNG export failed: ' + e.message, 5000); }
}
async function exportPdf() {
  stopEdit(); await fontsReady();
  const root = $('#print-root'); root.textContent = '';
  let st = $('#print-page'); if (!st) { st = document.createElement('style'); st.id = 'print-page'; document.head.appendChild(st); }
  st.textContent = `@page { size: ${W()}px ${H()}px; margin: 0; }`;
  deck.slides.filter((s) => !s.hidden).forEach((s) => { const pg = mk('div', 'pg'); pg.style.width = W() + 'px'; pg.style.height = H() + 'px'; const r = mk('div', 'slide-root'); pg.appendChild(r); renderSlide(s, r, 1); root.appendChild(pg); });
  await Promise.all($$('img', root).map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; }))));
  toast('In the print window choose “Save as PDF”', 4000);
  setTimeout(() => { window.print(); setTimeout(() => (root.textContent = ''), 1500); }, 300);
}
function exportBackup() { download(new Blob([JSON.stringify(deck)], { type: 'application/json' }), `${slug(deck.name)}.amdeck`); }

function htmlRuns(html, base) {
  const box = document.createElement('div'); box.innerHTML = html || '';
  const runs = []; let para = null;
  const brk = () => { if (runs.length) runs[runs.length - 1].options.breakLine = true; };
  const walk = (node, fmt, listType) => {
    node.childNodes.forEach((n) => {
      if (n.nodeType === 3) { const t = n.textContent.replace(/​/g, ''); if (t) { runs.push({ text: t, options: { ...fmt, ...(para || {}) } }); para = null; } return; }
      if (n.nodeType !== 1) return;
      const tag = n.tagName; const f = { ...fmt };
      if (tag === 'B' || tag === 'STRONG' || /bold|[6-9]00/.test(n.style.fontWeight)) f.bold = true;
      if (tag === 'I' || tag === 'EM' || n.style.fontStyle === 'italic') f.italic = true;
      if (tag === 'U' || /underline/.test(n.style.textDecorationLine)) f.underline = { style: 'sng' };
      if (n.style.color) f.color = hx(n.style.color);
      if (tag === 'BR') { brk(); return; }
      if (tag === 'UL' || tag === 'OL') { if (runs.length && !runs[runs.length - 1].options.breakLine) brk(); walk(n, f, tag); return; }
      if (tag === 'LI') { para = { bullet: listType === 'OL' ? { type: 'number' } : true }; walk(n, f, listType); brk(); return; }
      if (tag === 'DIV' || tag === 'P') { if (runs.length && !runs[runs.length - 1].options.breakLine) brk(); walk(n, f, listType); brk(); return; }
      walk(n, f, listType);
    });
  };
  walk(box, base, null);
  if (runs.length) delete runs[runs.length - 1].options.breakLine;
  return runs.length ? runs : [{ text: '', options: base }];
}
async function iconPng(e) {
  const i = document.createElement('i'); i.className = e.icon; i.style.cssText = 'position:fixed;left:-999px'; document.body.appendChild(i);
  const cs = getComputedStyle(i, '::before'); const ch = (cs.content || '').replace(/["']/g, ''); const fam = cs.fontFamily; const wt = cs.fontWeight; i.remove();
  const s = Math.round(Math.max(64, e.w)); const c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d');
  g.fillStyle = e.color; g.font = `${wt} ${s * 0.86}px ${fam}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, s / 2, s / 2);
  return c.toDataURL('image/png');
}
function gradientPng(bg) {
  const c = document.createElement('canvas'); c.width = Math.round(W() / 2); c.height = Math.round(H() / 2); const g = c.getContext('2d');
  const a = (((bg.angle ?? 135) - 90) * Math.PI) / 180; const cx = c.width / 2, cy = c.height / 2, r = Math.hypot(cx, cy);
  const gr = g.createLinearGradient(cx - Math.cos(a) * r, cy - Math.sin(a) * r, cx + Math.cos(a) * r, cy + Math.sin(a) * r); gr.addColorStop(0, bg.color); gr.addColorStop(1, bg.color2);
  g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height); return c.toDataURL('image/png');
}
async function dimImage(url, dim) {
  if (!dim) return url;
  const img = await new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = url; });
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const g = c.getContext('2d'); g.drawImage(img, 0, 0); g.fillStyle = `rgba(0,0,0,${dim})`; g.fillRect(0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.9);
}
function hx(c) { if (!c) return undefined; if (c.startsWith('#')) return c.slice(1, 7).toUpperCase(); const m = c.match(/\d+(\.\d+)?/g); return m ? m.slice(0, 3).map((x) => Math.round(+x).toString(16).padStart(2, '0')).join('').toUpperCase() : '000000'; }
async function exportPptx() {
  stopEdit(); toast('Building PowerPoint…', 30000);
  try {
    await loadScript('https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js');
    const P = new window.PptxGenJS();
    const IN = 144; // 144 px = 1 inch, so 1 px = 0.5 pt
    P.defineLayout({ name: 'AM', width: W() / IN, height: H() / IN }); P.layout = 'AM';
    P.author = 'Ashtavakra Media'; P.company = 'Ashtavakra Media'; P.title = deck.name;
    const SH = { rect: 'rect', round: 'roundRect', ellipse: 'ellipse', triangle: 'triangle', rtriangle: 'rtTriangle', diamond: 'diamond', pentagon: 'pentagon', hexagon: 'hexagon', star: 'star5', arrow: 'rightArrow', larrow: 'leftArrow', chevron: 'chevron', line: 'line', arrowline: 'line', plus: 'plus', callout: 'wedgeRoundRectCallout', parallelogram: 'parallelogram', heart: 'heart' };
    const psList = [];
    for (const s of deck.slides) {
      const ps = P.addSlide(); psList.push(ps);
      if (s.hidden) ps.hidden = true;
      if (s.bg.type === 'color') ps.background = { color: hx(s.bg.color) };
      else if (s.bg.type === 'gradient') ps.background = { data: gradientPng(s.bg) };
      else if (s.bg.type === 'image' && deck.assets[s.bg.asset]) ps.background = { data: await dimImage(deck.assets[s.bg.asset], s.bg.dim) };
      if (s.notes) ps.addNotes(s.notes);
      for (const e of s.els) {
        const pos = { x: e.x / IN, y: e.y / IN, w: Math.max(0.01, e.w / IN), h: Math.max(0.01, e.h / IN), rotate: e.rot || 0 };
        const txt = (x) => ({ fontFace: x.font, fontSize: Math.max(1, x.size * 0.5), color: hx(/^#|rgb/.test(x.color || '') ? x.color : '#000000'), bold: (x.weight || (x.bold ? 700 : 400)) >= 600,
          outline: x.tStroke && x.tStrokeW ? { color: hx(x.tStroke), size: x.tStrokeW * 0.5 } : undefined,
          glow: x.tShadow && x.tShadow.on && !x.tShadow.x && !x.tShadow.y ? { size: Math.max(1, (x.tShadow.b || 8) * 0.5), opacity: x.tShadow.a ?? 0.6, color: hx(x.tShadow.c) } : undefined, italic: !!x.italic, underline: x.underline ? { style: 'sng' } : undefined, align: x.align, valign: x.valign || 'top', lineSpacingMultiple: x.lh, charSpacing: (x.ls || 0) * 0.5, margin: (x.pad ?? 8) * 0.5 });
        const transp = Math.round((1 - (e.opacity ?? 1)) * 100);
        const sh = e.sh || {};
        const shadow = e.shadow ? { type: 'outer', blur: Math.max(0, (sh.b ?? 24) * 0.33), offset: Math.max(0, Math.hypot(sh.x ?? 0, sh.y ?? 14) * 0.33), angle: Math.round(((Math.atan2(sh.y ?? 14, sh.x ?? 0) * 180) / Math.PI + 360) % 360), color: hx(sh.c || '#000000'), opacity: sh.a ?? 0.35 }
          : e.glow && e.glow.on ? { type: 'outer', blur: (e.glow.s ?? 18) * 0.5, offset: 0, angle: 0, color: hx(e.glow.c), opacity: e.glow.a ?? 0.9 } : undefined;
        const dashOf = (d) => ({ dash: 'dash', dot: 'sysDot', dashdot: 'dashDot', long: 'lgDash' }[d] || 'solid');
        if (e.type === 'text') {
          const o = { ...pos, ...txt(e), shadow };
          if (e.bg) o.fill = { color: hx(e.bg), transparency: Math.round((1 - (e.bgA ?? 1)) * 100) };
          if (e.border && e.borderW) o.line = { color: hx(e.border), width: e.borderW * 0.5, dashType: dashOf(e.borderS) };
          if (e.radius) { o.shape = P.ShapeType.roundRect; o.rectRadius = Math.min(0.5, e.radius / Math.min(e.w, e.h)); }
          ps.addText(htmlRuns(e.html, {}).map((r) => (e.upper ? { ...r, text: r.text.toUpperCase() } : r)), o);
        } else if (e.type === 'shape') {
          const o = { ...pos, shadow };
          const isLine = e.shape === 'line' || e.shape === 'arrowline';
          const dash = dashOf(e.dash);
          if (isLine) { o.y = (e.y + e.h / 2) / IN; o.h = 0; o.line = { color: hx(e.stroke || '#000000'), width: (e.strokeW || 4) * 0.5, dashType: dash, endArrowType: e.shape === 'arrowline' ? 'triangle' : undefined }; }
          else {
            o.fill = e.fill ? { color: hx(e.fill), transparency: Math.max(transp, Math.round((1 - (e.fillA ?? 1)) * 100)) } : { type: 'none' };
            o.line = e.stroke && e.strokeW ? { color: hx(e.stroke), width: e.strokeW * 0.5, dashType: dash } : { type: 'none' };
            if (e.shape === 'round') o.rectRadius = Math.min(0.5, (e.radius || 0) / Math.min(e.w, e.h));
          }
          const shapeName = P.ShapeType[SH[e.shape]] || SH[e.shape];
          if (e.html && plain(e.html).trim() && !/Drop an image/i.test(e.html) && !isLine) ps.addText(htmlRuns(e.html, {}), { ...o, ...txt(e), shape: shapeName });
          else ps.addShape(shapeName, o);
        } else if (e.type === 'image' && deck.assets[e.asset]) {
          const o = { ...pos, data: deck.assets[e.asset], transparency: transp };
          if (e.fit !== 'fill') o.sizing = { type: e.fit === 'contain' ? 'contain' : 'cover', w: pos.w, h: pos.h };
          if (e.radius >= Math.min(e.w, e.h) / 2) o.rounding = true;
          if (e.flipH) o.flipH = true; if (e.flipV) o.flipV = true;
          if (e.alt) o.altText = e.alt;
          ps.addImage(o);
          if (e.border && e.borderW) ps.addShape(e.radius >= Math.min(e.w, e.h) / 2 ? P.ShapeType.ellipse : e.radius ? P.ShapeType.roundRect : P.ShapeType.rect, { ...pos, fill: { type: 'none' }, line: { color: hx(e.border), width: e.borderW * 0.5, dashType: dashOf(e.borderS) }, rectRadius: Math.min(0.5, (e.radius || 0) / Math.min(e.w, e.h)) });
        } else if (e.type === 'camera') {
          ps.addText('Live camera (Cameo)', { ...pos, shape: e.shape === 'circle' ? P.ShapeType.ellipse : P.ShapeType.roundRect, fill: { color: '111111' }, color: 'AAAAAA', fontSize: 12, align: 'center', valign: 'middle', line: e.border && e.borderW ? { color: hx(e.border), width: e.borderW * 0.5 } : { type: 'none' } });
        } else if (e.type === 'media' && deck.assets[e.asset]) {
          try { ps.addMedia({ ...pos, type: e.kind === 'audio' ? 'audio' : 'video', data: deck.assets[e.asset].replace(/^data:/, '') }); } catch { ps.addText((e.kind === 'audio' ? 'Audio: ' : 'Video: ') + (e.name || ''), { ...pos, fontSize: 12, color: '888888' }); }
        } else if (e.type === 'zoom') {
          const ti = deck.slides.findIndex((x) => x.id === e.target);
          if (ti >= 0) { try { const b = await slidePng(deck.slides[ti]); const data = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); }); ps.addImage({ ...pos, data, hyperlink: { slide: ti + 1, tooltip: 'Go to slide ' + (ti + 1) } }); } catch {} }
        } else if (e.type === 'icon') {
          if (e.bg || (e.border && e.borderW)) ps.addShape(P.ShapeType.roundRect, { ...pos, fill: e.bg ? { color: hx(e.bg), transparency: Math.round((1 - (e.bgA ?? 1)) * 100) } : { type: 'none' }, line: e.border && e.borderW ? { color: hx(e.border), width: e.borderW * 0.5, dashType: dashOf(e.borderS) } : { type: 'none' }, rectRadius: Math.min(0.5, (e.radius ?? 999) / Math.min(e.w, e.h)) });
          ps.addImage({ ...pos, data: await iconPng(e) });
        } else if (e.type === 'table') {
          const rows = e.rows.map((r, ri) => r.map((c) => { const head = e.header && ri === 0; const bg = head ? e.headBg : e.stripe && ri % 2 === 0 ? e.stripe : e.bodyBg; return { text: plain(c), options: { bold: head, color: hx(head ? e.headColor : e.color), fill: bg ? { color: hx(bg) } : undefined } }; }));
          ps.addTable(rows, { x: pos.x, y: pos.y, w: pos.w, fontFace: e.font, fontSize: e.size * 0.5, align: e.align, valign: 'middle', margin: (e.pad * 0.5) / 72, border: { type: e.borderW === 0 ? 'none' : e.borderS === 'dash' ? 'dash' : 'solid', color: hx(e.borderC) || 'CCCCCC', pt: (e.borderW ?? 1) * 0.5 }, colW: Array(e.rows[0].length).fill(pos.w / e.rows[0].length), rowH: pos.h / e.rows.length, autoPage: false });
        } else if (e.type === 'chart') {
          const pie = e.kind === 'pie' || e.kind === 'doughnut';
          const type = { bar: P.ChartType.bar, hbar: P.ChartType.bar, line: P.ChartType.line, pie: P.ChartType.pie, doughnut: P.ChartType.doughnut }[e.kind];
          const data = (pie ? e.series.slice(0, 1) : e.series).map((s2) => ({ name: s2.name, labels: e.labels.map(String), values: s2.values.map((v) => +v || 0) }));
          if (e.bg || (e.border && e.borderW)) ps.addShape(e.radius ? P.ShapeType.roundRect : P.ShapeType.rect, { ...pos, fill: e.bg ? { color: hx(e.bg) } : { type: 'none' }, line: e.border && e.borderW ? { color: hx(e.border), width: e.borderW * 0.5, dashType: dashOf(e.borderS) } : { type: 'none' }, rectRadius: Math.min(0.5, (e.radius || 0) / Math.min(e.w, e.h)) });
          ps.addChart(type, data, { ...pos, barDir: e.kind === 'hbar' ? 'bar' : 'col', chartColors: pie ? CHART_COLORS.map(hx) : e.series.map((s2, i) => hx(s2.color || CHART_COLORS[i])), showLegend: !!e.legend, legendPos: pie ? 'r' : 't', legendColor: hx(e.textColor), legendFontSize: e.size * 0.5, showValue: !!e.values && !pie, showPercent: !!e.values && pie, dataLabelColor: pie ? 'FFFFFF' : hx(e.textColor), dataLabelFontSize: e.size * 0.45, catAxisLabelColor: hx(e.textColor), valAxisLabelColor: hx(e.textColor), catAxisLabelFontSize: e.size * 0.5, valAxisLabelFontSize: e.size * 0.45, valGridLine: e.grid ? { color: 'CCCCCC', size: 0.5 } : { style: 'none' }, catGridLine: { style: 'none' }, lineSize: 3, lineDataSymbolSize: 8, holeSize: 55 });
        }
      }
    }
    // slide master items (logo, footer, numbers) on every slide
    if (deck.master) {
      const M = deck.master; const slidesP = psList;
      for (let i = 0; i < deck.slides.length; i++) {
        const s = deck.slides[i], ps = slidesP[i]; if (!ps || s.noMaster) continue; const pad = (W() * 0.03) / IN, fs = (W() / 90) * 0.5, col = hx(M.color || theme().body.color);
        if (M.logo && deck.assets[M.logo]) { const im = await new Promise((r) => { const x = new Image(); x.onload = () => r(x); x.onerror = () => r(null); x.src = deck.assets[M.logo]; }); if (im) { const hh = (M.size || 90) / IN, ww = (hh * im.naturalWidth) / im.naturalHeight; ps.addImage({ data: deck.assets[M.logo], x: M.pos[1] === 'l' ? pad : W() / IN - pad - ww, y: M.pos[0] === 'b' ? H() / IN - pad - hh : pad, w: ww, h: hh }); } }
        if (M.footer) ps.addText(M.footer, { x: 0, y: H() / IN - pad * 1.6, w: W() / IN, h: pad, align: 'center', fontSize: fs, color: col, fontFace: theme().body.font });
        if (M.numbers && !(i === 0 && M.skipFirst)) ps.addText(String(i + 1), { x: M.pos === 'br' ? pad : W() / IN - pad - 1, y: H() / IN - pad * 1.6, w: 1, h: pad, align: M.pos === 'br' ? 'left' : 'right', fontSize: fs, color: col });
        if (M.bar) ps.addShape(P.ShapeType.rect, { x: 0, y: H() / IN - Math.max(6, H() / 120) / IN, w: W() / IN, h: Math.max(6, H() / 120) / IN, fill: { color: hx(theme().accent) }, line: { type: 'none' } });
      }
    }
    const blob = await P.write({ outputType: 'blob' });
    download(blob, `${slug(deck.name)}.pptx`);
    toast('PowerPoint file downloaded');
  } catch (err) { console.error(err); toast('PowerPoint export failed: ' + err.message, 6000); }
}

/* ============================ home (deck manager) ============================ */
function drawThumb(d, host) { const prev = deck; deck = d; const th = $('.th', host); th.style.aspectRatio = `${d.w}/${d.h}`; renderSlide(d.slides[0], $('.slide-root', th), th.clientWidth / d.w); deck = prev; }
async function showHome() {
  stopEdit(); show = null; deck = null; $('#app').hidden = true; $('#home').hidden = false; history.replaceState(null, '', '/admin/slides');
  const tg = $('#templates'); tg.textContent = '';
  TEMPLATES.forEach((t) => {
    const d = makeDeck(t); deck = null;
    const b = mk('button', 'tpl', `<div class="th"><div class="slide-root"></div></div><div class="cap"><b>${esc(t.name)}</b><span class="muted small">${esc(SIZES[t.size][2])} · ${t.slides.length} slides</span></div>`);
    tg.appendChild(b); requestAnimationFrame(() => drawThumb(d, b));
    b.onclick = async () => { const nd = makeDeck(t); try { await DB.put(nd); } catch {} openDeck(nd); };
  });
  let decks = []; try { decks = (await DB.all()).sort((a, b) => b.updatedAt - a.updatedAt); } catch { toast('Browser storage is blocked — presentations cannot be saved'); }
  const draw = () => {
    const q = $('#deck-search').value.toLowerCase(); const g = $('#decks'); g.textContent = '';
    const list = decks.filter((d) => !q || d.name.toLowerCase().includes(q));
    if (!list.length) g.innerHTML = '<p class="muted">No presentations yet — pick a template above.</p>';
    list.forEach((d) => {
      const c = mk('div', 'deck', `<div class="th"><div class="slide-root"></div></div><div class="cap"><b>${esc(d.name)}</b><span class="muted small">${d.slides.length} slides · ${new Date(d.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span></div><div class="acts"><button class="btn" data-a="open">Open</button><button class="btn" data-a="dup">Copy</button><button class="btn danger" data-a="del" title="Delete"><i class="fa-solid fa-trash"></i></button></div>`);
      g.appendChild(c); requestAnimationFrame(() => drawThumb(d, c));
      c.addEventListener('click', async (e) => {
        const a = (e.target.closest('[data-a]') || {}).dataset?.a || 'open';
        if (a === 'open') openDeck(d);
        if (a === 'dup') { const n = clone(d); n.id = uid(); n.name = d.name + ' (copy)'; n.updatedAt = Date.now(); await DB.put(n); showHome(); }
        if (a === 'del') { if (!confirm(`Delete “${d.name}”? This cannot be undone.`)) return; await DB.del(d.id); showHome(); }
      });
    });
  };
  $('#deck-search').oninput = draw; draw();
}
function openDeck(d) {
  deck = d; deck.assets = deck.assets || {}; cur = 0; sel.clear(); undoStack.length = 0; redoStack.length = 0; updUndo();
  $('#home').hidden = true; $('#app').hidden = false; fit = true;
  history.replaceState(null, '', '/admin/slides#' + d.id);
  requestAnimationFrame(() => { applyZoom(); refreshAll(); $('#save-status').textContent = 'Saved on this computer'; });
}
async function importDeck(file) {
  try {
    const d = JSON.parse(await file.text());
    if (!d || !Array.isArray(d.slides) || !d.w || !d.h) throw new Error('bad');
    d.id = uid(); d.updatedAt = Date.now(); d.name = String(d.name || 'Imported presentation').slice(0, 100);
    d.assets = d.assets && typeof d.assets === 'object' ? Object.fromEntries(Object.entries(d.assets).filter(([, v]) => typeof v === 'string' && /^data:(image\/(png|jpe?g|gif|webp)|video\/(mp4|webm|quicktime)|audio\/(mpeg|mp3|wav|x-wav|ogg|webm|mp4|aac|x-m4a));base64,/.test(v))) : {};
    d.slides.forEach((s) => {
      s.id = s.id || uid(); s.bg = s.bg && typeof s.bg === 'object' ? s.bg : { type: 'color', color: '#ffffff' };
      s.els = (s.els || []).filter((e) => ['text', 'shape', 'image', 'table', 'chart', 'icon', 'camera', 'media', 'zoom'].includes(e.type));
      s.els.forEach((e) => { e.id = e.id || uid(); if (e.html) e.html = sanitize(e.html); if (e.rows) e.rows = e.rows.map((r) => r.map(sanitize)); if (e.icon && !/^fa-(solid|regular|brands) fa-[a-z0-9-]+$/.test(e.icon)) e.icon = 'fa-solid fa-star'; e.anim = { ...NO_ANIM(), ...(e.anim || {}) }; });
    });
    await DB.put(d); openDeck(d); toast('Presentation imported');
  } catch { toast('That file is not a valid .amdeck presentation'); }
}

/* ============================ boot ============================ */
function bindApp() {
  bindStage(); bindSlideList(); bindToolbar(); bindKeys(); bindShow();
  $('#undo').onclick = undo; $('#redo').onclick = redo;
  $('#back-home').onclick = async () => { stopEdit(); clearTimeout(saveT); try { await DB.put(deck); } catch {} showHome(); };
  $('#deck-name').onchange = (e) => commit(() => (deck.name = e.target.value.trim().slice(0, 100) || 'Untitled presentation'), { thumbs: false });
  $('#deck-name').onkeydown = (e) => { if (e.key === 'Enter') e.target.blur(); };
  $('#notes').oninput = (e) => { slide().notes = e.target.value.slice(0, 5000); save(); };
  $('#present').onclick = () => present(cur);
  $('#presenter').onclick = openPresenter;
  $$('[data-export]').forEach((b) => (b.onclick = () => { closeDD(); ({ pptx: exportPptx, pdf: exportPdf, video: exportVideo, png: () => exportPng(false), pngall: () => exportPng(true), backup: exportBackup })[b.dataset.export](); }));
  $('#rehearse').onclick = () => present(cur, null, { coach: true });
  $('#add-camera').onclick = addCamera;
  $('#media-in').onchange = (e) => { addMediaFile(e.target.files[0]); e.target.value = ''; };
  $('#design-ideas').onclick = designIdeas;
  $('#from-outline').onclick = outlineDialog;
  const sa = $('#dd-smart'); Object.entries(LAYOUTS).filter(([, l]) => l.smart).forEach(([k, l]) => { const b = mk('button', '', `<div class="lt">${layoutPreview(k)}</div>${l.name}`); b.onclick = () => { closeDD(); addSmartArt(k); }; sa.appendChild(b); });
  $('#add-zoom').onclick = () => { closeDD(); addSummaryZoom(); };
  $('#import-deck').onchange = (e) => { if (e.target.files[0]) importDeck(e.target.files[0]); e.target.value = ''; };
  addEventListener('beforeunload', () => { if (deck) DB.put(deck); });
}
async function boot() {
  $('#gate').hidden = true;
  bindApp();
  const id = location.hash.slice(1);
  if (id) { try { const d = await DB.get(id); if (d) return openDeck(d); } catch {} }
  showHome();
}
(async function gate() {
  let token = ''; try { token = localStorage.getItem('ashtavakra_admin_token') || ''; } catch {}
  if (!token) { location.replace('/admin'); return; }
  try { const r = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ action: 'status' }) }); if (r.status === 401 || r.status === 404) { location.replace('/admin'); return; } } catch {}
  boot();
})();
