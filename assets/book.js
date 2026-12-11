/* Meeting booking: date → time → details → done. The line between "You" and "Ashtavakra"
   straightens with every completed step. */
(function () {
  'use strict';
  const ready = (fn) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn());
  ready(async () => {
    const AM = window.AM; const { $, $$, el } = AM;
    const line = AM.bend($('#link-line'), { mode: 'manual', amp: 0.42, rise: false, nodes: true, width: 4 });
    const state = { date: '', time: '', slot: 30 };
    const visitorTz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const isIST = visitorTz === 'Asia/Kolkata' || visitorTz === 'Asia/Calcutta';
    if (!isIST && visitorTz) $('#tz-note').textContent = `Times in IST · your local time shown too (${visitorTz})`;

    function step(n) {
      line.set([0, 0.12, 0.45, 0.75, 1][n] ?? 0);
      $$('#steps li').forEach((li) => li.classList.toggle('text-saffron-300', +li.dataset.s <= n));
    }
    step(1);

    const istToDate = (date, time) => new Date(`${date}T${time}:00+05:30`);
    const localLabel = (date, time) => istToDate(date, time).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const bookingDate = (d, format) => istToDate(d, '12:00').toLocaleDateString('en-IN', { ...format, timeZone: 'Asia/Kolkata' });
    const longDate = (d) => bookingDate(d, { weekday: 'long', day: 'numeric', month: 'long' });

    // prefill for logged-in clients
    AM.api('/api/auth').then(({ user }) => {
      if (!user) return;
      $('#b-name').value = user.name || ''; $('#b-email').value = user.email || ''; $('#b-phone').value = user.phone || ''; $('#b-business').value = user.business || '';
      $('#done-account').href = '/dashboard'; $('#done-account').textContent = 'Go to my dashboard';
    }).catch(() => {});

    let days = [];
    try { const r = await AM.api('/api/public?action=days'); days = r.days || []; state.slot = r.slot || 30; if (r.disabled) throw new Error('closed'); }
    catch { $('#b-date').hidden = true; $('#b-closed').hidden = false; $('#days-skel').remove(); return; }
    $('#days-skel').remove();
    if (!days.length) { $('#b-date').hidden = true; $('#b-closed').hidden = false; return; }

    const dayBox = $('#days');
    days.forEach((d) => {
      const b = el('button', 'flex w-20 flex-none flex-col items-center rounded-2xl border border-white/10 bg-white/[0.03] py-3 transition hover:border-saffron-400/60');
      b.type = 'button'; b.dataset.d = d;
      b.innerHTML = `<span class="text-[11px] uppercase text-stone-400">${bookingDate(d, { weekday: 'short' })}</span><span class="font-display text-2xl font-bold text-white">${bookingDate(d, { day: 'numeric' })}</span><span class="text-[11px] text-stone-400">${bookingDate(d, { month: 'short' })}</span>`;
      b.addEventListener('click', () => pickDate(d));
      dayBox.appendChild(b);
    });

    async function pickDate(d) {
      state.date = d; state.time = '';
      $$('#days button').forEach((b) => { const on = b.dataset.d === d; b.classList.toggle('!border-saffron-400', on); b.classList.toggle('!bg-saffron-500/15', on); });
      $('#b-time').hidden = false; $('#b-form').hidden = true; $('#time-date').textContent = '· ' + longDate(d);
      const box = $('#slots'); box.innerHTML = '<div class="skeleton col-span-3 h-11 sm:col-span-5"></div>';
      $('#no-slots').hidden = true; step(2);
      let slots = [];
      try { slots = (await AM.api(`/api/public?action=slots&date=${d}`)).slots || []; } catch (e) { AM.toast(e.message, 'err'); }
      if (state.date !== d) return;
      box.textContent = '';
      $('#no-slots').hidden = slots.length > 0;
      slots.forEach((t) => {
        const b = el('button', 'rounded-xl border border-white/10 bg-white/[0.03] px-2 py-2.5 text-sm font-semibold text-white transition hover:border-saffron-400/60');
        b.type = 'button'; b.dataset.t = t;
        b.innerHTML = AM.time12(t) + (isIST ? '' : `<span class="block text-[10px] font-normal text-stone-400">${localLabel(d, t)} yours</span>`);
        b.addEventListener('click', () => pickTime(t));
        box.appendChild(b);
      });
      $('#b-time').scrollIntoView({ behavior: AM.reduced ? 'auto' : 'smooth', block: 'nearest' });
    }

    function pickTime(t) {
      state.time = t;
      $$('#slots button').forEach((b) => { const on = b.dataset.t === t; b.classList.toggle('!border-saffron-400', on); b.classList.toggle('!bg-saffron-500/15', on); });
      $('#summary').innerHTML = `<b>${longDate(state.date)}</b> at <b>${AM.time12(t)} IST</b> · ${state.slot} minutes · Google Meet` + (isIST ? '' : `<br><span class="text-stone-400">That's ${istToDate(state.date, t).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })} your time.</span>`);
      $('#b-form').hidden = false; step(3);
      $('#b-form').scrollIntoView({ behavior: AM.reduced ? 'auto' : 'smooth', block: 'start' });
      if (!$('#b-name').value) $('#b-name').focus();
    }
    $('#b-back').addEventListener('click', () => { $('#b-form').hidden = true; step(2); });

    $('#b-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(e.target).entries());
      const err = $('#b-err'); err.hidden = true;
      const btn = $('#b-submit'); btn.disabled = true;
      try {
        await AM.api('/api/public', { action: 'book', ...d, date: state.date, time: state.time, visitorTz });
        const start = istToDate(state.date, state.time); const end = new Date(start.getTime() + state.slot * 60000);
        const f = (x) => x.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
        $('#gcal').href = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent('Strategy call — Ashtavakra Media')}&dates=${f(start)}/${f(end)}&details=${encodeURIComponent('Google Meet link will be sent on WhatsApp/email. Topic: ' + (d.topic || ''))}`;
        $('#done-when').textContent = `${longDate(state.date)} at ${AM.time12(state.time)} IST`;
        $('#b-date').hidden = $('#b-time').hidden = $('#b-form').hidden = true; $('#b-done').hidden = false;
        step(4); AM.track('book_meeting', { topic: d.topic || '' });
        window.scrollTo({ top: 0, behavior: AM.reduced ? 'auto' : 'smooth' });
      } catch (ex) {
        err.textContent = ex.message; err.hidden = false;
        if (ex.status === 409) pickDate(state.date);
      } finally { btn.disabled = false; }
    });
  });
})();
