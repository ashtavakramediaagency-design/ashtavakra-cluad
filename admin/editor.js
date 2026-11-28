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
const FONTS = ['Montserrat', 'Poppins', 'Plus Jakarta Sans', 'Space Grotesk', 'Bebas Neue', 'Anton', 'Oswald', 'Playfair Display', 'Pacifico', 'Arial', 'Georgia', 'Courier New'];
const TRANSITIONS = [['none', 'None'], ['fade', 'Fade'], ['slide-left', 'Slide left'], ['slide-right', 'Slide right'], ['slide-up', 'Slide up'], ['slide-down', 'Slide down'], ['zoom', 'Zoom'], ['wipe', 'Wipe'], ['blur', 'Blur'], ['spin', 'Spin']];
const TEXT_ANIMS = TRANSITIONS.concat([['typewriter', 'Typewriter']]);
const MOTIONS = [['none', 'None'], ['zoom-in', 'Zoom in (Ken Burns)'], ['zoom-out', 'Zoom out'], ['pan-left', 'Pan left'], ['pan-right', 'Pan right'], ['pan-up', 'Pan up'], ['pan-down', 'Pan down']];
const BLENDS = [['source-over', 'Normal'], ['screen', 'Screen'], ['multiply', 'Multiply'], ['overlay', 'Overlay'], ['lighten', 'Lighten'], ['darken', 'Darken'], ['color-dodge', 'Color dodge'], ['difference', 'Difference']];
const DEFAULT_FILTERS = { brightness: 100, contrast: 100, saturate: 100, hue: 0, blur: 0, grayscale: 0, sepia: 0, invert: 0, vignette: 0 };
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
};
const TEXT_PRESETS = [
  { name: 'Title', style: { font: 'Bebas Neue', size: 190, bold: false, color: '#ffffff', tIn: { type: 'zoom', dur: 0.6 }, tOut: { type: 'fade', dur: 0.4 } }, text: 'BIG TITLE' },
  { name: 'Subtitle', style: { font: 'Montserrat', size: 72, bold: true, color: '#ffffff', y: 0.62 }, text: 'Your subtitle here' },
  { name: 'Lower third', style: { font: 'Poppins', size: 54, bold: true, color: '#ffffff', bgColor: '#7c3aed', bgOpacity: 92, align: 'left', x: 0.3, y: 0.84, shadow: false, tIn: { type: 'slide-right', dur: 0.5 }, tOut: { type: 'slide-left', dur: 0.4 } }, text: 'Name Surname\nDesignation' },
  { name: 'Caption', style: { font: 'Plus Jakarta Sans', size: 50, bold: true, color: '#ffffff', bgColor: '#000000', bgOpacity: 65, y: 0.88, shadow: false, tIn: { type: 'fade', dur: 0.2 } }, text: 'Add your caption text' },
  { name: 'Bold pop', style: { font: 'Anton', size: 170, bold: false, color: '#facc15', strokeColor: '#000000', strokeW: 7, tIn: { type: 'zoom', dur: 0.35 } }, text: 'WOW!' },
  { name: 'Quote', style: { font: 'Playfair Display', size: 78, bold: true, italic: true, color: '#f8fafc' }, text: '“Results speak louder.”' },
  { name: 'Neon', style: { font: 'Pacifico', size: 120, bold: false, color: '#67e8f9', shadow: true }, text: 'Neon vibes' },
  { name: 'Typewriter', style: { font: 'Courier New', size: 64, bold: true, color: '#e2e8f0', tIn: { type: 'typewriter', dur: 1.5 } }, text: 'Typing effect…' },
  { name: 'Call to action', style: { font: 'Poppins', size: 64, bold: true, color: '#ffffff', bgColor: '#16a34a', bgOpacity: 100, y: 0.8, shadow: false, tIn: { type: 'slide-up', dur: 0.45 } }, text: 'DM us on WhatsApp' },
  { name: 'Brand', style: { font: 'Space Grotesk', size: 96, bold: true, color: '#ffffff', spacing: 8, tIn: { type: 'blur', dur: 0.8 } }, text: 'ASHTAVAKRA MEDIA' },
];
const CARD_PRESETS = [
  { name: 'Intro card', bg: '#0b0b18', text: 'ASHTAVAKRA MEDIA', font: 'Space Grotesk', color: '#ffffff', size: 110 },
  { name: 'Offer card', bg: '#7c3aed', text: '20% OFF\nyour first project', font: 'Montserrat', color: '#ffffff', size: 110 },
  { name: 'Outro card', bg: '#06b6d4', text: 'Follow @ashtavakramedia', font: 'Poppins', color: '#0b0b18', size: 80 },
  { name: 'Black + white text', bg: '#000000', text: 'Chapter 1', font: 'Playfair Display', color: '#ffffff', size: 120 },
];
const SWATCHES = ['#000000', '#ffffff', '#7c3aed', '#06b6d4', '#16a34a', '#facc15', '#f43f5e', '#0b0b18', '#1e3a8a', '#9333ea', '#ea580c', '#64748b', '#be185d', '#0f766e', '#fef3c7', '#111827'];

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
let clipboard = null;
let exporting = null;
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
  if (type === 'color') base.color = '#7c3aed';
  return Object.assign(base, clone(extra));
}

function normaliseClip(c) {
  const d = newClip(c.type, c.trackId, c.start, c.dur);
  return { ...d, ...c, crop: { ...d.crop, ...(c.crop || {}) }, filters: { ...DEFAULT_FILTERS, ...(c.filters || {}) }, tIn: { ...d.tIn, ...(c.tIn || {}) }, tOut: { ...d.tOut, ...(c.tOut || {}) } };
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
const els = new Map(); // clipId -> {el, gain, recGain, mediaId}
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
  src.connect(gain); gain.connect(masterGain); gain.connect(recDest);
  r = { el, gain, mediaId: c.mediaId };
  els.set(c.id, r);
  return r;
}
function dropEl(id) { const r = els.get(id); if (!r) return; try { r.el.pause(); r.gain.disconnect(); r.el.removeAttribute('src'); r.el.load(); r.el.remove(); } catch {} els.delete(id); }
function cleanupEls() { for (const id of Array.from(els.keys())) if (!getClip(id)) dropEl(id); }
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
  const n = S.tracks.filter((k) => k.kind === kind).length + 1;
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
  if (isAV(c)) right.in = c.in + off * c.speed;
  right.tIn = { ...right.tIn, type: c.type === 'text' ? c.tIn.type : 'none' };
  c.tOut = { ...c.tOut, type: 'none' };
  right.fadeIn = 0; c.fadeOut = 0;
  c.dur = off;
  S.clips.push(right);
  return right;
}
function doSplit() {
  const eps = 0.04;
  let targets = selClip() ? [selClip()] : S.clips.filter((c) => !getTrack(c.trackId)?.locked);
  targets = targets.filter((c) => t > c.start + eps && t < c.start + c.dur - eps);
  if (!targets.length) return toast('Move the playhead over a clip to split it');
  commit(() => { let last; targets.forEach((c) => { last = splitClip(c, t); }); if (sel) sel = last.id; });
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
    if (!getTrack(d.trackId) || overlaps(d.trackId, d.start, d.dur)) d.trackId = freeTrack(trackKind(d), d.start, d.dur, true).id;
    S.clips.push(d); sel = d.id;
  });
}
function doDetach() {
  const c = selClip();
  if (!c || c.type !== 'video') return toast('Select a video clip to detach its audio');
  if (c.detached) return toast('Audio is already detached');
  commit(() => {
    const k = freeTrack('audio', c.start, c.dur);
    S.clips.push(newClip('audio', k.id, c.start, c.dur, { mediaId: c.mediaId, in: c.in, speed: c.speed, volume: c.volume || 1, fadeIn: c.fadeIn, fadeOut: c.fadeOut }));
    c.volume = 0; c.detached = true;
  });
  toast('Audio detached to its own track');
}
async function doFreeze() {
  const c = selClip();
  if (!c || c.type !== 'video' || !(t > c.start + 0.05 && t < c.start + c.dur - 0.05)) return toast('Select a video clip and put the playhead over it');
  const r = getEl(c); const v = r && r.el;
  if (!v || v.readyState < 2) return toast('Video frame not ready yet, try again');
  const cnv = document.createElement('canvas'); cnv.width = v.videoWidth; cnv.height = v.videoHeight;
  cnv.getContext('2d').drawImage(v, 0, 0);
  const blob = await new Promise((res) => cnv.toBlob(res, 'image/png'));
  const m = await addMediaFile(new File([blob], `freeze-${fmt(t).replace(/:/g, '-')}.png`, { type: 'image/png' }));
  if (!m) return;
  const FD = 2;
  commit(() => {
    const right = splitClip(c, t);
    S.clips.forEach((x) => { if (x.trackId === c.trackId && x.id !== c.id && x.start >= t - 1e-6) x.start += FD; });
    const keep = ['x', 'y', 'scale', 'rot', 'opacity', 'flipH', 'flipV', 'fit', 'crop', 'filters', 'blend'];
    const extra = { mediaId: m.id }; keep.forEach((k) => (extra[k] = clone(c[k])));
    const img = newClip('image', c.trackId, t, FD, extra);
    S.clips.push(img); sel = img.id; void right;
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

function play() {
  if (exporting && !exporting.running) return;
  if (projectEnd() <= 0) return toast('The timeline is empty');
  audioCtx().resume();
  if (t >= projectEnd() - 0.01) t = 0;
  playing = true; $('#tp-play').innerHTML = '<i class="fa-solid fa-pause"></i>';
}
function pause() {
  playing = false; $('#tp-play').innerHTML = '<i class="fa-solid fa-play"></i>';
  for (const r of els.values()) if (!r.el.paused) r.el.pause();
}
function togglePlay() { playing ? pause() : play(); }
function seek(time) { t = clamp(time, 0, Math.max(projectEnd(), 0)); if (!playing) syncMedia(); updateTimeUI(); }

function clipFade(c, local) {
  let f = 1;
  if (c.fadeIn > 0) f = Math.min(f, local / c.fadeIn);
  if (c.fadeOut > 0) f = Math.min(f, (c.dur - local) / c.fadeOut);
  return clamp(f, 0, 1);
}
function syncMedia() {
  for (const c of S.clips) {
    if (!isAV(c)) continue;
    const r = getEl(c); if (!r) continue;
    const el = r.el; const k = getTrack(c.trackId);
    const active = t >= c.start && t < c.start + c.dur;
    const near = !active && t < c.start && c.start - t < 1.2;
    if (active) {
      const target = c.in + (t - c.start) * c.speed;
      if (el.playbackRate !== c.speed) el.playbackRate = c.speed;
      if (playing) {
        if (el.paused) { el.currentTime = target; el.play().catch(() => {}); }
        else if (Math.abs(el.currentTime - target) > 0.3) el.currentTime = target;
      } else {
        if (!el.paused) el.pause();
        if (!el.seeking && Math.abs(el.currentTime - target) > 0.03) el.currentTime = target;
      }
      const audible = !(k && (k.muted || (k.kind === 'visual' && k.hidden)));
      r.gain.gain.value = audible ? (c.volume ?? 1) * clipFade(c, t - c.start) : 0;
    } else {
      if (!el.paused) el.pause();
      r.gain.gain.value = 0;
      if (near && !el.seeking && Math.abs(el.currentTime - c.in) > 0.1) el.currentTime = c.in;
    }
  }
}

let lastTs = 0;
function tick(ts) {
  const dt = lastTs ? Math.min(0.25, (ts - lastTs) / 1000) : 0; lastTs = ts;
  if (playing) {
    t += dt;
    const end = projectEnd();
    if (t >= end) {
      if (exporting && exporting.running) { t = end; finishExport(); }
      else if (looping && end > 0) t = 0;
      else { t = end; pause(); }
    }
    followPlayhead();
  }
  syncMedia(); draw(); updateTimeUI();
  requestAnimationFrame(tick);
}

/* ======================= rendering ======================= */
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
    for (const c of active) drawClip(c, t - c.start, W, H);
  }
  drawOverlay(W, H);
  $('#stage-empty').hidden = S.clips.length > 0;
  if (exportCv) exportCtx.drawImage(cv, 0, 0, exportCv.width, exportCv.height);
}
function drawClip(c, local, W, H) {
  let src = null, sw = 0, sh = 0;
  if (c.type === 'video') {
    const r = getEl(c); if (!r || !r.el.videoWidth || r.el.readyState < 1) return;
    src = r.el; sw = src.videoWidth; sh = src.videoHeight;
  } else if (c.type === 'image') {
    const m = getMedia(c.mediaId); if (!m) return;
    const im = getImg(m); if (!im.complete || !im.naturalWidth) return;
    src = im; sw = im.naturalWidth; sh = im.naturalHeight;
  }
  let alpha = c.opacity, tx = 0, ty = 0, sc = 1, spin = 0, wipe = 1, blur = 0, chars = 1;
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
    }
  };
  if (c.tIn.type !== 'none' && c.tIn.dur > 0 && local < c.tIn.dur) fx(c.tIn.type, c.tIn.type === 'typewriter' ? clamp(local / c.tIn.dur, 0, 1) : ease(clamp(local / c.tIn.dur, 0, 1)), 'in');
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
  }
  if (alpha <= 0.002) return;

  cx.save();
  cx.globalAlpha = clamp(alpha, 0, 1);
  cx.globalCompositeOperation = c.blend || 'source-over';
  cx.filter = filterStr(c.filters, blur);
  const px = c.x * W + tx, py = c.y * H + ty;
  cx.translate(px, py);
  cx.rotate(((c.rot || 0) + spin) * Math.PI / 180);
  const s = c.scale * sc;
  cx.scale(s * (c.flipH ? -1 : 1), s * (c.flipV ? -1 : 1));
  let bw = W, bh = H;
  if (c.type === 'text') {
    [bw, bh] = drawText(c, chars, wipe);
  } else if (c.type === 'color') {
    if (wipe < 1) { cx.beginPath(); cx.rect(-bw / 2, -bh / 2, bw * wipe, bh); cx.clip(); }
    cx.fillStyle = c.color; cx.fillRect(-bw / 2, -bh / 2, bw, bh);
  } else {
    const cr = c.crop;
    const sx = sw * cr.l / 100, sy = sh * cr.t / 100;
    const sW = sw * (1 - (cr.l + cr.r) / 100), sH = sh * (1 - (cr.t + cr.b) / 100);
    if (sW < 2 || sH < 2) { cx.restore(); return; }
    if (c.fit === 'stretch') { bw = W; bh = H; }
    else { const r = c.fit === 'cover' ? Math.max(W / sW, H / sH) : Math.min(W / sW, H / sH); bw = sW * r; bh = sH * r; }
    if (wipe < 1) { cx.beginPath(); cx.rect(-bw / 2, -bh / 2, bw * wipe, bh); cx.clip(); }
    cx.drawImage(src, sx, sy, sW, sH, -bw / 2, -bh / 2, bw, bh);
  }
  if (c.filters.vignette > 0 && c.type !== 'text') {
    cx.filter = 'none'; cx.globalCompositeOperation = 'source-over';
    const g = cx.createRadialGradient(0, 0, Math.min(bw, bh) * 0.28, 0, 0, Math.hypot(bw, bh) / 2);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${c.filters.vignette / 100})`);
    cx.fillStyle = g; cx.fillRect(-bw / 2, -bh / 2, bw, bh);
  }
  cx.restore();
  boxes.push({ id: c.id, x: px, y: py, w: Math.abs(bw * s), h: Math.abs(bh * s), rot: (c.rot || 0) + spin });
}
function drawText(c, chars, wipe) {
  cx.font = `${c.italic ? 'italic ' : ''}${c.bold ? '700' : '400'} ${c.size}px "${c.font}", sans-serif`;
  cx.textBaseline = 'middle';
  if ('letterSpacing' in cx) cx.letterSpacing = (c.spacing || 0) + 'px';
  const full = String(c.text || '');
  const lines = full.split('\n');
  const shown = (chars < 1 ? full.slice(0, Math.round(full.length * chars)) : full).split('\n');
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
  shown.forEach((line, i) => {
    const y = -bh / 2 + pad * 0.45 + lh * (i + 0.5);
    if (c.strokeW > 0) { cx.lineJoin = 'round'; cx.lineWidth = c.strokeW * 2; cx.strokeStyle = c.strokeColor; cx.strokeText(line, ax, y); }
    cx.fillStyle = c.color; cx.fillText(line, ax, y);
  });
  cx.shadowColor = 'transparent';
  if ('letterSpacing' in cx) cx.letterSpacing = '0px';
  return [bw, bh];
}
function drawOverlay(W, H) {
  ox.clearRect(0, 0, W, H);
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
    const p = clamp(t / exporting.end, 0, 1);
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
  const ic = { video: 'fa-solid fa-film', image: 'fa-regular fa-image', audio: 'fa-solid fa-music', text: 'fa-solid fa-font', color: 'fa-solid fa-square' }[c.type];
  const name = c.type === 'text' ? (c.text || '').replace(/\n/g, ' ') : c.type === 'color' ? 'Colour' : m ? m.name : 'Missing media';
  const lbl = mk('div', 'lbl'); lbl.append(icon(ic), document.createTextNode(name));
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
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up);
      if (moved) { renderAll(); scheduleSave(); }
    };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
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
  const up = () => { window.removeEventListener('pointermove', go); window.removeEventListener('pointerup', up); };
  window.addEventListener('pointermove', go); window.addEventListener('pointerup', up);
}
function setSel(id) {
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
    const o = { x: c.x, y: c.y }; let moved = false;
    ov.setPointerCapture(e.pointerId); ov.style.cursor = 'grabbing';
    const mv = (ev) => {
      const [qx, qy] = toCanvas(ev);
      if (!moved) { pushHistory(); moved = true; }
      let nx = o.x + (qx - px) / ov.width, ny = o.y + (qy - py) / ov.height;
      if (snapOn) { if (Math.abs(nx - 0.5) < 0.012) nx = 0.5; if (Math.abs(ny - 0.5) < 0.012) ny = 0.5; }
      c.x = +nx.toFixed(4); c.y = +ny.toFixed(4);
    };
    const up = () => { ov.removeEventListener('pointermove', mv); ov.removeEventListener('pointerup', up); ov.style.cursor = ''; if (moved) { renderInspector(); scheduleSave(); } };
    ov.addEventListener('pointermove', mv); ov.addEventListener('pointerup', up);
  });
  let wheelTimer;
  ov.addEventListener('wheel', (e) => {
    const c = selClip(); if (!c || c.type === 'audio' || getTrack(c.trackId)?.locked) return;
    e.preventDefault();
    if (!wheelTimer) pushHistory();
    clearTimeout(wheelTimer); wheelTimer = setTimeout(() => { wheelTimer = null; renderInspector(); scheduleSave(); }, 400);
    c.scale = clamp(+(c.scale * (e.deltaY < 0 ? 1.04 : 0.96)).toFixed(3), 0.05, 8);
  }, { passive: false });
  ov.addEventListener('pointermove', (e) => {
    if (e.buttons) return;
    const [px, py] = toCanvas(e);
    ov.style.cursor = boxes.some((b) => Math.abs(px - b.x) <= b.w / 2 && Math.abs(py - b.y) <= b.h / 2) ? 'move' : 'default';
  });
}

/* ======================= inspector ======================= */
function renderInspector() {
  const box = $('#inspector'); box.textContent = '';
  const c = selClip();
  if (!c) return renderProjectPanel(box);
  const m = getMedia(c.mediaId);
  const head = mk('div', 'i-head');
  head.append(mk('span', 'chip', c.type), mk('h3', '', c.type === 'text' ? 'Text' : c.type === 'color' ? 'Colour clip' : m ? m.name : 'Missing media'));
  box.append(head);

  const acts = mk('div', 'i-actions');
  const act = (ic, label, fn, cls = '') => { const b = mk('button', 'btn ' + cls); b.append(icon(ic), document.createTextNode(label)); b.onclick = fn; acts.append(b); };
  act('fa-solid fa-scissors', 'Split', doSplit);
  act('fa-regular fa-clone', 'Duplicate', doDuplicate);
  act('fa-solid fa-trash', 'Delete', () => doDelete(false), 'danger');
  if (c.type === 'video') { act('fa-regular fa-snowflake', 'Freeze', doFreeze); act('fa-solid fa-link-slash', 'Detach', doDetach); }
  box.append(acts);

  const sec = (title, open = true) => { const d = mk('details'); d.open = open; d.append(mk('summary', '', title)); box.append(d); return d; };
  const redraw = () => { if (!playing) syncMedia(); };

  // ---- text
  if (c.type === 'text') {
    const s = sec('Text');
    s.append(ctlText('Content', () => c.text, (v) => (c.text = v), true));
    s.append(ctlSelect('Font', FONTS.map((f) => [f, f]), () => c.font, (v) => { c.font = v; loadFont(v); }));
    s.append(ctlRange('Size', () => c.size, (v) => (c.size = v), 10, 400, 1));
    s.append(ctlColor('Colour', () => c.color, (v) => (c.color = v)));
    s.append(ctlSeg('Style', [['bold', '<b>B</b>'], ['italic', '<i>I</i>'], ['shadow', 'Shadow']], (k) => c[k], (k) => (c[k] = !c[k]), true));
    s.append(ctlSeg('Align', [['left', '<i class="fa-solid fa-align-left"></i>'], ['center', '<i class="fa-solid fa-align-center"></i>'], ['right', '<i class="fa-solid fa-align-right"></i>']], (k) => c.align === k, (k) => (c.align = k)));
    s.append(ctlRange('Spacing', () => c.spacing || 0, (v) => (c.spacing = v), -10, 60, 1));
    s.append(ctlColor('Box colour', () => c.bgColor, (v) => (c.bgColor = v)));
    s.append(ctlRange('Box opacity', () => c.bgOpacity, (v) => (c.bgOpacity = v), 0, 100, 1, '%'));
    s.append(ctlColor('Outline', () => c.strokeColor, (v) => (c.strokeColor = v)));
    s.append(ctlRange('Outline width', () => c.strokeW, (v) => (c.strokeW = v), 0, 30, 0.5));
  }
  if (c.type === 'color') { const s = sec('Colour'); s.append(ctlColor('Fill', () => c.color, (v) => (c.color = v))); }

  // ---- timing
  const tm = sec('Timing');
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
  }

  if (c.type !== 'audio') {
    // ---- transform
    const tr = sec('Transform');
    tr.append(ctlRange('Position X', () => Math.round(c.x * 1000) / 10, (v) => (c.x = v / 100), -50, 150, 0.1, '%'));
    tr.append(ctlRange('Position Y', () => Math.round(c.y * 1000) / 10, (v) => (c.y = v / 100), -50, 150, 0.1, '%'));
    tr.append(ctlRange('Scale', () => Math.round(c.scale * 100), (v) => (c.scale = v / 100), 5, 500, 1, '%'));
    tr.append(ctlRange('Rotation', () => c.rot, (v) => (c.rot = v), -180, 180, 1, '°'));
    tr.append(ctlRange('Opacity', () => Math.round(c.opacity * 100), (v) => (c.opacity = v / 100), 0, 100, 1, '%'));
    tr.append(ctlSeg('Flip', [['flipH', '<i class="fa-solid fa-left-right"></i> H'], ['flipV', '<i class="fa-solid fa-up-down"></i> V']], (k) => c[k], (k) => (c[k] = !c[k]), true));
    if (c.type === 'video' || c.type === 'image') tr.append(ctlSelect('Fit', [['contain', 'Fit (letterbox)'], ['cover', 'Fill (crop to frame)'], ['stretch', 'Stretch']], () => c.fit, (v) => (c.fit = v)));
    tr.append(ctlSelect('Blend', BLENDS, () => c.blend, (v) => (c.blend = v)));
    const quick = mk('div', 'chips');
    [['Center', () => { c.x = 0.5; c.y = 0.5; }], ['Reset', () => { c.x = 0.5; c.y = 0.5; c.scale = 1; c.rot = 0; c.opacity = 1; c.flipH = c.flipV = false; }]].forEach(([l, fn]) => { const b = mk('button', '', l); b.onclick = () => commit(fn); quick.append(b); });
    tr.append(quick);

    if (c.type === 'video' || c.type === 'image') {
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
  void redraw;
}

function renderProjectPanel(box) {
  const head = mk('div', 'i-head'); head.append(mk('span', 'chip', 'project'), mk('h3', '', 'Project settings')); box.append(head);
  const s = mk('details'); s.open = true; s.append(mk('summary', '', 'Canvas')); box.append(s);
  s.append(ctlSelect('Format', Object.keys(ASPECTS).map((k) => [k, ASPECT_LABEL[k]]), () => S.project.aspect, (v) => { S.project.aspect = v; applyAspect(); }));
  s.append(ctlSelect('Frame rate', [[24, '24 fps (film)'], [25, '25 fps'], [30, '30 fps'], [60, '60 fps (smooth)']], () => S.project.fps, (v) => (S.project.fps = +v)));
  s.append(ctlColor('Background', () => S.project.bg, (v) => (S.project.bg = v)));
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
  for (const m of media) {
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
  const cp = $('#card-presets');
  CARD_PRESETS.forEach((p) => {
    const b = mk('button', 'preset'); b.style.background = p.bg; b.style.color = p.color; b.style.fontFamily = `"${p.font}"`; b.style.fontWeight = 700;
    b.textContent = p.name; b.onclick = () => addColorClip(p.bg, p); cp.append(b);
  });
}

/* ======================= recording ======================= */
let voice = null;
async function toggleVoice() {
  if (voice) { voice.rec.stop(); return; }
  if (!navigator.mediaDevices?.getUserMedia) return toast('Microphone recording is not supported in this browser');
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch { return toast('Microphone permission was blocked'); }
  const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find((x) => window.MediaRecorder && MediaRecorder.isTypeSupported(x)) || '';
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : {});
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
  rec.start(250);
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
  if (screenRec) { screenRec.stop(); return; }
  if (!navigator.mediaDevices?.getDisplayMedia) return toast('Screen recording is not supported in this browser');
  let stream;
  try { stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true }); }
  catch { return; }
  const mime = ['video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((x) => MediaRecorder.isTypeSupported(x)) || '';
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : {});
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
  rec.start(500); screenRec = rec;
  $('#btn-screen').classList.add('on'); $('#btn-screen span').textContent = 'Stop screen recording';
}

/* ======================= export ======================= */
// Most compatible first: H.264 + AAC in MP4 plays everywhere (WhatsApp, Instagram, iPhone, YouTube).
const EXPORT_FORMATS = [
  ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'MP4 (H.264 + AAC) — works everywhere'],
  ['video/mp4;codecs=avc1.4D401F,mp4a.40.2', 'MP4 (H.264 + AAC) — works everywhere'],
  ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'MP4 (H.264 + AAC) — works everywhere'],
  ['video/mp4;codecs=avc1.42E01E,opus', 'MP4 (H.264 + Opus) — plays in browsers, YouTube, VLC'],
  ['video/mp4;codecs=avc1.42E01E', 'MP4 (H.264, no audio support in this browser)'],
  ['video/webm;codecs=vp9,opus', 'WebM — fine for YouTube; convert to MP4 for Instagram/WhatsApp'],
  ['video/webm;codecs=vp8,opus', 'WebM — fine for YouTube; convert to MP4 for Instagram/WhatsApp'],
  ['video/webm', 'WebM'],
];
function pickFormat() { return EXPORT_FORMATS.find(([m]) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || ['', '']; }
function pickMime() { return pickFormat()[0]; }
function openExport() {
  if (projectEnd() <= 0) return toast('Add something to the timeline first');
  pause();
  const [mime, label] = pickFormat();
  $('#ex-info').textContent = `Length ${fmt(projectEnd())} · ${S.project.w}×${S.project.h} @ ${S.project.fps}fps · Format: ${mime ? label : 'export not supported in this browser — use Chrome or Edge'}`;
  $('#ex-setup').hidden = false; $('#ex-run').hidden = true; $('#ex-done').hidden = true;
  $('#m-export').hidden = false;
}
async function startExport() {
  const mime = pickMime();
  if (!mime || !cv.captureStream) return toast('Export needs Chrome or Edge on a computer');
  const end = projectEnd();
  audioCtx(); await actx.resume();
  const { w: W, h: H, fps } = S.project;
  const scale = $('#ex-res').value === '720' ? Math.min(1, 720 / Math.min(W, H)) : 1;
  let target = cv;
  if (scale !== 1) {
    exportCv = document.createElement('canvas');
    exportCv.width = Math.round((W * scale) / 2) * 2; exportCv.height = Math.round((H * scale) / 2) * 2;
    exportCtx = exportCv.getContext('2d'); target = exportCv;
  }
  const q = { high: 0.2, medium: 0.11, low: 0.06 }[$('#ex-q').value];
  const bps = Math.round(target.width * target.height * fps * q);
  const stream = target.captureStream(fps);
  recDest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
  let rec;
  try { rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bps, audioBitsPerSecond: 192000 }); }
  catch { exportCv = null; return toast('This browser could not start the video encoder'); }
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  exporting = { rec, end, running: false, cancelled: false, chunks, mime };
  rec.onstop = () => onExportStopped();
  $('#ex-setup').hidden = true; $('#ex-run').hidden = false; $('#ex-bar').style.width = '0%';
  sel = null; renderTimeline();
  // prime all media at the start position
  t = 0; syncMedia(); draw();
  await sleep(700);
  if (exporting.cancelled) return;
  rec.start(500);
  exporting.running = true;
  playing = true; lastTs = 0;
  $('#tp-play').innerHTML = '<i class="fa-solid fa-pause"></i>';
}
function finishExport() {
  if (!exporting) return;
  exporting.running = false; pause();
  setTimeout(() => exporting && exporting.rec.state !== 'inactive' && exporting.rec.stop(), 300);
}
function cancelExport() {
  if (!exporting) { $('#m-export').hidden = true; return; }
  exporting.cancelled = true; exporting.running = false; pause();
  if (exporting.rec.state !== 'inactive') exporting.rec.stop(); else onExportStopped();
}
function onExportStopped() {
  const ex = exporting; exporting = null; exportCv = null; exportCtx = null;
  if (!ex) return;
  if (ex.cancelled) { $('#m-export').hidden = true; toast('Export cancelled'); return; }
  const type = ex.mime.split(';')[0];
  const blob = new Blob(ex.chunks, { type });
  const url = URL.createObjectURL(blob);
  const slug = (S.project.name || 'video').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'video';
  const ext = type.includes('mp4') ? 'mp4' : 'webm';
  $('#ex-dl').href = url; $('#ex-dl').download = `${slug}.${ext}`;
  $('#ex-video').src = url;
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
  $('#ex-start').onclick = startExport;
  $('#ex-cancel').onclick = cancelExport;
  $$('[data-close]').forEach((b) => (b.onclick = () => {
    const modal = b.closest('.modal');
    if (modal.id === 'm-export' && exporting) return cancelExport();
    modal.hidden = true;
  }));

  $('#tp-play').onclick = togglePlay;
  $('#tp-start').onclick = () => seek(0);
  $('#tp-end').onclick = () => seek(projectEnd());
  $('#tp-prev').onclick = () => { pause(); seek(t - frame()); };
  $('#tp-next').onclick = () => { pause(); seek(t + frame()); };
  $('#tp-loop').onclick = (e) => { looping = !looping; e.currentTarget.classList.toggle('toggle', true); e.currentTarget.classList.toggle('on', looping); };
  $('#tp-guides').onclick = (e) => { guides = !guides; e.currentTarget.classList.toggle('toggle', true); e.currentTarget.classList.toggle('on', guides); };
  $('#tp-snap').onclick = saveFrame;
  $('#tp-full').onclick = () => { const st = $('#stage'); (document.fullscreenElement ? document.exitFullscreen() : st.requestFullscreen?.())?.catch?.(() => {}); };
  $('#master-vol').oninput = (e) => { if (masterGain) masterGain.gain.value = +e.target.value; };

  $('#tb-split').onclick = doSplit;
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
