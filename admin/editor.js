/* Ashtavakra Video Studio — a browser-based multi-track video editor.
   Everything runs locally in the browser: media never leaves the computer.
   Project + media are stored in IndexedDB; export uses canvas.captureStream + MediaRecorder. */
'use strict';

/* ======================= helpers ======================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clone = (o) => JSON.parse(JSON.stringify(o));
function mk(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function icon(cls) { const i = document.createElement('i'); i.className = cls; return i; }
function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

let toastTimer;
function toast(msg, ms = 2600) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), ms);
}

/* ======================= constants ======================= */
const ASPECTS = { '16:9': [1920, 1080], '9:16': [1080, 1920], '1:1': [1080, 1080], '4:5': [1080, 1350], '4:3': [1440, 1080], '21:9': [2560, 1080] };
const ASPECT_LABEL = { '16:9': '16:9 · YouTube / landscape', '9:16': '9:16 · Reels / Shorts / Stories', '1:1': '1:1 · Square post', '4:5': '4:5 · Instagram portrait', '4:3': '4:3 · Classic', '21:9': '21:9 · Cinematic' };
const FONTS = ['Montserrat', 'Poppins', 'Plus Jakarta Sans', 'Space Grotesk', 'Inter', 'Roboto', 'Open Sans', 'Lato', 'Nunito', 'Raleway', 'Rubik', 'DM Sans', 'Outfit', 'Urbanist', 'Kanit', 'Bebas Neue', 'Anton', 'Oswald', 'Archivo Black', 'Bungee', 'Righteous', 'Russo One', 'Teko', 'Orbitron', 'Abril Fatface', 'Playfair Display', 'Merriweather', 'Cinzel', 'DM Serif Display', 'Pacifico', 'Dancing Script', 'Great Vibes', 'Lobster', 'Caveat', 'Permanent Marker', 'Kaushan Script', 'Noto Sans Devanagari', 'Hind', 'Mukta', 'Baloo 2', 'Yatra One', 'Rozha One', 'Kalam', 'Arial', 'Georgia', 'Impact', 'Courier New'];
const SYS_FONTS = new Set(['Arial', 'Georgia', 'Impact', 'Courier New']);
const KF_PROPS = ['x', 'y', 'scale', 'rot', 'opacity'];
const SHAPES = [['rect', 'Rectangle', 'fa-solid fa-square'], ['round', 'Rounded', 'fa-regular fa-square'], ['circle', 'Circle', 'fa-solid fa-circle'], ['triangle', 'Triangle', 'fa-solid fa-play fa-rotate-270'], ['star', 'Star', 'fa-solid fa-star'], ['heart', 'Heart', 'fa-solid fa-heart'], ['arrow', 'Arrow', 'fa-solid fa-arrow-right'], ['line', 'Line', 'fa-solid fa-minus'], ['ring', 'Ring', 'fa-regular fa-circle'], ['bar', 'Progress bar', 'fa-solid fa-bars-progress']];
const STICKERS = ['🔥', '⭐', '❤️', '👍', '👉', '✅', '❌', '💯', '🎉', '🚀', '💰', '📈', '📣', '😂', '😍', '😮', '🤔', '👏', '🙏', '💥', '⚡', '🎯', '🛒', '📞', '📍', '🕒', '🎁', '✨', '👀', '🆕'];
const TRANSITIONS = [['none', 'None'], ['fade', 'Fade'], ['slide-left', 'Slide left'], ['slide-right', 'Slide right'], ['slide-up', 'Slide up'], ['slide-down', 'Slide down'], ['zoom', 'Zoom'], ['wipe', 'Wipe'], ['wipe-up', 'Wipe up'], ['circle', 'Circle reveal'], ['blur', 'Blur'], ['spin', 'Spin'], ['flash', 'Flash (white)'], ['glitch', 'Glitch'], ['shake', 'Shake'], ['flip3d', '3D flip'], ['cube', '3D turn'], ['zoom-blur', 'Zoom blur'], ['light-leak', 'Light leak']];
const TEXT_ANIMS = TRANSITIONS.concat([['typewriter', 'Typewriter'], ['words', 'Word by word'], ['pop', 'Pop (bounce scale)'], ['bounce', 'Drop & bounce']]);
const MOTIONS = [['none', 'None'], ['zoom-in', 'Zoom in (Ken Burns)'], ['zoom-out', 'Zoom out'], ['pan-left', 'Pan left'], ['pan-right', 'Pan right'], ['pan-up', 'Pan up'], ['pan-down', 'Pan down'], ['pulse', 'Pulse (beat)'], ['shake', 'Camera shake'], ['float', 'Float'], ['spin-slow', 'Slow spin'], ['vhs', 'VHS / retro'], ['leaks', 'Light leaks (loop)'], ['tilt3d', '3D tilt']];
const BLENDS = [['source-over', 'Normal'], ['screen', 'Screen'], ['multiply', 'Multiply'], ['overlay', 'Overlay'], ['lighten', 'Lighten'], ['darken', 'Darken'], ['color-dodge', 'Color dodge'], ['difference', 'Difference']];
const DEFAULT_FILTERS = { brightness: 100, contrast: 100, saturate: 100, hue: 0, blur: 0, grayscale: 0, sepia: 0, invert: 0, vignette: 0, exposure: 0, temp: 0, tint: 0, lift: 0 };
const PRESETS = {
  none: ['Original', {}],
  vivid: ['Vivid', { contrast: 115, saturate: 145 }],
  warm: ['Warm', { sepia: 22, saturate: 125, hue: -6 }],
  cool: ['Cool', { saturate: 110, hue: 12, brightness: 102, contrast: 105 }],
  cinematic: ['Cinematic', { contrast: 122, saturate: 85, brightness: 95, vignette: 55 }],
  vintage: ['Vintage', { sepia: 45, contrast: 92, brightness: 105, saturate: 80, vignette: 45 }],
  bw: ['B&W', { grayscale: 100, contrast: 118 }],
  faded: ['Faded', { contrast: 85, brightness: 110, saturate: 75 }],
  dramatic: ['Dramatic', { contrast: 140, saturate: 70, brightness: 90, vignette: 60 }],
  dreamy: ['Dreamy', { brightness: 110, saturate: 120, blur: 1, contrast: 92 }],
  teal: ['Teal & orange', { contrast: 118, saturate: 125, hue: -8, sepia: 12, vignette: 30 }],
  moody: ['Moody', { brightness: 88, contrast: 125, saturate: 70, vignette: 50 }],
  bright: ['Bright & clean', { brightness: 112, contrast: 105, saturate: 112 }],
  noir: ['Noir', { grayscale: 100, contrast: 150, brightness: 90, vignette: 65 }],
  sunset: ['Golden hour', { sepia: 30, saturate: 140, brightness: 106, hue: -12 }],
  matte: ['Matte film', { contrast: 82, brightness: 108, saturate: 90, sepia: 10 }],
};
const TEXT_PRESETS = [
  { name: 'Title', style: { font: 'Bebas Neue', size: 190, bold: false, color: '#ffffff', tIn: { type: 'zoom', dur: 0.6 }, tOut: { type: 'fade', dur: 0.4 } }, text: 'BIG TITLE' },
  { name: 'Subtitle', style: { font: 'Montserrat', size: 72, bold: true, color: '#ffffff', y: 0.62 }, text: 'Your subtitle here' },
  { name: 'Lower third', style: { font: 'Poppins', size: 54, bold: true, color: '#ffffff', bgColor: '#a8622f', bgOpacity: 92, align: 'left', x: 0.3, y: 0.84, shadow: false, tIn: { type: 'slide-right', dur: 0.5 }, tOut: { type: 'slide-left', dur: 0.4 } }, text: 'Name Surname\nDesignation' },
  { name: 'Caption', style: { font: 'Plus Jakarta Sans', size: 50, bold: true, color: '#ffffff', bgColor: '#000000', bgOpacity: 65, y: 0.88, shadow: false, tIn: { type: 'fade', dur: 0.2 } }, text: 'Add your caption text' },
  { name: 'Bold pop', style: { font: 'Anton', size: 170, bold: false, color: '#facc15', strokeColor: '#000000', strokeW: 7, tIn: { type: 'zoom', dur: 0.35 } }, text: 'WOW!' },
  { name: 'Quote', style: { font: 'Playfair Display', size: 78, bold: true, italic: true, color: '#f8fafc' }, text: '“Results speak louder.”' },
  { name: 'Neon', style: { font: 'Pacifico', size: 120, bold: false, color: '#67e8f9', shadow: true }, text: 'Neon vibes' },
  { name: 'Typewriter', style: { font: 'Courier New', size: 64, bold: true, color: '#e2e8f0', tIn: { type: 'typewriter', dur: 1.5 } }, text: 'Typing effect…' },
  { name: 'Call to action', style: { font: 'Poppins', size: 64, bold: true, color: '#ffffff', bgColor: '#16a34a', bgOpacity: 100, y: 0.8, shadow: false, tIn: { type: 'slide-up', dur: 0.45 } }, text: 'DM us on WhatsApp' },
  { name: 'Brand', style: { font: 'Space Grotesk', size: 96, bold: true, color: '#ffffff', spacing: 8, tIn: { type: 'blur', dur: 0.8 } }, text: 'ASHTAVAKRA MEDIA' },
  { name: 'Reel caption', style: { font: 'Montserrat', size: 78, bold: true, color: '#ffffff', strokeColor: '#000000', strokeW: 6, y: 0.7, shadow: false, tIn: { type: 'words', dur: 1.2 } }, text: 'Watch till the end' },
  { name: 'Gold gradient', style: { font: 'Cinzel', size: 110, bold: true, color: '#f4dfbd', grad: true, color2: '#c8834a', tIn: { type: 'pop', dur: 0.6 } }, text: 'PREMIUM' },
  { name: 'Hindi title', style: { font: 'Baloo 2', size: 120, bold: true, color: '#ffffff', strokeColor: '#a8622f', strokeW: 5, tIn: { type: 'bounce', dur: 0.8 } }, text: 'नमस्ते!' },
  { name: 'Price tag', style: { font: 'Archivo Black', size: 96, bold: false, color: '#111827', bgColor: '#facc15', bgOpacity: 100, shadow: false, tIn: { type: 'pop', dur: 0.5 } }, text: '₹999 ONLY' },
  { name: 'Handwritten', style: { font: 'Caveat', size: 110, bold: true, color: '#ffffff' }, text: 'thank you ♥' },
  { name: 'Glitch', style: { font: 'Orbitron', size: 110, bold: true, color: '#67e8f9', strokeColor: '#f43f5e', strokeW: 2, tIn: { type: 'glitch', dur: 0.6 } }, text: 'SALE LIVE' },
];
const CARD_PRESETS = [
  { name: 'Intro card', bg: '#100e0d', text: 'ASHTAVAKRA MEDIA', font: 'Space Grotesk', color: '#ffffff', size: 110 },
  { name: 'Offer card', bg: '#a8622f', text: '20% OFF\nyour first project', font: 'Montserrat', color: '#ffffff', size: 110 },
  { name: 'Outro card', bg: '#e3b778', text: 'Follow @ashtavakramedia', font: 'Poppins', color: '#100e0d', size: 80 },
  { name: 'Black + white text', bg: '#000000', text: 'Chapter 1', font: 'Playfair Display', color: '#ffffff', size: 120 },
];
const SWATCHES = ['#000000', '#ffffff', '#a8622f', '#e3b778', '#16a34a', '#facc15', '#f43f5e', '#100e0d', '#1e3a8a', '#9333ea', '#a8622f', '#64748b', '#be185d', '#0f766e', '#fef3c7', '#111827'];

/* ======================= state ======================= */
const S = {
  project: { name: 'Untitled project', aspect: '16:9', w: 1920, h: 1080, fps: 30, bg: '#000000' },
  tracks: [],
  clips: [],
  markers: [],
};
function defaultTracks() {
  return [
    { id: 'v3', kind: 'visual', name: 'V3' },
    { id: 'v2', kind: 'visual', name: 'V2' },
    { id: 'v1', kind: 'visual', name: 'V1' },
    { id: 'a1', kind: 'audio', name: 'A1' },
    { id: 'a2', kind: 'audio', name: 'A2' },
  ];
}
S.tracks = defaultTracks();

const media = []; // {id,name,type,blob,url,duration,w,h,thumb,wave}
let sel = null;
let t = 0;
let playing = false;
let looping = false;
let zoom = 60;
let snapOn = true;
let guides = false;
let socialSafe = false;
let clipboard = null;
let exporting = null;
let exportedUrl = '';
let exportCv = null, exportCtx = null;
const undoStack = [], redoStack = [];

const getClip = (id) => S.clips.find((c) => c.id === id);
const getTrack = (id) => S.tracks.find((k) => k.id === id);
const getMedia = (id) => media.find((m) => m.id === id);
const selClip = () => (sel ? getClip(sel) : null);
const trackKind = (c) => (c.type === 'audio' ? 'audio' : 'visual');
const isAV = (c) => c.type === 'video' || c.type === 'audio';
const mediaDur = (c) => { const m = getMedia(c.mediaId); return m ? m.duration : c.in + c.dur * c.speed; };
const projectEnd = () => S.clips.reduce((e, c) => Math.max(e, c.start + c.dur), 0);
const frame = () => 1 / S.project.fps;

function newClip(type, trackId, start, dur, extra = {}) {
  const base = {
    id: uid(), type, trackId, start, dur, in: 0, speed: 1, mediaId: null,
    x: 0.5, y: 0.5, scale: 1, rot: 0, opacity: 1, flipH: false, flipV: false, fit: 'contain',
    crop: { l: 0, r: 0, t: 0, b: 0 }, motion: 'none', blend: 'source-over',
    tIn: { type: 'none', dur: 0.5 }, tOut: { type: 'none', dur: 0.5 },
    filters: { ...DEFAULT_FILTERS }, volume: 1, fadeIn: 0, fadeOut: 0,
  };
  if (type === 'text') Object.assign(base, {
    text: 'Your text here', font: 'Montserrat', size: 96, color: '#ffffff', bold: true, italic: false, align: 'center',
    bgColor: '#000000', bgOpacity: 0, strokeColor: '#000000', strokeW: 0, shadow: true, spacing: 0, tIn: { type: 'fade', dur: 0.5 },
  });
  if (type === 'color') base.color = '#a8622f';
  if (type === 'shape') Object.assign(base, { shape: 'round', color: '#c8834a', color2: '', sw: 600, sh: 360, strokeColor: '#ffffff', strokeW: 0, radius: 40 });
  if (type === 'adjust') Object.assign(base, { tIn: { type: 'fade', dur: 0.3 }, tOut: { type: 'fade', dur: 0.3 } });
  // shared extras: keyframes, chroma key, mask, border, shadow
  Object.assign(base, { kf: {}, key: { on: false, color: '#00ff00', sim: 32, smooth: 10 }, mask: 'none', radius: base.radius ?? 0, borderColor: '#ffffff', borderW: 0, dshadow: false });
  return Object.assign(base, clone(extra));
}

function normaliseClip(c) {
  const d = newClip(c.type, c.trackId, c.start, c.dur);
  return { ...d, ...c, crop: { ...d.crop, ...(c.crop || {}) }, filters: { ...DEFAULT_FILTERS, ...(c.filters || {}) }, tIn: { ...d.tIn, ...(c.tIn || {}) }, tOut: { ...d.tOut, ...(c.tOut || {}) }, key: { ...d.key, ...(c.key || {}) }, kf: c.kf || {} };
}
/* ---------- keyframes ---------- */
function kfVal(c, k, local) {
  const a = c.kf && c.kf[k]; if (!a || !a.length) return c[k];
  if (local <= a[0][0]) return a[0][1];
  const last = a[a.length - 1]; if (local >= last[0]) return last[1];
  for (let i = 1; i < a.length; i++) if (local <= a[i][0]) { const [t0, v0] = a[i - 1], [t1, v1] = a[i]; return v0 + (v1 - v0) * ease(clamp((local - t0) / ((t1 - t0) || 1), 0, 1)); }
  return c[k];
}
const hasKf = (c) => !!(c && c.kf && KF_PROPS.some((k) => c.kf[k] && c.kf[k].length));
const kfTimes = (c) => [...new Set(KF_PROPS.flatMap((k) => (c.kf && c.kf[k] ? c.kf[k].map((p) => p[0]) : [])))].sort((a, b) => a - b);
function localT(c) { return clamp(t - c.start, 0, c.dur); }
function upsertKf(c, k, local, v) { c.kf = c.kf || {}; const a = (c.kf[k] = (c.kf[k] || []).filter((p) => Math.abs(p[0] - local) > 0.02)); a.push([+local.toFixed(3), v]); a.sort((x, y) => x[0] - y[0]); }
function addKeyframe(c) { const local = localT(c); KF_PROPS.forEach((k) => upsertKf(c, k, local, kfVal(c, k, local))); }
function delKeyframe(c, time) { KF_PROPS.forEach((k) => { if (c.kf[k]) c.kf[k] = c.kf[k].filter((p) => Math.abs(p[0] - time) > 0.02); }); }
/* read/write a transform value: with keyframes the value at the playhead is edited (auto-key) */
function tGet(c, k) { return hasKf(c) ? kfVal(c, k, localT(c)) : c[k]; }
function tSet(c, k, v) { if (hasKf(c)) upsertKf(c, k, localT(c), v); else c[k] = v;
}

/* ======================= history ======================= */
function snapshot() { return JSON.stringify({ project: S.project, tracks: S.tracks, clips: S.clips, markers: S.markers }); }
function pushHistory() { undoStack.push(snapshot()); if (undoStack.length > 150) undoStack.shift(); redoStack.length = 0; updateUndo(); }
function restore(str) {
  const o = JSON.parse(str);
  S.project = o.project; S.tracks = o.tracks; S.clips = o.clips; S.markers = o.markers || [];
  applyAspect(); cleanupEls();
  if (sel && !getClip(sel)) sel = null;
  renderAll(); scheduleSave();
}
function undo() { if (!undoStack.length) return; redoStack.push(snapshot()); restore(undoStack.pop()); updateUndo(); }
function redo() { if (!redoStack.length) return; undoStack.push(snapshot()); restore(redoStack.pop()); updateUndo(); }
function commit(fn) { pushHistory(); fn(); renderAll(); scheduleSave(); }
function updateUndo() { $('#btn-undo').disabled = !undoStack.length; $('#btn-redo').disabled = !redoStack.length; }
let editing = false;
function beginEdit() { if (!editing) { pushHistory(); editing = true; } }
function endEdit() { editing = false; scheduleSave(); renderTimeline(); }

/* ======================= storage (IndexedDB) ======================= */
const DB = {
  db: null,
  open() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((res, rej) => {
      const r = indexedDB.open('ashtavakra-studio', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('media', { keyPath: 'id' }); r.result.createObjectStore('kv'); };
      r.onsuccess = () => { this.db = r.result; res(this.db); };
      r.onerror = () => rej(r.error);
    });
  },
  async run(store, mode, fn) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const tx = db.transaction(store, mode); const req = fn(tx.objectStore(store));
      tx.oncomplete = () => res(req && req.result); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
    });
  },
  putMedia(m) { const { url, ...rest } = m; return this.run('media', 'readwrite', (s) => s.put(rest)); },
  delMedia(id) { return this.run('media', 'readwrite', (s) => s.delete(id)); },
  allMedia() { return this.run('media', 'readonly', (s) => s.getAll()); },
  saveProject(str) { return this.run('kv', 'readwrite', (s) => s.put(str, 'project')); },
  loadProject() { return this.run('kv', 'readonly', (s) => s.get('project')); },
};
let saveTimer;
function setSave(txt) { $('#save-status').textContent = txt; }
function scheduleSave() {
  setSave('Saving…'); clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try { await DB.saveProject(snapshot()); setSave('Saved on this computer'); }
    catch { setSave('⚠ Could not save (browser storage blocked)'); }
  }, 600);
}
// Save the last edit even when the user closes the tab during the debounce window.
window.addEventListener('pagehide', () => {
  if (DB.db && (editing || $('#save-status').textContent === 'Saving…')) {
    clearTimeout(saveTimer);
    DB.saveProject(snapshot()).catch(() => {});
  }
});

/* ======================= media elements & audio graph ======================= */
let actx = null, masterGain = null, recDest = null;
function audioCtx() {
  if (!actx) {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = actx.createGain(); masterGain.gain.value = +$('#master-vol').value;
    masterGain.connect(actx.destination);
    recDest = actx.createMediaStreamDestination();
  }
  return actx;
}
const els = new Map(); // clipId -> media element and its independent audio chain
const imgs = new Map(); // mediaId -> Image
function getEl(c) {
  let r = els.get(c.id);
  if (r && r.mediaId === c.mediaId) return r;
  if (r) dropEl(c.id);
  const m = getMedia(c.mediaId); if (!m) return null;
  const el = document.createElement(c.type === 'audio' ? 'audio' : 'video');
  el.src = m.url; el.preload = 'auto'; el.playsInline = true;
  $('#media-pool').appendChild(el);
  const ac = audioCtx();
  const src = ac.createMediaElementSource(el);
  const gain = ac.createGain(); gain.gain.value = 0;
  // voice-cleanup + EQ chain (neutral until switched on in the inspector)
  const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 10;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 22000;
  const bass = ac.createBiquadFilter(); bass.type = 'lowshelf'; bass.frequency.value = 200;
  const treble = ac.createBiquadFilter(); treble.type = 'highshelf'; treble.frequency.value = 4000;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = 0; comp.ratio.value = 1;
  src.connect(hp); hp.connect(lp); lp.connect(bass); bass.connect(treble); treble.connect(comp);
  gain.connect(masterGain); gain.connect(recDest);
  r = { el, gain, hp, lp, bass, treble, comp, direct: false, mediaId: c.mediaId };
  els.set(c.id, r);
  return r;
}
function dropEl(id) { const r = els.get(id); if (!r) return; VoiceEffects.bypass(r); try { r.el.pause(); r.gain.disconnect(); r.el.removeAttribute('src'); r.el.load(); r.el.remove(); } catch {} els.delete(id); }
function cleanupEls() {
  for (const id of els.keys()) if (!getClip(id)) dropEl(id);
  for (const id of keyCache.keys()) if (id !== 'adj' && !getClip(id)) keyCache.delete(id);
}
function getImg(m) {
  let im = imgs.get(m.id);
  if (!im) { im = new Image(); im.src = m.url; im.onload = () => draw(); imgs.set(m.id, im); }
  return im;
}

/* ======================= import & probe ======================= */
function mediaTypeOf(f) {
  if (f.type.startsWith('video/')) return 'video';
  if (f.type.startsWith('image/')) return 'image';
  if (f.type.startsWith('audio/')) return 'audio';
  const ext = (f.name.split('.').pop() || '').toLowerCase();
  if (['mp4', 'mov', 'm4v', 'webm', 'mkv'].includes(ext)) return 'video';
  if (['mp3', 'wav', 'm4a', 'aac', 'ogg', 'oga', 'flac', 'opus'].includes(ext)) return 'audio';
  if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'bmp', 'svg'].includes(ext)) return 'image';
  return null;
}
function waitEvent(el, ev, ms = 15000) {
  return new Promise((res, rej) => {
    const to = setTimeout(() => { cleanup(); rej(new Error('timeout')); }, ms);
    const ok = () => { cleanup(); res(); }; const bad = () => { cleanup(); rej(new Error('error')); };
    function cleanup() { clearTimeout(to); el.removeEventListener(ev, ok); el.removeEventListener('error', bad); }
    el.addEventListener(ev, ok); el.addEventListener('error', bad);
  });
}
async function probe(m, knownDur) {
  if (m.type === 'image') {
    const im = new Image(); im.src = m.url; await waitEvent(im, 'load');
    m.w = im.naturalWidth || 1080; m.h = im.naturalHeight || 1080; m.duration = 5;
    m.thumb = thumbFrom(im, m.w, m.h);
    return;
  }
  const el = document.createElement(m.type === 'audio' ? 'audio' : 'video');
  el.preload = 'auto'; el.muted = true; el.playsInline = true; el.src = m.url;
  await waitEvent(el, 'loadedmetadata');
  let d = el.duration;
  if (!isFinite(d) || d <= 0) { // MediaRecorder WebM files have no duration header
    el.currentTime = 1e7;
    try { await waitEvent(el, 'durationchange', 5000); } catch {}
    d = isFinite(el.duration) && el.duration > 0 ? el.duration : (knownDur || 0);
    el.currentTime = 0;
  }
  if (!d) throw new Error('no duration');
  m.duration = d;
  if (m.type === 'video') {
    m.w = el.videoWidth; m.h = el.videoHeight;
    if (!m.w) throw new Error('no video track');
    el.currentTime = Math.min(1, d / 3);
    try { await waitEvent(el, 'seeked', 8000); } catch {}
    m.thumb = thumbFrom(el, m.w, m.h);
  }
  if (m.blob.size < 120 * 1024 * 1024) m.wave = await waveform(m.blob).catch(() => '');
  el.removeAttribute('src'); el.load();
}
function thumbFrom(src, w, h) {
  const c = document.createElement('canvas'); const r = Math.min(240 / w, 150 / h);
  c.width = Math.max(1, Math.round(w * r)); c.height = Math.max(1, Math.round(h * r));
  try { c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.7); } catch { return ''; }
}
async function waveform(blob) {
  const buf = await blob.arrayBuffer();
  const ac = audioCtx();
  const audio = await ac.decodeAudioData(buf);
  const data = audio.getChannelData(0); const W = 1200, H = 60;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const step = Math.max(1, Math.floor(data.length / W));
  g.fillStyle = 'rgba(165, 243, 252, 0.85)';
  for (let x = 0; x < W; x++) {
    let mx = 0; const s = x * step;
    for (let i = 0; i < step; i += 16) { const v = Math.abs(data[s + i] || 0); if (v > mx) mx = v; }
    const h = Math.max(1, mx * H * 0.95); g.fillRect(x, (H - h) / 2, 1, h);
  }
  return c.toDataURL('image/png');
}
async function addMediaFile(file, knownDur) {
  const type = mediaTypeOf(file);
  if (!type) { toast(`${file.name}: this file type isn't supported`); return null; }
  const m = { id: uid(), name: file.name, type, blob: file, url: URL.createObjectURL(file), duration: 0, w: 0, h: 0, thumb: '', wave: '' };
  try { await probe(m, knownDur); }
  catch {
    URL.revokeObjectURL(m.url);
    toast(`Couldn't open ${file.name}. Try MP4 (H.264), MP3/WAV or JPG/PNG — iPhone HEVC videos may need converting.`, 5000);
    return null;
  }
  media.push(m); renderMedia();
  DB.putMedia(m).catch(() => setSave('⚠ Media too large to save in this browser'));
  return m;
}
async function importFiles(files, dropTrackId, dropTime) {
  const list = Array.from(files); if (!list.length) return;
  toast(`Importing ${list.length} file${list.length > 1 ? 's' : ''}…`, 60000);
  const added = [];
  for (const f of list) { const m = await addMediaFile(f); if (m) added.push(m); }
  $('#toast').hidden = true;
  if (added.length) toast(`Imported ${added.length} file${added.length > 1 ? 's' : ''}`);
  if (dropTime != null && added.length) {
    let at = dropTime;
    commit(() => { for (const m of added) { const c = placeMedia(m, dropTrackId, at); at = c.start + c.dur; } });
  }
}

/* ======================= placing clips ======================= */
function overlaps(trackId, start, dur, exceptId) {
  return S.clips.some((c) => c.trackId === trackId && c.id !== exceptId && c.start < start + dur - 1e-6 && start < c.start + c.dur - 1e-6);
}
function trackEnd(trackId) { return S.clips.filter((c) => c.trackId === trackId).reduce((e, c) => Math.max(e, c.start + c.dur), 0); }
function addTrack(kind) {
  let n = S.tracks.filter((k) => k.kind === kind).length + 1;
  const prefix = kind === 'visual' ? 'V' : 'A';
  let name = prefix + n; while (S.tracks.some((k) => k.name === name)) name = prefix + (++n);
  const k = { id: uid(), kind, name };
  if (kind === 'visual') S.tracks.unshift(k); else S.tracks.push(k);
  return k;
}
function freeTrack(kind, start, dur, fromTop) {
  let list = S.tracks.filter((k) => k.kind === kind && !k.locked);
  if (!fromTop && kind === 'visual') list = list.slice().reverse();
  return list.find((k) => !overlaps(k.id, start, dur)) || addTrack(kind);
}
function placeMedia(m, trackId, start) {
  const kind = m.type === 'audio' ? 'audio' : 'visual';
  let k = trackId && getTrack(trackId);
  if (!k || k.kind !== kind || k.locked) k = null;
  const dur = m.type === 'image' ? 5 : m.duration;
  if (!k) {
    const base = S.tracks.filter((x) => x.kind === kind && !x.locked);
    k = kind === 'visual' ? base[base.length - 1] : base[0];
    if (!k) k = addTrack(kind);
    if (start == null) start = trackEnd(k.id);
  }
  if (start == null) start = t;
  const c = newClip(m.type, k.id, Math.max(0, start), dur, { mediaId: m.id });
  S.clips.push(c); sel = c.id;
  return c;
}
function addMediaToTimeline(m) { commit(() => placeMedia(m)); toast(`Added “${m.name}” to the timeline`); }
function addTextClip(preset) {
  commit(() => {
    const k = freeTrack('visual', t, 4, true);
    const c = newClip('text', k.id, t, 4, preset ? { ...preset.style, text: preset.text } : {});
    S.clips.push(c); sel = c.id;
  });
  loadFont(selClip().font);
}
function addShapeClip(shape) {
  commit(() => {
    const k = freeTrack('visual', t, 5, true);
    const isBar = shape === 'bar', isLine = shape === 'line';
    const W = S.project.w, H = S.project.h;
    const c = newClip('shape', k.id, t, isBar ? Math.max(5, projectEnd() - t || 5) : 5, { shape, sw: isBar ? W * 0.9 : isLine ? W * 0.4 : Math.round(Math.min(W, H) * 0.35), sh: isBar ? Math.max(10, H * 0.012) : Math.round(Math.min(W, H) * 0.35), strokeW: isLine ? 12 : shape === 'ring' ? 24 : 0, color: isBar ? '#c8834a' : '#c8834a', color2: isBar ? 'rgba(255,255,255,0.25)' : '', y: isBar ? 0.97 : 0.5, radius: shape === 'round' ? 40 : 0, tIn: { type: isBar ? 'none' : 'pop', dur: 0.5 } });
    S.clips.push(c); sel = c.id;
  });
}
function addSticker(emo) {
  commit(() => { const k = freeTrack('visual', t, 3, true); const c = newClip('text', k.id, t, 3, { text: emo, font: 'Arial', size: 220, bold: false, shadow: false, tIn: { type: 'pop', dur: 0.45 }, tOut: { type: 'zoom', dur: 0.3 }, motion: 'float' }); S.clips.push(c); sel = c.id; });
}
function addAdjustLayer() {
  commit(() => { const k = freeTrack('visual', t, 5, true); const c = newClip('adjust', k.id, t, Math.max(5, projectEnd() - t || 5), { filters: { ...DEFAULT_FILTERS, ...PRESETS.cinematic[1] } }); S.clips.push(c); sel = c.id; });
  toast('Adjustment layer added — it colours everything below it');
}
function parseSrt(txt) {
  const toS = (x) => {
    const m = x.trim().replace(',', '.').match(/^(?:(\d+):)?(\d{1,2}):(\d{1,2}(?:\.\d+)?)(?:\s|$)/);
    return m && +m[2] < 60 && +m[3] < 60 ? +(m[1] || 0) * 3600 + +m[2] * 60 + +m[3] : NaN;
  };
  return txt.replace(/\r/g, '').split(/\n\s*\n/).map((b) => { const lines = b.trim().split('\n'); const i = lines.findIndex((l) => l.includes('-->')); if (i < 0) return null; const [a, z] = lines[i].split('-->'); const text = lines.slice(i + 1).join('\n').replace(/<[^>]+>/g, '').trim(); const s0 = toS(a), s1 = toS(z); return text && s1 > s0 ? { s0, s1, text } : null; }).filter(Boolean);
}
function exportSubtitles() {
  const selected = selClip();
  const track = selected?.type === 'text' ? selected.trackId : null;
  const captions = S.clips.filter(c => c.type === 'text' && c.text?.trim() &&
    (track ? c.trackId === track : !getTrack(c.trackId)?.hidden)).sort((a, b) => a.start - b.start);
  if (!captions.length) return toast('Add a text clip or import subtitles first.');
  const stamp = seconds => {
    const ms = Math.round(seconds * 1000);
    const pad = n => String(Math.floor(n)).padStart(2, '0');
    return pad(ms / 3600000) + ':' + pad(ms / 60000 % 60) + ':' + pad(ms / 1000 % 60) + ',' + String(ms % 1000).padStart(3, '0');
  };
  const text = captions.map((c, i) => [i + 1, stamp(c.start) + ' --> ' + stamp(c.start + c.dur),
    c.text.trim().replace(/\n\s*\n/g, '\n')].join('\n')).join('\n\n');
  const link = mk('a');
  link.download = (S.project.name || 'captions') + '.srt';
  link.href = URL.createObjectURL(new Blob([text + '\n'], { type: 'text/plain;charset=utf-8' }));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
async function importSrt(file) {
  const cues = parseSrt(await file.text()); if (!cues.length) return toast('No subtitles found in that file');
  commit(() => { const k = addTrack('visual'); cues.forEach((q) => S.clips.push(newClip('text', k.id, q.s0, Math.max(0.2, q.s1 - q.s0), { text: q.text, font: 'Plus Jakarta Sans', size: Math.round(S.project.h / 22), bold: true, color: '#ffffff', bgColor: '#000000', bgOpacity: 60, y: 0.86, shadow: false, tIn: { type: 'fade', dur: 0.15 }, tOut: { type: 'fade', dur: 0.15 } }))); });
  toast(`Added ${cues.length} subtitles`);
}
function singleWords(c) {
  const words = String(c.text || '').split(/\s+/).filter(Boolean); if (words.length < 2) return toast('Add a sentence with more than one word first');
  const per = c.dur / words.length;
  if (per < frame()) return toast('Extend the clip to allow at least one frame per word.');
  commit(() => {
    S.clips = S.clips.filter((x) => x.id !== c.id);
    words.forEach((w, i) => S.clips.push({ ...clone(c), id: uid(), start: c.start + i * per, dur: per,
      text: w.toUpperCase(), kf: {}, tIn: { type: 'pop', dur: Math.min(0.25, per * 0.6) }, tOut: { type: 'none', dur: 0.1 } }));
    sel = null;
  });
  toast(`Split into ${words.length} word captions`);
}
function audioCategory(c) {
  const m = getMedia(c.mediaId); const n = (m && m.name || '').toLowerCase(); const d = m ? m.duration : c.dur;
  if (/voice|vo|record|mic|narrat|podcast|interview/.test(n) || c.type === 'video') return 'Dialogue';
  if (/sfx|whoosh|click|pop|swoosh|ding|effect/.test(n) || d < 6) return 'Sound effect';
  if (/music|song|beat|bgm|track|lofi/.test(n) || d > 45) return 'Music';
  return 'Ambience';
}
function frameStats(c) {
  const g = document.createElement('canvas'); g.width = g.height = 48; const x = g.getContext('2d', { willReadFrequently: true });
  let src = null;
  if (c.type === 'video') { const r = getEl(c); if (r && r.el.videoWidth) src = r.el; } else if (c.type === 'image') { const m = getMedia(c.mediaId); if (m) { const im = getImg(m); if (im.complete && im.naturalWidth) src = im; } }
  if (!src) return null;
  x.drawImage(src, 0, 0, 48, 48); const d = x.getImageData(0, 0, 48, 48).data; let r = 0, gg = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; }
  r /= n; gg /= n; b /= n; return { r, g: gg, b, l: 0.2126 * r + 0.7152 * gg + 0.0722 * b };
}
function autoColour(c) {
  const st = frameStats(c); if (!st) return toast('Move the playhead over this clip so a frame is visible');
  commit(() => { const F = c.filters; F.exposure = Math.round(clamp(Math.log2(118 / Math.max(8, st.l)) * 50, -60, 60)); F.temp = Math.round(clamp(((st.b - st.r) / 255) * 220, -60, 60)); F.tint = Math.round(clamp(((st.g - (st.r + st.b) / 2) / 255) * 260, -50, 50)); F.contrast = Math.max(F.contrast, 106); F.saturate = Math.max(F.saturate, 108); });
  toast('Auto colour applied');
}
function matchColour(c) {
  const ref = S.clips.find((x) => x.id !== c.id && (x.type === 'video' || x.type === 'image') && t >= x.start && t < x.start + x.dur && S.tracks.indexOf(getTrack(x.trackId)) > S.tracks.indexOf(getTrack(c.trackId)))
    || S.clips.find((x) => x.id !== c.id && (x.type === 'video' || x.type === 'image'));
  if (!ref) return toast('Add another video or photo to match against');
  const a = frameStats(c), b = frameStats(ref); if (!a || !b) return toast('Put the playhead where both clips have a frame loaded');
  commit(() => { const F = c.filters; F.exposure = Math.round(clamp(Math.log2(Math.max(8, b.l) / Math.max(8, a.l)) * 50, -80, 80)); F.temp = Math.round(clamp((((b.r - b.b) - (a.r - a.b)) / 255) * 220, -80, 80)); F.tint = Math.round(clamp((((a.g - (a.r + a.b) / 2) - (b.g - (b.r + b.b) / 2)) / 255) * 260, -60, 60)); });
  toast('Colours matched to “' + (ref.type === 'image' || ref.type === 'video' ? (getMedia(ref.mediaId) || {}).name || 'clip' : 'clip') + '”');
}
function autoReframe(aspect, fit) {
  commit(() => { S.project.aspect = aspect; applyAspect(); S.clips.forEach((c) => {
    if ((c.type === 'video' || c.type === 'image') && !getTrack(c.trackId)?.locked) {
      c.fit = fit; c.x = 0.5; c.y = 0.5; c.scale = 1;
      for (const key of ['x', 'y', 'scale']) delete c.kf[key];
    }
  }); });
  toast('Reframed to ' + aspect);
}
function addColorClip(color, card) {
  commit(() => {
    const k = freeTrack('visual', t, 5, false);
    const c = newClip('color', k.id, t, 5, { color }); S.clips.push(c); sel = c.id;
    if (card) {
      const k2 = freeTrack('visual', t, 5, true);
      const tc = newClip('text', k2.id, t, 5, { text: card.text, font: card.font, color: card.color, size: card.size, bold: true, tIn: { type: 'fade', dur: 0.6 }, tOut: { type: 'fade', dur: 0.5 } });
      S.clips.push(tc); sel = tc.id;
    }
  });
}

/* ======================= editing operations ======================= */
function splitClip(c, at) {
  const off = at - c.start;
  const right = { ...clone(c), id: uid(), start: at, dur: c.dur - off };
  if (hasKf(c)) KF_PROPS.forEach((k) => { if (!c.kf[k] || !c.kf[k].length) return; const v = kfVal(c, k, off); right.kf[k] = [[0, v], ...c.kf[k].filter((p) => p[0] > off).map(([tt, vv]) => [+(tt - off).toFixed(3), vv])]; c.kf[k] = [...c.kf[k].filter((p) => p[0] < off), [+off.toFixed(3), v]]; });
  if (isAV(c)) right.in = c.in + off * c.speed;
  right.tIn = { ...right.tIn, type: c.type === 'text' ? c.tIn.type : 'none' };
  c.tOut = { ...c.tOut, type: 'none' };
  right.fadeIn = 0; c.fadeOut = 0;
  c.dur = off;
  S.clips.push(right);
  return right;
}
function doSplit() {
  if (getTrack(selClip()?.trackId)?.locked) return toast('That track is locked');
  const eps = 0.04;
  let targets = selClip() ? [selClip()] : S.clips.filter((c) => !getTrack(c.trackId)?.locked);
  targets = targets.filter((c) => t > c.start + eps && t < c.start + c.dur - eps);
  if (!targets.length) return toast('Move the playhead over a clip to split it');
  commit(() => { let last; targets.forEach((c) => { last = splitClip(c, t); }); if (sel) sel = last.id; });
}
function trimToPlayhead(start) {
  const c = selClip();
  if (!c || t < c.start + frame() || t > c.start + c.dur - frame()) return toast('Put the playhead inside the selected clip.');
  if (getTrack(c.trackId)?.locked) return toast('That track is locked');
  pause();
  commit(() => {
    // Reuse split's source offsets and keyframe interpolation, keeping the same clip ID.
    const right = splitClip(c, t);
    S.clips.pop();
    if (start) Object.assign(c, right, { id: c.id });
  });
  seek(start ? c.start : c.start + c.dur - frame());
}
function doDelete(ripple) {
  const c = selClip(); if (!c) return toast('Select a clip first');
  if (getTrack(c.trackId)?.locked) return toast('That track is locked');
  commit(() => {
    S.clips = S.clips.filter((x) => x.id !== c.id);
    if (ripple) S.clips.forEach((x) => { if (x.trackId === c.trackId && x.start >= c.start + c.dur - 1e-6) x.start = Math.max(0, x.start - c.dur); });
    sel = null;
  });
  cleanupEls();
}
function doDuplicate() {
  const c = selClip(); if (!c) return toast('Select a clip first');
  if (getTrack(c.trackId)?.locked) return toast('That track is locked');
  commit(() => {
    const d = { ...clone(c), id: uid(), start: c.start + c.dur };
    if (overlaps(d.trackId, d.start, d.dur)) d.trackId = freeTrack(trackKind(c), d.start, d.dur, true).id;
    S.clips.push(d); sel = d.id;
  });
}
function doCopy() { const c = selClip(); if (!c) return; clipboard = clone(c); toast('Clip copied'); }
function doPaste() {
  if (!clipboard) return;
  commit(() => {
    const d = { ...clone(clipboard), id: uid(), start: t };
    if (!getTrack(d.trackId) || getTrack(d.trackId).locked || overlaps(d.trackId, d.start, d.dur)) d.trackId = freeTrack(trackKind(d), d.start, d.dur, true).id;
    S.clips.push(d); sel = d.id;
  });
}
function doDetach() {
  const c = selClip();
  if (getTrack(c?.trackId)?.locked) return toast('That track is locked');
  if (!c || c.type !== 'video') return toast('Select a video clip to detach its audio');
  if (c.detached) return toast('Audio is already detached');
  commit(() => {
    const k = freeTrack('audio', c.start, c.dur);
    const audio = newClip('audio', k.id, c.start, c.dur, {
      mediaId: c.mediaId, in: c.in, speed: c.speed, volume: c.volume ?? 1, fadeIn: c.fadeIn, fadeOut: c.fadeOut,
      voicePreset: c.voicePreset, voiceMix: c.voiceMix, voiceClarity: c.voiceClarity,
      clean: c.clean, loud: c.loud, bass: c.bass, treble: c.treble,
    });
    S.clips.push(audio);
    sel = audio.id;
    delete c.voicePreset;
    delete c.voiceMix;
    delete c.voiceClarity;
    c.volume = 0; c.detached = true;
  });
  toast('Audio detached to its own track');
}
async function doFreeze() {
  const c = selClip();
  if (getTrack(c?.trackId)?.locked) return toast('That track is locked');
  if (!c || c.type !== 'video' || !(t > c.start + 0.05 && t < c.start + c.dur - 0.05)) return toast('Select a video clip and put the playhead over it');
  pause();
  const at = t;
  const r = getEl(c); const v = r && r.el;
  if (!v || v.seeking || v.readyState < 2) return toast('Video frame not ready yet, try again');
  const cnv = document.createElement('canvas'); cnv.width = v.videoWidth; cnv.height = v.videoHeight;
  cnv.getContext('2d').drawImage(v, 0, 0);
  const blob = await new Promise((res) => cnv.toBlob(res, 'image/png'));
  const m = await addMediaFile(new File([blob], `freeze-${fmt(t).replace(/:/g, '-')}.png`, { type: 'image/png' }));
  if (!m || getClip(c.id) !== c || getTrack(c.trackId)?.locked || at <= c.start || at >= c.start + c.dur) return;
  const FD = 2;
  commit(() => {
    splitClip(c, at);
    S.clips.forEach((x) => { if (x.trackId === c.trackId && x.id !== c.id && x.start >= at - 1e-6) x.start += FD; });
    const keep = ['flipH', 'flipV', 'fit', 'crop', 'filters', 'blend', 'key', 'mask', 'radius', 'borderW', 'borderColor', 'dshadow'];
    const extra = { mediaId: m.id }; keep.forEach((k) => (extra[k] = clone(c[k])));
    KF_PROPS.forEach(k => { extra[k] = kfVal(c, k, c.dur); });
    const img = newClip('image', c.trackId, at, FD, extra);
    S.clips.push(img); sel = img.id;
  });
  toast('Freeze frame inserted (2s)');
}
function addMarker() {
  if (S.markers.some((m) => Math.abs(m - t) < 0.01)) return;
  commit(() => { S.markers.push(+t.toFixed(3)); S.markers.sort((a, b) => a - b); });
}
async function deleteMedia(m) {
  const used = S.clips.filter((c) => c.mediaId === m.id).length;
  if (!confirm(used ? `“${m.name}” is used by ${used} clip(s). Delete the file and those clips?` : `Delete “${m.name}” from the library?`)) return;
  commit(() => { S.clips = S.clips.filter((c) => c.mediaId !== m.id); if (sel && !getClip(sel)) sel = null; });
  cleanupEls();
  media.splice(media.indexOf(m), 1); imgs.delete(m.id); URL.revokeObjectURL(m.url);
  DB.delMedia(m.id).catch(() => {});
  renderMedia();
}

/* ======================= playback engine ======================= */
const cv = $('#cv'), cx = cv.getContext('2d');
const ov = $('#ov'), ox = ov.getContext('2d');
let boxes = [];

function applyAspect() {
  const [w, h] = ASPECTS[S.project.aspect] || ASPECTS['16:9'];
  S.project.w = w; S.project.h = h;
  if (cv.width !== w || cv.height !== h) { cv.width = ov.width = w; cv.height = ov.height = h; }
  fitStage();
}
function fitStage() {
  const box = $('#stage-wrap').getBoundingClientRect();
  const { w, h } = S.project;
  const r = Math.min((box.width - 28) / w, (box.height - 28) / h);
  if (r > 0) { $('#stage').style.width = Math.floor(w * r) + 'px'; $('#stage').style.height = Math.floor(h * r) + 'px'; }
}

let playRequest = 0;
let audition = null;
const needsVoice = () => S.clips.some(c => isAV(c) && VoiceEffects.active(c));
function voiceFailure() {
  if (exporting) cancelExport();
  pause();
  toast('Voice effect stopped. Retry playback or select Original.', 4500);
}
async function play(clip = null) {
  if (exporting && !exporting.running) return;
  if (projectEnd() <= 0) return toast('The timeline is empty');
  const request = ++playRequest;
  const ac = audioCtx();
  ac.resume();
  if (needsVoice() && !VoiceEffects.ready) {
    try { await VoiceEffects.prepare(ac); }
    catch (err) { toast(err.message, 4500); return; }
  }
  if (request !== playRequest || exporting) return;
  audition = clip?.id || null;
  if (clip) seek(clip.start);
  if (t >= projectEnd() - 0.01) t = 0;
  lastTs = 0;
  playing = true; $('#tp-play').innerHTML = '<i class="fa-solid fa-pause"></i>';
  updateVoicePreview();
}
function pause() {
  playRequest++; audition = null;
  playing = false; $('#tp-play').innerHTML = '<i class="fa-solid fa-play"></i>';
  for (const r of els.values()) {
    if (!r.el.paused) r.el.pause();
    VoiceEffects.bypass(r);
  }
  updateVoicePreview();
}
function togglePlay() { playing ? pause() : play(); }
function seek(time) {
  idleDraw = 0;
  if (playing) {
    for (const r of els.values()) VoiceEffects.bypass(r);
    audition = null; updateVoicePreview();
  }
  t = clamp(time, 0, Math.max(projectEnd(), 0)); if (!playing) syncMedia(); updateTimeUI();
}

function clipFade(c, local) {
  let f = 1;
  if (c.fadeIn > 0) f = Math.min(f, local / c.fadeIn);
  if (c.fadeOut > 0) f = Math.min(f, (c.dur - local) / c.fadeOut);
  return clamp(f, 0, 1);
}
function syncMedia() {
  for (const c of S.clips) {
    if (!isAV(c)) continue;
    const active = (!exporting?.only || exporting.only === c.id) && t >= c.start && t < c.start + c.dur;
    const near = !active && t < c.start && c.start - t < 1.2;
    if (!active && !near && !els.has(c.id)) continue;
    const r = getEl(c); if (!r) continue;
    const el = r.el; const k = getTrack(c.trackId);
    if (active) {
      const target = c.in + (t - c.start) * c.speed;
      if (el.playbackRate !== c.speed) el.playbackRate = c.speed;
      // Route the clip before starting its media element, even on the first frame.
      const audible = (!audition || audition === c.id) && !(k && (k.muted || (k.kind === 'visual' && k.hidden)));
      VoiceEffects.sync(r, c, playing && audible && !S.project.mute && c.volume !== 0, voiceFailure);
      r.gain.gain.value = audible && !S.project.mute ? (c.volume ?? 1) * clipFade(c, t - c.start) : 0;
      if (playing) {
        if (el.paused) { el.currentTime = target; el.play().catch(() => {}); }
        else if (Math.abs(el.currentTime - target) > 0.3) el.currentTime = target;
      } else {
        if (!el.paused) el.pause();
        if (!el.seeking && Math.abs(el.currentTime - target) > 0.03) el.currentTime = target;
      }
      if (r.hp) { const cl = !!c.clean; r.hp.frequency.value = cl ? 90 : 10; r.lp.frequency.value = cl ? 9000 : 22000; r.comp.threshold.value = cl || c.loud ? -26 : 0; r.comp.ratio.value = cl || c.loud ? 4 : 1; r.bass.gain.value = c.bass || 0; r.treble.gain.value = (c.treble || 0) + (cl ? 2 : 0); }
    } else {
      if (!el.paused) el.pause();
      VoiceEffects.bypass(r);
      r.gain.gain.value = 0;
      if (near && !el.seeking && Math.abs(el.currentTime - c.in) > 0.1) el.currentTime = c.in;
    }
  }
}

let lastTs = 0, idleDraw = 0;
// Keep dragging and typing responsive without repainting a paused Full HD frame at 60 fps.
for (const name of ['input', 'pointerdown', 'pointerup', 'keydown', 'wheel', 'seeked', 'loadeddata', 'resize']) {
  window.addEventListener(name, () => { idleDraw = 0; }, { capture: true, passive: true });
}
window.addEventListener('pointermove', e => { if (e.buttons) idleDraw = 0; }, { passive: true });
function tick(ts) {
  if (!playing && !exporting && ts < idleDraw) { requestAnimationFrame(tick); return; }
  idleDraw = ts + 240;
  const dt = lastTs ? Math.min(0.25, (ts - lastTs) / 1000) : 0; lastTs = ts;
  if (playing) {
    if (exporting?.running) t = exporting.start + (performance.now() - exporting.startedAt) / 1000;
    else t += dt;
    const preview = audition && getClip(audition);
    const end = exporting?.running ? exporting.end : preview ? preview.start + preview.dur : projectEnd();
    if (t >= end) {
      if (exporting && exporting.running) { t = Math.max(exporting.start, end - 0.001); finishExport(); }
      else if (preview) { pause(); t = preview.start; }
      else if (looping && end > 0) t = 0;
      else { t = end; pause(); }
    }
    followPlayhead();
  }
  syncMedia();
  if (!exporting?.audioOnly) draw();
  updateTimeUI();
  requestAnimationFrame(tick);
}

/* ======================= rendering ======================= */
function gradeFilter(id, f) {
  if (!f.exposure && !f.temp && !f.tint && !f.lift) return '';
  let svg = document.getElementById('grade-defs');
  if (!svg) { svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.id = 'grade-defs'; svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.style.position = 'absolute'; document.body.appendChild(svg); }
  const fid = 'cg-' + id; let fe = document.getElementById(fid);
  if (!fe) { fe = document.createElementNS('http://www.w3.org/2000/svg', 'filter'); fe.id = fid; fe.setAttribute('color-interpolation-filters', 'sRGB'); const m = document.createElementNS('http://www.w3.org/2000/svg', 'feColorMatrix'); m.setAttribute('type', 'matrix'); fe.appendChild(m); svg.appendChild(fe); }
  const ex = Math.pow(2, (f.exposure || 0) / 50), T = (f.temp || 0) / 100, G = (f.tint || 0) / 100, L = (f.lift || 0) / 400;
  const r = ex * (1 + 0.18 * T) * (1 + 0.06 * G), g = ex * (1 - 0.12 * G), b = ex * (1 - 0.18 * T) * (1 + 0.06 * G);
  const vals = `${r * (1 - L)} 0 0 0 ${L} 0 ${g * (1 - L)} 0 0 ${L} 0 0 ${b * (1 - L)} 0 ${L} 0 0 0 1 0`;
  const m = fe.firstChild; if (m.getAttribute('values') !== vals) m.setAttribute('values', vals);
  return `url(#${fid}) `;
}
function filterStr(f, extraBlur) {
  const b = (f.blur || 0) + (extraBlur || 0);
  if (f.brightness === 100 && f.contrast === 100 && f.saturate === 100 && !f.hue && !f.grayscale && !f.sepia && !f.invert && !b) return 'none';
  return `brightness(${f.brightness}%) contrast(${f.contrast}%) saturate(${f.saturate}%) hue-rotate(${f.hue}deg) grayscale(${f.grayscale}%) sepia(${f.sepia}%) invert(${f.invert}%) blur(${b}px)`;
}
function draw() {
  const { w: W, h: H, bg } = S.project;
  cx.save(); cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over'; cx.filter = 'none';
  cx.fillStyle = bg; cx.fillRect(0, 0, W, H); cx.restore();
  boxes = [];
  const vis = S.tracks.filter((k) => k.kind === 'visual');
  for (let i = vis.length - 1; i >= 0; i--) {
    const k = vis[i]; if (k.hidden) continue;
    const active = S.clips.filter((c) => c.trackId === k.id && t >= c.start && t < c.start + c.dur).sort((a, b) => a.start - b.start);
    for (const c of active) if (!exporting?.only || exporting.only === c.id) drawClip(c, t - c.start, W, H);
  }
  drawOverlay(W, H);
  $('#stage-empty').hidden = S.clips.length > 0;
  if (exportCv) exportCtx.drawImage(cv, 0, 0, exportCv.width, exportCv.height);
}
const keyCache = new Map();
function keyedSource(c, src, sx, sy, sW, sH) {
  // green-screen: copy the frame to a small canvas and make pixels near the key colour transparent
  const r = Math.min(1, 960 / Math.max(sW, sH));
  const w = Math.max(2, Math.round(sW * r)), h = Math.max(2, Math.round(sH * r));
  let cv2 = keyCache.get(c.id); if (!cv2) { cv2 = document.createElement('canvas'); keyCache.set(c.id, cv2); }
  if (cv2.width !== w || cv2.height !== h) { cv2.width = w; cv2.height = h; }
  const g = cv2.getContext('2d', { willReadFrequently: true }); g.clearRect(0, 0, w, h); g.drawImage(src, sx, sy, sW, sH, 0, 0, w, h);
  const im = g.getImageData(0, 0, w, h), d = im.data;
  const hx = (c.key.color || '#00ff00').replace('#', ''); const kr = parseInt(hx.slice(0, 2), 16), kg = parseInt(hx.slice(2, 4), 16), kb = parseInt(hx.slice(4, 6), 16);
  const sim = (c.key.sim / 100) * 442, sm = Math.max(1, (c.key.smooth / 100) * 442);
  const gDom = kg > kr && kg > kb, bDom = kb > kr && kb > kg;
  for (let i = 0; i < d.length; i += 4) {
    const dist = Math.hypot(d[i] - kr, d[i + 1] - kg, d[i + 2] - kb);
    if (dist < sim) d[i + 3] = 0;
    else if (dist < sim + sm) { d[i + 3] = Math.round(d[i + 3] * ((dist - sim) / sm)); if (gDom) d[i + 1] = Math.min(d[i + 1], (d[i] + d[i + 2]) / 2 + 10); else if (bDom) d[i + 2] = Math.min(d[i + 2], (d[i] + d[i + 1]) / 2 + 10); }
  }
  g.putImageData(im, 0, 0); return cv2;
}
function shapePath(kind, w, h, radius) {
  const P = new Path2D(), x = -w / 2, y = -h / 2;
  switch (kind) {
    case 'circle': case 'ring': P.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2); break;
    case 'round': if (P.roundRect) P.roundRect(x, y, w, h, Math.min(radius, w / 2, h / 2)); else P.rect(x, y, w, h); break;
    case 'triangle': P.moveTo(0, y); P.lineTo(w / 2, h / 2); P.lineTo(x, h / 2); P.closePath(); break;
    case 'star': for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.42 : 1; P[i ? 'lineTo' : 'moveTo']((w / 2) * r * Math.cos(a), (h / 2) * r * Math.sin(a)); } P.closePath(); break;
    case 'heart': P.moveTo(0, h / 2); P.bezierCurveTo(-w * 0.4, h * 0.2, x, -h * 0.05, x, -h * 0.22); P.bezierCurveTo(x, -h * 0.42, -w * 0.2, y, -w * 0.2, y); P.bezierCurveTo(-w * 0.1, y, 0, -h * 0.44, 0, -h * 0.34); P.bezierCurveTo(0, -h * 0.44, w * 0.1, y, w * 0.2, y); P.bezierCurveTo(w * 0.42, y, w / 2, -h * 0.42, w / 2, -h * 0.22); P.bezierCurveTo(w / 2, -h * 0.05, w * 0.4, h * 0.2, 0, h / 2); break;
    case 'arrow': P.moveTo(x, -h * 0.2); P.lineTo(w * 0.12, -h * 0.2); P.lineTo(w * 0.12, y); P.lineTo(w / 2, 0); P.lineTo(w * 0.12, h / 2); P.lineTo(w * 0.12, h * 0.2); P.lineTo(x, h * 0.2); P.closePath(); break;
    case 'line': case 'bar': P.rect(x, y, w, h); break;
    default: P.rect(x, y, w, h);
  }
  return P;
}
function drawAdjust(c, local, W, H) {
  let alpha = c.opacity;
  if (c.tIn.dur > 0 && local < c.tIn.dur) alpha *= clamp(local / c.tIn.dur, 0, 1);
  if (c.tOut.dur > 0 && c.dur - local < c.tOut.dur) alpha *= clamp((c.dur - local) / c.tOut.dur, 0, 1);
  if (alpha <= 0.002) return;
  let tmp = keyCache.get('adj'); if (!tmp) { tmp = document.createElement('canvas'); keyCache.set('adj', tmp); }
  if (tmp.width !== W || tmp.height !== H) { tmp.width = W; tmp.height = H; }
  const g = tmp.getContext('2d'); g.clearRect(0, 0, W, H); g.drawImage(cv, 0, 0);
  cx.save(); cx.globalAlpha = alpha; { const fs = filterStr(c.filters), gf = gradeFilter(c.id, c.filters); cx.filter = gf ? gf + (fs === 'none' ? '' : fs) : fs; } cx.drawImage(tmp, 0, 0); cx.filter = 'none';
  if (c.filters.vignette > 0) { const gr = cx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.28, W / 2, H / 2, Math.hypot(W, H) / 2); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${c.filters.vignette / 100})`); cx.fillStyle = gr; cx.fillRect(0, 0, W, H); }
  cx.restore();
}
function drawClip(c, local, W, H) {
  if (c.type === 'adjust') return drawAdjust(c, local, W, H);
  let src = null, sw = 0, sh = 0;
  if (c.type === 'video') {
    const r = getEl(c); if (!r || !r.el.videoWidth || r.el.readyState < 1) return;
    src = r.el; sw = src.videoWidth; sh = src.videoHeight;
  } else if (c.type === 'image') {
    const m = getMedia(c.mediaId); if (!m) return;
    const im = getImg(m); if (!im.complete || !im.naturalWidth) return;
    src = im; sw = im.naturalWidth; sh = im.naturalHeight;
  }
  const K = (k) => kfVal(c, k, local);
  let alpha = K('opacity'), tx = 0, ty = 0, sc = 1, spin = 0, wipe = 1, blur = 0, chars = 1, wordMode = false, circ = 1, wipeUp = 1, flash = 0, flipX = 1, leak = 0, vhs = false;
  const fx = (type, p, dir) => {
    const inn = dir === 'in';
    switch (type) {
      case 'fade': alpha *= p; break;
      case 'slide-left': tx += (inn ? 1 : -1) * W * (1 - p); break;
      case 'slide-right': tx += (inn ? -1 : 1) * W * (1 - p); break;
      case 'slide-up': ty += (inn ? 1 : -1) * H * (1 - p); break;
      case 'slide-down': ty += (inn ? -1 : 1) * H * (1 - p); break;
      case 'zoom': sc *= 0.4 + 0.6 * p; alpha *= p; break;
      case 'wipe': wipe = Math.min(wipe, p); break;
      case 'blur': blur += (1 - p) * 30; alpha *= p; break;
      case 'spin': spin += (inn ? -1 : 1) * 180 * (1 - p); sc *= Math.max(0.01, p); break;
      case 'typewriter': chars = Math.min(chars, p); break;
      case 'words': chars = Math.min(chars, p); wordMode = true; break;
      case 'pop': { const q2 = p - 1; sc *= Math.max(0.01, 1 + 2.70158 * q2 * q2 * q2 + 1.70158 * q2 * q2); alpha *= Math.min(1, p * 3); break; }
      case 'bounce': { const b = (x) => { const n = 7.5625, d1 = 2.75; if (x < 1 / d1) return n * x * x; if (x < 2 / d1) return n * (x -= 1.5 / d1) * x + 0.75; if (x < 2.5 / d1) return n * (x -= 2.25 / d1) * x + 0.9375; return n * (x -= 2.625 / d1) * x + 0.984375; }; ty -= (inn ? 1 : -1) * H * 0.5 * (1 - (inn ? b(p) : p)); alpha *= Math.min(1, p * 4); break; }
      case 'wipe-up': wipeUp = Math.min(wipeUp, p); break;
      case 'circle': circ = Math.min(circ, p); break;
      case 'flash': flash = Math.max(flash, 1 - p); break;
      case 'glitch': if (p < 1) { tx += (Math.random() - 0.5) * W * 0.04 * (1 - p); alpha *= Math.random() > 0.25 * (1 - p) ? 1 : 0.2; } break;
      case 'shake': if (p < 1) { tx += Math.sin(p * 60) * W * 0.02 * (1 - p); ty += Math.cos(p * 47) * H * 0.02 * (1 - p); } break;
      case 'flip3d': flipX *= Math.max(0.001, Math.abs(Math.cos((1 - p) * Math.PI / 2))); alpha *= p > 0.02 ? 1 : 0; break;
      case 'cube': flipX *= Math.max(0.001, p); tx += (inn ? 1 : -1) * W * 0.5 * (1 - p) * 0.6; alpha *= Math.min(1, p * 2); break;
      case 'zoom-blur': sc *= 1 + (1 - p) * 0.6; blur += (1 - p) * 18; alpha *= p; break;
      case 'light-leak': leak = Math.max(leak, 1 - p); alpha *= Math.min(1, p * 1.6); break;
    }
  };
  if (c.tIn.type !== 'none' && c.tIn.dur > 0 && local < c.tIn.dur) fx(c.tIn.type, ['typewriter', 'words', 'pop', 'bounce'].includes(c.tIn.type) ? clamp(local / c.tIn.dur, 0, 1) : ease(clamp(local / c.tIn.dur, 0, 1)), 'in');
  const rem = c.dur - local;
  if (c.tOut.type !== 'none' && c.tOut.dur > 0 && rem < c.tOut.dur) fx(c.tOut.type, ease(clamp(rem / c.tOut.dur, 0, 1)), 'out');
  const q = clamp(local / c.dur, 0, 1);
  switch (c.motion) {
    case 'zoom-in': sc *= 1 + 0.2 * q; break;
    case 'zoom-out': sc *= 1.2 - 0.2 * q; break;
    case 'pan-left': sc *= 1.15; tx += W * 0.06 * (1 - 2 * q); break;
    case 'pan-right': sc *= 1.15; tx -= W * 0.06 * (1 - 2 * q); break;
    case 'pan-up': sc *= 1.15; ty += H * 0.06 * (1 - 2 * q); break;
    case 'pan-down': sc *= 1.15; ty -= H * 0.06 * (1 - 2 * q); break;
    case 'pulse': sc *= 1 + 0.06 * Math.pow(Math.max(0, Math.sin(local * Math.PI * 2)), 8); break;
    case 'shake': tx += Math.sin(local * 37) * W * 0.006 + Math.sin(local * 23) * W * 0.004; ty += Math.cos(local * 31) * H * 0.006; break;
    case 'float': ty += Math.sin(local * 1.6) * H * 0.015; spin += Math.sin(local * 1.1) * 1.5; break;
    case 'spin-slow': spin += local * 20; break;
    case 'vhs': vhs = true; tx += (Math.random() < 0.08 ? (Math.random() - 0.5) * W * 0.01 : 0); break;
    case 'leaks': leak = Math.max(leak, 0.35 + 0.25 * Math.sin(local * 1.3)); break;
    case 'tilt3d': flipX *= 0.85 + 0.15 * Math.cos(local * 1.2); spin += Math.sin(local * 1.2) * 2; break;
  }
  if (alpha <= 0.002) return;

  cx.save();
  cx.globalAlpha = clamp(alpha, 0, 1);
  cx.globalCompositeOperation = c.blend || 'source-over';
  { const fs = filterStr(c.filters, blur), gf = gradeFilter(c.id, c.filters); cx.filter = gf ? gf + (fs === 'none' ? '' : fs) : fs; }
  const px = K('x') * W + tx, py = K('y') * H + ty, rot = K('rot') || 0;
  cx.translate(px, py);
  cx.rotate((rot + spin) * Math.PI / 180);
  const s = K('scale') * sc;
  cx.scale(s * flipX * (c.flipH ? -1 : 1), s * (c.flipV ? -1 : 1));
  let bw = W, bh = H;
  const revealClip = (w2, h2) => {
    if (wipe < 1 || wipeUp < 1 || circ < 1) { cx.beginPath(); if (circ < 1) cx.ellipse(0, 0, (Math.hypot(w2, h2) / 2) * circ, (Math.hypot(w2, h2) / 2) * circ, 0, 0, Math.PI * 2); else cx.rect(-w2 / 2, h2 / 2 - h2 * wipeUp, w2 * wipe, h2 * wipeUp); cx.clip(); }
  };
  if (c.type === 'text') {
    if (wipeUp < 1 || circ < 1) revealClip(W * 2, H * 2);
    [bw, bh] = drawText(c, chars, wipe, wordMode);
  } else if (c.type === 'shape') {
    bw = c.sw; bh = c.shape === 'line' ? Math.max(4, c.strokeW || 12) : c.sh;
    revealClip(bw, bh);
    const P = shapePath(c.shape, bw, bh, c.radius || 0);
    if (c.dshadow) { cx.shadowColor = 'rgba(0,0,0,.45)'; cx.shadowBlur = 30; cx.shadowOffsetY = 12; }
    if (c.shape === 'ring') { cx.lineWidth = Math.max(4, c.strokeW || bw * 0.08); cx.strokeStyle = c.color; cx.stroke(P); }
    else if (c.shape === 'bar') {
      cx.fillStyle = c.color2 || 'rgba(255,255,255,.2)'; cx.fill(P);
      const prog = clamp(local / c.dur, 0, 1); cx.save(); cx.clip(P); cx.fillStyle = c.color; cx.fillRect(-bw / 2, -bh / 2, bw * prog, bh); cx.restore();
    } else {
      if (c.color2) { const gr = cx.createLinearGradient(-bw / 2, 0, bw / 2, 0); gr.addColorStop(0, c.color); gr.addColorStop(1, c.color2); cx.fillStyle = gr; } else cx.fillStyle = c.color;
      cx.fill(P);
    }
    cx.shadowColor = 'transparent';
    if (c.strokeW > 0 && c.shape !== 'ring' && c.shape !== 'line') { cx.lineWidth = c.strokeW; cx.strokeStyle = c.strokeColor; cx.lineJoin = 'round'; cx.stroke(P); }
  } else if (c.type === 'color') {
    if (wipe < 1) { cx.beginPath(); cx.rect(-bw / 2, -bh / 2, bw * wipe, bh); cx.clip(); }
    cx.fillStyle = c.color; cx.fillRect(-bw / 2, -bh / 2, bw, bh);
  } else {
    const cr = c.crop;
    const sx = sw * cr.l / 100, sy = sh * cr.t / 100;
    const sW = sw * (1 - (cr.l + cr.r) / 100), sH = sh * (1 - (cr.t + cr.b) / 100);
    if (sW < 2 || sH < 2) { cx.restore(); return; }
    if (c.fit === 'blurfill') {
      // blurred, zoomed copy fills the frame behind the full picture (for vertical reels from landscape video)
      const rc = Math.max(W / sW, H / sH); const f0 = cx.filter; cx.filter = (f0 === 'none' ? '' : f0 + ' ') + 'blur(40px) brightness(70%)';
      cx.drawImage(src, sx, sy, sW, sH, (-sW * rc * 1.1) / 2, (-sH * rc * 1.1) / 2, sW * rc * 1.1, sH * rc * 1.1); cx.filter = f0;
    }
    if (c.fit === 'stretch') { bw = W; bh = H; }
    else { const r = c.fit === 'cover' ? Math.max(W / sW, H / sH) : Math.min(W / sW, H / sH); bw = sW * r; bh = sH * r; }
    let img = src, isx = sx, isy = sy, isW = sW, isH = sH;
    if (c.key && c.key.on) { img = keyedSource(c, src, sx, sy, sW, sH); isx = 0; isy = 0; isW = img.width; isH = img.height; }
    revealClip(bw, bh);
    const masked = c.mask && c.mask !== 'none';
    const mpath = masked ? shapePath(c.mask === 'round' ? 'round' : c.mask, bw, bh, (Math.min(bw, bh) / 2) * ((c.radius || 0) / 100)) : null;
    if (c.dshadow) { cx.save(); cx.shadowColor = 'rgba(0,0,0,.55)'; cx.shadowBlur = Math.min(bw, bh) * 0.06; cx.shadowOffsetY = Math.min(bw, bh) * 0.03; cx.fillStyle = '#000'; if (mpath) cx.fill(mpath); else cx.fillRect(-bw / 2, -bh / 2, bw, bh); cx.restore(); }
    if (mpath) { cx.save(); cx.clip(mpath); }
    cx.drawImage(img, isx, isy, isW, isH, -bw / 2, -bh / 2, bw, bh);
    if (mpath) cx.restore();
    if (c.borderW > 0) { cx.save(); cx.filter = 'none'; cx.lineWidth = c.borderW / Math.max(0.05, s); cx.strokeStyle = c.borderColor; if (mpath) cx.stroke(mpath); else cx.strokeRect(-bw / 2, -bh / 2, bw, bh); cx.restore(); }
  }
  if (c.filters.vignette > 0 && c.type !== 'text') {
    cx.filter = 'none'; cx.globalCompositeOperation = 'source-over';
    const g = cx.createRadialGradient(0, 0, Math.min(bw, bh) * 0.28, 0, 0, Math.hypot(bw, bh) / 2);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${c.filters.vignette / 100})`);
    cx.fillStyle = g; cx.fillRect(-bw / 2, -bh / 2, bw, bh);
  }
  cx.restore();
  if (flash > 0) { cx.save(); cx.globalAlpha = flash; cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, W, H); cx.restore(); }
  if (leak > 0) { cx.save(); cx.globalCompositeOperation = 'screen'; cx.globalAlpha = clamp(leak, 0, 1); const lx = W * (0.2 + 0.6 * ((Math.sin(local * 0.7) + 1) / 2)); const gr = cx.createRadialGradient(lx, H * 0.2, 0, lx, H * 0.2, Math.max(W, H) * 0.7); gr.addColorStop(0, 'rgba(255,170,60,0.95)'); gr.addColorStop(0.4, 'rgba(255,80,40,0.45)'); gr.addColorStop(1, 'rgba(255,0,80,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, W, H); cx.restore(); }
  if (vhs) { cx.save(); cx.globalAlpha = 0.12; cx.fillStyle = '#000'; for (let yy = (local * 40) % 6; yy < H; yy += 6) cx.fillRect(0, yy, W, 2); cx.globalAlpha = 0.18; cx.globalCompositeOperation = 'screen'; cx.fillStyle = '#ff004c'; cx.fillRect(0, H * ((local * 0.23) % 1), W, H * 0.015); cx.restore(); }
  boxes.push({ id: c.id, x: px, y: py, w: Math.abs(bw * s), h: Math.abs(bh * s), rot: rot + spin });
}
function drawText(c, chars, wipe, wordMode) {
  cx.font = `${c.italic ? 'italic ' : ''}${c.bold ? '700' : '400'} ${c.size}px "${c.font}", sans-serif`;
  cx.textBaseline = 'middle';
  if ('letterSpacing' in cx) cx.letterSpacing = (c.spacing || 0) + 'px';
  const full = String(c.text || '');
  const lines = full.split('\n');
  let cut = full;
  if (chars < 1) { if (wordMode) { const words = full.split(/(\s+)/); const n = Math.ceil((words.length / 2) * chars); let i = 0, w = 0; cut = ''; while (i < words.length && w < n) { cut += words[i]; if (!/^\s+$/.test(words[i])) w++; i++; } } else cut = full.slice(0, Math.round(full.length * chars)); }
  const shown = cut.split('\n');
  const lh = c.size * 1.22;
  const pad = c.size * 0.32;
  const bw = Math.max(10, ...lines.map((l) => cx.measureText(l).width)) + pad * 2;
  const bh = lines.length * lh + pad * 0.9;
  if (wipe < 1) { cx.beginPath(); cx.rect(-bw / 2, -bh / 2, bw * wipe, bh); cx.clip(); }
  if (c.bgOpacity > 0) {
    cx.save(); cx.globalAlpha *= c.bgOpacity / 100; cx.fillStyle = c.bgColor;
    cx.beginPath();
    if (cx.roundRect) cx.roundRect(-bw / 2, -bh / 2, bw, bh, c.size * 0.18); else cx.rect(-bw / 2, -bh / 2, bw, bh);
    cx.fill(); cx.restore();
  }
  cx.textAlign = c.align;
  const ax = c.align === 'left' ? -bw / 2 + pad : c.align === 'right' ? bw / 2 - pad : 0;
  if (c.shadow) { cx.shadowColor = 'rgba(0,0,0,.6)'; cx.shadowBlur = c.size * 0.2; cx.shadowOffsetY = c.size * 0.05; }
  if (c.depth > 0) {
    // extruded 3D text: stack copies behind the face, then the face on top
    const dx = Math.cos(((c.depthAng ?? 45) * Math.PI) / 180), dy = Math.sin(((c.depthAng ?? 45) * Math.PI) / 180);
    const sc0 = cx.shadowColor; cx.shadowColor = 'transparent';
    for (let d2 = Math.round(c.depth); d2 >= 1; d2--) shown.forEach((line, i) => { const y = -bh / 2 + pad * 0.45 + lh * (i + 0.5); cx.fillStyle = c.depthColor || '#7c2d12'; cx.fillText(line, ax + dx * d2, y + dy * d2); });
    cx.shadowColor = sc0;
  }
  shown.forEach((line, i) => {
    const y = -bh / 2 + pad * 0.45 + lh * (i + 0.5);
    if (c.strokeW > 0) { cx.lineJoin = 'round'; cx.lineWidth = c.strokeW * 2; cx.strokeStyle = c.strokeColor; cx.strokeText(line, ax, y); }
    if (c.grad && c.color2) { const gr = cx.createLinearGradient(0, y - c.size / 2, 0, y + c.size / 2); gr.addColorStop(0, c.color); gr.addColorStop(1, c.color2); cx.fillStyle = gr; } else cx.fillStyle = c.color;
    cx.fillText(line, ax, y);
  });
  cx.shadowColor = 'transparent';
  if ('letterSpacing' in cx) cx.letterSpacing = '0px';
  return [bw, bh];
}
function drawOverlay(W, H) {
  ox.clearRect(0, 0, W, H);
  if (socialSafe && H > W) {
    const x = W * .08, y = H * .14, w = W * .76, h = H * .63;
    ox.save();
    ox.fillStyle = '#14202180';
    ox.fillRect(0, 0, W, y);
    ox.fillRect(0, y + h, W, H - y - h);
    ox.fillRect(0, y, x, h);
    ox.fillRect(x + w, y, W - x - w, h);
    ox.strokeStyle = '#8ee6cc';
    ox.lineWidth = Math.max(2, W / 500);
    ox.setLineDash([12, 10]);
    ox.strokeRect(x, y, w, h);
    ox.restore();
  }
  if (guides) {
    ox.save(); ox.strokeStyle = 'rgba(103,232,249,.5)'; ox.lineWidth = Math.max(2, W / 800); ox.setLineDash([12, 10]);
    ox.strokeRect(W * 0.05, H * 0.05, W * 0.9, H * 0.9);
    ox.strokeStyle = 'rgba(251,191,36,.35)'; ox.strokeRect(W * 0.1, H * 0.1, W * 0.8, H * 0.8);
    ox.beginPath(); ox.moveTo(W / 2, 0); ox.lineTo(W / 2, H); ox.moveTo(0, H / 2); ox.lineTo(W, H / 2); ox.stroke();
    ox.restore();
  }
  if (exporting) return;
  const b = boxes.find((x) => x.id === sel); if (!b) return;
  ox.save(); ox.translate(b.x, b.y); ox.rotate(b.rot * Math.PI / 180);
  ox.strokeStyle = '#fbbf24'; ox.lineWidth = Math.max(3, W / 500); ox.setLineDash([16, 10]);
  ox.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
  ox.setLineDash([]); ox.fillStyle = '#fbbf24';
  const hs = Math.max(10, W / 120);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => ox.fillRect(sx * b.w / 2 - hs / 2, sy * b.h / 2 - hs / 2, hs, hs));
  ox.restore();
}

/* ======================= time UI ======================= */
function fmt(s) {
  s = Math.max(0, s); const fps = S.project.fps;
  const h = Math.floor(s / 3600), mnt = Math.floor((s % 3600) / 60), sec = Math.floor(s % 60), fr = Math.floor((s % 1) * fps + 1e-6);
  const p = (n) => String(n).padStart(2, '0');
  return (h ? p(h) + ':' : '') + `${p(mnt)}:${p(sec)}:${p(fr)}`;
}
let lastEnd = -1;
function updateTimeUI() {
  $('#tc-now').textContent = fmt(t);
  const end = projectEnd();
  if (end !== lastEnd) { $('#tc-end').textContent = fmt(end); lastEnd = end; }
  $('#playhead').style.left = t * zoom + 'px';
  if (exporting && exporting.running) {
    const p = clamp((t - exporting.start) / (exporting.end - exporting.start), 0, 1);
    $('#ex-bar').style.width = (p * 100).toFixed(1) + '%';
    $('#ex-pct').textContent = Math.floor(p * 100) + '%';
    $('#ex-left').textContent = `${Math.max(0, Math.ceil(exporting.end - t))}s left`;
  }
}
function followPlayhead() {
  const sc = $('#tl-scroll'); const x = t * zoom;
  if (x > sc.scrollLeft + sc.clientWidth - 60 || x < sc.scrollLeft) sc.scrollLeft = Math.max(0, x - 80);
}

/* ======================= timeline UI ======================= */
const ROW_H = { visual: 56, audio: 46 };
function renderTimeline() {
  idleDraw = 0;
  const sc = $('#tl-scroll');
  const end = Math.max(projectEnd() + 20, (sc.clientWidth || 800) / zoom);
  $('#tl-inner').style.width = Math.ceil(end * zoom) + 'px';
  const rows = $('#rows'), heads = $('#heads');
  rows.textContent = ''; heads.textContent = '';
  for (const k of S.tracks) {
    const h = ROW_H[k.kind];
    const head = mk('div', 'head'); head.style.height = h + 'px';
    const nm = mk('div', 'nm'); nm.append(icon(k.kind === 'visual' ? 'fa-solid fa-film' : 'fa-solid fa-music'), document.createTextNode(k.name));
    head.append(nm);
    const btn = (ic, title, on, fn) => { const b = mk('button', on ? 'on' : ''); b.title = title; b.append(icon(ic)); b.onclick = fn; head.append(b); };
    if (k.kind === 'visual') btn(k.hidden ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye', k.hidden ? 'Show track' : 'Hide track', k.hidden, () => commit(() => (k.hidden = !k.hidden)));
    btn(k.muted ? 'fa-solid fa-volume-xmark' : 'fa-solid fa-volume-high', k.muted ? 'Unmute track' : 'Mute track', k.muted, () => commit(() => (k.muted = !k.muted)));
    btn(k.locked ? 'fa-solid fa-lock' : 'fa-solid fa-lock-open', k.locked ? 'Unlock track' : 'Lock track', k.locked, () => commit(() => (k.locked = !k.locked)));
    if (S.tracks.filter((x) => x.kind === k.kind).length > 1 && !S.clips.some((c) => c.trackId === k.id)) btn('fa-solid fa-xmark', 'Remove empty track', false, () => commit(() => (S.tracks = S.tracks.filter((x) => x.id !== k.id))));
    heads.append(head);

    const row = mk('div', `track-row ${k.kind}${k.hidden ? ' hidden-t' : ''}`); row.style.height = h + 'px'; row.dataset.track = k.id;
    for (const c of S.clips.filter((x) => x.trackId === k.id)) row.append(clipEl(c, k));
    rows.append(row);
  }
  drawRuler();
  updateTimeUI();
}
function clipEl(c, k) {
  const m = getMedia(c.mediaId);
  const d = mk('div', `clip ${c.type}${c.id === sel ? ' sel' : ''}${k.locked ? ' locked' : ''}${c.mediaId && !m ? ' missing' : ''}`);
  d.dataset.id = c.id;
  d.style.left = c.start * zoom + 'px'; d.style.width = Math.max(6, c.dur * zoom) + 'px';
  if (c.type === 'color') d.style.backgroundColor = c.color;
  if (m && (c.type === 'video' || c.type === 'image') && m.thumb) d.style.backgroundImage = `url(${m.thumb})`;
  if (m && c.type === 'audio' && m.wave) {
    d.style.backgroundImage = `url(${m.wave})`;
    d.style.backgroundSize = `${(m.duration / c.speed) * zoom}px 100%`;
    d.style.backgroundPosition = `${-(c.in / c.speed) * zoom}px 0`;
  }
  if (c.type === 'shape') d.style.backgroundColor = c.color;
  if (c.type === 'adjust') d.style.background = 'repeating-linear-gradient(135deg,#4c1d95 0 10px,#5b21b6 10px 20px)';
  const ic = { video: 'fa-solid fa-film', image: 'fa-regular fa-image', audio: 'fa-solid fa-music', text: 'fa-solid fa-font', color: 'fa-solid fa-square', shape: 'fa-solid fa-shapes', adjust: 'fa-solid fa-sliders' }[c.type];
  const name = c.type === 'text' ? (c.text || '').replace(/\n/g, ' ') : c.type === 'color' ? 'Colour' : c.type === 'shape' ? 'Shape · ' + c.shape : c.type === 'adjust' ? 'Adjustment layer' : m ? m.name : 'Missing media';
  if (hasKf(c)) kfTimes(c).forEach((kt) => { const k2 = mk('i', 'kf-dot'); k2.style.left = kt * zoom - 5 + 'px'; d.append(k2); });
  const lbl = mk('div', 'lbl'); lbl.append(icon(ic), document.createTextNode(name));
  if (VoiceEffects.active(c)) lbl.prepend(mk('span', 'badge', VoiceEffects.presetFor(c).name));
  if (c.speed !== 1) lbl.append(mk('span', 'badge', c.speed + 'x'));
  if (c.type === 'video' && (c.volume === 0 || c.detached)) { const b = mk('span', 'badge'); b.append(icon('fa-solid fa-volume-xmark')); lbl.append(b); }
  d.append(lbl);
  if (c.tIn.type !== 'none' || c.fadeIn > 0) d.append(mk('div', 'tri in'));
  if (c.tOut.type !== 'none' || c.fadeOut > 0) d.append(mk('div', 'tri out'));
  d.append(mk('div', 'h-l'), mk('div', 'h-r'));
  return d;
}
function drawRuler() {
  const sc = $('#tl-scroll'); const rc = $('#ruler'); const w = sc.clientWidth || 800;
  const dpr = window.devicePixelRatio || 1;
  if (rc.width !== Math.round(w * dpr)) { rc.width = Math.round(w * dpr); rc.height = Math.round(26 * dpr); rc.style.width = w + 'px'; rc.style.height = '26px'; }
  const g = rc.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, 26);
  const steps = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
  const step = steps.find((s) => s * zoom >= 70) || 600;
  const minor = step / 5;
  const start = sc.scrollLeft / zoom, endT = start + w / zoom;
  g.fillStyle = '#8b95a8'; g.strokeStyle = 'rgba(255,255,255,.18)'; g.font = '10px Plus Jakarta Sans, sans-serif';
  g.beginPath();
  for (let s = Math.floor(start / minor) * minor; s <= endT; s += minor) {
    const x = Math.round((s - start) * zoom) + 0.5; const major = Math.abs(s / step - Math.round(s / step)) < 1e-6;
    g.moveTo(x, major ? 10 : 18); g.lineTo(x, 26);
    if (major) {
      const lab = s >= 60 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : (step < 1 ? s.toFixed(1) : Math.round(s)) + 's';
      g.fillText(lab, x + 3, 10);
    }
  }
  g.stroke();
  g.fillStyle = '#fbbf24';
  for (const mk2 of S.markers) {
    const x = (mk2 - start) * zoom; if (x < -6 || x > w + 6) continue;
    g.beginPath(); g.moveTo(x - 5, 14); g.lineTo(x + 5, 14); g.lineTo(x, 22); g.closePath(); g.fill();
  }
}
function setZoom(z, anchorTime) {
  const sc = $('#tl-scroll');
  const at = anchorTime ?? t; const screenX = at * zoom - sc.scrollLeft;
  zoom = clamp(Math.round(z), 8, 400); $('#tb-zoom').value = zoom;
  renderTimeline();
  sc.scrollLeft = Math.max(0, at * zoom - screenX);
  drawRuler();
}
function fitZoom() { const end = projectEnd(); if (!end) return; const w = $('#tl-scroll').clientWidth - 40; setZoom(w / end, 0); $('#tl-scroll').scrollLeft = 0; drawRuler(); }

function timeAt(clientX) { return Math.max(0, (clientX - $('#tl-inner').getBoundingClientRect().left) / zoom); }
function snapPoint(time, exceptId) {
  if (!snapOn) return null;
  const th = 9 / zoom; let best = null, bd = th;
  const cands = [0, t, ...S.markers];
  for (const c of S.clips) if (c.id !== exceptId) cands.push(c.start, c.start + c.dur);
  for (const p of cands) { const d = Math.abs(p - time); if (d < bd) { bd = d; best = p; } }
  return best;
}

function bindTimeline() {
  const rows = $('#rows');
  rows.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const cEl = e.target.closest('.clip');
    if (!cEl) { setSel(null); startScrub(e); return; }
    const c = getClip(cEl.dataset.id); if (!c) return;
    setSel(c.id);
    const k = getTrack(c.trackId); if (k.locked) return;
    const mode = e.target.classList.contains('h-l') ? 'l' : e.target.classList.contains('h-r') ? 'r' : 'm';
    const o = { start: c.start, dur: c.dur, in: c.in };
    const x0 = e.clientX; let moved = false;
    const maxSrc = isAV(c) ? mediaDur(c) : Infinity;
    const mv = (ev) => {
      if (!moved && Math.abs(ev.clientX - x0) < 3 && mode !== 'm') return;
      if (!moved && Math.abs(ev.clientX - x0) < 3 && Math.abs(ev.clientY - e.clientY) < 6) return;
      if (!moved) { pushHistory(); moved = true; }
      const d = (ev.clientX - x0) / zoom;
      if (mode === 'm') {
        let ns = Math.max(0, o.start + d);
        const sS = snapPoint(ns, c.id), sE = snapPoint(ns + o.dur, c.id);
        if (sS != null && (sE == null || Math.abs(sS - ns) <= Math.abs(sE - (ns + o.dur)))) ns = sS;
        else if (sE != null) ns = Math.max(0, sE - o.dur);
        c.start = ns;
        const under = document.elementFromPoint(ev.clientX, ev.clientY);
        const row = under && under.closest('.track-row');
        if (row) { const nk = getTrack(row.dataset.track); if (nk && nk.kind === trackKind(c) && !nk.locked) c.trackId = nk.id; }
      } else if (mode === 'l') {
        let ns = o.start + d;
        const sp = snapPoint(ns, c.id); if (sp != null) ns = sp;
        let dd = ns - o.start;
        dd = Math.min(dd, o.dur - 0.1); dd = Math.max(dd, -o.start);
        if (isAV(c)) dd = Math.max(dd, -o.in / c.speed);
        c.start = o.start + dd; c.dur = o.dur - dd; if (isAV(c)) c.in = o.in + dd * c.speed;
      } else {
        let ne = o.start + o.dur + d;
        const sp = snapPoint(ne, c.id); if (sp != null) ne = sp;
        let nd = Math.max(0.1, ne - o.start);
        if (isAV(c)) nd = Math.min(nd, (maxSrc - c.in) / c.speed);
        c.dur = nd;
      }
      renderTimeline(); if (!playing) syncMedia();
    };
    const up = () => {
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      if (moved) { renderAll(); scheduleSave(); }
    };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  });
  $('#ruler').addEventListener('pointerdown', (e) => {
    const time = timeAt(e.clientX);
    const mHit = S.markers.find((m) => Math.abs(m - time) * zoom < 6);
    if (mHit != null && e.shiftKey) { commit(() => (S.markers = S.markers.filter((x) => x !== mHit))); return; }
    startScrub(e);
  });
  $('#tl-scroll').addEventListener('scroll', () => { $('#heads').scrollTop = $('#tl-scroll').scrollTop; drawRuler(); });
  $('#tl-scroll').addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.metaKey) { e.preventDefault(); setZoom(zoom * (e.deltaY < 0 ? 1.15 : 0.87), timeAt(e.clientX)); }
  }, { passive: false });

  // drag media from the library onto tracks
  rows.addEventListener('dragover', (e) => {
    const types = Array.from(e.dataTransfer.types);
    if (!types.includes('text/x-media') && !types.includes('Files')) return;
    e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = 'copy';
    $$('.track-row.drop').forEach((r) => r.classList.remove('drop'));
    const row = e.target.closest('.track-row'); if (row) row.classList.add('drop');
  });
  rows.addEventListener('dragleave', () => $$('.track-row.drop').forEach((r) => r.classList.remove('drop')));
  rows.addEventListener('drop', (e) => {
    e.preventDefault(); e.stopPropagation();
    $$('.track-row.drop').forEach((r) => r.classList.remove('drop'));
    const row = e.target.closest('.track-row'); const time = timeAt(e.clientX);
    const id = e.dataTransfer.getData('text/x-media');
    if (id) { const m = getMedia(id); if (m) commit(() => placeMedia(m, row && row.dataset.track, time)); return; }
    if (e.dataTransfer.files.length) importFiles(e.dataTransfer.files, row && row.dataset.track, time);
  });
}
function startScrub(e) {
  const go = (ev) => seek(timeAt(ev.clientX));
  go(e);
  const up = () => { window.removeEventListener('pointermove', go); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
  window.addEventListener('pointermove', go); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
}
function setSel(id) {
  if (audition && id !== audition) pause();
  if (sel === id) return;
  sel = id; renderTimeline(); renderInspector();
}

/* ======================= preview interaction ======================= */
function bindPreview() {
  const toCanvas = (e) => { const r = ov.getBoundingClientRect(); return [(e.clientX - r.left) * ov.width / r.width, (e.clientY - r.top) * ov.height / r.height]; };
  ov.addEventListener('pointerdown', (e) => {
    const [px, py] = toCanvas(e);
    const hit = boxes.slice().reverse().find((b) => Math.abs(px - b.x) <= b.w / 2 && Math.abs(py - b.y) <= b.h / 2);
    if (!hit) { setSel(null); return; }
    setSel(hit.id);
    const c = getClip(hit.id); if (!c || getTrack(c.trackId)?.locked) return;
    const o = { x: tGet(c, 'x'), y: tGet(c, 'y') }; let moved = false;
    ov.setPointerCapture(e.pointerId); ov.style.cursor = 'grabbing';
    const mv = (ev) => {
      const [qx, qy] = toCanvas(ev);
      if (!moved) { pushHistory(); moved = true; }
      let nx = o.x + (qx - px) / ov.width, ny = o.y + (qy - py) / ov.height;
      if (snapOn) { if (Math.abs(nx - 0.5) < 0.012) nx = 0.5; if (Math.abs(ny - 0.5) < 0.012) ny = 0.5; }
      tSet(c, 'x', +nx.toFixed(4)); tSet(c, 'y', +ny.toFixed(4));
    };
    const up = () => { ov.removeEventListener('pointermove', mv); ov.removeEventListener('pointerup', up); ov.removeEventListener('pointercancel', up); ov.style.cursor = ''; if (moved) { renderInspector(); scheduleSave(); } };
    ov.addEventListener('pointermove', mv); ov.addEventListener('pointerup', up); ov.addEventListener('pointercancel', up);
  });
  let wheelTimer;
  ov.addEventListener('wheel', (e) => {
    const c = selClip(); if (!c || c.type === 'audio' || getTrack(c.trackId)?.locked) return;
    e.preventDefault();
    if (!wheelTimer) pushHistory();
    clearTimeout(wheelTimer); wheelTimer = setTimeout(() => { wheelTimer = null; renderInspector(); scheduleSave(); }, 400);
    tSet(c, 'scale', clamp(+(tGet(c, 'scale') * (e.deltaY < 0 ? 1.04 : 0.96)).toFixed(3), 0.05, 8));
  }, { passive: false });
  ov.addEventListener('pointermove', (e) => {
    if (e.buttons) return;
    const [px, py] = toCanvas(e);
    ov.style.cursor = boxes.some((b) => Math.abs(px - b.x) <= b.w / 2 && Math.abs(py - b.y) <= b.h / 2) ? 'move' : 'default';
  });
}

/* ======================= inspector ======================= */
function updateVoicePreview() {
  const button = $('#voice-preview');
  if (!button) return;
  const active = playing && audition === sel;
  button.textContent = active ? 'Stop preview' : 'Preview clip';
  button.setAttribute('aria-pressed', String(active));
}

function renderVoicePanel(section, c) {
  const panel = mk('div', 'voice-panel');
  const select = mk('select', 'inp');
  select.id = 'voice-preset';
  select.setAttribute('aria-label', 'Voice effect');
  select.append(new Option('Original voice', ''));
  // A retired preset may still be in use on an older timeline.
  if (VoiceEffects.isLegacy(c.voicePreset)) {
    const saved = new Option(VoiceEffects.presetFor(c).name + ' (saved)', c.voicePreset);
    saved.disabled = true;
    select.append(saved);
  }
  for (const [name, group] of Object.entries(VoiceEffects.groups)) {
    const options = mk('optgroup'); options.label = name;
    for (const [id, preset] of Object.entries(group)) options.append(new Option(preset.name, id));
    select.append(options);
  }
  const picks = mk('div', 'voice-picks');
  const pack = mk('details', 'voice-pack');
  const packPicks = mk('div', 'voice-picks');
  const packIds = Object.keys(VoiceEffects.groups['Demon pack']);
  pack.append(mk('summary', '', 'Demon pack · 6 voices'), packPicks);
  const mix = ctlRange('Effect', () => c.voiceMix ?? 100, value => { c.voiceMix = value; }, 0, 100, 1, '%');
  $$('input', mix).forEach(input => input.setAttribute('aria-label', 'Voice effect strength (%)'));
  const clarity = ctlRange('Clarity', () => c.voiceClarity ?? 80, value => { c.voiceClarity = value; }, 0, 100, 1, '%');
  $$('input', clarity).forEach(input => input.setAttribute('aria-label', 'Voice clarity (%)'));
  const tip = mk('div', 'voice-hint small');
  const otherCuts = () => S.clips.filter(x => isAV(x) && x.id !== c.id &&
    x.mediaId === c.mediaId && x.voicePreset !== c.voicePreset && x.volume !== 0);
  const applyCuts = mk('button', 'btn');
  applyCuts.onclick = () => {
    const preset = VoiceEffects.presetFor(c);
    if (!preset?.replace) return;
    const cuts = otherCuts();
    if (cuts.some(x => getTrack(x.trackId)?.locked)) return toast('Unlock the other cuts of this file first.');
    pause();
    commit(() => {
      for (const x of cuts) {
        x.voicePreset = c.voicePreset;
        x.voiceClarity = c.voiceClarity ?? 80;
        x.voiceMix = 100;
      }
    });
    toast(`${preset.name} applied to the other cuts of this file.`);
  };
  const actions = mk('div', 'voice-buttons');
  const preview = mk('button', 'btn');
  preview.id = 'voice-preview';
  preview.onclick = () => {
    if (playing && audition === c.id) { pause(); seek(c.start); return; }
    const track = getTrack(c.trackId);
    if (S.project.mute || track?.muted || track?.hidden || c.volume === 0) return toast('Unmute the clip, track and project to preview.');
    pause(); play(c);
  };
  const reset = mk('button', 'btn', 'Original');
  reset.title = 'Remove the voice effect from this clip';
  const paint = () => {
    const preset = VoiceEffects.presetFor(c);
    select.value = preset ? c.voicePreset : '';
    const replace = !!preset?.replace;
    reset.disabled = !select.value;
    mix.hidden = !select.value || replace;
    tip.textContent = replace
      ? `${preset.name} only · No original voice mixed in. Raise clarity for sharper words.`
      : '';
    const count = replace ? otherCuts().length : 0;
    applyCuts.hidden = !count;
    applyCuts.textContent = count ? `Apply ${preset.name} to ${count} other ${count === 1 ? 'cut' : 'cuts'} of this file` : '';
    clarity.hidden = tip.hidden = !replace;
    $$('input', clarity).forEach(input => { input.value = c.voiceClarity ?? 80; });
    $$('input', mix).forEach(input => { input.value = c.voiceMix ?? 100; });
    if (packIds.includes(select.value)) pack.open = true;
    for (const group of [picks, packPicks]) {
      $$('button', group).forEach(button => button.setAttribute('aria-pressed', String(button.value === select.value)));
    }
  };
  const choose = id => {
    if (id === (c.voicePreset || '')) return;
    beginEdit();
    c.voicePreset = id;
    if (playing && VoiceEffects.presetFor(c)?.replace) syncMedia();
    if (!id || c.voiceMix === 0) c.voiceMix = 100;
    if (!id) delete c.voiceClarity;
    select.querySelector('option:disabled')?.remove();
    paint(); endEdit();
    if (id) VoiceEffects.prepare(audioCtx()).catch(err => {
      if (getClip(c.id)?.voicePreset !== id) return;
      pause(); toast(err.message, 4500);
    });
  };
  select.onchange = () => choose(select.value);
  reset.onclick = () => choose('');
  for (const id of ['demon', 'devil', 'reaper', ...packIds]) {
    const button = mk('button', '', VoiceEffects.presetFor({ voicePreset: id }).name);
    button.value = id;
    button.onclick = () => choose(id);
    (packIds.includes(id) ? packPicks : picks).append(button);
  }
  actions.append(preview, reset);
  panel.append(select, picks, pack, mix, clarity, tip, actions, applyCuts, mk('div', 'small muted',
    'Other files keep their own settings. Music in this clip may change too.'));
  section.append(panel);
  paint();
  updateVoicePreview();
}

function renderInspector() {
  const box = $('#inspector'); box.textContent = '';
  const c = selClip();
  if (audition && audition !== c?.id) pause();
  if (!c) return renderProjectPanel(box);
  const m = getMedia(c.mediaId);
  const head = mk('div', 'i-head');
  head.append(mk('span', 'chip', c.type), mk('h3', '', c.type === 'text' ? 'Text' : c.type === 'color' ? 'Colour clip' : c.type === 'shape' ? 'Shape' : c.type === 'adjust' ? 'Adjustment layer' : m ? m.name : 'Missing media'));
  box.append(head);
  if (getTrack(c.trackId)?.locked) {
    box.append(mk('p', 'tip', 'Track locked. Unlock it on the timeline to edit this clip.'));
    return;
  }

  const acts = mk('div', 'i-actions');
  const act = (ic, label, fn, cls = '') => { const b = mk('button', 'btn ' + cls); b.append(icon(ic), document.createTextNode(label)); b.onclick = fn; acts.append(b); };
  act('fa-solid fa-scissors', 'Split', doSplit);
  act('fa-regular fa-clone', 'Duplicate', doDuplicate);
  act('fa-solid fa-trash', 'Delete', () => doDelete(false), 'danger');
  if (c.type === 'video') { act('fa-regular fa-snowflake', 'Freeze', doFreeze); act('fa-solid fa-link-slash', 'Detach', doDetach); }
  box.append(acts);

  const sec = (title, open = true) => { const d = mk('details'); d.open = open; d.append(mk('summary', '', title)); box.append(d); return d; };
  const redraw = () => { if (!playing) syncMedia(); };
  if (isAV(c) && !c.detached) renderVoicePanel(sec('Voice changer'), c);

  // ---- text
  if (c.type === 'text') {
    const s = sec('Text');
    s.append(ctlText('Content', () => c.text, (v) => (c.text = v), true));
    s.append(ctlSelect('Font', FONTS.map((f) => [f, f]), () => c.font, (v) => { c.font = v; loadFont(v); }));
    s.append(ctlSeg('Gradient', [['grad', 'Gradient colour']], (k) => c[k], (k) => { c.grad = !c.grad; if (c.grad && !c.color2) c.color2 = '#c8834a'; renderInspector(); }, true));
    if (c.grad) s.append(ctlColor('Colour 2', () => c.color2 || '#c8834a', (v) => (c.color2 = v)));
    s.append(ctlRange('Size', () => c.size, (v) => (c.size = v), 10, 400, 1));
    s.append(ctlColor('Colour', () => c.color, (v) => (c.color = v)));
    s.append(ctlSeg('Style', [['bold', '<b>B</b>'], ['italic', '<i>I</i>'], ['shadow', 'Shadow']], (k) => c[k], (k) => (c[k] = !c[k]), true));
    s.append(ctlSeg('Align', [['left', '<i class="fa-solid fa-align-left"></i>'], ['center', '<i class="fa-solid fa-align-center"></i>'], ['right', '<i class="fa-solid fa-align-right"></i>']], (k) => c.align === k, (k) => (c.align = k)));
    s.append(ctlRange('Spacing', () => c.spacing || 0, (v) => (c.spacing = v), -10, 60, 1));
    s.append(ctlColor('Box colour', () => c.bgColor, (v) => (c.bgColor = v)));
    s.append(ctlRange('Box opacity', () => c.bgOpacity, (v) => (c.bgOpacity = v), 0, 100, 1, '%'));
    s.append(ctlColor('Outline', () => c.strokeColor, (v) => (c.strokeColor = v)));
    s.append(ctlRange('Outline width', () => c.strokeW, (v) => (c.strokeW = v), 0, 30, 0.5));
    const d3 = sec('3D text', !!c.depth);
    d3.append(ctlRange('Depth', () => c.depth || 0, (v) => (c.depth = v), 0, 60, 1, 'px'));
    d3.append(ctlColor('Side colour', () => c.depthColor || '#7c2d12', (v) => (c.depthColor = v)));
    d3.append(ctlRange('Direction', () => c.depthAng ?? 45, (v) => (c.depthAng = v), 0, 360, 1, '°'));
    const q3 = mk('div', 'chips'); [['Classic 3D', { depth: 14, depthColor: '#7c2d12', depthAng: 45 }], ['Deep', { depth: 30, depthColor: '#1e1b4b', depthAng: 60 }], ['Flat', { depth: 0 }]].forEach(([l, o]) => { const b = mk('button', '', l); b.onclick = () => commit(() => Object.assign(c, o)); q3.append(b); }); d3.append(q3);
    const cap = sec('Captions', false);
    cap.append(mk('p', 'muted small', 'Reels / Shorts style: every word pops up on its own, spread evenly over this clip.'));
    const sw = mk('button', 'btn block', 'Split into single-word captions'); sw.onclick = () => singleWords(c); cap.append(sw);
  }
  if (c.type === 'color') { const s = sec('Colour'); s.append(ctlColor('Fill', () => c.color, (v) => (c.color = v))); }
  if (c.type === 'shape') {
    const s = sec('Shape');
    s.append(ctlSelect('Shape', SHAPES.map(([k, l]) => [k, l]), () => c.shape, (v) => (c.shape = v)));
    s.append(ctlColor(c.shape === 'bar' ? 'Progress colour' : 'Fill', () => c.color, (v) => (c.color = v)));
    s.append(ctlSeg('Fill 2', [['g', c.shape === 'bar' ? 'Track colour' : 'Gradient']], () => !!c.color2, () => { c.color2 = c.color2 ? '' : '#facc15'; renderInspector(); }, true));
    if (c.color2) s.append(ctlColor(c.shape === 'bar' ? 'Track' : 'Colour 2', () => c.color2, (v) => (c.color2 = v)));
    s.append(ctlRange('Width', () => c.sw, (v) => (c.sw = v), 10, 4000, 1, 'px'));
    if (c.shape !== 'line') s.append(ctlRange('Height', () => c.sh, (v) => (c.sh = v), 4, 4000, 1, 'px'));
    if (c.shape === 'round') s.append(ctlRange('Corner radius', () => c.radius, (v) => (c.radius = v), 0, 1000, 1, 'px'));
    s.append(ctlColor('Outline', () => c.strokeColor, (v) => (c.strokeColor = v)));
    s.append(ctlRange(c.shape === 'ring' || c.shape === 'line' ? 'Thickness' : 'Outline width', () => c.strokeW, (v) => (c.strokeW = v), 0, 120, 1, 'px'));
    s.append(ctlSeg('Shadow', [['dshadow', 'Drop shadow']], (k) => c[k], (k) => (c[k] = !c[k]), true));
    if (c.shape === 'bar') s.append(mk('p', 'muted small', 'The bar fills from left to right over the clip length — great as a video progress bar.'));
  }
  if (c.type === 'adjust') { const s = sec('Adjustment layer'); s.append(mk('p', 'muted small', 'Applies the colour & effects below to every track underneath it while it is on the timeline. Stretch it to cover your whole video for one consistent look.')); }

  // ---- timing
  const tm = sec('Timing');
  const trim = mk('div', 'chips');
  for (const [label, start] of [['Trim start to playhead', true], ['Trim end to playhead', false]]) {
    const btn = mk('button', '', label);
    btn.onclick = () => trimToPlayhead(start);
    trim.append(btn);
  }
  tm.append(trim);
  tm.append(ctlNumber('Start (s)', () => +c.start.toFixed(3), (v) => (c.start = Math.max(0, v)), 0.01));
  tm.append(ctlNumber('Duration (s)', () => +c.dur.toFixed(3), (v) => { let nd = Math.max(0.1, v); if (isAV(c)) nd = Math.min(nd, (mediaDur(c) - c.in) / c.speed); c.dur = nd; }, 0.01));
  if (isAV(c)) {
    tm.append(ctlRange('Speed', () => c.speed, (v) => {
      const old = c.speed; let nd = c.dur * old / v; nd = Math.min(nd, (mediaDur(c) - c.in) / v);
      c.speed = v; c.dur = Math.max(0.1, nd);
    }, 0.25, 4, 0.05, 'x'));
    const chips = mk('div', 'chips'); [0.5, 1, 1.5, 2, 3].forEach((v) => { const b = mk('button', c.speed === v ? 'on' : '', v + 'x'); b.onclick = () => { commit(() => { const nd = Math.min(c.dur * c.speed / v, (mediaDur(c) - c.in) / v); c.speed = v; c.dur = Math.max(0.1, nd); }); }; chips.append(b); });
    tm.append(chips);
  }

  // ---- audio
  if (isAV(c)) {
    const a = sec('Audio');
    a.append(ctlRange('Volume', () => Math.round((c.volume ?? 1) * 100), (v) => (c.volume = v / 100), 0, 200, 1, '%'));
    a.append(ctlRange('Fade in', () => c.fadeIn, (v) => (c.fadeIn = v), 0, 10, 0.1, 's'));
    a.append(ctlRange('Fade out', () => c.fadeOut, (v) => (c.fadeOut = v), 0, 10, 0.1, 's'));
    const cat = audioCategory(c); a.append(mk('p', 'muted small', 'Detected: ' + cat + (cat === 'Dialogue' ? ' — try Voice cleanup.' : cat === 'Music' ? ' — try a fade in/out.' : '')));
    a.append(ctlSeg('Cleanup', [['clean', 'Voice cleanup (cut hum & hiss)'], ['loud', 'Level out (compressor)']], (k) => !!c[k], (k) => (c[k] = !c[k]), true));
    a.append(ctlRange('Bass', () => c.bass || 0, (v) => (c.bass = v), -15, 15, 1, 'dB'));
    a.append(ctlRange('Treble', () => c.treble || 0, (v) => (c.treble = v), -15, 15, 1, 'dB'));
  }

  if (c.type !== 'audio' && c.type !== 'adjust') {
    // ---- transform (keyframe-aware)
    const tr = sec('Transform');
    tr.append(ctlRange('Position X', () => Math.round(tGet(c, 'x') * 1000) / 10, (v) => tSet(c, 'x', v / 100), -50, 150, 0.1, '%'));
    tr.append(ctlRange('Position Y', () => Math.round(tGet(c, 'y') * 1000) / 10, (v) => tSet(c, 'y', v / 100), -50, 150, 0.1, '%'));
    tr.append(ctlRange('Scale', () => Math.round(tGet(c, 'scale') * 100), (v) => tSet(c, 'scale', v / 100), 5, 800, 1, '%'));
    tr.append(ctlRange('Rotation', () => Math.round(tGet(c, 'rot')), (v) => tSet(c, 'rot', v), -720, 720, 1, '°'));
    tr.append(ctlRange('Opacity', () => Math.round(tGet(c, 'opacity') * 100), (v) => tSet(c, 'opacity', v / 100), 0, 100, 1, '%'));
    // keyframes
    const kfs = sec('Keyframes (animate anything)', hasKf(c));
    kfs.append(mk('p', 'muted small', hasKf(c) ? 'Move the playhead, then change Position / Scale / Rotation / Opacity — a keyframe is saved automatically at that moment.' : 'Add a keyframe, move the playhead, add another and change the values — the clip animates smoothly between them.'));
    const kc = mk('div', 'chips');
    const addB = mk('button', '', '◆ Add keyframe here'); addB.onclick = () => { if (t < c.start || t > c.start + c.dur) return toast('Move the playhead over this clip first'); commit(() => addKeyframe(c)); };
    kc.append(addB);
    if (hasKf(c)) { const clr = mk('button', '', 'Clear all'); clr.onclick = () => commit(() => { KF_PROPS.forEach((k) => { const v = kfVal(c, k, localT(c)); c[k] = v; }); c.kf = {}; }); kc.append(clr); }
    kfs.append(kc);
    kfTimes(c).forEach((kt) => { const r = mk('div', 'stat'); const go = mk('button', 'btn', '◆ ' + fmt(c.start + kt)); go.style.padding = '2px 8px'; go.onclick = () => { seek(c.start + kt); renderInspector(); }; const del = mk('button', 'btn', '✕'); del.style.padding = '2px 8px'; del.title = 'Delete keyframe'; del.onclick = () => commit(() => delKeyframe(c, kt)); r.append(go, del); kfs.append(r); });
    tr.append(ctlSeg('Flip', [['flipH', '<i class="fa-solid fa-left-right"></i> H'], ['flipV', '<i class="fa-solid fa-up-down"></i> V']], (k) => c[k], (k) => (c[k] = !c[k]), true));
    if (c.type === 'video' || c.type === 'image') tr.append(ctlSelect('Fit', [['contain', 'Fit (letterbox)'], ['blurfill', 'Fit + blurred background'], ['cover', 'Fill (crop to frame)'], ['stretch', 'Stretch']], () => c.fit, (v) => (c.fit = v)));
    tr.append(ctlSelect('Blend', BLENDS, () => c.blend, (v) => (c.blend = v)));
    const quick = mk('div', 'chips');
    [['Center', () => { c.x = 0.5; c.y = 0.5; }], ['Reset', () => { c.x = 0.5; c.y = 0.5; c.scale = 1; c.rot = 0; c.opacity = 1; c.flipH = c.flipV = false; }]].forEach(([l, fn]) => { const b = mk('button', '', l); b.onclick = () => commit(fn); quick.append(b); });
    tr.append(quick);

    if (c.type === 'video' || c.type === 'image') {
      const ms = sec('Mask, border & shadow', false);
      ms.append(ctlSelect('Mask shape', [['none', 'None'], ['round', 'Rounded corners'], ['circle', 'Circle / oval'], ['heart', 'Heart'], ['star', 'Star'], ['triangle', 'Triangle']], () => c.mask || 'none', (v) => { c.mask = v; if (v === 'round' && !c.radius) c.radius = 20; renderInspector(); }));
      if (c.mask === 'round') ms.append(ctlRange('Corner radius', () => c.radius || 0, (v) => (c.radius = v), 0, 100, 1, '%'));
      ms.append(ctlColor('Border colour', () => c.borderColor || '#ffffff', (v) => (c.borderColor = v)));
      ms.append(ctlRange('Border width', () => c.borderW || 0, (v) => (c.borderW = v), 0, 80, 1, 'px'));
      ms.append(ctlSeg('Shadow', [['dshadow', 'Drop shadow']], (k) => c[k], (k) => (c[k] = !c[k]), true));
      const ck = sec('Green screen (chroma key)', !!(c.key && c.key.on));
      ck.append(ctlSeg('Chroma key', [['on', 'Remove background colour']], () => c.key.on, () => { c.key.on = !c.key.on; renderInspector(); }, true));
      if (c.key.on) {
        ck.append(ctlColor('Key colour', () => c.key.color, (v) => (c.key.color = v)));
        const kq = mk('div', 'chips'); [['Green', '#00ff00'], ['Dark green', '#00b140'], ['Blue', '#0047bb'], ['White', '#ffffff'], ['Black', '#000000']].forEach(([l, col]) => { const b = mk('button', '', l); b.onclick = () => commit(() => (c.key.color = col)); kq.append(b); }); ck.append(kq);
        ck.append(ctlRange('Strength', () => c.key.sim, (v) => (c.key.sim = v), 1, 90, 1, '%'));
        ck.append(ctlRange('Edge softness', () => c.key.smooth, (v) => (c.key.smooth = v), 0, 60, 1, '%'));
        ck.append(mk('p', 'muted small', 'Put the green-screen clip on a track above your background (V2 above V1).'));
      }
      const cr = sec('Crop', false);
      ['l', 'r', 't', 'b'].forEach((k) => cr.append(ctlRange({ l: 'Left', r: 'Right', t: 'Top', b: 'Bottom' }[k], () => c.crop[k], (v) => (c.crop[k] = v), 0, 45, 0.5, '%')));
    }

    // ---- animation
    const an = sec('Animation');
    an.append(ctlSelect('In', c.type === 'text' ? TEXT_ANIMS : TRANSITIONS, () => c.tIn.type, (v) => (c.tIn.type = v)));
    an.append(ctlRange('In length', () => c.tIn.dur, (v) => (c.tIn.dur = v), 0.1, 5, 0.05, 's'));
    an.append(ctlSelect('Out', TRANSITIONS, () => c.tOut.type, (v) => (c.tOut.type = v)));
    an.append(ctlRange('Out length', () => c.tOut.dur, (v) => (c.tOut.dur = v), 0.1, 5, 0.05, 's'));
    an.append(ctlSelect('Motion', MOTIONS, () => c.motion, (v) => (c.motion = v)));

    // ---- colour & effects
    const fx = sec('Colour & effects', c.type !== 'text');
    const pchips = mk('div', 'chips');
    Object.entries(PRESETS).forEach(([key, [label, vals]]) => {
      const b = mk('button', '', label);
      b.onclick = () => commit(() => { c.filters = { ...DEFAULT_FILTERS, ...vals }; });
      pchips.append(b);
    });
    fx.append(pchips);
    const F = c.filters;
    const ac2 = mk('div', 'chips'); ac2.style.marginBottom = '6px';
    const auto = mk('button', '', '✨ Auto colour'); auto.onclick = () => autoColour(c); ac2.append(auto);
    const match = mk('button', '', '🎯 Match to clip below'); match.onclick = () => matchColour(c); ac2.append(match);
    fx.append(ac2);
    fx.append(ctlRange('Exposure', () => F.exposure || 0, (v) => (F.exposure = v), -100, 100, 1));
    fx.append(ctlRange('Temperature', () => F.temp || 0, (v) => (F.temp = v), -100, 100, 1));
    fx.append(ctlRange('Tint', () => F.tint || 0, (v) => (F.tint = v), -100, 100, 1));
    fx.append(ctlRange('Lift shadows', () => F.lift || 0, (v) => (F.lift = v), 0, 100, 1));
    fx.append(ctlRange('Brightness', () => F.brightness, (v) => (F.brightness = v), 0, 200, 1, '%'));
    fx.append(ctlRange('Contrast', () => F.contrast, (v) => (F.contrast = v), 0, 200, 1, '%'));
    fx.append(ctlRange('Saturation', () => F.saturate, (v) => (F.saturate = v), 0, 300, 1, '%'));
    fx.append(ctlRange('Hue', () => F.hue, (v) => (F.hue = v), -180, 180, 1, '°'));
    fx.append(ctlRange('Blur', () => F.blur, (v) => (F.blur = v), 0, 40, 0.5, 'px'));
    fx.append(ctlRange('Grayscale', () => F.grayscale, (v) => (F.grayscale = v), 0, 100, 1, '%'));
    fx.append(ctlRange('Sepia', () => F.sepia, (v) => (F.sepia = v), 0, 100, 1, '%'));
    fx.append(ctlRange('Invert', () => F.invert, (v) => (F.invert = v), 0, 100, 1, '%'));
    if (c.type !== 'text') fx.append(ctlRange('Vignette', () => F.vignette, (v) => (F.vignette = v), 0, 100, 1, '%'));
  }
  if (c.type === 'adjust') {
    const fx = sec('Colour & effects');
    const pchips = mk('div', 'chips'); Object.entries(PRESETS).forEach(([, [label, vals]]) => { const b = mk('button', '', label); b.onclick = () => commit(() => { c.filters = { ...DEFAULT_FILTERS, ...vals }; }); pchips.append(b); }); fx.append(pchips);
    const F = c.filters;
    [['Exposure', 'exposure', -100, 100], ['Temperature', 'temp', -100, 100], ['Tint', 'tint', -100, 100], ['Lift shadows', 'lift', 0, 100], ['Brightness', 'brightness', 0, 200], ['Contrast', 'contrast', 0, 200], ['Saturation', 'saturate', 0, 300], ['Hue', 'hue', -180, 180], ['Blur', 'blur', 0, 40], ['Grayscale', 'grayscale', 0, 100], ['Sepia', 'sepia', 0, 100], ['Vignette', 'vignette', 0, 100]].forEach(([l, k, a, b]) => fx.append(ctlRange(l, () => F[k], (v) => (F[k] = v), a, b, 1)));
    fx.append(ctlRange('Strength', () => Math.round(c.opacity * 100), (v) => (c.opacity = v / 100), 0, 100, 1, '%'));
  }
  void redraw;
}

function renderProjectPanel(box) {
  const head = mk('div', 'i-head'); head.append(mk('span', 'chip', 'project'), mk('h3', '', 'Project settings')); box.append(head);
  const s = mk('details'); s.open = true; s.append(mk('summary', '', 'Canvas')); box.append(s);
  s.append(ctlSelect('Format', Object.keys(ASPECTS).map((k) => [k, ASPECT_LABEL[k]]), () => S.project.aspect, (v) => { S.project.aspect = v; applyAspect(); }));
  s.append(ctlSelect('Frame rate', [[24, '24 fps (film)'], [25, '25 fps'], [30, '30 fps'], [60, '60 fps (smooth)']], () => S.project.fps, (v) => (S.project.fps = +v)));
  s.append(ctlColor('Background', () => S.project.bg, (v) => (S.project.bg = v)));
  s.append(ctlSeg('Audio', [['mute', 'Mute all audio']], () => !!S.project.mute, () => { S.project.mute = !S.project.mute; }, true));
  const rf = mk('details'); rf.open = true; rf.append(mk('summary', '', 'Auto reframe')); box.append(rf);
  rf.append(mk('p', 'muted small', 'Turn a YouTube video into a Reel (or back) in one click. Every video and photo is re-fitted to the new frame and kept centred.'));
  const rc = mk('div', 'chips');
  [['→ 9:16 Reel (crop)', '9:16', 'cover'], ['→ 9:16 Reel (blur bg)', '9:16', 'blurfill'], ['→ 1:1 Square', '1:1', 'cover'], ['→ 4:5 Portrait', '4:5', 'cover'], ['→ 16:9 YouTube', '16:9', 'blurfill']].forEach(([l, a, f]) => { const b = mk('button', '', l); b.onclick = () => autoReframe(a, f); rc.append(b); });
  rf.append(rc);
  const st = mk('details'); st.open = true; st.append(mk('summary', '', 'Overview')); box.append(st);
  const stat = (l, v) => { const r = mk('div', 'stat'); r.append(mk('span', 'muted', l), mk('b', '', v)); st.append(r); };
  stat('Resolution', `${S.project.w} × ${S.project.h}`);
  stat('Duration', fmt(projectEnd()));
  stat('Clips', String(S.clips.length));
  stat('Media files', String(media.length));
  stat('Tracks', `${S.tracks.filter((k) => k.kind === 'visual').length} video · ${S.tracks.filter((k) => k.kind === 'audio').length} audio`);
  const tip = mk('div', 'tip');
  tip.innerHTML = '<b>Quick start</b><br>1. Import media on the left.<br>2. Drag it onto a track (or double-click).<br>3. Click a clip to edit it here.<br>4. Press <kbd>S</kbd> to split, <kbd>Del</kbd> to delete.<br>5. Click <b>Export</b> when you are done.';
  box.append(tip);
}

/* ---- inspector controls ---- */
function row(label, input) { const r = mk('div', 'f-row'); r.append(mk('span', 'f-lbl', label), input); return r; }
function changed(final) { if (final) endEdit(); if (!playing) syncMedia(); }
function ctlRange(label, get, set, min, max, step, unit = '') {
  const wrap = mk('div', 'rng');
  const r = document.createElement('input'); r.type = 'range'; r.min = min; r.max = max; r.step = step; r.value = get();
  const n = document.createElement('input'); n.type = 'number'; n.min = min; n.max = max; n.step = step; n.value = get(); n.title = unit;
  const apply = (v, final) => { v = +v; if (Number.isNaN(v)) return; v = clamp(v, +min, +max); beginEdit(); set(v); r.value = get(); n.value = +(+get()).toFixed(3); changed(final); };
  r.oninput = () => apply(r.value); r.onchange = () => apply(r.value, true);
  n.onchange = () => apply(n.value, true);
  r.ondblclick = () => { /* reset to default on double click handled by caller defaults */ };
  wrap.append(r, n);
  return row(label + (unit ? ` (${unit})` : ''), wrap);
}
function ctlNumber(label, get, set, step) {
  const n = document.createElement('input'); n.type = 'number'; n.step = step; n.value = get(); n.className = 'inp';
  n.onchange = () => { const v = +n.value; if (Number.isNaN(v)) return; beginEdit(); set(v); n.value = get(); changed(true); };
  return row(label, n);
}
function ctlSelect(label, opts, get, set) {
  const s = document.createElement('select'); s.className = 'inp';
  opts.forEach(([v, l]) => s.append(new Option(l, v, false, String(v) === String(get()))));
  s.onchange = () => { beginEdit(); set(s.value); changed(true); };
  return row(label, s);
}
function ctlColor(label, get, set) {
  const c = document.createElement('input'); c.type = 'color'; c.value = get();
  c.oninput = () => { beginEdit(); set(c.value); changed(); };
  c.onchange = () => changed(true);
  return row(label, c);
}
function ctlText(label, get, set, multi) {
  const tx = document.createElement(multi ? 'textarea' : 'input'); tx.className = 'inp'; tx.value = get();
  tx.oninput = () => { beginEdit(); set(tx.value); changed(); };
  tx.onchange = () => changed(true);
  tx.onkeydown = (e) => e.stopPropagation();
  return row(label, tx);
}
function ctlSeg(label, items, isOn, toggle, multi) {
  const seg = mk('div', 'seg');
  items.forEach(([key, html]) => {
    const b = mk('button', isOn(key) ? 'on' : ''); b.innerHTML = html; b.type = 'button';
    b.onclick = () => { beginEdit(); toggle(key); endEdit(); if (multi) b.classList.toggle('on', !!isOn(key)); else $$('button', seg).forEach((x, i) => x.classList.toggle('on', isOn(items[i][0]))); };
    seg.append(b);
  });
  return row(label, seg);
}
const loadedFonts = new Set();
function loadFont(f) {
  if (!f || loadedFonts.has(f) || !document.fonts) return;
  loadedFonts.add(f);
  Promise.all([document.fonts.load(`700 48px "${f}"`), document.fonts.load(`400 48px "${f}"`), document.fonts.load(`italic 700 48px "${f}"`)]).catch(() => {});
}

/* ======================= library UI ======================= */
function renderMedia() {
  const g = $('#media-grid'); g.textContent = '';
  $('#media-empty').hidden = media.length > 0;
  const qv = ($('#media-search') && $('#media-search').value || '').trim().toLowerCase();
  const words = qv.split(/\s+/).filter(Boolean);
  for (const m of media) {
    if (words.length) { const hay = `${m.name} ${m.type} ${m.type === 'audio' ? audioCategory({ mediaId: m.id, type: 'audio', dur: m.duration }) : ''} ${m.w > m.h ? 'landscape horizontal' : m.w < m.h ? 'vertical portrait reel' : 'square'} ${m.duration > 60 ? 'long' : 'short'}`.toLowerCase(); if (!words.every((w) => hay.includes(w))) continue; }
    const it = mk('div', 'm-item'); it.draggable = true; it.title = `${m.name}\nDouble-click to add to the timeline`;
    const th = mk('div', 'm-thumb' + (m.type === 'audio' ? ' audio' : ''));
    if (m.thumb) th.style.backgroundImage = `url(${m.thumb})`; else th.append(icon('fa-solid fa-music'));
    it.append(th);
    it.append(mk('span', 'm-badge', m.type === 'image' ? 'IMG' : fmt(m.duration).slice(0, 5)));
    const meta = mk('div', 'm-meta'); meta.append(mk('div', 'm-name', m.name)); it.append(meta);
    const acts = mk('div', 'm-act');
    const add = mk('button'); add.title = 'Add to timeline'; add.append(icon('fa-solid fa-plus')); add.onclick = (e) => { e.stopPropagation(); addMediaToTimeline(m); };
    const del = mk('button'); del.title = 'Delete'; del.append(icon('fa-solid fa-trash')); del.onclick = (e) => { e.stopPropagation(); deleteMedia(m); };
    acts.append(add, del); it.append(acts);
    it.ondragstart = (e) => { e.dataTransfer.setData('text/x-media', m.id); e.dataTransfer.effectAllowed = 'copy'; };
    it.ondblclick = () => addMediaToTimeline(m);
    g.append(it);
  }
}
function renderPresets() {
  const tp = $('#text-presets');
  TEXT_PRESETS.forEach((p) => {
    const b = mk('button', 'preset');
    b.style.fontFamily = `"${p.style.font}"`; b.style.fontWeight = p.style.bold === false ? 400 : 700; b.style.fontStyle = p.style.italic ? 'italic' : 'normal';
    b.style.color = p.style.color; b.style.fontSize = '15px';
    if (p.style.bgOpacity) b.style.background = p.style.bgColor;
    if (p.style.strokeW) { b.style.background = '#1f2937'; b.style.textShadow = '2px 2px 0 #000'; }
    b.textContent = p.name; b.title = 'Add “' + p.name + '” text';
    b.onclick = () => addTextClip(p);
    tp.append(b);
    loadFont(p.style.font);
  });
  const sw = $('#swatches');
  SWATCHES.forEach((col) => { const b = mk('button'); b.style.background = col; b.title = col; b.onclick = () => { $('#el-color').value = col; addColorClip(col); }; sw.append(b); });
  const shg = $('#shape-presets'); if (shg) SHAPES.forEach(([k, l, ic]) => { const b = mk('button', 'preset'); b.append(icon(ic), document.createTextNode(' ' + l)); b.onclick = () => addShapeClip(k); shg.append(b); });
  const stg = $('#sticker-grid'); if (stg) STICKERS.forEach((emo) => { const b = mk('button', 'sticker', emo); b.title = 'Add sticker'; b.onclick = () => addSticker(emo); stg.append(b); });
  const cp = $('#card-presets');
  CARD_PRESETS.forEach((p) => {
    const b = mk('button', 'preset'); b.style.background = p.bg; b.style.color = p.color; b.style.fontFamily = `"${p.font}"`; b.style.fontWeight = 700;
    b.textContent = p.name; b.onclick = () => addColorClip(p.bg, p); cp.append(b);
  });
}

/* ======================= recording ======================= */
function startCapture(stream, formats) {
  try {
    const mimeType = formats.find(type => MediaRecorder.isTypeSupported(type));
    const rec = new MediaRecorder(stream, mimeType ? { mimeType } : {});
    rec.start(500);
    return rec;
  } catch {
    stream.getTracks().forEach(track => track.stop());
    toast('Recording could not start. Try a recent version of Chrome or Edge.');
    return null;
  }
}
let voice = null;
async function toggleVoice() {
  if (voice) { if (voice.rec.state !== 'inactive') voice.rec.stop(); return; }
  if (!navigator.mediaDevices?.getUserMedia) return toast('Microphone recording is not supported in this browser');
  let stream;
  $('#btn-voice').disabled = true;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch { return toast('Microphone permission was blocked'); }
  finally { $('#btn-voice').disabled = false; }
  const rec = startCapture(stream, ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg']);
  if (!rec) return;
  const chunks = []; const startAt = t; const t0 = performance.now(); const withPlay = $('#rec-play').checked;
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.onstop = async () => {
    stream.getTracks().forEach((x) => x.stop());
    clearInterval(voice.timer); voice = null; updateRecUI();
    if (withPlay) pause();
    const dur = (performance.now() - t0) / 1000;
    const type = rec.mimeType || 'audio/webm';
    const blob = new Blob(chunks, { type });
    const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
    const stamp = new Date().toTimeString().slice(0, 8).replace(/:/g, '');
    const m = await addMediaFile(new File([blob], `voiceover-${stamp}.${ext}`, { type: type.split(';')[0] }), dur);
    if (!m) return;
    commit(() => { const k = freeTrack('audio', startAt, m.duration); const c = newClip('audio', k.id, startAt, m.duration, { mediaId: m.id }); S.clips.push(c); sel = c.id; });
    toast('Voice-over added to the timeline');
  };
  voice = { rec, t0, timer: setInterval(updateRecUI, 200) };
  if (withPlay && projectEnd() > 0) play();
  updateRecUI();
}
function updateRecUI() {
  const b = $('#btn-voice'); const tm = $('#rec-timer');
  if (voice) {
    b.classList.add('on'); b.querySelector('span').textContent = 'Stop recording';
    tm.hidden = false; const s = (performance.now() - voice.t0) / 1000;
    tm.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  } else { b.classList.remove('on'); b.querySelector('span').textContent = 'Start recording'; tm.hidden = true; }
}
let screenRec = null;
async function toggleScreen() {
  if (screenRec) { if (screenRec.state !== 'inactive') screenRec.stop(); return; }
  if (!navigator.mediaDevices?.getDisplayMedia) return toast('Screen recording is not supported in this browser');
  let stream;
  $('#btn-screen').disabled = true;
  try { stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true }); }
  catch { return; }
  finally { $('#btn-screen').disabled = false; }
  const rec = startCapture(stream, ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm', 'video/mp4']);
  if (!rec) return;
  const chunks = []; const t0 = performance.now();
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.onstop = async () => {
    stream.getTracks().forEach((x) => x.stop()); screenRec = null;
    $('#btn-screen').classList.remove('on'); $('#btn-screen span').textContent = 'Record screen';
    const type = (rec.mimeType || 'video/webm').split(';')[0];
    const blob = new Blob(chunks, { type });
    const m = await addMediaFile(new File([blob], `screen-${new Date().toTimeString().slice(0, 8).replace(/:/g, '')}.${type.includes('mp4') ? 'mp4' : 'webm'}`, { type }), (performance.now() - t0) / 1000);
    if (m) toast('Screen recording added to your media library');
  };
  stream.getVideoTracks()[0].addEventListener('ended', () => rec.state !== 'inactive' && rec.stop());
  screenRec = rec;
  $('#btn-screen').classList.add('on'); $('#btn-screen span').textContent = 'Stop screen recording';
}

/* ======================= export ======================= */
// Most compatible first: H.264 + AAC in MP4 plays everywhere (WhatsApp, Instagram, iPhone, YouTube).
const EXPORT_FORMATS = [
  ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'MP4 (H.264 + AAC) — works everywhere'],
  ['video/mp4;codecs=avc1.4D401F,mp4a.40.2', 'MP4 (H.264 + AAC) — works everywhere'],
  ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'MP4 (H.264 + AAC) — works everywhere'],
  ['video/mp4;codecs=avc1.42E01E,opus', 'MP4 (H.264 + Opus) — plays in browsers, YouTube, VLC'],
  ['video/webm;codecs=vp9,opus', 'WebM — fine for YouTube; convert to MP4 for Instagram/WhatsApp'],
  ['video/webm;codecs=vp8,opus', 'WebM — fine for YouTube; convert to MP4 for Instagram/WhatsApp'],
  ['video/webm', 'WebM'],
  ['video/mp4;codecs=avc1.42E01E', 'MP4 (H.264, no audio support in this browser)'],
];
const AUDIO_FORMATS = [
  ['audio/mp4;codecs=mp4a.40.2', 'M4A (AAC)'],
  ['audio/webm;codecs=opus', 'WebM (Opus)'],
  ['audio/ogg;codecs=opus', 'Ogg (Opus)'],
  ['audio/mp4', 'M4A'],
];
function pickFormat() {
  const formats = $('#ex-mode').value === 'audio' ? AUDIO_FORMATS : EXPORT_FORMATS;
  return formats.find(([mime]) => window.MediaRecorder?.isTypeSupported(mime)) || ['', ''];
}
function exportScale() {
  const size = Number($('#ex-res').value);
  return size ? Math.min(1, size / Math.min(S.project.w, S.project.h)) : 1;
}
function updateExportInfo() {
  const audio = $('#ex-mode').value === 'audio';
  $('#ex-res').parentElement.hidden = $('#ex-q').parentElement.hidden = audio;
  const [mime, label] = pickFormat();
  const length = $('#ex-to').valueAsNumber - $('#ex-from').valueAsNumber;
  const pixels = n => Math.round(n * exportScale() / 2) * 2;
  const details = audio ? 'Audio only' : `${pixels(S.project.w)}×${pixels(S.project.h)} @ ${S.project.fps}fps`;
  $('#ex-info').textContent = `Length ${fmt(length || 0)} · ${details} · ${mime ? label : 'Export unavailable in this browser'}`;
}
function resetExportRange() {
  const clip = $('#ex-scope').value === 'clip' ? selClip() : null;
  $('#ex-from').value = clip ? clip.start : 0;
  $('#ex-to').value = clip ? clip.start + clip.dur : projectEnd();
  updateExportInfo();
}
function openExport() {
  if (exporting) return;
  if (projectEnd() <= 0) return toast('Add something to the timeline first');
  pause();
  if (exportedUrl) { URL.revokeObjectURL(exportedUrl); exportedUrl = ''; $('#ex-video').removeAttribute('src'); }
  $('#ex-scope').value = 'timeline';
  $('#ex-scope option[value="clip"]').disabled = !selClip();
  $('#ex-mode').value = 'video';
  resetExportRange();
  $('#ex-setup').hidden = false; $('#ex-run').hidden = true; $('#ex-done').hidden = true;
  $('#m-export').hidden = false;
}
async function startExport() {
  if (exporting) return;
  const [mime] = pickFormat();
  const audioOnly = $('#ex-mode').value === 'audio';
  const clip = $('#ex-scope').value === 'clip' ? selClip() : null;
  if (!mime || (!audioOnly && !cv.captureStream)) return toast('This format is unavailable. Try Chrome or Edge.');
  const start = $('#ex-from').valueAsNumber;
  const end = $('#ex-to').valueAsNumber;
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < (clip ? clip.start : 0) ||
      end > (clip ? clip.start + clip.dur : projectEnd()) || end - start < frame() - 1e-6) {
    return toast('Choose a valid range within the selected source.');
  }
  const sources = (clip ? [clip] : S.clips).filter(c => c.start < end && c.start + c.dur > start && !getTrack(c.trackId)?.hidden);
  const audible = sources.filter(c => isAV(c) && c.volume !== 0 && !getTrack(c.trackId)?.muted && !S.project.mute);
  const convertedFiles = new Set(S.clips.filter(c => VoiceEffects.presetFor(c)?.replace).map(c => c.mediaId));
  if (audible.some(c => convertedFiles.has(c.mediaId) && !VoiceEffects.presetFor(c)?.replace) &&
      !confirm('A cut of the same file has no full voice replacement. Your original voice may be audible. Export anyway?')) return;
  if (audioOnly && !audible.length) return toast('No unmuted audio or video clips in this range.');
  if (clip && !audioOnly && !sources.some(c => !['audio','adjust'].includes(c.type))) return toast('Choose Audio only or select a visible video layer.');
  if (sources.some(c => c.mediaId && !getMedia(c.mediaId))) return toast('Some source media is missing. Restore it before exporting.');
  const startButton = $('#ex-start');
  startButton.disabled = true;
  try {
    audioCtx(); await actx.resume();
    if (audible.length && mime === 'video/mp4;codecs=avc1.42E01E') return toast('This browser cannot export the audio track. Try Chrome or Edge.');
    if (audible.some(VoiceEffects.active)) await VoiceEffects.prepare(actx);
  }
  catch (err) { return toast(err.message || 'The audio encoder could not start', 4500); }
  finally { startButton.disabled = false; }
  if ($('#m-export').hidden || exporting) return;
  const { w: W, h: H, fps } = S.project;
  const scale = audioOnly ? 1 : exportScale();
  let target = cv;
  if (scale !== 1) {
    exportCv = document.createElement('canvas');
    exportCv.width = Math.round((W * scale) / 2) * 2; exportCv.height = Math.round((H * scale) / 2) * 2;
    exportCtx = exportCv.getContext('2d'); target = exportCv;
  }
  const q = { high: 0.2, medium: 0.11, low: 0.06 }[$('#ex-q').value];
  const bps = Math.round(target.width * target.height * fps * q);
  const stream = audioOnly ? new MediaStream() : target.captureStream(fps);
  recDest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
  let rec;
  try { rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bps, audioBitsPerSecond: 192000 }); }
  catch { stream.getVideoTracks().forEach((track) => track.stop()); exportCv = exportCtx = null; return toast('This browser could not start the video encoder'); }
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const job = { rec, stream, start, end, audioOnly, only: clip?.id, running: false, cancelled: false, chunks, mime, previousTime: t, previousSelection: sel };
  exporting = job;
  rec.onstop = () => { if (exporting === job) onExportStopped(); };
  rec.onerror = () => { if (exporting === job) { job.error = true; cancelExport(); } };
  $('#ex-setup').hidden = true; $('#ex-run').hidden = false; $('#ex-bar').style.width = '0%';
  sel = null; renderTimeline();
  // prime all media at the start position
  t = start; syncMedia(); draw();
  const initial = sources.filter(c => c.start <= start && (audioOnly ? audible.includes(c) : isAV(c) || c.type === 'image'));
  const primed = () => initial.every(c => {
    if (c.type === 'image') return getImg(getMedia(c.mediaId)).naturalWidth > 0;
    const el = els.get(c.id)?.el;
    return el && !el.seeking && el.readyState >= 2 && Math.abs(el.currentTime - c.in - (start - c.start) * c.speed) < .05;
  });
  const deadline = performance.now() + 8000;
  while (!primed() && performance.now() < deadline && exporting === job) await sleep(35);
  if (exporting !== job || job.cancelled) return;
  if (!primed()) { cancelExport(); return toast('Could not load the first frame. Check the source clip and retry.'); }
  draw();
  try { rec.start(500); }
  catch { job.error = true; cancelExport(); return; }
  job.startedAt = performance.now();
  job.running = true;
  playing = true; lastTs = 0; syncMedia();
  $('#tp-play').innerHTML = '<i class="fa-solid fa-pause"></i>';
}
function finishExport() {
  if (!exporting) return;
  const job = exporting;
  job.running = false; pause();
  const stop = () => { if (exporting === job && job.rec.state !== 'inactive') job.rec.stop(); };
  // Let the Opus encoder finish its last packet without extending the video.
  if (job.audioOnly && job.mime.includes('opus')) setTimeout(stop, 65);
  else stop();
}
function cancelExport() {
  if (!exporting) { $('#m-export').hidden = true; return; }
  exporting.cancelled = true; exporting.running = false; pause();
  if (exporting.rec.state !== 'inactive') exporting.rec.stop(); else onExportStopped();
}
function onExportStopped() {
  const ex = exporting; exporting = null; exportCv = null; exportCtx = null;
  if (!ex) return;
  ex.stream.getVideoTracks().forEach((track) => track.stop());
  sel = ex.previousSelection;
  seek(ex.previousTime);
  renderTimeline();
  if (ex.error || (!ex.cancelled && !ex.chunks.length)) { $('#m-export').hidden = true; toast('Encoding failed. Try again.'); return; }
  if (ex.cancelled) { $('#m-export').hidden = true; toast('Export cancelled'); return; }
  const type = ex.mime.split(';')[0];
  const blob = new Blob(ex.chunks, { type });
  exportedUrl = URL.createObjectURL(blob);
  const slug = (S.project.name || 'video').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'video';
  const ext = type === 'audio/mp4' ? 'm4a' : type === 'audio/ogg' ? 'ogg' : type.includes('mp4') ? 'mp4' : 'webm';
  $('#ex-dl').textContent = ex.audioOnly ? 'Download audio' : 'Download video';
  $('#ex-done a[href="/admin/studio#publish"]').hidden = ex.audioOnly;
  $('#ex-dl').href = exportedUrl; $('#ex-dl').download = `${slug}.${ext}`;
  $('#ex-video').src = exportedUrl;
  $('#ex-size').textContent = `${(blob.size / 1024 / 1024).toFixed(1)} MB · ${ext.toUpperCase()}`;
  $('#ex-run').hidden = true; $('#ex-done').hidden = false;
}
function saveFrame() {
  const prevSel = sel; sel = null; draw();
  cv.toBlob((b) => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `frame-${fmt(t).replace(/:/g, '-')}.png`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }, 'image/png');
  sel = prevSel;
}

/* ======================= UI bindings ======================= */
function renderAll() { renderTimeline(); renderInspector(); updateUndo(); $('#proj-name').value = S.project.name; }

function bindUI() {
  $$('.tab').forEach((b) => b.addEventListener('click', () => {
    $$('.tab').forEach((x) => x.classList.toggle('on', x === b));
    $$('.tabp').forEach((p) => (p.hidden = p.id !== 'tab-' + b.dataset.tab));
  }));
  $('#file-in').addEventListener('change', (e) => { importFiles(e.target.files); e.target.value = ''; });
  document.addEventListener('dragover', (e) => { if (Array.from(e.dataTransfer.types).includes('Files')) e.preventDefault(); });
  document.addEventListener('drop', (e) => { if (e.dataTransfer.files.length) { e.preventDefault(); importFiles(e.dataTransfer.files); } });

  $('#proj-name').addEventListener('change', (e) => commit(() => (S.project.name = e.target.value.trim() || 'Untitled project')));
  $('#proj-name').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') e.target.blur(); });
  $('#btn-undo').onclick = undo; $('#btn-redo').onclick = redo;
  $('#btn-new').onclick = () => {
    if (!confirm('Start a new project? The current timeline will be cleared (your media library stays).')) return;
    commit(() => { S.clips = []; S.markers = []; S.tracks = defaultTracks(); S.project = { ...S.project, name: 'Untitled project' }; sel = null; });
    cleanupEls(); seek(0);
  };
  $('#btn-help').onclick = () => ($('#m-help').hidden = false);
  $('#btn-export').onclick = openExport;
  $('#ex-scope').onchange = resetExportRange;
  $('#ex-setup').oninput = updateExportInfo;
  $('#ex-start').onclick = startExport;
  $('#ex-cancel').onclick = cancelExport;
  $$('[data-close]').forEach((b) => (b.onclick = () => {
    const modal = b.closest('.modal');
    if (modal.id === 'm-export' && exporting) return cancelExport();
    if (modal.id === 'm-export') $('#ex-video').pause();
    modal.hidden = true;
  }));

  $('#tp-play').onclick = togglePlay;
  $('#tp-start').onclick = () => seek(0);
  $('#tp-end').onclick = () => seek(projectEnd());
  $('#tp-prev').onclick = () => { pause(); seek(t - frame()); };
  $('#tp-next').onclick = () => { pause(); seek(t + frame()); };
  $('#tp-loop').onclick = (e) => { looping = !looping; e.currentTarget.classList.toggle('toggle', true); e.currentTarget.classList.toggle('on', looping); };
  $('#tp-guides').onclick = (e) => { guides = !guides; e.currentTarget.classList.toggle('toggle', true); e.currentTarget.classList.toggle('on', guides); };
  $('#tp-social-safe').onclick = (e) => {
    if (!socialSafe && S.project.h <= S.project.w) return toast('Choose a vertical format to use the Reel safe area');
    socialSafe = !socialSafe;
    e.currentTarget.classList.toggle('on', socialSafe);
    e.currentTarget.setAttribute('aria-pressed', String(socialSafe));
  };
  $('#tp-snap').onclick = saveFrame;
  $('#tp-full').onclick = () => { const st = $('#stage'); (document.fullscreenElement ? document.exitFullscreen() : st.requestFullscreen?.())?.catch?.(() => {}); };
  $('#master-vol').oninput = (e) => { if (masterGain) masterGain.gain.value = +e.target.value; };

  $('#tb-split').onclick = doSplit;
  $('#tb-voice').onclick = () => {
    const c = selClip();
    if (!c || !isAV(c)) return toast('Select a video or audio clip on the timeline first.');
    if (getTrack(c.trackId)?.locked) return toast('That track is locked');
    if (c.detached) return toast('Select the detached audio clip to change its voice.');
    const panel = $('.voice-panel');
    panel.closest('details').open = true;
    panel.scrollIntoView({ block: 'center' });
    $('#voice-preset').focus({ preventScroll: true });
  };
  $('#tb-del').onclick = () => doDelete(false);
  $('#tb-ripple').onclick = () => doDelete(true);
  $('#tb-dup').onclick = doDuplicate;
  $('#tb-freeze').onclick = doFreeze;
  $('#tb-detach').onclick = doDetach;
  $('#tb-marker').onclick = addMarker;
  $('#tb-snapping').onclick = (e) => { snapOn = !snapOn; e.currentTarget.classList.toggle('on', snapOn); };
  $('#tb-addv').onclick = () => commit(() => addTrack('visual'));
  $('#tb-adda').onclick = () => commit(() => addTrack('audio'));
  $('#tb-zoom').oninput = (e) => setZoom(+e.target.value);
  $('#tb-zin').onclick = () => setZoom(zoom * 1.3);
  $('#tb-zout').onclick = () => setZoom(zoom / 1.3);
  $('#tb-fit').onclick = fitZoom;

  $('#add-color').onclick = () => addColorClip($('#el-color').value);
  if ($('#add-adjust')) $('#add-adjust').onclick = addAdjustLayer;
  if ($('#media-search')) $('#media-search').oninput = renderMedia;
  if ($('#srt-in')) $('#srt-in').onchange = (e) => { if (e.target.files[0]) importSrt(e.target.files[0]); e.target.value = ''; };
  $('#srt-out').onclick = exportSubtitles;
  $('#btn-voice').onclick = toggleVoice;
  $('#btn-screen').onclick = toggleScreen;

  document.addEventListener('keydown', onKey);
  new ResizeObserver(() => { fitStage(); drawRuler(); }).observe($('#stage-wrap'));
  window.addEventListener('resize', () => renderTimeline());
  window.addEventListener('beforeunload', (e) => { if (exporting || voice || screenRec) { e.preventDefault(); e.returnValue = ''; } });
  document.addEventListener('visibilitychange', () => { if (document.hidden && exporting && exporting.running) toast('⚠ Keep this tab visible while exporting!', 5000); });

  bindTimeline();
  bindPreview();
}
function onKey(e) {
  if ($('.modal:not([hidden])')) {
    if (e.key === 'Escape' && !exporting) $('.modal:not([hidden]) [data-close]')?.click();
    return;
  }
  const tag = (e.target.tagName || '').toLowerCase();
  if (['input', 'textarea', 'select'].includes(tag) && e.key !== 'Escape') return;
  if (!$('#m-export').hidden && exporting) return;
  const ctrl = e.ctrlKey || e.metaKey;
  const k = e.key;
  if (k === ' ') { e.preventDefault(); togglePlay(); }
  else if (ctrl && k.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
  else if (ctrl && k.toLowerCase() === 'y') { e.preventDefault(); redo(); }
  else if (ctrl && k.toLowerCase() === 'd') { e.preventDefault(); doDuplicate(); }
  else if (ctrl && k.toLowerCase() === 'c') { doCopy(); }
  else if (ctrl && k.toLowerCase() === 'v') { doPaste(); }
  else if (ctrl) return;
  else if (k === 's' || k === 'S') { doSplit(); }
  else if (k === '[' || k === ']') { e.preventDefault(); trimToPlayhead(k === '['); }
  else if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); doDelete(e.shiftKey); }
  else if (k === 'ArrowLeft') { e.preventDefault(); pause(); seek(t - (e.shiftKey ? 1 : frame())); }
  else if (k === 'ArrowRight') { e.preventDefault(); pause(); seek(t + (e.shiftKey ? 1 : frame())); }
  else if (k === 'Home') { seek(0); }
  else if (k === 'End') { seek(projectEnd()); }
  else if (k === 'm' || k === 'M') { addMarker(); }
  else if (k === '+' || k === '=') { setZoom(zoom * 1.3); }
  else if (k === '-' || k === '_') { setZoom(zoom / 1.3); }
  else if (k === '?') { $('#m-help').hidden = false; }
  else if (k === 'Escape') { $$('.modal').forEach((m) => { if (m.id !== 'm-export' || !exporting) m.hidden = true; }); setSel(null); }
}

/* ======================= boot ======================= */
async function boot() {
  $('#gate').hidden = true; $('#app').hidden = false;
  bindUI(); renderPresets();
  try {
    const [saved, proj] = await Promise.all([DB.allMedia(), DB.loadProject()]);
    for (const r of saved || []) media.push({ ...r, url: URL.createObjectURL(r.blob) });
    if (proj) {
      const o = JSON.parse(proj);
      S.project = { ...S.project, ...o.project };
      S.tracks = o.tracks && o.tracks.length ? o.tracks : defaultTracks();
      S.clips = (o.clips || []).map(normaliseClip);
      S.markers = o.markers || [];
    }
    setSave(media.length || S.clips.length ? 'Restored from this computer' : 'Saved on this computer');
  } catch { setSave('⚠ Local saving unavailable in this browser'); }
  S.clips.filter((c) => c.type === 'text').forEach((c) => loadFont(c.font));
  applyAspect(); renderMedia(); renderAll();
  if (document.fonts) document.fonts.ready.then(() => draw());
  requestAnimationFrame(tick);
}

(async function gate() {
  let token = '';
  try { token = localStorage.getItem('ashtavakra_admin_token') || ''; } catch {}
  if (!token) { location.replace('/admin'); return; }
  try {
    const r = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ action: 'status' }) });
    if (r.status === 401 || r.status === 404) { location.replace('/admin'); return; }
  } catch { /* offline: the editor works fully locally */ }
  boot();
})();
