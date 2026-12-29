// Offline API regression test. Both Redis and Resend are simulated.
const assert = require('node:assert/strict');
Object.assign(process.env, {
  KV_REST_API_URL: 'https://redis.test', KV_REST_API_TOKEN: 'test',
  ADMIN_PASSWORD: 'test-only', ADMIN_SECRET: 'local-test-secret',
  RESEND_API_KEY: 'local-test', MAIL_FROM: 'old@example.com',
});
const lib = require('../api/_lib');
const admin = require('../api/admin');
const pub = require('../api/public');
const { BUSINESS_MAILBOX: box } = lib;
const initial = {
  'site:content': JSON.stringify({contact: {email: 'public@example.com', phone: 'private'}}),
  'site:settings': JSON.stringify({business: {email: 'billing@example.com'}, mail: {notifyEmail: 'alerts@example.com'}}),
};
const db = {...initial};
const sent = [], log = [], leads = new Map();
let offline = false;
global.fetch = async (url, opts) => {
  const payload = JSON.parse(opts.body);
  if (url === 'https://api.resend.com/emails') {
    if (offline) throw Error('offline');
    sent.push(payload);
    return Response.json({id:'test'});
  }
  assert.equal(url, 'https://redis.test');
  const [op, key, x, y] = payload;
  let result = 1;
  switch (op) {
    case 'MGET': result = payload.slice(1).map(k => db[k] ?? null); break;
    case 'GET': result = db[key] ?? null; break;
    case 'DEL': delete db[key]; break;
    case 'SET': db[key] = x; break;
    case 'HSET': assert.equal(key,'leads'); leads.set(x,y); break;
    case 'HVALS': result = []; break;
    case 'INCR': case 'EXPIRE': case 'LTRIM': break;
    case 'LPUSH': log.unshift(x); break;
    case 'LRANGE': result = log; break;
    default: throw Error('Unexpected ' + op);
  }
  return Response.json({result});
};
async function request(handler, action, data={}, code=200, authorized=true, waitUntil) {
  const headers = {host:'local.test',origin:'https://local.test'};
  if (authorized && handler === admin) headers.authorization = 'Bearer ' + lib.createToken();
  const res = {setHeader(){}, status(s){this.code=s; return this;}, json(d){this.data=d;}};
  const method = handler === pub && action !== 'lead' ? 'GET' : 'POST';
  await handler({method, headers, body:{action,...data}, query:{action}, waitUntil}, res);
  assert.equal(res.code,code, JSON.stringify(res.data));
  return res.data;
}
(async () => {
  const lead = {email:'test@example.com', name:'<Test>', service:'Design'};
  const enable = {enabled:true,confirmed:true};
  await request(admin,'mail.business',enable,401,false);
  await request(admin,'mail.business',{enabled:true},400);
  assert.equal((await request(pub,'content')).contact.email, 'public@example.com');
  await request(pub,'lead',lead);
  assert.equal(sent.length,0);
  await request(admin,'mail.business',enable);
  assert.equal((await request(pub,'content')).contact.email, box);
  assert.deepEqual((await request(pub,'theme')).contact, {email:box});
  assert.equal((await request(admin,'content.get')).content.contact.email,'public@example.com');
  assert.equal((await request(admin,'settings.get')).settings.business.email,'billing@example.com');
  assert.equal((await lib.getSettings()).business.email,box);
  assert.equal((await lib.getSettings()).mail.notifyEmail,box);
  let background;
  await request(pub,'lead',lead,200,false,p => {background=p;});
  assert.ok(background);
  await background;
  assert.deepEqual(sent[0].to,[box]);
  assert.ok(sent[0].html.includes('&lt;Test&gt;'));
  await request(admin,'mail.test',{to:lead.email});
  assert.deepEqual(sent[1].to,[lead.email]);
  assert.equal(sent[1].reply_to,box);
  assert.equal(sent[1].from,'Ashtavakra Media <'+box+'>');
  offline=true;
  await request(pub,'lead',lead);
  assert.match(JSON.parse(log[0]).status,/failed/);
  delete process.env.RESEND_API_KEY;
  await request(pub,'lead',lead);
  assert.equal(leads.size,4);
  assert.equal((await request(admin,'mail.status')).ready,false);
  await request(admin,'mail.business',{enabled:false});
  assert.equal((await request(admin,'mail.status')).from, 'old@example.com');
  assert.equal((await request(pub,'theme')).contact.email,'public@example.com');
  assert.equal((await lib.getSettings()).mail.notifyEmail,'alerts@example.com');
  for (const key in initial) assert.equal(db[key],initial[key]);
  // Titan setup with no HTTP email account. No external sockets are opened.
  const deliveries = [];
  const password = 'test-pass-' + Date.now();
  const credentials = { email:box, password };
  require('../api/_titan').install({
    async connect(options) {
      assert.equal(options.host,'smtpout.secureserver.net');
      assert.equal(options.port,465);
      assert.equal(options.secure,true);
      assert.equal(options.logLevel,4);
      assert.equal(options.credentials.username,box);
      if (options.credentials.password !== password) throw Error(options.credentials.password);
      return { async send(message) { deliveries.push(message); }, async close() {} };
    }
  });
  await request(admin,'mail.business',enable,400);
  await request(admin,'mail.titan.connect',credentials,401,false);
  await request(admin,'mail.titan.connect',{...credentials,email:lead.email},400);
  assert.equal(deliveries.length,0);
  await request(admin,'mail.titan.connect',credentials);
  assert.equal(deliveries[0].to.email,box);
  const encrypted = db['mail:titan:v1'];
  assert.ok(encrypted && !JSON.stringify(db).includes(password));
  const failed = await request(admin,'mail.titan.connect',{email:box,password:'invalid-secret'},502);
  assert.ok(!JSON.stringify(failed).includes('invalid-secret'));
  assert.equal(db['mail:titan:v1'],encrypted);
  await request(admin,'mail.business',enable);
  const status = await request(admin,'mail.status');
  assert.ok(status.ready && status.titanActive);
  for (const result of [status,await request(admin,'settings.get'),await request(pub,'content')]) {
    assert.ok(!JSON.stringify(result).includes(encrypted) && !JSON.stringify(result).includes(password));
  }
  await request(admin,'mail.test',{to:lead.email});
  assert.equal(deliveries[1].from.email,box);
  assert.equal(deliveries[1].reply,box);
  assert.equal(deliveries[1].to.email,lead.email);
  await request(pub,'lead',lead);
  assert.equal(deliveries[2].to.email,box);
  assert.ok(deliveries[2].html.includes('&lt;Test&gt;'));
  await request(admin,'mail.titan.disconnect',{},409);
  db['mail:titan:v1'] = encrypted.slice(0,-8) + 'AAAAAAAA';
  assert.match((await request(admin,'mail.test',{to:box})).mail.status,/failed/);
  assert.equal(deliveries.length,3);
  await request(admin,'mail.business',{enabled:false});
  await request(admin,'mail.titan.disconnect');
  assert.equal(db['mail:titan:v1'],undefined);
  assert.equal((await request(admin,'mail.status')).titanSaved,false);
  console.log('Passed Titan test, encryption, activation, delivery, corruption handling and removal');
  console.log('Passed admin controls, routing, background delivery, failure handling and restoration');
})().catch(err => { console.error(err); process.exitCode=1; });
