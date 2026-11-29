// Chat attachments (photos, voice notes, files) stored in Redis in ~600 KB chunks.
// Every attachment belongs to one chat thread (owner); only that person or the admin can read it.
const { redis, id, num, clean } = require('./_lib');

const CHUNK = 600 * 1024; // base64 characters per chunk (keeps every request under Upstash's 1 MB limit)
const MAX_BYTES = 5 * 1024 * 1024;
const TTL = String(60 * 60 * 24 * 365);
const TYPES = /^(image\/(jpeg|png|webp|gif)|audio\/(webm|ogg|mp4|mpeg|wav|aac|x-m4a)|video\/(mp4|webm|quicktime)|application\/(pdf|zip|x-zip-compressed|msword|vnd\.ms-excel|vnd\.ms-powerpoint|vnd\.openxmlformats-officedocument\.[a-z.]+)|text\/(plain|csv))$/;

function fail(status, error) { const e = new Error(error); e.status = status; return e; }

async function uploadChunk(owner, b) {
  const total = Math.floor(num(b.total, 1, 12));
  const index = Math.floor(num(b.index, 0, 11));
  const data = String(b.data || '');
  if (!data || data.length > CHUNK + 16 || !/^[A-Za-z0-9+/]*={0,2}$/.test(data)) throw fail(400, 'Bad file data');
  let meta;
  if (index === 0) {
    const type = clean(b.type, 100).toLowerCase().split(';')[0];
    const size = Math.floor(num(b.size, 1, MAX_BYTES + 1));
    if (!TYPES.test(type)) throw fail(400, 'This file type is not supported. Send a photo, voice note, PDF, Word, Excel, PowerPoint, ZIP or text file.');
    if (size > MAX_BYTES) throw fail(400, 'File is too large (max 5 MB)');
    meta = { id: 'f' + id(), owner, name: clean(b.name, 120).replace(/[\\/]/g, '_') || 'file', type, size, total, done: total === 1, at: Date.now() };
  } else {
    const raw = await redis(['GET', `att:${clean(b.attId, 40)}`]);
    meta = raw ? JSON.parse(raw) : null;
    if (!meta || meta.owner !== owner || meta.total !== total || meta.done) throw fail(400, 'Upload expired, please try again');
    meta.done = index === total - 1;
  }
  await redis(['SET', `att:${meta.id}:${index}`, data, 'EX', TTL]);
  await redis(['SET', `att:${meta.id}`, JSON.stringify(meta), 'EX', TTL]);
  return { attId: meta.id, done: meta.done };
}

async function attFor(owner, attId) {
  if (!attId) return null;
  const raw = await redis(['GET', `att:${clean(attId, 40)}`]);
  const meta = raw ? JSON.parse(raw) : null;
  if (!meta || meta.owner !== owner || !meta.done) throw fail(400, 'Attachment not found — please upload again');
  return { id: meta.id, name: meta.name, type: meta.type, size: meta.size };
}

async function readAtt(attId, owner /* null = admin */) {
  const raw = await redis(['GET', `att:${clean(attId, 40)}`]);
  const meta = raw ? JSON.parse(raw) : null;
  if (!meta || !meta.done || (owner !== null && meta.owner !== owner)) throw fail(404, 'File not found');
  const keys = Array.from({ length: meta.total }, (_, i) => `att:${meta.id}:${i}`);
  const parts = await redis(['MGET', ...keys]);
  if (!parts || parts.some((p) => !p)) throw fail(404, 'File has expired');
  return { name: meta.name, type: meta.type, size: meta.size, data: parts.join('') };
}

module.exports = { uploadChunk, attFor, readAtt };
