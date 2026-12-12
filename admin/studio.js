(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const SIZES = { portrait: [1080, 1350], square: [1080, 1080], story: [1080, 1920], wide: [1920, 1080], print: [2480, 3508] };
  const MAX_PHOTO = 25 * 1024 * 1024;
  const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
  const art = $('art');
  const reel = $('reel-canvas');
  const images = new Map();
  const undone = [], redone = [];
  let token, db, project, selected, activeView, drag, saveRevision = 0, noticeTimer;
  let reelSource, reelFile, reelUrl, reelFrame, reelCapture, music, preparingReel;
  const blank = () => ({ id: crypto.randomUUID(), name: 'Untitled design', size: 'portrait', background: '#202d24', layers: [] });
  const current = () => project.layers.find((layer) => layer.id === selected);
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
  const clone = (v) => structuredClone(v);

  function notice(text) {
    clearTimeout(noticeTimer);
    $('studio-status').textContent = text;
    $('studio-status').hidden = false;
    noticeTimer = setTimeout(() => { $('studio-status').hidden = true; }, 4200);
  }
  function show(view) {
    if (!['design', 'reel', 'publish'].includes(view)) view = 'design';
    activeView = view;
    for (const button of document.querySelectorAll('[data-view]')) {
      const active = button.dataset.view === view;
      button.setAttribute('aria-pressed', String(active));
      $(button.dataset.view).hidden = !active;
    }
    if (view === 'publish') document.dispatchEvent(new Event('studio:publisher'));
  }
  function navigate(view) {
    history.replaceState(null, '', '#' + view);
    show(view);
  }
  async function authenticatedFetch(path, options = {}) {
    const response = await fetch(path, { ...options, headers: { ...options.headers, Authorization: 'Bearer ' + token } });
    if (response.status === 401) {
      $('studio').hidden = true;
      $('gate').hidden = false;
      const link = document.createElement('a');
      link.href = '/admin/';
      link.textContent = 'Sign in to Creative Studio';
      $('gate').replaceChildren(link);
    }
    return response;
  }

  function openDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('ashtavakra-design', 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('projects', { keyPath: 'id' });
        request.result.createObjectStore('media');
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  function storage(store, mode, action) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const request = action(tx.objectStore(store));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error || new Error('Local storage unavailable'));
    });
  }
  async function save() {
    const revision = ++saveRevision;
    const data = clone(project);
    if (!db) return;
    try {
      await storage('projects', 'readwrite', (table) => table.put(data));
      if (revision !== saveRevision) return;
      const options = Array.from($('projects').options);
      const option = options.find((item) => item.value === data.id);
      if (option) option.textContent = data.name;
      else $('projects').append(new Option(data.name, data.id));
      $('projects').value = data.id;
      localStorage.setItem('am-design-project', data.id);
    } catch { notice('This browser could not save your design. Download a copy to keep it.'); }
  }

  function remember() {
    undone.push(clone(project));
    if (undone.length > 45) undone.shift();
    redone.length = 0;
  }
  function change(fn) {
    remember();
    fn();
    refresh();
    void save();
  }
  function historyStep(from, to) {
    if (!from.length) return;
    to.push(clone(project));
    project = from.pop();
    refresh();
    void save();
  }
  function makeLayer(type, values = {}) {
    return { id: crypto.randomUUID(), type, name: type === 'text' ? 'Text' : type === 'shape' ? 'Shape' : 'Photo',
      x: .5, y: .5, w: .82, h: .22, rotation: 0, opacity: 100,
      color: '#f7f9f3', font: 'Inter', weight: 750, fontSize: 7, align: 'center', text: 'Your headline',
      fit: 'cover', zoom: 100, panX: 50, panY: 50, brightness: 100, contrast: 100, saturation: 100, shape: 'rounded', ...values };
  }
  function addLayer(layer) {
    project.layers.push(layer);
    selected = layer.id;
  }
  function font(layer, width) {
    const family = layer.font === 'Inter' ? 'Inter, sans-serif' : layer.font;
    return `${layer.weight} ${width * layer.fontSize / 100}px ${family}`;
  }
  function linesFor(ctx, text, width) {
    return text.split('\n').flatMap((paragraph) => {
      const lines = [];
      let line = '';
      for (const word of paragraph.split(/\s+/)) {
        const next = line ? line + ' ' + word : word;
        if (line && ctx.measureText(next).width > width) { lines.push(line); line = word; }
        else line = next;
      }
      lines.push(line);
      return lines;
    });
  }
  function drawPhoto(ctx, image, w, h, layer) {
    const iw = image.width, ih = image.height;
    const ratios = [w / iw, h / ih];
    const scale = (layer.fit === 'contain' ? Math.min(...ratios) : Math.max(...ratios)) * layer.zoom / 100;
    const dw = iw * scale, dh = ih * scale;
    ctx.beginPath();
    ctx.rect(-w / 2, -h / 2, w, h);
    ctx.clip();
    if ('filter' in ctx) ctx.filter = `brightness(${layer.brightness}%) contrast(${layer.contrast}%) saturate(${layer.saturation}%)`;
    ctx.drawImage(image, -w / 2 + (w - dw) * layer.panX / 100, -h / 2 + (h - dh) * layer.panY / 100, dw, dh);
  }
  function paintDesign(canvas, editing = false) {
    const [width, height] = SIZES[project.size];
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = project.background;
    ctx.fillRect(0, 0, width, height);
    for (const layer of project.layers) {
      const w = layer.w * width, h = layer.h * height;
      ctx.save();
      ctx.translate(layer.x * width, layer.y * height);
      ctx.rotate(layer.rotation * Math.PI / 180);
      ctx.globalAlpha = layer.opacity / 100;
      ctx.fillStyle = layer.color;
      if (layer.type === 'photo' && images.has(layer.mediaId)) {
        drawPhoto(ctx, images.get(layer.mediaId), w, h, layer);
      } else if (layer.type === 'shape') {
        ctx.beginPath();
        if (layer.shape === 'circle') ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, 2 * Math.PI);
        else if (layer.shape === 'rounded' && ctx.roundRect) ctx.roundRect(-w / 2, -h / 2, w, h, Math.min(w, h) * .17);
        else ctx.rect(-w / 2, -h / 2, w, h);
        ctx.fill();
      } else if (layer.type === 'text') {
        ctx.font = font(layer, width);
        ctx.textAlign = layer.align;
        ctx.textBaseline = 'middle';
        const lines = linesFor(ctx, layer.text, w);
        const step = layer.fontSize * width / 100 * 1.18;
        const left = layer.align === 'left' ? -w / 2 : layer.align === 'right' ? w / 2 : 0;
        lines.forEach((line, i) => ctx.fillText(line, left, (i - (lines.length - 1) / 2) * step, w));
      }
      if (editing && layer.id === selected) {
        if ('filter' in ctx) ctx.filter = 'none';
        ctx.globalAlpha = 1;
        ctx.lineWidth = width / 550;
        ctx.setLineDash([width / 105, width / 150]);
        ctx.strokeStyle = '#d6ff92';
        ctx.strokeRect(-w / 2, -h / 2, w, h);
        const handle = width / 80;
        ctx.fillStyle = '#d6ff92';
        for (const x of [-w / 2, w / 2]) for (const y of [-h / 2, h / 2]) ctx.fillRect(x - handle / 2, y - handle / 2, handle, handle);
      }
      ctx.restore();
    }
    if (editing && $('grid-guides').getAttribute('aria-pressed') === 'true') {
      ctx.save();
      ctx.strokeStyle = '#dcf7b6a0';
      ctx.lineWidth = width / 850;
      ctx.beginPath();
      for (const mark of [1 / 3, 2 / 3]) {
        ctx.moveTo(width * mark, 0); ctx.lineTo(width * mark, height);
        ctx.moveTo(0, height * mark); ctx.lineTo(width, height * mark);
      }
      ctx.stroke();
      ctx.restore();
    }
  }
  function fitArt() {
    const frame = $('canvas-frame');
    const scale = Math.min((frame.clientWidth - 40) / art.width, (frame.clientHeight - 40) / art.height);
    if (scale <= 0) return;
    art.style.width = art.width * scale + 'px';
    art.style.height = art.height * scale + 'px';
  }
  function paint() {
    paintDesign(art, true);
    fitArt();
    $('canvas-size').textContent = art.width + ' × ' + art.height + ' px';
  }
  function inputFor(label, field, options, layer) {
    const node = document.createElement('label');
    node.textContent = label;
    const input = document.createElement(options.choices ? 'select' : options.type === 'textarea' ? 'textarea' : 'input');
    if (options.choices) {
      for (const [value, title] of options.choices) input.add(new Option(title, value));
    } else if (options.type !== 'textarea') input.type = options.type || 'range';
    for (const k of ['min', 'max', 'step', 'maxLength', 'rows']) if (k in options) input[k] = options[k];
    const displayScale = options.scale || 1;
    input.value = options.numeric ? layer[field] * displayScale : layer[field];
    let changed = false;
    input.addEventListener('input', () => {
      if (!changed) { remember(); changed = true; }
      layer[field] = options.numeric ? Number(input.value) / displayScale : input.value;
      paint();
    });
    input.addEventListener('change', () => { if (changed) { changed = false; refresh(); void save(); } });
    node.append(input);
    return node;
  }
  function layerControls() {
    const layer = current();
    $('layers').replaceChildren(...project.layers.slice().reverse().map((item) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = item.type === 'text' ? item.text || 'Text' : item.name;
      button.setAttribute('aria-pressed', String(item.id === selected));
      button.onclick = () => { selected = item.id; refresh(); };
      return button;
    }));
    for (const name of ['up', 'down', 'copy', 'del']) $('layer-' + name).disabled = !layer;
    $('layer-empty').hidden = !!layer;
    const box = $('layer-options');
    box.replaceChildren();
    if (!layer) return;
    const range = (label, field, min, max, scale = 1) => inputFor(label, field, { min, max, scale, numeric: true }, layer);
    const field = (label, name, type) => inputFor(label, name, { type, maxLength: 220, rows: 3 }, layer);
    const choices = (label, field, list, numeric = false) => inputFor(label, field, { choices: list, numeric }, layer);
    const pair = (a, b) => {
      const row = document.createElement('div');
      row.className = 'two';
      row.append(a, b);
      return row;
    };
    if (layer.type === 'text') {
      box.append(field('Text', 'text', 'textarea'),
        choices('Font', 'font', [['Inter', 'Inter'], ['Georgia', 'Georgia'], ['Impact', 'Impact'], ['monospace', 'Monospace']]),
        pair(choices('Align', 'align', [['left', 'Left'], ['center', 'Center'], ['right', 'Right']]),
          choices('Weight', 'weight', [[450, 'Regular'], [750, 'Bold'], [900, 'Heavy']], true)),
        pair(field('Colour', 'color', 'color'), range('Text size', 'fontSize', 2, 19)));
    }
    if (layer.type === 'shape') {
      box.append(pair(choices('Shape', 'shape', [['rounded', 'Rounded'], ['rect', 'Rectangle'], ['circle', 'Ellipse']]), field('Fill', 'color', 'color')));
    }
    if (layer.type === 'photo') {
      box.append(choices('Crop', 'fit', [['cover', 'Fill frame'], ['contain', 'Show whole photo']]),
        range('Photo zoom', 'zoom', 100, 240),
        pair(range('Crop horizontally', 'panX', 0, 100), range('Crop vertically', 'panY', 0, 100)),
        pair(range('Brightness', 'brightness', 40, 180), range('Contrast', 'contrast', 40, 180)),
        range('Saturation', 'saturation', 0, 200));
    }
    box.append(pair(range('X position', 'x', 0, 100, 100), range('Y position', 'y', 0, 100, 100)),
      pair(range('Width', 'w', 5, 110, 100), range('Height', 'h', 5, 110, 100)),
      pair(range('Rotation', 'rotation', -180, 180), range('Opacity', 'opacity', 8, 100)));
  }
  function refresh() {
    $('project-name').value = project.name;
    $('size').value = project.size;
    $('background').value = project.background;
    $('undo').disabled = !undone.length;
    $('redo').disabled = !redone.length;
    layerControls();
    paint();
  }
  async function loadProject(data) {
    project = data;
    selected = null;
    undone.length = redone.length = 0;
    await Promise.all(project.layers.filter((l) => l.mediaId && !images.has(l.mediaId)).map(async (layer) => {
      try {
        const blob = await storage('media', 'readonly', (table) => table.get(layer.mediaId));
        if (blob) images.set(layer.mediaId, await decodePhoto(blob));
      } catch { notice('A saved photo could not be loaded.'); }
    }));
    refresh();
  }
  async function decodePhoto(file) {
    if (!IMAGE_TYPES.includes(file.type)) throw new Error('Choose a JPEG, PNG, WebP or AVIF photo.');
    if (file.size > MAX_PHOTO) throw new Error('Choose a photo smaller than 25 MB.');
    return createImageBitmap(file, { resizeQuality: 'high' });
  }
  async function importPhoto(file) {
    const photo = await decodePhoto(file);
    const mediaId = crypto.randomUUID();
    if (db) await storage('media', 'readwrite', (table) => table.put(file, mediaId));
    images.set(mediaId, photo);
    change(() => addLayer(makeLayer('photo', { mediaId, name: file.name, h: .62 })));
  }
  function moveLayer(step) {
    const layer = current();
    if (!layer) return;
    const i = project.layers.indexOf(layer);
    const to = i + step;
    if (to < 0 || to >= project.layers.length) return;
    change(() => { project.layers.splice(i, 1); project.layers.splice(to, 0, layer); });
  }
  function deleteLayer() {
    if (current()) change(() => { project.layers = project.layers.filter((layer) => layer.id !== selected); selected = null; });
  }
  function canvasPos(event) {
    const rect = art.getBoundingClientRect();
    return { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height };
  }
  function hitLayer(point) {
    return project.layers.slice().reverse().find((layer) => {
      const x = (point.x - layer.x) * art.width, y = (point.y - layer.y) * art.height;
      const angle = layer.rotation * Math.PI / 180;
      return Math.abs(x * Math.cos(angle) + y * Math.sin(angle)) < layer.w * art.width / 2
        && Math.abs(y * Math.cos(angle) - x * Math.sin(angle)) < layer.h * art.height / 2;
    });
  }
  function localPointer(point, layer) {
    const x = (point.x - layer.x) * art.width, y = (point.y - layer.y) * art.height;
    const angle = layer.rotation * Math.PI / 180;
    return [x * Math.cos(angle) + y * Math.sin(angle), y * Math.cos(angle) - x * Math.sin(angle)];
  }
  function onHandle(point, layer) {
    if (!layer) return false;
    const [x, y] = localPointer(point, layer);
    const tolerance = art.width / art.getBoundingClientRect().width * 16;
    return Math.abs(Math.abs(x) - layer.w * art.width / 2) < tolerance
      && Math.abs(Math.abs(y) - layer.h * art.height / 2) < tolerance;
  }
  function applyTemplate(value) {
    change(() => {
      const theme = {
        headline: ['#202e25', '#c9ef83', 'Make it\nworth noticing.', 'Inter', .56],
        quote: ['#f1dfc6', '#422337', '“Simple work\nstands out.”', 'Georgia', .5],
        feature: ['#242535', '#e9dfff', 'Meet your next\nfavourite.', 'Inter', .78],
      }[value];
      project.background = theme[0];
      addLayer(makeLayer('text', { color: theme[1], text: theme[2], font: theme[3], y: theme[4], h: .24, fontSize: 10 }));
    });
  }
  function outputName() {
    return project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'ashtavakra-design';
  }
  async function exportDesign(type, publishing = false, format = 'post') {
    await document.fonts.load('750 30px Inter').catch(() => {});
    const canvas = document.createElement('canvas');
    paintDesign(canvas);
    let output = canvas;
    if (publishing) {
      output = document.createElement('canvas');
      output.width = 1080;
      output.height = format === 'story' ? 1920 : 1350;
      const ctx = output.getContext('2d');
      ctx.fillStyle = project.background;
      ctx.fillRect(0, 0, output.width, output.height);
      const ratio = Math.min(output.width / canvas.width, output.height / canvas.height);
      const w = canvas.width * ratio, h = canvas.height * ratio;
      ctx.drawImage(canvas, (output.width - w) / 2, (output.height - h) / 2, w, h);
    }
    const blob = await new Promise((resolve) => output.toBlob(resolve, type, .92));
    if (!blob) throw new Error('Your browser could not export this design.');
    const extension = { 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/png': 'png' }[blob.type];
    return new File([blob], outputName() + '.' + extension, { type: blob.type });
  }
  function download(file) {
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.download = file.name;
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function reelDraw(canvas, source, options, progress) {
    const { width: w, height: h } = canvas;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#151c17';
    ctx.fillRect(0, 0, w, h);
    const ratio = (options.fit === 'fit' ? Math.min : Math.max)(w / source.width, h / source.height);
    const ease = .5 - Math.cos(progress * Math.PI) / 2;
    const scale = options.motion === 'pull' ? 1.19 - ease * .19 : options.motion === 'zoom' ? 1 + ease * .18 : 1.12;
    const sw = source.width * ratio * scale, sh = source.height * ratio * scale;
    const drift = options.motion === 'pan' ? (ease - .5) * Math.min(sw - Math.min(sw, w), w * .11) : 0;
    ctx.drawImage(source, (w - sw) / 2 + drift, (h - sh) / 2, sw, sh);
    if (options.title) {
      const grad = ctx.createLinearGradient(0, h * .37, 0, h * .88);
      grad.addColorStop(0, 'transparent');
      grad.addColorStop(1, '#07100adf');
      ctx.fillStyle = grad;
      ctx.fillRect(0, h * .37, w, h * .63);
      const alpha = progress === 0 ? 1 : clamp(progress * 14, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#c9ef83';
      ctx.fillRect(w * .09, h * .63, w * .15, h * .007);
      ctx.font = '900 ' + (w * .083) + 'px Inter, sans-serif';
      ctx.fillStyle = '#fcfff9';
      ctx.textBaseline = 'top';
      const lines = linesFor(ctx, options.title, w * .82);
      lines.slice(0, 3).forEach((line, i) => ctx.fillText(line, w * .09, h * .657 + i * w * .10, w * .82));
      ctx.globalAlpha = 1;
    }
  }
  const reelOptions = () => ({ title: $('reel-title').value.trim(), motion: $('reel-motion').value, fit: $('reel-fit').value, seconds: Number($('reel-duration').value) });
  function resetReelOutput() {
    if (reelUrl) URL.revokeObjectURL(reelUrl);
    reelUrl = reelFile = null;
    $('reel-video').removeAttribute('src');
    $('reel-video').hidden = $('reel-download').hidden = $('reel-to-publisher').hidden = $('reel-to-pack').hidden = true;
    reel.hidden = false;
  }
  function useReelSource(source) {
    if (reelCapture) return;
    cancelAnimationFrame(reelFrame);
    resetReelOutput();
    reelSource = source;
    $('reel-preview').disabled = $('reel-render').disabled = false;
    $('reel-note').textContent = '';
    reelDraw(reel, source, reelOptions(), 0);
  }
  function useDesignForReel() {
    if (!project.layers.length) { notice('Add a photo or another layer to your design first.'); return; }
    const source = document.createElement('canvas');
    paintDesign(source);
    navigate('reel');
    useReelSource(source);
  }
  function previewReel() {
    if (!reelSource || reelCapture) return;
    cancelAnimationFrame(reelFrame);
    reel.hidden = false;
    $('reel-video').hidden = true;
    $('reel-video').pause();
    const options = reelOptions();
    const started = performance.now();
    function frame(now) {
      const p = clamp((now - started) / (options.seconds * 1000), 0, 1);
      reelDraw(reel, reelSource, options, p);
      if (p < 1) reelFrame = requestAnimationFrame(frame);
    }
    reelFrame = requestAnimationFrame(frame);
  }
  function stopReel(cancelled) {
    if (!reelCapture) return;
    reelCapture.cancelled = cancelled;
    cancelAnimationFrame(reelFrame);
    if (reelCapture.recorder.state !== 'inactive') reelCapture.recorder.stop();
  }
  async function renderReel() {
    if (!reelSource || reelCapture || preparingReel) return;
    cancelAnimationFrame(reelFrame);
    resetReelOutput();
    const note = $('reel-note');
    const formats = music ? ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.4D401F,mp4a.40.2', 'video/mp4;codecs=avc1.420028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm']
      : ['video/mp4;codecs=avc1.420028', 'video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm'];
    const mime = formats.find((value) => window.MediaRecorder?.isTypeSupported(value));
    const output = document.createElement('canvas');
    output.width = 1080; output.height = 1920;
    if (!mime || !output.captureStream) { note.textContent = 'Video export is unavailable in this browser. Try Chrome or Edge.'; return; }
    const options = reelOptions();
    const source = reelSource;
    reelDraw(output, source, options, 0);
    const stream = output.captureStream(30);
    const state = (active) => {
      for (const id of ['reel-render', 'reel-preview', 'reel-file', 'reel-design', 'reel-audio', 'clear-reel-audio']) $(id).disabled = active;
      for (const id of ['reel-progress', 'reel-cancel']) $(id).hidden = !active;
    };
    let recorder, audio, musicNode;
    const audioFile = music;
    if (audioFile) {
      preparingReel = true;
      state(true);
      $('reel-cancel').hidden = true;
      try {
        const Audio = window.AudioContext || window.webkitAudioContext;
        audio = new Audio();
        await audio.resume();
        const decoded = await audio.decodeAudioData(await audioFile.arrayBuffer());
        const dest = audio.createMediaStreamDestination();
        musicNode = audio.createBufferSource();
        musicNode.buffer = decoded;
        musicNode.connect(dest);
        for (const track of dest.stream.getAudioTracks()) stream.addTrack(track);
      } catch {
        stream.getTracks().forEach((track) => track.stop());
        if (audio) void audio.close();
        state(false);
        note.textContent = 'This audio file could not be decoded.';
        return;
      } finally { preparingReel = false; }
    }
    try { recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 5500000 }); }
    catch { stream.getTracks().forEach((track) => track.stop()); if (audio) void audio.close(); state(false); note.textContent = 'The video encoder could not start.'; return; }
    const run = { recorder, cancelled: false, chunks: [] };
    reelCapture = run;
    const close = () => {
      if (reelCapture !== run) return;
      reelCapture = null;
      cancelAnimationFrame(reelFrame);
      stream.getTracks().forEach((track) => track.stop());
      if (audio) void audio.close();
      state(false);
    };
    recorder.ondataavailable = ({ data }) => { if (data.size) run.chunks.push(data); };
    recorder.onerror = () => { run.cancelled = true; close(); note.textContent = 'Video encoding failed. Try again.'; };
    recorder.onstop = () => {
      if (reelCapture !== run) return;
      close();
      if (run.cancelled || !run.chunks.length) { note.textContent = 'No video saved.'; return; }
      const type = recorder.mimeType.split(';')[0];
      const extension = type === 'video/mp4' ? 'mp4' : 'webm';
      reelFile = new File(run.chunks, outputName() + '-reel.' + extension, { type });
      reelUrl = URL.createObjectURL(reelFile);
      $('reel-download').href = $('reel-video').src = reelUrl;
      $('reel-download').download = reelFile.name;
      $('reel-download').hidden = $('reel-video').hidden = false;
      $('reel-to-publisher').hidden = $('reel-to-pack').hidden = type !== 'video/mp4';
      reel.hidden = true;
      note.textContent = type === 'video/mp4' ? 'Vertical MP4 is ready.' : audioFile
        ? 'WebM with audio is ready. Remove the audio for MP4 export in this browser, or use a browser with AAC encoding.'
        : 'WebM is ready. The publisher needs an H.264 MP4.';
    };
    try { recorder.start(250); musicNode?.start(); }
    catch { close(); note.textContent = 'The video encoder could not start.'; return; }
    state(true);
    note.textContent = 'Rendering 1080 × 1920 video. Keep this tab visible.';
    $('reel-progress').value = 0;
    const start = performance.now();
    function frame(now) {
      const progress = clamp((now - start) / (options.seconds * 1000), 0, 1);
      reelDraw(output, source, options, progress);
      reel.getContext('2d').drawImage(output, 0, 0, reel.width, reel.height);
      $('reel-progress').value = progress;
      if (progress < 1) reelFrame = requestAnimationFrame(frame);
      else stopReel(false);
    }
    reelFrame = requestAnimationFrame(frame);
  }
  async function printReelPhoto(height, suffix) {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = height;
    reelDraw(canvas, reelSource, reelOptions(), 0);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', .92));
    if (!blob) throw new Error('The photo could not be prepared.');
    return new File([blob], outputName() + '-' + suffix + '.jpg', { type: 'image/jpeg' });
  }

  function bind() {
    for (const button of document.querySelectorAll('[data-view]')) button.onclick = () => navigate(button.dataset.view);
    window.addEventListener('hashchange', () => show(location.hash.slice(1)));
    $('project-name').onchange = (event) => change(() => { project.name = event.target.value.trim() || 'Untitled design'; });
    $('projects').onchange = async (event) => {
      const id = event.target.value;
      const data = await storage('projects', 'readonly', (table) => table.get(id)).catch(() => null);
      if (data && $('projects').value === id) { await loadProject(data); void save(); }
    };
    $('new-project').onclick = async () => { await loadProject(blank()); void save(); };
    $('size').onchange = (event) => change(() => { project.size = event.target.value; });
    $('background').onchange = (event) => change(() => { project.background = event.target.value; });
    $('grid-guides').onclick = (event) => {
      const button = event.currentTarget;
      button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
      paint();
    };
    $('photo-file').onchange = (event) => {
      const file = event.target.files[0];
      event.target.value = '';
      if (file) importPhoto(file).catch((error) => notice(error.message));
    };
    $('add-text').onclick = () => change(() => addLayer(makeLayer('text')));
    $('add-shape').onclick = () => change(() => addLayer(makeLayer('shape', { color: '#c9ef83', w: .43, h: .22 })));
    $('template').onchange = (event) => { if (event.target.value) applyTemplate(event.target.value); event.target.value = ''; };
    $('undo').onclick = () => historyStep(undone, redone);
    $('redo').onclick = () => historyStep(redone, undone);
    $('layer-up').onclick = () => moveLayer(1);
    $('layer-down').onclick = () => moveLayer(-1);
    $('layer-del').onclick = deleteLayer;
    $('layer-copy').onclick = () => {
      const layer = current();
      if (layer) change(() => addLayer({ ...layer, id: crypto.randomUUID(), x: clamp(layer.x + .035, 0, 1), y: clamp(layer.y + .035, 0, 1) }));
    };
    $('download-art').onclick = () => exportDesign($('image-format').value).then(download).catch((error) => notice(error.message));
    $('reel-from-design').onclick = (event) => { event.preventDefault(); useDesignForReel(); };
    art.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || drag) return;
      const point = canvasPos(event);
      const previous = current();
      const resizing = onHandle(point, previous);
      const layer = resizing ? previous : hitLayer(point);
      selected = layer?.id;
      refresh();
      if (!layer) return;
      art.setPointerCapture(event.pointerId);
      drag = { layer, resizing, pointer: event.pointerId, x: point.x - layer.x, y: point.y - layer.y, moved: false };
    });
    art.addEventListener('pointermove', (event) => {
      if (!drag || drag.pointer !== event.pointerId) return;
      if (!drag.moved) { remember(); drag.moved = true; }
      const point = canvasPos(event);
      if (drag.resizing) {
        const [x, y] = localPointer(point, drag.layer);
        drag.layer.w = clamp(2 * Math.abs(x) / art.width, .05, 1.1);
        drag.layer.h = clamp(2 * Math.abs(y) / art.height, .05, 1.1);
      } else {
        drag.layer.x = clamp(point.x - drag.x, 0, 1);
        drag.layer.y = clamp(point.y - drag.y, 0, 1);
      }
      paint();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) art.addEventListener(type, () => {
      if (!drag) return;
      const moved = drag.moved;
      drag = null;
      if (moved) { refresh(); void save(); }
    });
    art.addEventListener('keydown', (event) => {
      const dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      const layer = current(), direction = dirs[event.key];
      if (layer && direction) {
        event.preventDefault();
        const step = event.shiftKey ? .025 : .005;
        change(() => { layer.x = clamp(layer.x + direction[0] * step, 0, 1); layer.y = clamp(layer.y + direction[1] * step, 0, 1); });
      }
      if (event.key === 'Delete') deleteLayer();
    });
    document.addEventListener('keydown', (event) => {
      if (activeView !== 'design' || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'z' || event.target.matches('input,textarea,select')) return;
      event.preventDefault();
      if (event.shiftKey) historyStep(redone, undone); else historyStep(undone, redone);
    });
    $('reel-file').onchange = (event) => {
      const file = event.target.files[0];
      event.target.value = '';
      if (file) decodePhoto(file).then(useReelSource).catch((error) => notice(error.message));
    };
    $('reel-design').onclick = useDesignForReel;
    $('reel-audio').onchange = (event) => {
      const file = event.target.files[0];
      event.target.value = '';
      if (!file) return;
      if (!file.type.startsWith('audio/') || file.size > 20 * 1024 * 1024) { notice('Choose an audio file under 20 MB.'); return; }
      music = file;
      resetReelOutput();
      $('reel-audio-name').textContent = file.name;
      $('reel-audio-row').hidden = false;
    };
    $('clear-reel-audio').onclick = () => { music = null; resetReelOutput(); $('reel-audio-row').hidden = true; };
    $('reel-preview').onclick = previewReel;
    $('reel-form').onsubmit = (event) => { event.preventDefault(); void renderReel(); };
    $('reel-cancel').onclick = () => stopReel(true);
    $('reel-to-publisher').onclick = () => {
      navigate('publish');
      document.dispatchEvent(new CustomEvent('studio:reel-ready', { detail: reelFile }));
    };
    $('reel-to-pack').onclick = async () => {
      const video = reelFile;
      try {
        const [post, story] = await Promise.all([printReelPhoto(1350, 'post'), printReelPhoto(1920, 'story')]);
        if (!video || video !== reelFile) return;
        navigate('publish');
        document.dispatchEvent(new CustomEvent('studio:pack-ready', { detail: { post, story, reel: video } }));
      } catch (error) { notice(error.message); }
    };
    for (const id of ['reel-title', 'reel-motion', 'reel-fit', 'reel-duration']) $(id).addEventListener('input', () => {
      if (!reelSource || reelCapture) return;
      cancelAnimationFrame(reelFrame);
      resetReelOutput();
      reelDraw(reel, reelSource, reelOptions(), 0);
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) stopReel(true); });
    new ResizeObserver(fitArt).observe($('canvas-frame'));
    document.fonts.ready.then(paint);
  }
  async function boot() {
    try {
      token = localStorage.getItem('ashtavakra_admin_token');
      const response = token && await authenticatedFetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"action":"status"}' });
      if (!response || response.status === 401) { location.replace('/admin/'); return; }
      if (!response.ok) throw new Error('Admin session could not be checked. Reload to try again.');
      let saved = [];
      try {
        db = await openDB();
        saved = await storage('projects', 'readonly', (table) => table.getAll());
      } catch { notice('Browser storage is unavailable. Download your design before closing this page.'); }
      for (const item of saved) $('projects').add(new Option(item.name, item.id));
      await loadProject(saved.find((item) => item.id === localStorage.getItem('am-design-project')) || saved[0] || blank());
      $('projects').value = project.id;
      window.AshtavakraStudio = { fetch: authenticatedFetch, exportDesign, hasDesign: () => project.layers.length > 0 };
      bind();
      $('gate').hidden = true;
      $('studio').hidden = false;
      void save();
      show(location.hash.slice(1));
    } catch (error) { $('gate').textContent = error.message || 'Creative Studio could not start.'; }
  }
  void boot();
})();
