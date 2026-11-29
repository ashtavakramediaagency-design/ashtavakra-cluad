// /api/auth — client accounts.
//   GET                         -> current user (or null)
//   POST {action:'signup', ...} -> create account + session cookie
//   POST {action:'login', email, password}
//   POST {action:'logout'}
const {
  redis, dbConfigured, putRec, getRec, hashPassword, verifyPassword, createSession, destroySession,
  currentUser, publicUser, readBody, clean, num, EMAIL_RE, id, rateLimited, sameOrigin, send,
} = require('./_lib');

const GENDERS = ['Male', 'Female', 'Other', 'Prefer not to say'];
const TURNOVERS = ['Just starting', 'Under ₹5 lakh', '₹5–25 lakh', '₹25 lakh – 1 crore', '₹1–10 crore', 'Above ₹10 crore', 'Prefer not to say'];

function profileFrom(b) {
  return {
    name: clean(b.name, 100),
    phone: clean(b.phone, 30),
    age: Math.round(num(b.age, 0, 120)) || null,
    gender: GENDERS.includes(b.gender) ? b.gender : '',
    city: clean(b.city, 80),
    country: clean(b.country, 80),
    countryCode: /^[A-Z]{2}$/.test(String(b.countryCode || '')) ? b.countryCode : '',
    address1: clean(b.address1, 150),
    address2: clean(b.address2, 150),
    state: clean(b.state, 80),
    postal: clean(b.postal, 12).replace(/[^A-Za-z0-9 -]/g, ''),
    occupation: clean(b.occupation, 120),
    business: clean(b.business, 160),
    industry: clean(b.industry, 120),
    turnover: TURNOVERS.includes(b.turnover) ? b.turnover : '',
    website: clean(b.website, 200),
  };
}
function validateProfile(p) {
  if (p.name.length < 2) return 'Please enter your full name';
  if (p.phone.replace(/\D/g, '').length < 8) return 'Please enter a valid phone / WhatsApp number';
  if (!p.age || p.age < 18) return 'You must be 18 or older to create an account';
  if (!p.gender) return 'Please choose your gender';
  if (!p.city || !p.country) return 'Please enter your city and country';
  if (!p.occupation) return 'Please tell us what work you do';
  if (!p.turnover) return 'Please choose your business turnover';
  return '';
}
function passwordProblem(pw) {
  if (typeof pw !== 'string' || pw.length < 8) return 'Password must be at least 8 characters';
  if (pw.length > 128) return 'Password is too long';
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Password must contain letters and numbers';
  return '';
}

module.exports = async (req, res) => {
  try {
    if (!dbConfigured()) return send(res, 503, { error: 'Accounts are not available yet' });
    if (req.method === 'GET') return send(res, 200, { user: publicUser(await currentUser(req)) });
    if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
    if (!sameOrigin(req)) return send(res, 403, { error: 'Forbidden' });
    const b = readBody(req);
    const action = String(b.action || '');

    if (action === 'signup') {
      if (b.website_hp) return send(res, 200, { ok: true });
      const email = clean(b.email, 160).toLowerCase();
      if (!EMAIL_RE.test(email)) return send(res, 400, { error: 'Please enter a valid email address' });
      const pwErr = passwordProblem(b.password); if (pwErr) return send(res, 400, { error: pwErr });
      const p = profileFrom(b); const pErr = validateProfile(p); if (pErr) return send(res, 400, { error: pErr });
      if (!b.consent) return send(res, 400, { error: 'Please accept the Terms and Privacy Policy' });
      if (await rateLimited(req, 'signup', 5, 3600)) return send(res, 429, { error: 'Too many sign-ups from this network. Try again later.' });
      const uid = id();
      const claimed = await redis(['HSETNX', 'useremail', email, uid]);
      if (!claimed) return send(res, 409, { error: 'An account with this email already exists. Please log in.' });
      const user = { id: uid, email, passHash: hashPassword(b.password), ...p, status: 'active', notes: '', createdAt: Date.now(), lastLogin: Date.now() };
      await putRec('users', user);
      await createSession(req, res, uid);
      await require('./_mail').sendMail('welcome', user.email, user).catch(() => {});
      return send(res, 200, { user: publicUser(user) });
    }

    if (action === 'login') {
      const email = clean(b.email, 160).toLowerCase();
      if (await rateLimited(req, 'login-ip', 20, 900)) return send(res, 429, { error: 'Too many attempts. Please wait 15 minutes.' });
      if (await rateLimited(req, 'login-email', 8, 900, email)) return send(res, 429, { error: 'Too many attempts for this account. Please wait 15 minutes.' });
      const uid = await redis(['HGET', 'useremail', email]);
      const user = uid ? await getRec('users', uid) : null;
      if (!user || !verifyPassword(String(b.password || ''), user.passHash)) {
        await new Promise((r) => setTimeout(r, 500));
        return send(res, 401, { error: 'Wrong email or password' });
      }
      if (user.status === 'suspended') return send(res, 403, { error: 'This account is suspended. Please contact support.' });
      user.lastLogin = Date.now();
      await putRec('users', user);
      await createSession(req, res, user.id);
      return send(res, 200, { user: publicUser(user) });
    }

    if (action === 'logout') {
      await destroySession(req, res);
      return send(res, 200, { ok: true });
    }

    return send(res, 400, { error: 'Unknown action' });
  } catch (e) {
    return send(res, 500, { error: 'Server error' });
  }
};

module.exports.profileFrom = profileFrom;
module.exports.validateProfile = validateProfile;
module.exports.passwordProblem = passwordProblem;
module.exports.TURNOVERS = TURNOVERS;
module.exports.GENDERS = GENDERS;
