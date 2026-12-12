/* Client dashboard: overview, projects & ads, requests, billing, meetings, live support, settings. */
(function () {
  'use strict';
  const ready = (fn) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn());
  ready(async () => {
    const AM = window.AM; const { $, $$, el, esc, icon, inr } = AM;
    let D = null; // overview data
    let chatTimer = null, chatNext = 0, refreshTimer = null;

    const NAV = [
      ['overview', 'Overview', 'home'], ['projects', 'Projects & ads', 'briefcase'], ['requests', 'Request work', 'plus'], ['quotes', 'Quotations', 'edit'],
      ['billing', 'Billing', 'wallet'], ['meetings', 'Meetings', 'video'], ['support', 'Live support', 'headset'], ['settings', 'Settings', 'settings'],
    ];
    const STATUS = {
      project: { planning: 'b-gray', 'in-progress': 'b-blue', live: 'b-green', paused: 'b-amber', completed: 'b-orange' },
      invoice: { due: 'b-amber', verifying: 'b-blue', paid: 'b-green', cancelled: 'b-gray' },
      meeting: { pending: 'b-amber', confirmed: 'b-green', done: 'b-gray', cancelled: 'b-red', 'no-show': 'b-red' },
      request: { new: 'b-blue', reviewing: 'b-amber', quoted: 'b-orange', accepted: 'b-green', 'in-progress': 'b-blue', completed: 'b-green', declined: 'b-red' },
    };
    const label = (s) => String(s || '').replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
    const badge = (kind, s) => `<span class="${STATUS[kind][s] || 'b-gray'}">${esc(label(s === 'verifying' ? 'verifying payment' : s))}</span>`;

    /* ---------- load ---------- */
    let fetching = false;
    async function load() {
      if (fetching) return false;
      fetching = true;
      try {
        const overview = await AM.api('/api/client', { action: 'overview' }, 20000);
        if (!overview?.user?.id || !['invoices', 'projects', 'meetings', 'requests'].every((k) => Array.isArray(overview[k]))) {
          throw new Error('Incomplete dashboard data. Please try again.');
        }
        D = overview;
      }
      catch (e) {
        if (e.status === 401) {
          AM.setUser(null);
          const hash = NAV.some(([id]) => location.hash === '#' + id) ? location.hash : '';
          location.replace('/login?next=' + encodeURIComponent('/dashboard' + hash));
          return false;
        }
        // Keep the last good view and any unfinished forms during a failed background refresh.
        if (D) {
          $('#refresh-status').hidden = false;
          return false;
        }
        $('#loading').innerHTML = `<div class="card p-8 text-center"><p class="font-display text-xl font-bold text-white">Couldn't load your dashboard</p><p class="mt-2 text-stone-400">${esc(e.message)}</p><button class="btn-primary mt-6" id="retry">Try again</button></div>`;
        $('#retry').addEventListener('click', () => location.reload());
        return false;
      } finally { fetching = false; }
      $('#refresh-status').hidden = true;
      AM.setUser(D.user);
      if (D.payment && D.business) AM.CONTACT.phone = D.business.phone || AM.CONTACT.phone;
      return true;
    }
    if (!(await load())) return;
    $('#loading').remove(); $('#dash').hidden = false;

    /* ---------- navigation ---------- */
    function nav() {
      const n = $('#dnav');
      const scrollLeft = n.scrollLeft;
      n.textContent = '';
      const counts = {
        billing: D.invoices.filter((i) => i.status === 'due').length,
        quotes: (D.quotes || []).filter((q) => q.status === 'sent' || q.status === 'viewed').length,
        meetings: D.meetings.filter((m) => m.status === 'confirmed' && upcoming(m)).length,
        support: (D.chat && D.chat.unreadClient) || 0,
      };
      NAV.forEach(([id, name, ic]) => {
        const a = el('a', 'flex flex-none items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm text-stone-300 transition hover:bg-white/5 hover:text-white');
        a.href = '#' + id; a.dataset.id = id;
        a.innerHTML = `${icon(ic)}<span>${name}</span>${counts[id] ? `<span class="ml-auto rounded-full bg-saffron-500 px-1.5 text-[11px] font-bold text-ink-950">${counts[id]}</span>` : ''}`;
        n.appendChild(a);
      });
      const th = el('button', 'flex flex-none items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm text-stone-400 transition hover:bg-white/5 hover:text-white lg:mt-2');
      th.type = 'button'; th.setAttribute('data-theme-toggle', ''); th.innerHTML = `<svg class="ic"><use data-theme-icon href="/assets/icons.svg#i-moon"/></svg><span data-theme-label>Dark mode</span>`; n.appendChild(th);
      const site = el('a', 'flex flex-none items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm text-stone-400 transition hover:bg-white/5 hover:text-white');
      site.href = '/'; site.innerHTML = `${icon('external')}<span>Back to website</span>`; n.appendChild(site);
      const out = el('button', 'flex flex-none items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm text-stone-400 transition hover:bg-white/5 hover:text-white');
      out.innerHTML = `${icon('logout')}<span>Log out</span>`; out.onclick = logout; n.appendChild(out);
      n.scrollLeft = scrollLeft;
      if (window.AMTheme) window.AMTheme.apply();
      highlight();
    }
    function highlight() { const cur = route(); $$('#dnav a').forEach((a) => { const on = a.dataset.id === cur; a.classList.toggle('bg-saffron-500/15', on); a.classList.toggle('!text-white', on); }); }
    const route = () => { const h = location.hash.slice(1); return NAV.some((x) => x[0] === h) ? h : 'overview'; };
    async function logout() {
      try { await AM.api('/api/auth', { action: 'logout' }, 15000); }
      catch { AM.toast('Could not confirm logout. Check your connection and try again.', 'err'); return; }
      AM.setUser(null); location.replace('/');
    }

    function render() {
      clearInterval(chatTimer); chatTimer = null;
      const v = $('#view'); v.textContent = '';
      const r = route();
      ({ overview, projects, requests, quotes, billing, meetings, support, settings })[r](v);
      highlight(); AM.reveal(v);
      window.scrollTo({ top: 0 });
    }
    window.addEventListener('hashchange', render);

    const upcoming = (m) => new Date(`${m.date}T${m.time}:00+05:30`).getTime() + (m.duration || 30) * 60000 > Date.now();
    const meetWhen = (m) => `${new Date(m.date + 'T12:00:00+05:30').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} · ${AM.time12(m.time)} IST`;
    const section = (title, sub, actions = '') => `<div class="mb-6 flex flex-wrap items-end justify-between gap-3"><div><h1 class="font-display text-2xl font-bold text-white sm:text-3xl">${title}</h1>${sub ? `<p class="mt-1 text-sm text-stone-400">${sub}</p>` : ''}</div>${actions}</div>`;
    const empty = (ic, title, text, cta = '') => `<div class="card p-10 text-center">${icon(ic, 'ic mx-auto h-10 w-10 text-saffron-400')}<p class="mt-4 font-display text-lg font-bold text-white">${title}</p><p class="mx-auto mt-2 max-w-md text-sm text-stone-400">${text}</p>${cta}</div>`;
    function campaignTotals(list) {
      const t = list.reduce((a, c) => ({ spend: a.spend + c.spend, budget: a.budget + c.budget, impressions: a.impressions + c.impressions, clicks: a.clicks + c.clicks, leads: a.leads + c.leads, conversions: a.conversions + c.conversions, revenue: a.revenue + c.revenue }), { spend: 0, budget: 0, impressions: 0, clicks: 0, leads: 0, conversions: 0, revenue: 0 });
      t.cpl = t.leads ? t.spend / t.leads : 0; t.ctr = t.impressions ? (t.clicks / t.impressions) * 100 : 0; t.cpc = t.clicks ? t.spend / t.clicks : 0;
      return t;
    }

    /* ---------- overview ---------- */
    function overview(v) {
      const u = D.user; const first = (u.name || '').split(' ')[0];
      const active = D.projects.filter((p) => p.status !== 'completed');
      const avg = active.length ? active.reduce((s, p) => s + p.progress, 0) / active.length / 100 : 0;
      const due = D.invoices.filter((i) => i.status === 'due');
      const camp = campaignTotals(D.projects.flatMap((p) => p.campaigns || []));
      const nextMeet = D.meetings.filter((m) => (m.status === 'confirmed' || m.status === 'pending') && upcoming(m)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];
      const welcome = new URLSearchParams(location.search).has('welcome');
      v.innerHTML = `
        <div class="card relative overflow-hidden p-6 sm:p-8">
          <div class="absolute -right-24 -top-24 h-64 w-64 rounded-full bg-saffron-500/15 blur-3xl"></div>
          <p class="text-sm text-saffron-300">${welcome ? 'Welcome aboard 🎉' : greet()}</p>
          <h1 class="mt-1 font-display text-3xl font-bold text-white sm:text-4xl">${esc(first || 'there')}, here's your growth path</h1>
          <p class="mt-2 max-w-xl text-sm text-stone-400">${active.length ? `The line straightens as your projects progress — currently <b class="text-white">${Math.round(avg * 100)}%</b> complete on average.` : 'Request your first project and watch this line straighten as we deliver.'}</p>
          <div class="relative mt-4 h-28" id="ov-line"></div>
        </div>
        <div class="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          ${kpi('briefcase', 'Active projects', active.length, '#projects')}
          ${kpi('wallet', 'Amount due', inr(due.reduce((s, i) => s + i.total, 0)), '#billing', due.length ? 'text-gold-300' : '')}
          ${kpi('target', 'Ad spend (live)', inr(camp.spend), '#projects')}
          ${kpi('trend', 'Leads from ads', AM.num(camp.leads), '#projects')}
        </div>
        <div class="mt-5 grid gap-5 xl:grid-cols-2">
          <div class="card reveal p-6"><h2 class="font-display text-lg font-bold text-white">Next up</h2><div class="mt-4 space-y-3 text-sm" id="todo"></div></div>
          <div class="card reveal p-6"><h2 class="font-display text-lg font-bold text-white">Latest updates</h2><div class="mt-4 space-y-4 text-sm" id="updates"></div></div>
        </div>`;
      AM.bend($('#ov-line'), { mode: 'manual', start: 0, amp: 0.38, nodes: true }).set(Math.max(0.04, avg));
      const todo = $('#todo'); const items = [];
      due.forEach((i) => items.push(`<div class="flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] p-3"><span>${icon('file', 'ic text-gold-300')} Invoice <b class="text-white">${esc(i.number)}</b> · ${inr(i.total)}</span><button class="btn-primary btn-sm" data-pay="${i.id}">Pay now</button></div>`));
      if (nextMeet) items.push(`<div class="flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] p-3"><span>${icon('video', 'ic text-saffron-300')} ${esc(meetWhen(nextMeet))}</span>${nextMeet.meetLink && nextMeet.status === 'confirmed' ? `<a class="btn-primary btn-sm" href="${esc(nextMeet.meetLink)}" target="_blank" rel="noopener">Join Meet</a>` : badge('meeting', nextMeet.status)}</div>`);
      D.requests.filter((r) => !['completed', 'declined'].includes(r.status)).slice(0, 3).forEach((r) => items.push(`<div class="flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] p-3"><span>${icon('list', 'ic text-stone-400')} ${esc(r.service)}</span>${badge('request', r.status)}</div>`));
      todo.innerHTML = items.join('') || `<p class="text-stone-400">You're all caught up. <a href="/book" class="text-saffron-300 underline">Book a call</a> or <a href="#requests" class="text-saffron-300 underline">request new work</a>.</p>`;
      const ups = D.projects.flatMap((p) => (p.updates || []).map((u2) => ({ ...u2, project: p.title }))).sort((a, b) => b.at - a.at).slice(0, 5);
      $('#updates').innerHTML = ups.map((u2) => `<div class="border-l-2 border-saffron-500/50 pl-3"><p class="text-xs text-stone-500">${AM.date(u2.at)} · ${esc(u2.project)}</p><p class="mt-0.5 whitespace-pre-line text-stone-300">${esc(u2.text)}</p></div>`).join('') || '<p class="text-stone-400">Project updates from our team will appear here.</p>';
      bindPay(v);
    }
    function greet() { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }
    function kpi(ic, name, value, href, cls = '') {
      return `<a href="${href}" class="card card-hover reveal block p-5"><div class="flex items-center justify-between text-stone-400"><span class="text-sm">${name}</span>${icon(ic, 'ic h-5 w-5 text-saffron-400')}</div><div class="mt-2 font-display text-2xl font-bold text-white ${cls}">${value}</div></a>`;
    }

    /* ---------- projects & ads ---------- */
    function projects(v) {
      v.innerHTML = section('Projects & ads', 'Status, deliverables and live ad performance for your work with us.');
      if (!D.projects.length) { v.insertAdjacentHTML('beforeend', empty('briefcase', 'No projects yet', 'Once we start working together, your projects and live ad results will show up here.', '<a href="#requests" class="btn-primary mt-6">Request work</a>')); return; }
      D.projects.forEach((p) => {
        const c = el('article', 'card reveal mb-5 p-6');
        const done = (p.deliverables || []).filter((d) => d.done).length;
        c.innerHTML = `
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div><p class="text-xs text-stone-500">${esc(p.service || 'Project')}${p.startDate ? ' · started ' + AM.date(p.startDate) : ''}${p.endDate ? ' · target ' + AM.date(p.endDate) : ''}</p><h2 class="mt-1 font-display text-xl font-bold text-white">${esc(p.title)}</h2></div>
            <div class="flex items-center gap-2">${badge('project', p.status)}${p.liveUrl ? `<a class="btn-ghost btn-sm" href="${esc(p.liveUrl)}" target="_blank" rel="noopener">${icon('external')} Open</a>` : ''}</div>
          </div>
          ${p.description ? `<p class="mt-3 whitespace-pre-line text-sm text-stone-400">${esc(p.description)}</p>` : ''}
          <div class="mt-5"><div class="flex justify-between text-xs text-stone-400"><span>Progress</span><span>${p.progress}%</span></div><div class="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10"><div class="h-full rounded-full" style="width:${p.progress}%;background:var(--grad)"></div></div></div>
          ${(p.deliverables || []).length ? `<div class="mt-5"><p class="text-sm font-semibold text-white">Deliverables <span class="text-stone-500">${done}/${p.deliverables.length}</span></p><ul class="mt-2 grid gap-1.5 text-sm sm:grid-cols-2">${p.deliverables.map((d) => `<li class="flex items-center gap-2 ${d.done ? 'text-stone-300' : 'text-stone-500'}">${icon(d.done ? 'check' : 'clock', 'ic ' + (d.done ? 'text-emerald-400' : 'text-stone-600'))}${esc(d.text)}</li>`).join('')}</ul></div>` : ''}
          ${(p.campaigns || []).length ? adsBlock(p.campaigns) : ''}
          ${(p.updates || []).length ? `<details class="mt-5"><summary class="cursor-pointer text-sm font-semibold text-saffron-300">Updates (${p.updates.length})</summary><div class="mt-3 space-y-3">${p.updates.slice().sort((a, b) => b.at - a.at).map((u) => `<div class="border-l-2 border-saffron-500/40 pl-3 text-sm"><p class="text-xs text-stone-500">${AM.date(u.at)}</p><p class="whitespace-pre-line text-stone-300">${esc(u.text)}</p></div>`).join('')}</div></details>` : ''}`;
        v.appendChild(c);
      });
    }
    function adsBlock(list) {
      const t = campaignTotals(list);
      const maxSpend = Math.max(1, ...list.map((c) => Math.max(c.spend, c.budget)));
      return `<div class="mt-6 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
        <div class="flex items-center justify-between"><p class="font-semibold text-white">${icon('target', 'ic text-saffron-400')} Ad performance</p><span class="text-xs text-stone-500">Updated ${AM.date(Math.max(...list.map((c) => c.updatedAt || 0)))}</span></div>
        <div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          ${mini('Spend', inr(t.spend))}${mini('Leads', AM.num(t.leads))}${mini('Cost / lead', t.leads ? inr(Math.round(t.cpl)) : '—')}${mini('CTR', t.ctr.toFixed(2) + '%')}
        </div>
        <div class="mt-4 overflow-x-auto"><table class="w-full min-w-[640px] text-left text-sm"><thead class="text-xs text-stone-500"><tr><th class="py-2 pr-3 font-medium">Campaign</th><th class="pr-3 font-medium">Status</th><th class="pr-3 font-medium">Spend / budget</th><th class="pr-3 font-medium">Impr.</th><th class="pr-3 font-medium">Clicks</th><th class="pr-3 font-medium">Leads</th><th class="font-medium">CPL</th></tr></thead><tbody class="divide-y divide-white/[0.05]">
        ${list.map((c) => `<tr><td class="py-2.5 pr-3"><b class="text-white">${esc(c.name)}</b><span class="block text-xs text-stone-500">${esc(c.platform)}</span></td><td class="pr-3"><span class="${c.status === 'active' ? 'b-green' : c.status === 'learning' ? 'b-blue' : 'b-gray'}">${esc(label(c.status))}</span></td>
          <td class="pr-3"><span class="text-stone-200">${inr(c.spend)}</span><span class="text-stone-500"> / ${inr(c.budget)}</span><div class="mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-white/10"><div class="h-full rounded-full bg-saffron-500" style="width:${Math.min(100, (c.spend / maxSpend) * 100)}%"></div></div></td>
          <td class="pr-3 text-stone-300">${AM.num(c.impressions)}</td><td class="pr-3 text-stone-300">${AM.num(c.clicks)}</td><td class="pr-3 text-stone-300">${AM.num(c.leads)}</td><td class="text-stone-300">${c.leads ? inr(Math.round(c.spend / c.leads)) : '—'}</td></tr>`).join('')}
        </tbody></table></div></div>`;
    }
    const mini = (k, val) => `<div class="rounded-xl bg-white/[0.04] p-3"><div class="text-[11px] text-stone-400">${k}</div><div class="font-display text-lg font-bold text-white">${val}</div></div>`;

    /* ---------- requests ---------- */
    function requests(v) {
      v.innerHTML = section('Request work', 'Tell us what you need — we reply with a plan and quote, usually within a day.') + `
        <form id="rq" class="card reveal space-y-4 p-6" novalidate>
          <div class="grid gap-4 sm:grid-cols-3">
            <div class="sm:col-span-1"><label class="label" for="rq-s">Service</label><select id="rq-s" name="service" class="field">${D.services.map((s) => `<option>${esc(s)}</option>`).join('')}</select></div>
            <div><label class="label" for="rq-b">Budget</label><select id="rq-b" name="budget" class="field"><option value="">Not sure</option><option>Under ₹10,000</option><option>₹10,000 – ₹25,000</option><option>₹25,000 – ₹50,000</option><option>₹50,000 – ₹1,00,000</option><option>Above ₹1,00,000</option></select></div>
            <div><label class="label" for="rq-t">Timeline</label><select id="rq-t" name="timeline" class="field"><option value="">Flexible</option><option>ASAP</option><option>Within 2 weeks</option><option>Within a month</option><option>1–3 months</option></select></div>
          </div>
          <div><label class="label" for="rq-d">What do you need?</label><textarea id="rq-d" name="details" rows="4" maxlength="3000" class="field" placeholder="Describe your goal, links, references…" required></textarea></div>
          <p class="err" id="rq-err" hidden></p>
          <button class="btn-primary">${icon('send')} Send request</button>
        </form>
        <h2 class="mb-3 mt-8 font-display text-lg font-bold text-white">Your requests</h2><div id="rq-list" class="space-y-3"></div>`;
      const list = $('#rq-list');
      const draw = () => { list.innerHTML = D.requests.map((r) => `<div class="card p-5"><div class="flex flex-wrap items-center justify-between gap-2"><b class="text-white">${esc(r.service)}</b>${badge('request', r.status)}</div><p class="mt-2 whitespace-pre-line text-sm text-stone-400">${esc(r.details)}</p><p class="mt-2 text-xs text-stone-500">${AM.date(r.createdAt)}${r.budget ? ' · ' + esc(r.budget) : ''}${r.timeline ? ' · ' + esc(r.timeline) : ''}</p>${r.adminNote ? `<div class="mt-3 rounded-xl bg-saffron-500/10 p-3 text-sm text-stone-200"><b class="text-saffron-300">Our reply:</b> ${esc(r.adminNote)}</div>` : ''}</div>`).join('') || '<p class="text-sm text-stone-400">No requests yet.</p>'; };
      draw();
      $('#rq').addEventListener('submit', async (e) => {
        e.preventDefault(); const err = $('#rq-err'); err.hidden = true;
        const d = Object.fromEntries(new FormData(e.target).entries());
        const btn = e.target.querySelector('button'); btn.disabled = true;
        try { const { request } = await AM.api('/api/client', { action: 'request.create', ...d }); D.requests.unshift(request); e.target.reset(); draw(); AM.toast('Request sent — we will reply soon'); }
        catch (ex) { err.textContent = ex.message; err.hidden = false; } finally { btn.disabled = false; }
      });
    }

    /* ---------- billing ---------- */
    function quotes(v) {
      const Q = D.quotes || [];
      const cls = { sent: 'b-blue', viewed: 'b-amber', accepted: 'b-green', declined: 'b-red', expired: 'b-gray' };
      v.innerHTML = section('Quotations', 'Our proposals for you — fees, GST, advertising budget, what you get and the timeline.') + (Q.length ? `<div class="grid gap-4">${Q.map((q) => `
        <article class="card reveal p-5 sm:p-6" data-q="${q.id}">
          <div class="flex flex-wrap items-start justify-between gap-3"><div><p class="text-xs text-stone-500">${esc(q.number)} · valid until ${AM.date(q.validUntil)}</p><h3 class="mt-1 font-display text-lg font-bold text-white">${esc(q.title)}</h3></div><span class="${cls[q.status] || 'b-gray'}">${esc(q.status === 'viewed' ? 'awaiting your reply' : q.status === 'sent' ? 'new' : q.status)}</span></div>
          <div class="mt-4 grid gap-3 text-sm sm:grid-cols-3"><div class="rounded-xl bg-white/[0.04] p-3"><span class="text-stone-400">Our fee (incl. GST)</span><b class="block font-display text-lg text-white">${inr(q.feeTotal)}</b></div><div class="rounded-xl bg-white/[0.04] p-3"><span class="text-stone-400">Ad budget${q.adsMode === 'via-us' ? '' : ' (paid to platforms)'}</span><b class="block font-display text-lg text-white">${q.adTotal ? inr(q.adTotal) : '—'}</b></div><div class="rounded-xl bg-saffron-500/10 p-3"><span class="text-stone-400">Total investment</span><b class="block font-display text-lg text-gold-300">${inr(q.feeTotal + (q.adTotal || 0))}</b></div></div>
          ${(q.scope || []).length ? `<ul class="mt-4 grid gap-1.5 text-sm text-stone-300 sm:grid-cols-2">${q.scope.slice(0, 6).map((s) => `<li class="flex gap-2">${icon('check', 'ic mt-0.5 text-saffron-400')}<span>${esc(s)}</span></li>`).join('')}</ul>` : ''}
          <div class="mt-5 flex flex-wrap gap-2"><a class="btn-ghost btn-sm" href="/quote?id=${encodeURIComponent(q.id)}" target="_blank" rel="noopener">${icon('eye')} View full quotation / PDF</a>${['sent', 'viewed'].includes(q.status) ? `<button class="btn-primary btn-sm" data-accept>✓ Accept</button><button class="btn-ghost btn-sm" data-decline>Decline</button>` : ''}</div>
          ${q.response ? `<p class="mt-3 text-xs text-stone-500">You ${esc(q.status)} on ${AM.date(q.response.at)}${q.response.comment ? ` — “${esc(q.response.comment)}”` : ''}${q.status === 'accepted' ? ' · your payment request will appear in Billing.' : ''}</p>` : ''}
        </article>`).join('')}</div>` : `<div class="card p-10 text-center text-stone-400">No quotations yet. <a href="#requests" class="text-saffron-300 underline">Request work</a> and we will send you one.</div>`);
      $$('[data-q]', v).forEach((card) => {
        const q = Q.find((x) => x.id === card.dataset.q);
        const go = async (decision) => {
          const comment = decision === 'decline' ? prompt('Any feedback for us? (optional)') : prompt('Any message for us? (optional)', '');
          if (comment === null) return;
          try { const r = await AM.api('/api/client', { action: 'quote.respond', id: q.id, decision, comment }); Object.assign(q, r.quote); AM.toast(decision === 'accept' ? 'Accepted — thank you! We will send the payment request shortly.' : 'Thanks for letting us know.'); render(); }
          catch (ex) { AM.toast(ex.message, 'err'); }
        };
        const a = $('[data-accept]', card), d = $('[data-decline]', card);
        if (a) a.onclick = () => go('accept'); if (d) d.onclick = () => go('decline');
      });
    }
    function billing(v) {
      const due = D.invoices.filter((i) => i.status === 'due' || i.status === 'verifying');
      const paid = D.invoices.filter((i) => i.status === 'paid');
      v.innerHTML = section('Billing', 'Payment requests, invoices and receipts.') + `
        <div class="grid gap-4 sm:grid-cols-3">${kpi('wallet', 'Outstanding', inr(due.reduce((s, i) => s + i.total, 0)), '#billing')}${kpi('check', 'Paid so far', inr(paid.reduce((s, i) => s + i.total, 0)), '#billing')}${kpi('file', 'Invoices', D.invoices.length, '#billing')}</div>
        <div class="card mt-5 overflow-x-auto p-2"><table class="w-full min-w-[640px] text-left text-sm"><thead class="text-xs text-stone-500"><tr><th class="px-4 py-3 font-medium">Invoice</th><th class="font-medium">Date</th><th class="font-medium">Due</th><th class="font-medium">Amount</th><th class="font-medium">Status</th><th class="px-4 text-right font-medium">Actions</th></tr></thead>
        <tbody class="divide-y divide-white/[0.05]">${D.invoices.map((i) => `<tr><td class="px-4 py-3"><b class="text-white">${esc(i.status === 'paid' && i.taxNo ? i.taxNo : i.number)}</b><span class="block text-xs text-stone-500">${i.status === 'paid' ? 'Tax invoice' : 'Payment request'} · ${esc(i.title || '')}</span></td><td class="text-stone-300">${AM.date(i.issueDate)}</td><td class="text-stone-300">${i.dueDate ? AM.date(i.dueDate) : '—'}</td><td class="font-semibold text-white">${inr(i.total)}</td><td>${badge('invoice', i.status)}</td>
          <td class="px-4 text-right"><div class="flex justify-end gap-2">${i.status === 'due' ? `<button class="btn-primary btn-sm" data-pay="${i.id}">Pay</button>` : ''}<a class="btn-ghost btn-sm" href="/invoice?id=${encodeURIComponent(i.id)}" target="_blank" rel="noopener">${icon('download')} ${i.status === 'paid' ? 'Receipt' : 'Invoice'}</a></div></td></tr>`).join('') || '<tr><td colspan="6" class="px-4 py-10 text-center text-stone-400">No invoices yet.</td></tr>'}</tbody></table></div>
        <p class="mt-4 text-xs text-stone-500">After you pay and click “I have paid”, our team checks the payment (usually within a few hours). Once confirmed, your GST tax invoice appears here and is emailed to ${esc(D.user.email)}. Questions? Use <a href="#support" class="underline">Live support</a>.</p>`;
      bindPay(v);
    }
    function bindPay(root) { $$('[data-pay]', root).forEach((b) => b.addEventListener('click', () => openPay(D.invoices.find((i) => i.id === b.dataset.pay)))); }

    let qrLib = null;
    function loadQr() {
      if (qrLib) return qrLib;
      qrLib = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js'; s.onload = () => res(window.qrcode); s.onerror = rej; document.head.appendChild(s); });
      return qrLib;
    }
    // what the client is paying for: every service, its SAC code and charge, and the GST split
    function breakdown(inv) {
      const g = inv.gst || {}; const half = (inv.taxRate || 0) / 2;
      const line = (l, v, cls = '') => `<div class="flex justify-between gap-3 py-1 ${cls}"><span>${l}</span><span class="tabular-nums">${v}</span></div>`;
      return `<div class="mt-5 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm">
        <p class="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-500">${esc(inv.title || 'Services')}</p>
        ${(inv.items || []).map((it) => line(`<span class="text-stone-200">${esc(it.desc)}</span>${it.sac ? `<span class="block text-[11px] text-stone-500">SAC ${esc(it.sac)} · ${it.qty} × ${inr(it.rate)}</span>` : `<span class="block text-[11px] text-stone-500">${it.qty} × ${inr(it.rate)}</span>`}`, inr(it.qty * it.rate), 'border-b border-white/[0.06] text-stone-200')).join('')}
        <div class="mt-2 text-stone-400">${line('Subtotal', inr(inv.subtotal))}${inv.discount ? line('Discount', '− ' + inr(inv.discount)) : ''}
        ${g.cgst ? line(`CGST ${half}%`, inr(g.cgst)) + line(`SGST ${half}%`, inr(g.sgst)) : ''}${g.igst ? line(`IGST ${inv.taxRate}%`, inr(g.igst)) : ''}${!g.cgst && !g.igst && inv.tax ? line(`${esc(inv.taxLabel || 'GST')} ${inv.taxRate}%`, inr(inv.tax)) : ''}</div>
        ${line('<b class="text-white">Total payable</b>', `<b class="text-white">${inr(inv.total)}</b>`, 'mt-1 border-t border-white/10 pt-2')}
      </div>`;
    }
    async function openPay(inv) {
      if (!inv) return;
      const P = D.payment || {}; const m = $('#pay-modal'); const body = $('#pay-body');
      const upiUrl = P.upi ? `upi://pay?pa=${encodeURIComponent(P.upi)}&pn=${encodeURIComponent(P.payee || 'Ashtavakra Media')}&am=${inv.total.toFixed(2)}&cu=INR&tn=${encodeURIComponent(inv.number)}` : '';
      const copy = (txt) => `<button type="button" class="ml-2 text-stone-400 hover:text-white" data-copy="${esc(txt)}" aria-label="Copy">${icon('copy')}</button>`;
      body.innerHTML = `
        <p class="text-sm text-saffron-300">Payment request</p>
        <h2 class="mt-1 font-display text-2xl font-bold text-white">${inr(inv.total)}</h2>
        <p class="text-sm text-stone-400">Request ${esc(inv.number)}${inv.dueDate ? ' · due ' + AM.date(inv.dueDate) : ''}</p>
        ${breakdown(inv)}
        ${P.upi ? `<div class="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-center"><p class="text-sm font-semibold text-white">Scan with any UPI app</p><div id="qr" class="mx-auto mt-3 grid h-48 w-48 place-items-center rounded-xl bg-white p-2"><div class="skeleton h-full w-full"></div></div>
          <p class="mt-3 text-sm text-stone-300">UPI ID: <b class="text-white">${esc(P.upi)}</b>${copy(P.upi)}</p><a href="${esc(upiUrl)}" class="btn-primary btn-sm mt-3 sm:hidden">Open UPI app</a></div>` : ''}
        ${P.accountNo ? `<div class="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-sm"><p class="font-semibold text-white">Bank transfer (NEFT / IMPS / RTGS)</p><dl class="mt-3 grid grid-cols-[110px_1fr] gap-y-1.5 text-stone-300">
          <dt class="text-stone-500">Account name</dt><dd>${esc(P.accountName || P.payee)}</dd><dt class="text-stone-500">Account no.</dt><dd>${esc(P.accountNo)}${copy(P.accountNo)}</dd><dt class="text-stone-500">IFSC</dt><dd>${esc(P.ifsc)}${copy(P.ifsc)}</dd><dt class="text-stone-500">Bank</dt><dd>${esc(P.bankName)}</dd></dl></div>` : ''}
        ${!P.upi && !P.accountNo ? `<div class="mt-6 rounded-2xl bg-white/[0.04] p-5 text-sm text-stone-300">Payment details will be shared by our team. <a class="text-saffron-300 underline" href="#support">Ask in live support</a></div>` : ''}
        ${P.note ? `<p class="mt-4 text-xs text-stone-400">${esc(P.note)}</p>` : ''}
        <form id="claim" class="mt-5 space-y-3" novalidate><label class="label" for="ref">Already paid? Enter the UPI reference / UTR</label><div class="flex gap-2"><select name="method" class="field !w-32"><option>UPI</option><option>Bank transfer</option><option>Other</option></select><input id="ref" name="ref" class="field" maxlength="80" placeholder="e.g. 412345678901" required></div><p class="err" id="claim-err" hidden></p><button class="btn-primary w-full">${icon('check')} I have paid</button></form>`;
      m.hidden = false; AM.refreshWa();
      $$('[data-copy]', body).forEach((b) => b.addEventListener('click', () => { navigator.clipboard?.writeText(b.dataset.copy).then(() => AM.toast('Copied')); }));
      $('#claim').addEventListener('submit', async (e) => {
        e.preventDefault(); const err = $('#claim-err'); err.hidden = true;
        const d = Object.fromEntries(new FormData(e.target).entries());
        try { const { invoice } = await AM.api('/api/client', { action: 'invoice.claim', id: inv.id, ...d }); Object.assign(inv, invoice); m.hidden = true; AM.toast('Thanks! We will verify your payment shortly.'); nav(); render(); }
        catch (ex) { err.textContent = ex.message; err.hidden = false; }
      });
      if (P.upi) {
        try { const qrcode = await loadQr(); const q = qrcode(0, 'M'); q.addData(upiUrl); q.make(); $('#qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }
        catch { $('#qr').innerHTML = '<p class="p-3 text-xs text-ink-950">QR unavailable — use the UPI ID below.</p>'; }
      }
    }
    $('#pay-modal').addEventListener('click', (e) => { if (e.target.id === 'pay-modal' || e.target.closest('[data-close]')) $('#pay-modal').hidden = true; });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('#pay-modal').hidden = true; });

    /* ---------- meetings ---------- */
    function meetings(v) {
      const up = D.meetings.filter((m) => upcoming(m) && m.status !== 'cancelled').sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
      const past = D.meetings.filter((m) => !up.includes(m));
      v.innerHTML = section('Meetings', 'Your Google Meet calls with our team.', '<a href="/book" class="btn-primary">' + icon('calendar') + ' Book a meeting</a>') +
        `<h2 class="mb-3 font-display text-lg font-bold text-white">Upcoming</h2><div class="space-y-3" id="m-up"></div><h2 class="mb-3 mt-8 font-display text-lg font-bold text-white">Past &amp; cancelled</h2><div class="space-y-3" id="m-past"></div>`;
      const card = (m, future) => {
        const d = el('div', 'card flex flex-wrap items-center justify-between gap-4 p-5');
        d.innerHTML = `<div><p class="font-semibold text-white">${esc(meetWhen(m))}</p><p class="mt-0.5 text-sm text-stone-400">${esc(m.topic || 'Strategy call')} · ${m.duration || 30} min</p>${m.adminNote ? `<p class="mt-1 text-sm text-stone-300">${esc(m.adminNote)}</p>` : ''}</div>
          <div class="flex flex-wrap items-center gap-2">${badge('meeting', m.status)}${future && m.status === 'confirmed' && m.meetLink ? `<a class="btn-primary btn-sm" href="${esc(m.meetLink)}" target="_blank" rel="noopener">${icon('video')} Join Google Meet</a>` : ''}${future && m.status === 'pending' ? '<span class="text-xs text-stone-500">Meet link coming soon</span>' : ''}${future && ['pending', 'confirmed'].includes(m.status) ? '<button class="btn-ghost btn-sm" data-cancel>Cancel</button>' : ''}</div>`;
        const c = $('[data-cancel]', d);
        if (c) c.addEventListener('click', async () => {
          if (!confirm('Cancel this meeting?')) return;
          try { const { meeting } = await AM.api('/api/client', { action: 'meeting.cancel', id: m.id }); Object.assign(m, meeting); render(); AM.toast('Meeting cancelled'); } catch (e) { AM.toast(e.message, 'err'); }
        });
        return d;
      };
      up.forEach((m) => $('#m-up').appendChild(card(m, true)));
      past.forEach((m) => $('#m-past').appendChild(card(m, false)));
      if (!up.length) $('#m-up').innerHTML = '<p class="text-sm text-stone-400">No upcoming meetings.</p>';
      if (!past.length) $('#m-past').innerHTML = '<p class="text-sm text-stone-400">Nothing here yet.</p>';
    }

    /* ---------- live support ---------- */
    /* Direct WhatsApp / phone appear only after the agency approves working together. */
    function contactCard() {
      const c = D.contact;
      if (!c || (!c.whatsapp && !c.phone)) return `<div class="card p-4 text-sm"><p class="font-semibold text-white">${icon('shield', 'ic text-saffron-400')} Direct WhatsApp &amp; phone</p><p class="mt-2 text-stone-400">Once we confirm that we're working together, your dedicated WhatsApp and call numbers will appear here. Until then, live chat and email reach our team fastest.</p></div>`;
      const digits = String(c.whatsapp || c.phone).replace(/\D/g, '');
      return `<div class="card space-y-3 p-4 text-sm">
        <p class="font-semibold text-white">${icon('headset', 'ic text-saffron-400')} Your direct line to us</p>
        ${digits ? `<a href="${AM.wa('Hi, I need help with my project.', digits)}" target="_blank" rel="noopener" class="btn-wa btn-sm w-full">${icon('whatsapp')} WhatsApp us</a>` : ''}
        ${c.phone ? `<a href="tel:${esc(c.phone.replace(/[^\d+]/g, ''))}" class="btn-ghost btn-sm w-full">${icon('phone')} ${esc(c.phone)}</a>` : ''}
        <p class="rounded-xl bg-white/[0.04] p-3 text-xs leading-relaxed text-stone-400">🙏 <b class="text-stone-200">A small request:</b> for questions, updates or anything you need, please send us a WhatsApp message — we reply quickly and keep a record for you. Kindly keep phone calls for urgent matters only, so that we can give every client our full attention.</p>
      </div>`;
    }
    const fetchAtt = async (id) => { const r = await fetch('/api/public?action=att&id=' + encodeURIComponent(id), { credentials: 'same-origin' }); const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Could not load file'); return d; };
    function support(v) {
      v.innerHTML = section('Live support', 'Chat with our team — we usually reply within working hours (10am–7pm IST).') + `
        <div class="grid gap-5 xl:grid-cols-[1fr_260px]">
          <div class="card flex h-[60vh] min-h-[420px] flex-col overflow-hidden">
            <div class="flex items-center gap-3 border-b border-white/[0.06] p-4"><span class="grid h-9 w-9 place-items-center overflow-hidden rounded-full bg-white"><img src="/assets/img/icon-96.webp" alt="" class="h-full w-full object-cover"></span><div><p class="font-semibold text-white">Ashtavakra support</p><p class="flex items-center gap-1.5 text-xs text-stone-400"><span class="h-2 w-2 rounded-full bg-emerald-400"></span>Messages are saved — we'll reply here</p></div></div>
            <div id="chat-log" class="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite"><div class="skeleton h-10 w-2/3"></div></div>
            <form id="chat-form" class="flex gap-2 border-t border-white/[0.06] p-3"><textarea name="text" rows="1" maxlength="2000" class="field resize-none" placeholder="Type your message…" aria-label="Message"></textarea><button class="btn-primary !px-4" aria-label="Send">${icon('send')}</button></form>
          </div>
          <div class="space-y-3">
            ${contactCard()}
            <a href="mailto:${esc((D.contact && D.contact.email) || 'info@ashtavakramedia.agency')}" class="card card-hover flex items-center gap-3 break-all p-4 text-sm text-stone-200">${icon('mail', 'ic h-5 w-5 text-saffron-400')} Email us</a>
            <a href="/book" class="card card-hover flex items-center gap-3 p-4 text-sm text-stone-200">${icon('video', 'ic h-5 w-5 text-saffron-400')} Book a call</a>
          </div>
        </div>`;
      AM.refreshWa();
      const log = $('#chat-log'); chatNext = 0; let first = true;
      const bubble = (m) => {
        const mine = m.from === 'client';
        const d = el('div', `flex ${mine ? 'justify-end' : 'justify-start'}`);
        d.innerHTML = `<div class="max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${mine ? 'rounded-br-md bg-saffron-500 text-ink-950' : 'rounded-bl-md bg-white/[0.07] text-stone-100'}">${m.text ? `<p class="whitespace-pre-line break-words">${esc(m.text)}</p>` : ''}<p class="mt-1 text-[10px] ${mine ? 'text-ink-950/60' : 'text-stone-500'}">${new Date(m.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</p></div>`;
        if (m.att) d.firstChild.insertBefore(AM.att.render(m.att, fetchAtt), d.firstChild.firstChild);
        return d;
      };
      async function poll() {
        try {
          const { messages, next } = await AM.api('/api/client', { action: 'chat.list', after: chatNext });
          if (first) { log.textContent = ''; if (!messages.length) log.innerHTML = '<p id="chat-empty" class="py-10 text-center text-sm text-stone-500">Say hello 👋 — ask anything about your project, billing or a new idea.</p>'; first = false; }
          if (messages.length) { const e = $('#chat-empty'); if (e) e.remove(); messages.forEach((m) => log.appendChild(bubble(m))); log.scrollTop = log.scrollHeight; }
          chatNext = next;
          if (D.chat) D.chat.unreadClient = 0;
        } catch {}
      }
      poll(); chatTimer = setInterval(() => { if (!document.hidden) poll(); }, 4000);
      const f = $('#chat-form'); const ta = $('textarea', f);
      f.classList.add('flex-wrap');
      AM.att.composer(f, { post: (body) => AM.api('/api/public', body), send: async (attId) => { await AM.api('/api/client', { action: 'chat.send', text: '', attId }); await poll(); } });
      ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); f.requestSubmit(); } });
      f.addEventListener('submit', async (e) => {
        e.preventDefault(); const text = ta.value.trim(); if (!text) return;
        ta.value = ''; ta.disabled = true;
        try { await AM.api('/api/client', { action: 'chat.send', text }); await poll(); }
        catch (ex) { AM.toast(ex.message, 'err'); ta.value = text; } finally { ta.disabled = false; ta.focus(); }
      });
    }

    /* ---------- settings ---------- */
    function settings(v) {
      const u = D.user;
      const opt = (list, cur) => list.map((x) => `<option ${x === cur ? 'selected' : ''}>${esc(x)}</option>`).join('');
      v.innerHTML = section('Settings', 'Your profile, password and account.') + `
        <form id="pf" class="card reveal space-y-4 p-6" novalidate>
          <h2 class="font-display text-lg font-bold text-white">Profile</h2>
          <div class="grid gap-4 sm:grid-cols-2">
            <div><label class="label">Email</label><input class="field opacity-60" value="${esc(u.email)}" disabled></div>
            <div><label class="label" for="p-name">Full name</label><input id="p-name" name="name" class="field" maxlength="100" value="${esc(u.name)}"></div>
            <div><label class="label" for="p-phone">Phone / WhatsApp</label><div id="p-phone-box"></div></div>
            <div><label class="label" for="p-age">Age</label><input id="p-age" name="age" type="number" min="18" max="120" class="field" value="${esc(u.age || '')}"></div>
            <div><label class="label" for="p-gender">Gender</label><select id="p-gender" name="gender" class="field">${opt(['Male', 'Female', 'Other', 'Prefer not to say'], u.gender)}</select></div>
            <div class="sm:col-span-2" id="p-address"></div>
            <div><label class="label" for="p-occ">Work / occupation</label><input id="p-occ" name="occupation" class="field" maxlength="120" value="${esc(u.occupation)}"></div>
            <div><label class="label" for="p-biz">Business name</label><input id="p-biz" name="business" class="field" maxlength="160" value="${esc(u.business)}"></div>
            <div><label class="label" for="p-ind">What the business does</label><input id="p-ind" name="industry" class="field" maxlength="120" value="${esc(u.industry)}"></div>
            <div><label class="label" for="p-turn">Yearly turnover</label><select id="p-turn" name="turnover" class="field">${opt(['Just starting', 'Under ₹5 lakh', '₹5–25 lakh', '₹25 lakh – 1 crore', '₹1–10 crore', 'Above ₹10 crore', 'Prefer not to say'], u.turnover)}</select></div>
            <div><label class="label" for="p-web">Website / Instagram</label><input id="p-web" name="website" class="field" maxlength="200" value="${esc(u.website)}"></div>
          </div>
          <p class="err" id="pf-err" hidden></p>
          <button class="btn-primary">Save profile</button>
        </form>
        <form id="pw" class="card reveal mt-5 space-y-4 p-6" novalidate>
          <h2 class="font-display text-lg font-bold text-white">Change password</h2>
          <div class="grid gap-4 sm:grid-cols-2"><div><label class="label" for="pw-c">Current password</label><input id="pw-c" name="current" type="password" class="field" autocomplete="current-password"></div><div><label class="label" for="pw-n">New password</label><input id="pw-n" name="next" type="password" class="field" autocomplete="new-password" minlength="8"></div></div>
          <p class="err" id="pw-err" hidden></p><button class="btn-ghost">Update password</button>
        </form>
        <div class="card reveal mt-5 p-6">
          <h2 class="font-display text-lg font-bold text-white">Your data</h2>
          <p class="mt-2 text-sm text-stone-400">You can download a copy of your profile or permanently delete your account. Invoices are kept as required by Indian tax law.</p>
          <div class="mt-4 flex flex-wrap gap-3"><button id="export" class="btn-ghost btn-sm">${icon('download')} Download my data</button><button id="del" class="btn-ghost btn-sm !border-rose-500/40 !text-rose-300">${icon('trash')} Delete account</button></div>
        </div>`;
      const pPhone = AM.geo.phoneField($('#p-phone-box'), { value: u.phone, id: 'p-phone' });
      const pAddr = AM.geo.addressFields($('#p-address'), u, { prefix: 'p', required: false });
      $('#pf').addEventListener('submit', async (e) => {
        e.preventDefault(); const err = $('#pf-err'); err.hidden = true;
        pPhone.sync(); const aErr = pAddr.validate(); if (aErr) { err.textContent = aErr; err.hidden = false; return; }
        const d = Object.fromEntries(new FormData(e.target).entries()); d.age = Number(d.age);
        try { const { user } = await AM.api('/api/client', { action: 'profile.update', ...d }); D.user = user; AM.setUser(user); AM.toast('Profile saved'); }
        catch (ex) { err.textContent = ex.message; err.hidden = false; }
      });
      $('#pw').addEventListener('submit', async (e) => {
        e.preventDefault(); const err = $('#pw-err'); err.hidden = true;
        const d = Object.fromEntries(new FormData(e.target).entries());
        try { await AM.api('/api/client', { action: 'password.change', ...d }); e.target.reset(); AM.toast('Password updated'); }
        catch (ex) { err.textContent = ex.message; err.hidden = false; }
      });
      $('#export').addEventListener('click', () => {
        const blob = new Blob([JSON.stringify({ profile: D.user, projects: D.projects, invoices: D.invoices, meetings: D.meetings, requests: D.requests }, null, 2)], { type: 'application/json' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'ashtavakra-my-data.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      });
      $('#del').addEventListener('click', async () => {
        const pw = prompt('This permanently deletes your account and chat history. Enter your password to confirm:');
        if (!pw) return;
        try { await AM.api('/api/client', { action: 'account.delete', password: pw }); AM.setUser(null); alert('Your account has been deleted.'); location.assign('/'); }
        catch (ex) { AM.toast(ex.message, 'err'); }
      });
    }

    nav(); render();
    // auto refresh: new invoices, meeting links, project updates and replies appear by themselves
    const sig = () => JSON.stringify([D.projects.map((p) => [p.id, p.updatedAt, p.status]), D.invoices.map((i) => [i.id, i.status, i.total]), D.meetings.map((m) => [m.id, m.status, m.meetLink, m.date, m.time]), D.requests.map((r) => [r.id, r.status, r.adminNote]), D.chat && D.chat.unreadClient, !!D.contact, (D.quotes || []).map((q) => [q.id, q.status])]);
    let lastSig = sig(), lastUnread = (D.chat && D.chat.unreadClient) || 0;
    const tick = async () => {
      if (document.hidden) return;
      if (!(await load())) return;
      const unread = (D.chat && D.chat.unreadClient) || 0;
      if (unread > lastUnread && route() !== 'support') AM.notify('New message from Ashtavakra Media', 'Open Live support to read it');
      lastUnread = unread; AM.tabBadge(unread + D.invoices.filter((i) => i.status === 'due').length);
      const s2 = sig();
      if (s2 !== lastSig) { lastSig = s2; nav(); if (!['support', 'settings'].includes(route()) && AM.idle()) { const y = scrollY; render(); scrollTo({ top: y }); } }
    };
    refreshTimer = setInterval(tick, 20000);
    window.addEventListener('online', tick);
    window.addEventListener('pageshow', (event) => { if (event.persisted) location.reload(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  });
})();
