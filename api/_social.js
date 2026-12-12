'use strict';

const crypto = require('node:crypto');
const { dbConfigured, redis, isAdmin, sameOrigin, cleanMultiline } = require('./_lib');
const { progressMeta, caption, suggestSlots } = require('./_social-meta');

const QUEUE = 'social:v1:queue';
const HEARTBEAT = 'social:v1:heartbeat';
const LOCK = 'social:v1:dispatch-lock';
const IST = 330 * 60000;
const DAY = 86400000;
const KINDS = ['post', 'reel', 'story'];
const TARGETS = ['instagram', 'facebook'];
const MAX_MEDIA = 40 * 1024 * 1024;
const MEDIA_NAME = /^[a-f0-9-]{36}\.(jpg|mp4)$/;
const SLOT_NAME = /^\d{4}-\d{2}-\d{2}-(post|reel|story)$/;
const SLOT_TIMES = { post: '12:30', reel: '19:00', story: '09:00' };
const CAS = 'if redis.call("HGET", KEYS[1], ARGV[1]) == ARGV[2] then return redis.call("HSET", KEYS[1], ARGV[1], ARGV[3]) + 1 else return 0 end';
const RELEASE = 'if redis.call("GET", KEYS[1]) == ARGV[1] then return redis.call("DEL", KEYS[1]) else return 0 end';
const RESERVE_DAY = 'for i=1,#ARGV,2 do if redis.call("HEXISTS", KEYS[1], ARGV[i]) == 1 then return 0 end end; redis.call("HSET", KEYS[1], unpack(ARGV)); return 1';

const todayInIndia = (now) => new Date(now + IST).toISOString().slice(0, 10);
const reply = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const reject = (error, status = 400) => reply({ error }, status);
const strong = (value) => typeof value === 'string' && value.length >= 32;
function sameSecret(value, secret) {
  if (!strong(secret) || typeof value !== 'string') return false;
  const a = Buffer.from(secret), b = Buffer.from(value);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function readConfig(env) {
  const account = (id, token) => /^\d{4,30}$/.test(id || '') && token ? { account: id, token } : null;
  return {
    bucket: env.SOCIAL_MEDIA,
    mediaSecret: env.SOCIAL_MEDIA_SECRET,
    cronSecret: env.SOCIAL_CRON_SECRET,
    enabled: env.SOCIAL_PUBLISH_ENABLED === 'yes',
    version: /^v\d{2}\.\d+$/.test(env.META_GRAPH_VERSION || '') ? env.META_GRAPH_VERSION : 'v24.0',
    instagram: account(env.META_INSTAGRAM_ID, env.META_INSTAGRAM_TOKEN || env.META_PAGE_TOKEN),
    facebook: account(env.META_PAGE_ID, env.META_PAGE_TOKEN),
    aiKey: env.SOCIAL_OPENAI_API_KEY,
    aiModel: env.SOCIAL_OPENAI_MODEL || 'gpt-4.1-mini',
  };
}
const mediaReady = (config) => !!config.bucket && strong(config.mediaSecret);
const keyFor = (name) => 'social/v1/' + name;
const mimeFor = (name) => name.endsWith('.jpg') ? 'image/jpeg' : 'video/mp4';
const sign = (name, secret) => crypto.createHmac('sha256', secret).update('social-media:' + name).digest('base64url');

function cleanItem(item) {
  return {
    id: item.id, kind: item.kind, scheduledAt: item.scheduledAt, state: item.state,
    message: item.message || '', caption: item.caption,
    targets: Object.fromEntries(Object.entries(item.targets).map(([name, stage]) => [name, {
      phase: stage.phase, message: stage.message || '',
    }])),
  };
}
async function queueItems() {
  const now = Date.now();
  const ids = Array.from({ length: 39 }, (_, i) => todayInIndia(now + (i - 7) * DAY))
    .flatMap((day) => KINDS.map((kind) => day + '-' + kind));
  const results = await redis(['HMGET', QUEUE, ...ids]);
  return results.filter(Boolean).map(JSON.parse).map(cleanItem).sort((a, b) => a.scheduledAt - b.scheduledAt);
}
function whenUTC(day, time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return NaN;
  const timeMs = Date.parse(day + 'T' + time + ':00+05:30');
  return todayInIndia(timeMs || 0) === day ? timeMs : NaN;
}
async function schedule(body, config, pack = false) {
  const kinds = pack ? KINDS : [body.kind];
  if (kinds.some((kind) => !KINDS.includes(kind))) return reject('Choose a publishing format.');
  if (!mediaReady(config)) return reject('Social media storage must be connected first.', 503);
  const targets = Array.isArray(body.targets) ? [...new Set(body.targets)] : [];
  if (!targets.length || targets.some((name) => !TARGETS.includes(name) || !config[name])) return reject('Choose at least one connected account.');
  const text = cleanMultiline(body.caption, 2000);
  const brief = cleanMultiline(body.brief, 600);
  if (kinds.some((kind) => kind !== 'story') && !text && brief && !config.aiKey) return reject('Add a caption or connect the AI caption service.');
  const drafts = [];
  for (const kind of kinds) {
    const mediaId = pack ? body.mediaIds?.[kind] : body.mediaId;
    if (typeof mediaId !== 'string' || !MEDIA_NAME.test(mediaId) || (kind === 'reel') !== mediaId.endsWith('.mp4')) {
      return reject('Select the right JPEG or H.264 MP4 for each format.');
    }
    const time = (pack ? body.times?.[kind] : body.time) || SLOT_TIMES[kind];
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return reject('Choose valid times in India.');
    if (!await config.bucket.head(keyFor(mediaId))) return reject('Upload the media first.');
    drafts.push({ kind, mediaId, time });
  }
  const now = Date.now();
  const days = body.nextFree === true
    ? Array.from({ length: 31 }, (_, i) => todayInIndia(now + i * DAY))
    : [typeof body.day === 'string' ? body.day : ''];
  for (const day of days) {
    const items = drafts.map(({ kind, mediaId, time }) => ({
      id: day + '-' + kind, kind, scheduledAt: whenUTC(day, time), mediaId, state: 'scheduled',
      caption: kind === 'story' ? '' : text, brief: kind === 'story' ? '' : brief,
      targets: Object.fromEntries(targets.map((name) => [name, { phase: 'waiting' }])),
    }));
    if (items.some(({ scheduledAt }) => !Number.isFinite(scheduledAt) || scheduledAt < now + 2 * 60000 || scheduledAt > now + 31 * DAY)) continue;
    if (pack) {
      const pairs = items.flatMap((item) => [item.id, JSON.stringify(item)]);
      if (await redis(['EVAL', RESERVE_DAY, '1', QUEUE, ...pairs])) return reply({ items: items.map(cleanItem) }, 201);
    } else if (await redis(['HSETNX', QUEUE, items[0].id, JSON.stringify(items[0])])) return reply({ item: cleanItem(items[0]) }, 201);
    if (body.nextFree !== true) return reject('This format already has a slot on that date.', 409);
  }
  return reject('Choose a future slot within the next 31 days.');
}
async function cancel(id) {
  if (!SLOT_NAME.test(id || '')) return reject('Invalid slot.');
  const raw = await redis(['HGET', QUEUE, id]);
  if (!raw) return reject('Slot not found.', 404);
  const item = JSON.parse(raw);
  if (item.state !== 'scheduled') return reject('This item has already started processing.', 409);
  const next = JSON.stringify({ ...item, state: 'cancelled' });
  if (!await redis(['EVAL', CAS, '1', QUEUE, id, raw, next])) return reject('The item changed. Refresh the queue.', 409);
  return reply({ ok: true });
}
function validReel(data) {
  const view = new DataView(data);
  const bytes = new Uint8Array(data);
  function* boxes(start, end) {
    while (start + 8 <= end) {
      let length = view.getUint32(start);
      const type = String.fromCharCode(...bytes.subarray(start + 4, start + 8));
      const header = length === 1 ? 16 : 8;
      if (start + header > end) return;
      if (length === 1) length = Number(view.getBigUint64(start + 8));
      if (length === 0) length = end - start;
      if (length < header || start + length > end) return;
      yield { type, start: start + header, end: start + length };
      start += length;
    }
  }
  function find(parent, name) {
    if (!parent) return null;
    for (const box of boxes(parent.start, parent.end)) if (box.type === name) return box;
    return null;
  }
  const movie = find({ start: 0, end: bytes.length }, 'moov');
  if (!movie) return false;
  let verticalVideo = false;
  for (const track of boxes(movie.start, movie.end)) {
    if (track.type !== 'trak') continue;
    const media = find(track, 'mdia');
    const handler = find(media, 'hdlr');
    const description = find(find(find(media, 'minf'), 'stbl'), 'stsd');
    if (!handler || handler.end < handler.start + 12 || !description) return false;
    const kind = String.fromCharCode(...bytes.subarray(handler.start + 8, handler.start + 12));
    const formats = Array.from(boxes(description.start + 8, description.end));
    if (kind === 'soun' && (!formats.length || formats.some((box) => box.type !== 'mp4a'))) return false;
    if (kind !== 'vide') continue;
    if (!formats.length || formats.some((box) => !['avc1', 'avc3'].includes(box.type) || box.end < box.start + 28)) return false;
    verticalVideo = formats.every((box) => {
      const width = view.getUint16(box.start + 24);
      const height = view.getUint16(box.start + 26);
      return width >= 540 && width / height >= .54 && width / height <= .59;
    });
    if (!verticalVideo) return false;
  }
  return verticalVideo;
}
async function upload(request, config) {
  if (!mediaReady(config)) return reject('Cloudflare R2 publishing storage is not connected.', 503);
  const mime = (request.headers.get('content-type') || '').split(';')[0];
  const extension = { 'image/jpeg': 'jpg', 'video/mp4': 'mp4' }[mime];
  const length = Number(request.headers.get('content-length'));
  if (!extension) return reject('Choose a JPEG or H.264 MP4.', 415);
  const limit = extension === 'jpg' ? 8 : MAX_MEDIA / (1024 * 1024);
  if (!Number.isInteger(length) || length < 12 || length > limit * 1024 * 1024) return reject('Media must be smaller than ' + limit + ' MB.', 413);
  const data = await request.arrayBuffer();
  const bytes = new Uint8Array(data);
  const valid = mime === 'image/jpeg' ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
    : String.fromCharCode(...bytes.subarray(4, 8)) === 'ftyp';
  if (!valid || data.byteLength !== length) return reject('The file format does not match its extension.', 415);
  if (mime === 'video/mp4' && !validReel(data)) return reject('Upload a vertical H.264 MP4 with AAC audio or a silent track.', 415);
  const id = crypto.randomUUID() + '.' + extension;
  await config.bucket.put(keyFor(id), data, { httpMetadata: { contentType: mime } });
  return reply({ id }, 201);
}
function rangeOf(value, size) {
  const parts = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!parts || (!parts[1] && !parts[2])) return null;
  const offset = parts[1] ? Number(parts[1]) : Math.max(0, size - Number(parts[2]));
  const end = parts[1] && parts[2] ? Math.min(size - 1, Number(parts[2])) : size - 1;
  return Number.isSafeInteger(offset) && offset >= 0 && end >= offset ? { offset, length: end - offset + 1 } : null;
}
async function deliverMedia(request, url, config) {
  const name = url.searchParams.get('id') || '';
  const sig = url.searchParams.get('sig');
  if (!MEDIA_NAME.test(name) || !mediaReady(config) || !sameSecret(sig, sign(name, config.mediaSecret))) return reject('Media not found.', 404);
  const key = keyFor(name);
  const info = await config.bucket.head(key);
  if (!info) return reject('Media not found.', 404);
  const headers = { 'Content-Type': mimeFor(name), 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=600', 'X-Content-Type-Options': 'nosniff' };
  const rawRange = request.headers.get('range');
  const range = rawRange && rangeOf(rawRange, info.size);
  if (rawRange && !range) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + info.size } });
  if (range) headers['Content-Range'] = `bytes ${range.offset}-${range.offset + range.length - 1}/${info.size}`;
  headers['Content-Length'] = String(range ? range.length : info.size);
  const object = request.method === 'HEAD' ? null : await config.bucket.get(key, range ? { range } : {});
  if (request.method === 'GET' && !object) return reject('Media not found.', 404);
  return new Response(object?.body || null, { status: range ? 206 : 200, headers });
}
async function dispatch(config, origin) {
  const lock = crypto.randomUUID();
  if (!await redis(['SET', LOCK, lock, 'NX', 'EX', '180'])) return { active: true };
  try {
    const now = Date.now();
    await redis(['SET', HEARTBEAT, String(now)]);
    if (!config.enabled || !mediaReady(config)) return { active: false };
    const ids = [todayInIndia(now - DAY), todayInIndia(now)].flatMap((day) => KINDS.map((k) => day + '-' + k));
    const rawItems = await redis(['HMGET', QUEUE, ...ids]);
    const items = rawItems.filter(Boolean).map((raw) => ({ raw, item: JSON.parse(raw) }));
    items.sort((a, b) => (a.item.lastAttempt || 0) - (b.item.lastAttempt || 0) || a.item.scheduledAt - b.item.scheduledAt);
    for (const { raw, item } of items) {
      if (!['scheduled', 'processing'].includes(item.state) || item.scheduledAt > now) continue;
      if (now - item.scheduledAt > 8 * 60 * 60000) {
        const ambiguous = Object.values(item.targets).some((stage) => ['sending', 'review', 'confirm'].includes(stage.phase));
        item.state = ambiguous ? 'review' : 'expired';
        item.message = ambiguous ? 'A platform still needs verification.' : 'The scheduled publishing window has passed.';
        await redis(['EVAL', CAS, '1', QUEUE, item.id, raw, JSON.stringify(item)]);
        continue;
      }
      item.state = 'processing';
      item.lastAttempt = now;
      if (!await redis(['EVAL', CAS, '1', QUEUE, item.id, raw, JSON.stringify(item)])) continue;
      const save = () => redis(['HSET', QUEUE, item.id, JSON.stringify(item)]);
      if (!item.caption && item.brief) {
        try { item.caption = await caption(config, item.brief, item.kind); await save(); }
        catch {
          item.message = 'Waiting for the AI caption service.';
          await save();
          continue;
        }
      }
      const asset = new URL('/api/social?mode=asset', origin);
      asset.searchParams.set('id', item.mediaId);
      asset.searchParams.set('sig', sign(item.mediaId, config.mediaSecret));
      for (const [platform, stage] of Object.entries(item.targets)) {
        if (['failed', 'published'].includes(stage.phase)) continue;
        if (!config[platform]) {
          item.targets[platform] = { ...stage, message: 'Account connection required.' };
          await save();
          continue;
        }
        if (stage.phase === 'review' && platform === 'facebook' && item.kind !== 'reel') continue;
        try {
          const saveStage = async (next) => {
            item.targets[platform] = { ...next, message: next.message || '' };
            await save();
          };
          await progressMeta(config, platform, item, stage, asset.href, saveStage);
          for (const next of ['upload', 'ready', 'container']) {
            if (item.targets[platform].phase === next && stage.phase !== next) {
              await progressMeta(config, platform, item, item.targets[platform], asset.href, saveStage);
            }
          }
        } catch (error) {
          const current = item.targets[platform];
          const phase = error.uncertain || (current.phase === 'sending' && (error.retryable || !('retryable' in error))) ? 'review'
            : error.retryable ? current.phase : 'failed';
          item.targets[platform] = { ...current, phase, message: 'retryable' in error ? error.message : 'Publishing service interrupted.' };
          await save();
        }
      }
      const states = Object.values(item.targets).map((stage) => stage.phase);
      if (states.every((phase) => phase === 'published')) item.state = 'published';
      else if (states.every((phase) => ['published', 'failed', 'review'].includes(phase))
        && !states.includes('review')) item.state = 'failed';
      item.message = '';
      await save();
      // Keep each cron invocation short enough for the dispatch lease and Cloudflare request budget.
      break;
    }
    return { active: true };
  } finally {
    await redis(['EVAL', RELEASE, '1', LOCK, lock]).catch(() => {});
  }
}

async function handleSocial(request, env) {
  const config = readConfig(env);
  const url = new URL(request.url);
  const mode = url.searchParams.get('mode');
  const http = request.method;
  try {
    if ((http === 'GET' || http === 'HEAD') && mode === 'asset') return await deliverMedia(request, url, config);
    if (http !== 'POST') return reject('Method not allowed.', 405);
    const authorization = request.headers.get('authorization') || '';
    if (mode === 'dispatch') {
      if (!sameSecret(authorization.replace(/^Bearer /, ''), config.cronSecret)) return reject('Unauthorized.', 401);
      if (!dbConfigured()) return reject('Database unavailable.', 503);
      return reply(await dispatch(config, 'https://ashtavakramedia.agency'));
    }
    if (!sameOrigin({ method: http, headers: { host: url.host, origin: request.headers.get('origin') } })) return reject('Forbidden.', 403);
    if (!isAdmin({ headers: { authorization } })) return reject('Admin sign in required.', 401);
    if (!dbConfigured()) return reject('Database unavailable.', 503);
    if (mode === 'upload') return await upload(request, config);
    const text = await request.text();
    if (text.length > 16000) return reject('Request too large.', 413);
    let body;
    try { body = JSON.parse(text); } catch { return reject('Invalid request.'); }
    if (!body || typeof body !== 'object') return reject('Invalid request.');
    if (body.action === 'status') {
      const lastRun = Number(await redis(['GET', HEARTBEAT])) || null;
      return reply({
        status: {
          enabled: config.enabled, instagram: !!config.instagram, facebook: !!config.facebook,
          media: mediaReady(config), ai: !!config.aiKey, cron: strong(config.cronSecret), lastRun,
        },
        times: SLOT_TIMES,
        items: await queueItems(),
      });
    }
    if (body.action === 'schedule') return await schedule(body, config);
    if (body.action === 'schedulePack') return await schedule(body, config, true);
    if (body.action === 'cancel') return await cancel(body.id);
    if (body.action === 'caption') {
      const brief = cleanMultiline(body.brief, 600);
      if (!config.aiKey || !brief || !['post', 'reel'].includes(body.kind)) return reject('Connect AI and add a brief for a post or reel.');
      return reply({ caption: await caption(config, brief, body.kind) });
    }
    if (body.action === 'timing') {
      if (!config.instagram) return reject('Connect Instagram to estimate publishing times.');
      return reply({ suggestions: await suggestSlots(config) });
    }
    return reject('Unknown action.', 404);
  } catch { return reject('Social publishing service unavailable. Try again.', 503); }
}
module.exports = { handleSocial };
