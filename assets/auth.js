/* Login & signup pages. The brand line straightens as the form gets filled in. */
(function () {
  'use strict';
  const ready = (fn) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn());
  ready(() => {
    const AM = window.AM; const { $, $$ } = AM;
    const line = AM.bend($('#progress-line'), { mode: 'manual', amp: 0.4, rise: true, nodes: true, width: 4 });
    const next = new URLSearchParams(location.search).get('next');
    const safeNext = next && /^\/dashboard(?:#[a-z-]+)?$/i.test(next) ? next : '/dashboard';

    $$('.pw-toggle').forEach((b) => b.addEventListener('click', () => {
      const i = b.parentElement.querySelector('input'); i.type = i.type === 'password' ? 'text' : 'password';
      b.setAttribute('aria-label', i.type === 'password' ? 'Show password' : 'Hide password');
    }));

    // Already logged in? go straight to the dashboard.
    let submitted = false;
    AM.api('/api/auth', undefined, 12000).then(({ user }) => {
      if (submitted) return;
      AM.setUser(user);
      if (user) location.replace(safeNext);
    }).catch(() => {});

    function progress(form) {
      const fields = $$('input[required], select[required]', form);
      const filled = fields.filter((f) => (f.type === 'checkbox' ? f.checked : String(f.value).trim().length > 0)).length;
      line.set(fields.length ? filled / fields.length : 0);
    }

    /* ---------- login ---------- */
    const login = $('#login');
    if (login) {
      login.addEventListener('input', () => progress(login));
      login.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = $('#l-btn');
        if (btn.disabled) return;
        const err = $('#l-err'); err.hidden = true;
        const d = Object.fromEntries(new FormData(login).entries());
        if (!d.email || !d.password) { err.textContent = 'Please enter your email and password.'; err.hidden = false; return; }
        submitted = true;
        btn.disabled = true;
        const label = $('span', btn);
        label.textContent = 'Logging in…';
        try {
          const { user } = await AM.api('/api/auth', { action: 'login', email: d.email.trim(), password: d.password }, 20000);
          if (!user?.id) throw new Error('Login could not be confirmed. Please try again.');
          AM.setUser(user); line.set(1); AM.track('login');
          label.textContent = 'Opening dashboard…';
          location.replace(safeNext);
        } catch (ex) {
          err.textContent = ex.message; err.hidden = false; line.set(0.3);
          btn.disabled = false; label.textContent = 'Log in';
        }
      });
    }

    /* ---------- signup (3 steps) ---------- */
    const form = $('#signup');
    if (!form) return;
    let stepN = 1;
    const sets = $$('fieldset', form);
    const phone = AM.geo.phoneField($('#s-phone-box'), { id: 's-phone' });
    const addr = AM.geo.addressFields($('#s-address'), {}, { prefix: 's' });
    // keep the phone country code in step with the chosen country (until the user picks a code themselves)
    let dialTouched = false; phone.picker && $('#s-phone-box [data-dial]').addEventListener('change', () => (dialTouched = true));
    $('#s-address [data-cp]').addEventListener('change', () => { if (!dialTouched) { phone.picker.set(addr.picker.value.code); phone.sync(); } });
    const showStep = (n) => {
      stepN = n;
      sets.forEach((f) => (f.hidden = +f.dataset.step !== n));
      $('#s-back').hidden = n === 1;
      $('#s-next').innerHTML = n === 3 ? 'Create account' : `Continue ${AM.icon('arrow')}`;
      $$('#su-steps span').forEach((s) => s.classList.toggle('text-saffron-300', +s.dataset.s <= n));
      const first = $('input:not([type=hidden]):not(.hidden), select', sets[n - 1]); if (first) first.focus();
    };
    form.addEventListener('input', () => progress(form));
    form.addEventListener('change', () => progress(form));
    $('#s-pass').addEventListener('input', (e) => {
      const v = e.target.value; let s = 0;
      if (v.length >= 8) s++; if (/[A-Za-z]/.test(v) && /\d/.test(v)) s++; if (v.length >= 12) s++; if (/[^A-Za-z0-9]/.test(v)) s++;
      const m = $('#pw-meter'); m.style.width = s * 25 + '%';
      m.className = 'h-full rounded-full transition-all ' + (s <= 1 ? 'bg-rose-500' : s === 2 ? 'bg-amber-400' : 'bg-emerald-400');
    });
    $('#s-back').addEventListener('click', () => showStep(stepN - 1));

    function validate(n) {
      const d = Object.fromEntries(new FormData(form).entries());
      if (n === 1) {
        if ((d.name || '').trim().length < 2) return 'Please enter your full name';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email || '')) return 'Please enter a valid email';
        if (phone.digits.length < 6) return 'Please enter a valid phone / WhatsApp number';
        if ((d.password || '').length < 8 || !/[A-Za-z]/.test(d.password) || !/\d/.test(d.password)) return 'Password needs 8+ characters with letters and numbers';
      }
      if (n === 2) {
        if (!(+d.age >= 18 && +d.age <= 120)) return 'You must be 18 or older to create an account';
        const a = addr.validate(); if (a) return a;
      }
      if (n === 3) {
        if (!d.consent) return 'Please accept the Terms and Privacy policy';
      }
      return '';
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = $('#s-err'); err.hidden = true;
      const problem = validate(stepN);
      if (problem) { err.textContent = problem; err.hidden = false; return; }
      if (stepN < 3) return showStep(stepN + 1);
      const d = Object.fromEntries(new FormData(form).entries());
      d.consent = !!d.consent; d.age = Number(d.age);
      const btn = $('#s-next');
      if (btn.disabled) return;
      submitted = true;
      btn.disabled = true; $('#s-back').disabled = true; btn.textContent = 'Creating account…';
      try {
        const { user } = await AM.api('/api/auth', { action: 'signup', ...d });
        AM.setUser(user); line.set(1); AM.track('sign_up');
        location.replace('/dashboard?welcome=1');
      } catch (ex) {
        err.textContent = ex.message; err.hidden = false; btn.disabled = false; $('#s-back').disabled = false; btn.textContent = 'Create account';
        if (/email|password|name|phone/i.test(ex.message) && ex.status !== 429) showStep(1);
      }
    });
    showStep(1);
  });
})();
