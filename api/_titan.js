// Server only. Cloudflare supplies the SMTP driver at startup. No secrets in site settings.
const crypto = require('node:crypto');
const { BUSINESS_MAILBOX, redis } = require('./_lib');
const KEY = 'mail:titan:v1';
const context = Buffer.from(KEY + ':' + BUSINESS_MAILBOX);
let driver;
function install(mailer) { driver = mailer; }

async function encryptionKey(salt) {
  // Derive an independent key from high-entropy deployment secrets. A dedicated
  // mail key avoids depending on the rotation schedule of the hosting secrets.
  const { MAIL_ENCRYPTION_KEY, ADMIN_SECRET, ADMIN_PASSWORD, UPSTASH_REDIS_REST_TOKEN, KV_REST_API_TOKEN } = process.env;
  const storageSecret = KV_REST_API_TOKEN || UPSTASH_REDIS_REST_TOKEN;
  const root = MAIL_ENCRYPTION_KEY || ADMIN_SECRET ||
    (ADMIN_PASSWORD && storageSecret && JSON.stringify([ADMIN_PASSWORD, storageSecret]));
  if (!root) throw Error('Missing server secret');
  const raw = await crypto.subtle.importKey('raw', Buffer.from(root), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', salt, info: context, hash: 'SHA-256' },
    raw, { name: 'AES-GCM', length: 256 }, false, ['encrypt','decrypt']);
}
async function seal(password) {
  const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
  const data = await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:context},
    await encryptionKey(salt), Buffer.from(password));
  return Buffer.concat([salt,iv,Buffer.from(data)]).toString('base64');
}
async function open(value) {
  const buf = Buffer.from(value,'base64');
  const clear = await crypto.subtle.decrypt({name:'AES-GCM',iv:buf.subarray(16,28),additionalData:context},
    await encryptionKey(buf.subarray(0,16)), buf.subarray(28));
  return Buffer.from(clear).toString('utf8');
}
async function deliver(password, {to,subject,text,html}) {
  if (!driver) throw Error('SMTP unavailable');
  if (typeof to !== 'string' || to.length > 254 || !/^[a-z0-9._%+'-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(to)) {
    throw Error('Invalid recipient');
  }
  const client = await driver.connect({
    host: 'smtpout.secureserver.net', port: 465, secure: true, startTls: false,
    credentials: { username: BUSINESS_MAILBOX, password }, authType: ['login','plain'],
    logLevel: 4, socketTimeoutMs: 8000, responseTimeoutMs: 8000, name: 'ashtavakramedia.agency',
  });
  try {
    await client.send({
      from: { name:'Ashtavakra Media', email:BUSINESS_MAILBOX }, reply: BUSINESS_MAILBOX,
      to: { email:to }, subject: String(subject).replace(/[\x00-\x1f\x7f]+/g,' '), text, html,
    });
  } finally { await client.close().catch(() => {}); }
}
async function connect(password) {
  const value = await seal(password);
  await deliver(password, {
    to: BUSINESS_MAILBOX, subject: 'Ashtavakra Media | Titan connection test',
    text: 'Your website sent this test through GoDaddy Titan. Confirm receipt in Admin > Settings to enable business email.',
  });
  await redis(['SET',KEY,value]);
}
async function send(value, message) { await deliver(await open(value),message); }
const read = () => redis(['GET',KEY]);
const disconnect = () => redis(['DEL',KEY]);
module.exports = { install, connect, send, read, disconnect };
