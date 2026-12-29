/* Ashtavakra Media — admin dashboard. Every section talks to POST /api/admin. */
(function () {
  'use strict';
  const ready = (fn) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn());
  ready(() => {
    const AM = window.AM; const { $, $$, el, esc, icon, inr } = AM;
    const KEY = 'ashtavakra_admin_token';
    let token = ''; try { token = localStorage.getItem(KEY) || ''; } catch {}
    const setToken = (t) => { token = t; try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch {} };
    const C = {}; // cache: leads, clients, meetings, requests, invoices, projects, reviews, ledger, settings, content
    let badges = {}; let chatTimer = null; let badgeTimer;

    async function api(action, params = {}) {
      const res = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify({ action, ...params }) });
      let d = {}; try { d = await res.json(); } catch {}
      if (res.status === 401 && action !== 'login') { logout(); throw new Error('Session expired — please log in again'); }
      if (!res.ok) throw new Error(d.error || `Request failed (${res.status})`);
      return d;
    }
    const toast = AM.toast;
    const fail = (e) => toast(e.message, 'err');
    const fmtDT = (ms) => new Date(ms).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
    const label = (s) => String(s || '').replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
    const BADGE = { new: 'b-blue', contacted: 'b-orange', 'in-progress': 'b-blue', won: 'b-green', lost: 'b-red', pending: 'b-amber', confirmed: 'b-green', done: 'b-gray', cancelled: 'b-red', 'no-show': 'b-red', reviewing: 'b-amber', quoted: 'b-orange', accepted: 'b-green', completed: 'b-green', declined: 'b-red', draft: 'b-gray', due: 'b-amber', verifying: 'b-blue', paid: 'b-green', planning: 'b-gray', live: 'b-green', paused: 'b-amber', active: 'b-green', suspended: 'b-red' };
    const badge = (s) => `<span class="${BADGE[s] || 'b-gray'}">${esc(label(s))}</span>`;
    const opts = (list, cur) => list.map((x) => { const [v, l] = Array.isArray(x) ? x : [x, label(x)]; return `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(l)}</option>`; }).join('');
    const today = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
    const waNum = (phone) => { const d = String(phone || '').replace(/\D/g, ''); return d.length === 10 ? '91' + d : d; };
    const waLink = (phone, text) => `https://wa.me/${waNum(phone)}?text=${encodeURIComponent(text)}`;
    const head = (title, sub, actions = '') => `<div class="mb-6 flex flex-wrap items-end justify-between gap-3"><div><h1 class="font-display text-2xl font-bold text-white">${title}</h1>${sub ? `<p class="mt-1 text-sm text-stone-400">${sub}</p>` : ''}</div><div class="flex flex-wrap gap-2">${actions}</div></div>`;
    const stat = (name, val, cls = 'text-white', ic = '') => `<div class="card p-4"><div class="flex items-center justify-between text-xs text-stone-400">${name}${ic ? icon(ic, 'ic h-4 w-4 text-saffron-400') : ''}</div><div class="mt-1 font-display text-2xl font-bold ${cls}">${val}</div></div>`;
    const field = (lbl, html, cls = '') => `<div class="${cls}"><label class="label">${lbl}</label>${html}</div>`;
    const inp = (name, val = '', attrs = '') => `<input name="${name}" value="${esc(val ?? '')}" class="field" ${attrs}>`;
    const csv = (rows, name) => {
      const escv = (v) => { let s = String(v == null ? '' : v); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
      const blob = new Blob(['﻿' + rows.map((r) => r.map(escv).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
      const a = el('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };

    /* ---------------- drawer ---------------- */
    function drawer(title, html) { $('#drawer-title').textContent = title; $('#drawer-body').innerHTML = html; $('#drawer').hidden = false; return $('#drawer-body'); }
    const closeDrawer = () => { $('#drawer').hidden = true; };
    $('#drawer').addEventListener('click', (e) => { if (e.target.id === 'drawer' || e.target.closest('[data-close]')) closeDrawer(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDrawer(); });

    /* ---------------- auth ---------------- */
    $('#login-form').addEventListener('submit', async (e) => {
      e.preventDefault(); const err = $('#login-error'); err.hidden = true;
      const btn = e.target.querySelector('button'); btn.disabled = true;
      try { const d = await api('login', { password: $('#pw').value }); setToken(d.token); start(d.dbConfigured); }
      catch (ex) { err.textContent = ex.message; err.hidden = false; }
      btn.disabled = false;
    });
    function logout() {
      setToken('');
      clearInterval(chatTimer);
      clearInterval(badgeTimer);
      $('#app-view').hidden = true;
      $('#login-view').hidden = false;
      $('#pw').value = '';
    }
    $('#logout').addEventListener('click', logout);
    $('#side-btn').addEventListener('click', () => $('#side').classList.toggle('hidden'));

    /* ---------------- navigation ---------------- */
    const NAV = [
      ['home', 'Overview', 'home'], ['leads', 'Leads', 'bell', 'leads'], ['clients', 'Clients', 'user'], ['meetings', 'Meetings', 'video', 'meetings'],
      ['requests', 'Requests', 'list', 'requests'], ['quotes', 'Quotations', 'edit', 'quotes'], ['billing', 'Billing', 'file', 'invoices'], ['projects', 'Projects & ads', 'briefcase'],
      ['support', 'Live support', 'headset', 'chats'], ['accounts', 'Hisab book', 'rupee'], ['reviews', 'Reviews', 'star', 'reviews'],
      ['content', 'Site content', 'edit'], ['clock', 'World clock', 'globe'], ['settings', 'Settings', 'settings'],
      ['slides', 'Presentations', 'layers', null, '/admin/slides'],
      ['studio', 'Video studio', 'film', null, '/admin/editor'],
      ['creative', 'Photo & social studio', 'image', null, '/admin/studio'],
    ];
    const GROUPS = [
      ['main', null, ['home']],
      ['sales', 'Sales & clients', ['leads', 'clients', 'meetings', 'requests']],
      ['work', 'Work & support', ['projects', 'support', 'reviews']],
      ['money', 'Money', ['quotes', 'billing', 'accounts']],
      ['create', 'Creative studio', ['creative', 'studio', 'slides']],
      ['site', 'Website & settings', ['content', 'clock', 'settings']],
    ];
    let closedGroups = {}; try { closedGroups = JSON.parse(localStorage.getItem('am_nav_closed') || '{}'); } catch {}
    function nav() {
      const n = $('#anav'); n.textContent = ''; const cur = route();
      GROUPS.forEach(([gid, title, ids]) => {
        const items = ids.map((id) => NAV.find((x) => x[0] === id)).filter(Boolean);
        const total = items.reduce((a, it) => a + ((it[3] && badges[it[3]]) || 0), 0);
        const open = !title || !closedGroups[gid] || ids.includes(cur);
        const g = el('div', 'nav-group' + (open ? ' open' : ''));
        if (title) {
          const h = el('button', 'nav-head'); h.type = 'button';
          h.innerHTML = `<span>${title}</span>${!open && total ? `<span class="nav-badge">${total}</span>` : ''}<svg class="ic chev"><use href="/assets/icons.svg#i-chevron"/></svg>`;
          h.addEventListener('click', () => { closedGroups[gid] = !closedGroups[gid] ? true : false; try { localStorage.setItem('am_nav_closed', JSON.stringify(closedGroups)); } catch {} nav(); });
          g.appendChild(h);
        }
        const list = el('div', 'nav-list');
        items.forEach(([id, name, ic, b, href]) => {
          const a = el('a', 'nav-item' + (id === cur && !href ? ' active' : ''));
          a.href = href || '#' + id; a.dataset.id = id;
          const count = b && badges[b];
          a.innerHTML = `${icon(ic)}<span>${name}</span>${count ? `<span class="nav-badge">${count}</span>` : ''}${href ? '<svg class="ic ext"><use href="/assets/icons.svg#i-external"/></svg>' : ''}`;
          a.addEventListener('click', () => { if (innerWidth < 1024) $('#side').classList.add('hidden'); });
          list.appendChild(a);
        });
        g.appendChild(list); n.appendChild(g);
      });
    }
    const route = () => { const h = location.hash.slice(1).split('/')[0]; return NAV.some((x) => x[0] === h && !x[4]) ? h : 'home'; };
    const BADGE_LABEL = { quotes: 'Quotation accepted', leads: 'New lead', meetings: 'New meeting booked', requests: 'New service request', invoices: 'Payment to verify', reviews: 'New review', chats: 'New support message' };
    const SECTION_OF = { quotes: 'quotes', leads: 'leads', meetings: 'meetings', requests: 'requests', invoices: 'billing', reviews: 'reviews', chats: 'support' };
    let firstBadges = true;
    let fetchingBadges = false;
    async function refreshBadges(auto) {
      if (!token || fetchingBadges) return;
      fetchingBadges = true;
      try {
        const nb = await api('badges'); const old = badges; badges = nb; nav();
        $$('[data-overview-badge]').forEach((label) => {
          const count = nb[label.dataset.overviewBadge] || 0;
          label.textContent = count;
          label.className = count ? 'b-orange' : 'b-gray';
        });
        const total = Object.values(nb).reduce((a, n) => a + (+n || 0), 0); AM.tabBadge(total);
        if (!firstBadges && auto) {
          const grown = Object.keys(BADGE_LABEL).filter((k) => (+nb[k] || 0) > (+old[k] || 0));
          if (grown.length) {
            AM.notify(grown.map((k) => BADGE_LABEL[k]).join(' · '), 'Ashtavakra admin');
            const cur = route(); if ((cur === 'home' || grown.some((k) => SECTION_OF[k] === cur)) && cur !== 'support' && AM.idle()) render();
          }
        }
        firstBadges = false;
      } catch {} finally { fetchingBadges = false; }
    }
    async function render() {
      clearInterval(chatTimer); chatTimer = null;
      const v = $('#view'); v.innerHTML = '<div class="grid gap-4"><div class="skeleton h-12 w-64"></div><div class="skeleton h-40"></div></div>';
      nav();
      try { await SECTIONS[route()](v); } catch (e) { v.innerHTML = `<div class="card p-8 text-center"><p class="font-semibold text-white">Couldn't load this section</p><p class="mt-2 text-sm text-stone-400">${esc(e.message)}</p></div>`; }
    }
    window.addEventListener('hashchange', render);

    function start(dbOk) {
      $('#login-view').hidden = true; $('#app-view').hidden = false;
      $('#db-warning').hidden = dbOk;
      firstBadges = true;
      render();
      if (dbOk) {
        refreshBadges();
        clearInterval(badgeTimer);
        badgeTimer = setInterval(() => { if (!document.hidden) refreshBadges(true); }, 30000);
      }
      try { if ('Notification' in window && Notification.permission === 'default') document.addEventListener('click', function ask() { Notification.requestPermission().catch(() => {}); document.removeEventListener('click', ask); }, { once: true }); } catch {}
    }
    const load = async (key, action, prop) => (C[key] = (await api(action))[prop || key]);

    /* ======================================================================= */
    const SECTIONS = {};

    /* ---------------- overview ---------------- */
    SECTIONS.home = async (v) => {
      const { income: inc, expense: exp, due, upcoming, clientCount } = await api('overview');
      if (route() !== 'home' || !token) return;
      v.innerHTML = head('Overview', new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })) + `
        <div class="card relative mb-5 overflow-hidden p-6"><p class="text-sm text-saffron-300">This month's profit line</p><p class="font-display text-3xl font-bold text-white">${inr(inc - exp)}</p><div class="relative mt-2 h-24" id="home-line"></div></div>
        <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">${stat('Income this month', inr(inc), 'text-emerald-300', 'trend')}${stat('Expenses this month', inr(exp), 'text-rose-300', 'wallet')}${stat('Outstanding invoices', inr(due), 'text-gold-300', 'file')}${stat('Clients', clientCount, 'text-white', 'user')}</div>
        <div class="mt-5 grid gap-5 xl:grid-cols-2">
          <div class="card p-5"><div class="flex items-center justify-between"><h2 class="font-display font-bold text-white">Needs your attention</h2></div><div class="mt-4 space-y-2 text-sm">
            ${[['leads', 'New leads', '#leads'], ['meetings', 'Meetings to confirm', '#meetings'], ['requests', 'New service requests', '#requests'], ['invoices', 'Payments to verify', '#billing'], ['chats', 'Unread support messages', '#support'], ['reviews', 'Reviews to approve', '#reviews']]
              .map(([k, l, h]) => `<a href="${h}" class="flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2.5 hover:bg-white/[0.07]"><span class="text-stone-300">${l}</span><span data-overview-badge="${k}" class="${badges[k] ? 'b-orange' : 'b-gray'}">${badges[k] || 0}</span></a>`).join('')}</div></div>
          <div class="card p-5"><h2 class="font-display font-bold text-white">Upcoming meetings</h2><div class="mt-4 space-y-2 text-sm">${upcoming.map((x) => `<a href="#meetings" class="flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] px-3 py-2.5 hover:bg-white/[0.07]"><span><b class="text-white">${esc(x.name)}</b><span class="block text-xs text-stone-400">${AM.date(x.date)} · ${AM.time12(x.time)} IST · ${esc(x.topic || '')}</span></span>${badge(x.status)}</a>`).join('') || '<p class="text-stone-400">No upcoming meetings.</p>'}</div></div>
        </div>`;
      AM.bend($('#home-line'), { mode: 'manual', amp: 0.35 }).set(inc > 0 ? Math.min(1, Math.max(0.15, (inc - exp) / Math.max(inc, 1))) : 0.05);
    };

    /* ---------------- leads ---------------- */
    SECTIONS.leads = async (v) => {
      const leads = await load('leads', 'leads.list');
      v.innerHTML = head('Leads', 'Website contact & project forms.', `<button class="btn-ghost btn-sm" id="lead-csv">${icon('download')} CSV</button>`) + `
        <div class="card mb-4 flex flex-col gap-3 p-3 md:flex-row"><input id="lead-q" class="field" placeholder="Search name, phone, email, business…"><select id="lead-st" class="field md:!w-48"><option value="">All statuses</option>${opts(['new', 'contacted', 'in-progress', 'won', 'lost'])}</select></div><div id="lead-list" class="space-y-3"></div>`;
      const draw = () => {
        const q = $('#lead-q').value.toLowerCase(), st = $('#lead-st').value;
        const list = leads.filter((l) => (!st || l.status === st) && (!q || [l.name, l.phone, l.email, l.business, l.service, l.message].join(' ').toLowerCase().includes(q)));
        $('#lead-list').innerHTML = list.map((l) => `<article class="card p-5" data-id="${l.id}">
          <div class="flex flex-wrap items-start justify-between gap-3"><div><div class="flex flex-wrap items-center gap-2"><b class="text-white">${esc(l.name)}</b>${badge(l.status)}<span class="b-gray">${esc(l.source || '')}</span></div>
            <p class="mt-1 text-sm text-stone-400">${[l.phone, l.email, l.business, l.service, l.budget].filter(Boolean).map(esc).join(' · ')}</p><p class="text-xs text-stone-500">${fmtDT(l.createdAt)}</p></div>
            <div class="flex flex-wrap gap-2"><a class="btn-wa btn-sm" target="_blank" rel="noopener" href="${waLink(l.phone, `Hi ${l.name}, this is Ashtavakra Media. Thanks for your inquiry!`)}">${icon('whatsapp')} WhatsApp</a><a class="btn-ghost btn-sm" href="tel:${esc(l.phone)}">${icon('phone')}</a>
              <select class="field !w-auto !py-1.5 text-xs" data-status>${opts(['new', 'contacted', 'in-progress', 'won', 'lost'], l.status)}</select><button class="btn-ghost btn-sm" data-quote title="Send a quotation">${icon('edit')} Quote</button><button class="btn-ghost btn-sm !text-rose-300" data-del>${icon('trash')}</button></div></div>
          ${l.message ? `<p class="mt-3 whitespace-pre-line rounded-xl bg-white/[0.03] p-3 text-sm text-stone-300">${esc(l.message)}</p>` : ''}
          <div class="mt-3 flex gap-2"><input class="field !py-2 text-sm" data-notes placeholder="Private notes" value="${esc(l.notes || '')}"><button class="btn-ghost btn-sm" data-save>Save</button></div></article>`).join('') || '<div class="card p-10 text-center text-stone-400">No leads found.</div>';
      };
      draw();
      $('#lead-q').addEventListener('input', draw); $('#lead-st').addEventListener('change', draw);
      $('#lead-list').addEventListener('click', async (e) => {
        const card = e.target.closest('[data-id]'); if (!card) return; const l = leads.find((x) => x.id === card.dataset.id);
        if (e.target.closest('[data-quote]')) { editQuote(null, { clientName: l.name, clientEmail: l.email || '', clientPhone: l.phone || '', clientBusiness: l.business || '', title: l.service || '', leadId: l.id }); return; }
        if (e.target.closest('[data-del]')) { if (!confirm(`Delete lead from ${l.name}?`)) return; await api('lead.delete', { id: l.id }).catch(fail); leads.splice(leads.indexOf(l), 1); draw(); refreshBadges(); }
        if (e.target.closest('[data-save]')) { await api('lead.update', { id: l.id, notes: $('[data-notes]', card).value }).then(() => toast('Note saved')).catch(fail); }
      });
      $('#lead-list').addEventListener('change', async (e) => {
        if (!e.target.matches('[data-status]')) return; const card = e.target.closest('[data-id]'); const l = leads.find((x) => x.id === card.dataset.id);
        try { Object.assign(l, (await api('lead.update', { id: l.id, status: e.target.value })).lead); draw(); refreshBadges(); toast('Status updated'); } catch (ex) { fail(ex); }
      });
      $('#lead-csv').addEventListener('click', () => csv([['Date', 'Name', 'Phone', 'Email', 'Business', 'Service', 'Budget', 'Status', 'Source', 'Message', 'Notes'], ...leads.map((l) => [new Date(l.createdAt).toISOString(), l.name, l.phone, l.email, l.business, l.service, l.budget, l.status, l.source, l.message, l.notes])], `leads-${today()}.csv`));
    };

    /* ---------------- clients ---------------- */
    SECTIONS.clients = async (v) => {
      const clients = await load('clients', 'clients.list');
      v.innerHTML = head('Clients', `${clients.length} client accounts`, `<button class="btn-ghost btn-sm" id="cl-csv">${icon('download')} CSV</button><button class="btn-primary btn-sm" id="cl-add">${icon('plus')} Add client</button>`) + `
        <div class="card mb-4 p-3"><input id="cl-q" class="field" placeholder="Search name, email, phone, city, business…"></div>
        <div class="card overflow-x-auto p-2"><table class="w-full min-w-[820px] text-left text-sm"><thead class="text-xs text-stone-500"><tr><th class="px-3 py-3 font-medium">Client</th><th class="font-medium">Business</th><th class="font-medium">Location</th><th class="font-medium">Turnover</th><th class="font-medium">Projects</th><th class="font-medium">Due</th><th class="font-medium">Paid</th><th class="font-medium">Joined</th></tr></thead><tbody id="cl-body" class="divide-y divide-white/[0.05]"></tbody></table></div>`;
      const draw = () => {
        const q = $('#cl-q').value.toLowerCase();
        $('#cl-body').innerHTML = clients.filter((c) => !q || [c.name, c.email, c.phone, c.city, c.country, c.business, c.occupation].join(' ').toLowerCase().includes(q)).map((c) => `<tr class="cursor-pointer hover:bg-white/[0.03]" data-id="${c.id}"><td class="px-3 py-3"><b class="text-white">${esc(c.name)}</b> ${c.status === 'suspended' ? badge('suspended') : ''}<span class="block text-xs text-stone-500">${esc(c.email)} · ${esc(c.phone)}</span></td><td class="text-stone-300">${esc(c.business || c.occupation || '—')}</td><td class="text-stone-300">${esc([c.city, c.country].filter(Boolean).join(', '))}</td><td class="text-stone-400">${esc(c.turnover || '—')}</td><td class="text-stone-300">${c.projects}</td><td class="${c.due ? 'text-gold-300' : 'text-stone-500'}">${inr(c.due)}</td><td class="text-emerald-300">${inr(c.paid)}</td><td class="text-stone-500">${AM.date(c.createdAt)}</td></tr>`).join('') || '<tr><td colspan="8" class="py-10 text-center text-stone-400">No clients yet. They appear when someone signs up, or add one manually.</td></tr>';
      };
      draw(); $('#cl-q').addEventListener('input', draw);
      $('#cl-body').addEventListener('click', (e) => { const r = e.target.closest('[data-id]'); if (r) openClient(r.dataset.id); });
      $('#cl-csv').addEventListener('click', () => csv([['Name', 'Email', 'Phone', 'Age', 'Gender', 'Address', 'City', 'State', 'PIN / ZIP', 'Country', 'Occupation', 'Business', 'Industry', 'Turnover', 'Website', 'Status', 'Joined'], ...clients.map((c) => [c.name, c.email, c.phone, c.age, c.gender, [c.address1, c.address2].filter(Boolean).join(', '), c.city, c.state, c.postal, c.country, c.occupation, c.business, c.industry, c.turnover, c.website, c.status, new Date(c.createdAt).toISOString()])], `clients-${today()}.csv`));
      $('#cl-add').addEventListener('click', () => {
        const b = drawer('Add client', `<form id="nc" class="space-y-4"><div class="grid gap-4 sm:grid-cols-2">${field('Name *', inp('name'))}${field('Email *', inp('email', '', 'type="email"'))}${field('Phone', inp('phone'))}${field('Business', inp('business'))}${field('City', inp('city'))}${field('Country', inp('country', 'India'))}</div><button class="btn-primary">Create account</button><p class="text-xs text-stone-500">A temporary password is generated — share it with the client so they can log in and change it.</p></form>`);
        $('#nc', b).addEventListener('submit', async (e) => {
          e.preventDefault();
          try { const r = await api('client.create', Object.fromEntries(new FormData(e.target))); drawer('Client created', `<p class="text-stone-300">Share these login details with <b class="text-white">${esc(r.client.name)}</b>:</p><div class="card mt-4 p-4 font-mono text-sm text-white">Login: ${location.origin}/login<br>Email: ${esc(r.client.email)}<br>Temporary password: ${esc(r.tempPassword)}</div><a class="btn-wa mt-4" target="_blank" rel="noopener" href="${waLink(r.client.phone, `Hi ${r.client.name}, your Ashtavakra Media client dashboard is ready!\n\nLogin: ${location.origin}/login\nEmail: ${r.client.email}\nTemporary password: ${r.tempPassword}\n\nPlease change your password after logging in.`)}">${icon('whatsapp')} Send on WhatsApp</a>`); render(); }
          catch (ex) { fail(ex); }
        });
      });
    };
    async function openClient(id) {
      const b = drawer('Client', '<div class="skeleton h-40"></div>');
      let d; try { d = await api('client.get', { id }); } catch (e) { b.innerHTML = esc(e.message); return; }
      const c = d.client;
      $('#drawer-title').textContent = c.name;
      const row = (k, val) => `<div><dt class="text-xs text-stone-500">${k}</dt><dd class="text-stone-200">${esc(val || '—')}</dd></div>`;
      b.innerHTML = `
        <div class="flex flex-wrap gap-2"><a class="btn-wa btn-sm" target="_blank" rel="noopener" href="${waLink(c.phone, `Hi ${c.name}, `)}">${icon('whatsapp')} WhatsApp</a><a class="btn-ghost btn-sm" href="mailto:${esc(c.email)}">${icon('mail')} Email</a><a class="btn-ghost btn-sm" href="#support/${c.id}" data-close>${icon('message')} Chat</a>
          <button class="btn-ghost btn-sm" data-act="invoice">${icon('file')} New invoice</button><button class="btn-ghost btn-sm" data-act="project">${icon('briefcase')} New project</button></div>
        <dl class="card mt-5 grid gap-4 p-5 sm:grid-cols-3">${row('Email', c.email)}${row('Phone', c.phone)}${row('Age / gender', [c.age, c.gender].filter(Boolean).join(' · '))}${row('Address', [c.address1, c.address2].filter(Boolean).join(', '))}${row('City', c.city)}${row('State / PIN', [c.state, c.postal].filter(Boolean).join(' · '))}${row('Country', c.country)}${row('Work', c.occupation)}${row('Business', c.business)}${row('Industry', c.industry)}${row('Turnover', c.turnover)}${row('Website', c.website)}${row('Joined', AM.date(c.createdAt))}${row('Last login', c.lastLogin ? fmtDT(c.lastLogin) : '')}</dl>
        <div class="card mt-4 flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"><div><p class="font-semibold text-white">${icon('phone', 'ic text-saffron-400')} Direct WhatsApp &amp; phone</p><p class="mt-1 text-xs text-stone-400">${c.contactApproved ? 'Shared — this client sees your WhatsApp and call numbers (calls for emergencies only).' : 'Hidden — share them once you agree to work together.'}</p></div><button class="${c.contactApproved ? 'btn-ghost' : 'btn-primary'} btn-sm" data-act="contact">${c.contactApproved ? 'Hide my numbers' : 'Approve &amp; share my numbers'}</button></div>
        <div class="mt-5"><label class="label">Private notes</label><textarea id="c-notes" class="field" rows="3">${esc(c.notes || '')}</textarea><button class="btn-ghost btn-sm mt-2" data-act="notes">Save notes</button></div>
        <h3 class="mt-6 font-display font-bold text-white">Projects (${d.projects.length})</h3><div class="mt-2 space-y-2">${d.projects.map((p) => `<button class="flex w-full items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2.5 text-left text-sm hover:bg-white/[0.07]" data-project="${p.id}"><span class="text-white">${esc(p.title)}</span><span class="flex items-center gap-2 text-xs text-stone-400">${p.progress}% ${badge(p.status)}</span></button>`).join('') || '<p class="text-sm text-stone-500">None</p>'}</div>
        <h3 class="mt-6 font-display font-bold text-white">Invoices (${d.invoices.length})</h3><div class="mt-2 space-y-2">${d.invoices.map((i) => `<button class="flex w-full items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2.5 text-left text-sm hover:bg-white/[0.07]" data-invoice="${i.id}"><span class="text-white">${esc(i.number)} · ${inr(i.total)}</span>${badge(i.status)}</button>`).join('') || '<p class="text-sm text-stone-500">None</p>'}</div>
        <h3 class="mt-6 font-display font-bold text-white">Meetings (${d.meetings.length})</h3><div class="mt-2 space-y-2">${d.meetings.map((m) => `<div class="flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2.5 text-sm"><span class="text-stone-300">${AM.date(m.date)} · ${AM.time12(m.time)}</span>${badge(m.status)}</div>`).join('') || '<p class="text-sm text-stone-500">None</p>'}</div>
        <h3 class="mt-6 font-display font-bold text-white">Requests (${d.requests.length})</h3><div class="mt-2 space-y-2">${d.requests.map((r) => `<div class="rounded-xl bg-white/[0.04] px-3 py-2.5 text-sm"><div class="flex justify-between"><b class="text-white">${esc(r.service)}</b>${badge(r.status)}</div><p class="mt-1 text-stone-400">${esc(r.details)}</p></div>`).join('') || '<p class="text-sm text-stone-500">None</p>'}</div>
        <div class="mt-8 flex flex-wrap gap-2 border-t border-white/[0.06] pt-5"><button class="btn-ghost btn-sm" data-act="reset">${icon('lock')} Reset password</button><button class="btn-ghost btn-sm" data-act="suspend">${c.status === 'suspended' ? 'Re-activate account' : 'Suspend account'}</button><button class="btn-ghost btn-sm !text-rose-300" data-act="delete">${icon('trash')} Delete client</button></div>`;
      b.onclick = async (e) => {
        const act = e.target.closest('[data-act]')?.dataset.act;
        const pid = e.target.closest('[data-project]')?.dataset.project; const iid = e.target.closest('[data-invoice]')?.dataset.invoice;
        if (pid) return editProject(d.projects.find((p) => p.id === pid));
        if (iid) return editInvoice(d.invoices.find((i) => i.id === iid));
        if (!act) return;
        try {
          if (act === 'invoice') editInvoice(null, c.id);
          if (act === 'project') editProject(null, c.id);
          if (act === 'notes') { await api('client.update', { id: c.id, notes: $('#c-notes').value }); toast('Notes saved'); }
          if (act === 'contact') { const r = await api('client.contact', { id: c.id, approved: !c.contactApproved }); toast(r.contactApproved ? 'Numbers shared with this client' : 'Numbers hidden from this client'); openClient(c.id); }
          if (act === 'reset') { if (!confirm('Generate a new temporary password for this client?')) return; const r = await api('client.resetPassword', { id: c.id }); drawer('New password', `<p class="text-stone-300">Temporary password for <b class="text-white">${esc(c.name)}</b>:</p><div class="card mt-3 p-4 font-mono text-lg text-white">${esc(r.tempPassword)}</div><a class="btn-wa mt-4" target="_blank" rel="noopener" href="${waLink(c.phone, `Hi ${c.name}, your new temporary password for the Ashtavakra dashboard is: ${r.tempPassword}\nLogin: ${location.origin}/login — please change it in Settings.`)}">${icon('whatsapp')} Send on WhatsApp</a>`); }
          if (act === 'suspend') { await api('client.update', { id: c.id, status: c.status === 'suspended' ? 'active' : 'suspended' }); toast('Updated'); openClient(c.id); render(); }
          if (act === 'delete') { if (prompt(`Type DELETE to permanently delete ${c.name}'s account (invoices are kept)`) !== 'DELETE') return; await api('client.delete', { id: c.id }); closeDrawer(); toast('Client deleted'); render(); }
        } catch (ex) { fail(ex); }
      };
    }

    /* ---------------- meetings ---------------- */
    SECTIONS.meetings = async (v) => {
      const list = await load('meetings', 'meetings.list');
      const upcoming = list.filter((m) => ['pending', 'confirmed'].includes(m.status) && m.date >= today()).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
      const rest = list.filter((m) => !upcoming.includes(m));
      v.innerHTML = head('Meetings', 'Confirm bookings and send Google Meet links.', `<a class="btn-ghost btn-sm" href="#settings">${icon('settings')} Availability</a><a class="btn-ghost btn-sm" href="/book" target="_blank">${icon('external')} Booking page</a>`) +
        `<h2 class="mb-3 font-display font-bold text-white">Upcoming</h2><div id="m-up" class="space-y-3"></div><h2 class="mb-3 mt-8 font-display font-bold text-white">Past &amp; cancelled</h2><div id="m-old" class="space-y-3"></div>`;
      const card = (m) => {
        const d = el('article', 'card p-5');
        const start = new Date(`${m.date}T${m.time}:00+05:30`), end = new Date(start.getTime() + (m.duration || 30) * 60000);
        const f = (x) => x.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
        const gcal = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent('Call: ' + m.name + ' — Ashtavakra Media')}&dates=${f(start)}/${f(end)}&details=${encodeURIComponent(`${m.topic || ''}\n${m.phone}\n${m.email}\n${m.notes || ''}\n${m.meetLink || ''}`)}&add=${encodeURIComponent(m.email)}`;
        const when = `${start.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })} at ${AM.time12(m.time)} IST`;
        const msg = (link) => `Hi ${m.name}, your call with Ashtavakra Media is confirmed ✅\n\n📅 ${when}\n🎥 Google Meet: ${link}\n\nSee you there!`;
        d.innerHTML = `<div class="flex flex-wrap items-start justify-between gap-3"><div><div class="flex flex-wrap items-center gap-2"><b class="text-white">${esc(m.name)}</b>${badge(m.status)}${m.userId ? '<span class="b-gray">client</span>' : ''}</div><p class="mt-1 text-sm text-saffron-200">${esc(when)} · ${m.duration || 30} min</p>
            <p class="mt-1 text-sm text-stone-400">${[m.phone, m.email, m.business, m.topic].filter(Boolean).map(esc).join(' · ')}</p>${m.visitorTz && m.visitorTz !== 'Asia/Kolkata' ? `<p class="text-xs text-stone-500">Client time zone: ${esc(m.visitorTz)}</p>` : ''}${m.notes ? `<p class="mt-2 whitespace-pre-line text-sm text-stone-300">${esc(m.notes)}</p>` : ''}</div>
          <select class="field !w-auto !py-1.5 text-xs" data-status>${opts(['pending', 'confirmed', 'done', 'cancelled', 'no-show'], m.status)}</select></div>
          <div class="mt-4 grid gap-2 sm:grid-cols-[auto_1fr_auto]"><a class="btn-ghost btn-sm" href="https://meet.google.com/new" target="_blank" rel="noopener">${icon('google')} Create Meet</a><input class="field !py-2 text-sm" data-link placeholder="Paste the meet.google.com link here" value="${esc(m.meetLink || '')}"><button class="btn-primary btn-sm" data-confirm>Save &amp; confirm</button></div>
          <div class="mt-3 flex flex-wrap gap-2 text-sm"><a class="btn-wa btn-sm" data-wa-send target="_blank" rel="noopener" href="#">${icon('whatsapp')} Send link on WhatsApp</a><a class="btn-ghost btn-sm" data-mail href="#">${icon('mail')} Send by email</a><a class="btn-ghost btn-sm" href="${gcal}" target="_blank" rel="noopener">${icon('calendar')} Add to Google Calendar</a>
            <details class="inline-block"><summary class="btn-ghost btn-sm cursor-pointer list-none">${icon('refresh')} Reschedule</summary><div class="mt-2 flex gap-2"><input type="date" class="field !py-2" data-date value="${m.date}"><input type="time" class="field !py-2" data-time value="${m.time}" step="300"><button class="btn-ghost btn-sm" data-move>Move</button></div></details>
            <button class="btn-ghost btn-sm !text-rose-300" data-del>${icon('trash')}</button></div>`;
        const linkVal = () => $('[data-link]', d).value.trim();
        $('[data-wa-send]', d).addEventListener('click', (e) => { if (!linkVal()) { e.preventDefault(); toast('Paste the Meet link first', 'err'); return; } e.currentTarget.href = waLink(m.phone, msg(linkVal())); });
        $('[data-mail]', d).addEventListener('click', (e) => { if (!linkVal()) { e.preventDefault(); toast('Paste the Meet link first', 'err'); return; } e.currentTarget.href = `mailto:${m.email}?subject=${encodeURIComponent('Your call with Ashtavakra Media is confirmed')}&body=${encodeURIComponent(msg(linkVal()))}`; });
        const upd = async (p) => { try { Object.assign(m, (await api('meeting.update', { id: m.id, ...p })).meeting); toast('Saved'); refreshBadges(); render(); } catch (ex) { fail(ex); } };
        $('[data-confirm]', d).addEventListener('click', () => { if (!/^https:\/\//.test(linkVal())) return toast('Paste a valid https:// Meet link', 'err'); upd({ meetLink: linkVal(), status: 'confirmed' }); });
        $('[data-status]', d).addEventListener('change', (e) => upd({ status: e.target.value }));
        $('[data-move]', d).addEventListener('click', () => upd({ date: $('[data-date]', d).value, time: $('[data-time]', d).value }));
        $('[data-del]', d).addEventListener('click', async () => { if (!confirm('Delete this meeting?')) return; await api('meeting.delete', { id: m.id }).catch(fail); render(); });
        return d;
      };
      upcoming.forEach((m) => $('#m-up').appendChild(card(m))); rest.forEach((m) => $('#m-old').appendChild(card(m)));
      if (!upcoming.length) $('#m-up').innerHTML = '<div class="card p-8 text-center text-stone-400">No upcoming meetings.</div>';
      if (!rest.length) $('#m-old').innerHTML = '<p class="text-sm text-stone-500">Nothing yet.</p>';
    };

    /* ---------------- requests ---------------- */
    SECTIONS.requests = async (v) => {
      const list = await load('requests', 'requests.list');
      v.innerHTML = head('Service requests', 'Work requested by clients from their dashboard.') + '<div id="rq" class="space-y-3"></div>';
      list.forEach((r) => {
        const d = el('article', 'card p-5');
        d.innerHTML = `<div class="flex flex-wrap items-start justify-between gap-3"><div><div class="flex items-center gap-2"><b class="text-white">${esc(r.service)}</b>${badge(r.status)}</div><p class="mt-1 text-sm text-stone-400">${esc(r.clientName)} · ${fmtDT(r.createdAt)}${r.budget ? ' · ' + esc(r.budget) : ''}${r.timeline ? ' · ' + esc(r.timeline) : ''}</p></div>
          <div class="flex gap-2"><select class="field !w-auto !py-1.5 text-xs" data-status>${opts(['new', 'reviewing', 'quoted', 'accepted', 'in-progress', 'completed', 'declined'], r.status)}</select><button class="btn-ghost btn-sm" data-project>${icon('briefcase')} Make project</button><button class="btn-ghost btn-sm !text-rose-300" data-del>${icon('trash')}</button></div></div>
          <p class="mt-3 whitespace-pre-line rounded-xl bg-white/[0.03] p-3 text-sm text-stone-300">${esc(r.details)}</p>
          <div class="mt-3 flex gap-2"><input class="field !py-2 text-sm" data-note placeholder="Reply to the client (visible in their dashboard)" value="${esc(r.adminNote || '')}"><button class="btn-primary btn-sm" data-reply>Send reply</button></div>`;
        const upd = async (p) => { try { Object.assign(r, (await api('request.update', { id: r.id, ...p })).request); toast('Saved'); refreshBadges(); } catch (ex) { fail(ex); } };
        $('[data-status]', d).addEventListener('change', (e) => upd({ status: e.target.value }));
        $('[data-reply]', d).addEventListener('click', () => upd({ adminNote: $('[data-note]', d).value, status: r.status === 'new' ? 'reviewing' : r.status }));
        $('[data-project]', d).addEventListener('click', () => editProject({ userId: r.userId, title: r.service, service: r.service, description: r.details, status: 'planning', progress: 0 }, r.userId));
        $('[data-del]', d).addEventListener('click', async () => { if (!confirm('Delete request?')) return; await api('request.delete', { id: r.id }).catch(fail); d.remove(); });
        $('#rq').appendChild(d);
      });
      if (!list.length) $('#rq').innerHTML = '<div class="card p-10 text-center text-stone-400">No requests yet.</div>';
    };

    /* ---------------- billing ---------------- */
    const mailNote = (m) => (!m ? '' : m.status === 'sent' ? ' · emailed to client ✓' : m.skipped ? ` · email not sent (${m.skipped})` : m.status ? ` · email ${m.status}` : '');
    SECTIONS.billing = async (v) => {
      const [list] = await Promise.all([load('invoices', 'invoices.list'), C.clients ? null : load('clients', 'clients.list'), C.settings ? null : load('settings', 'settings.get')]);
      const sum = (st) => list.filter((i) => st.includes(i.status)).reduce((s, i) => s + i.total, 0);
      v.innerHTML = head('Billing', 'Payment requests, invoices and verification.', `<button class="btn-ghost btn-sm" id="inv-csv">${icon('download')} CSV</button><button class="btn-primary btn-sm" id="inv-new">${icon('plus')} New invoice</button>`) + `
        <div class="grid gap-3 sm:grid-cols-4">${stat('Outstanding', inr(sum(['due'])), 'text-gold-300')}${stat('To verify', inr(sum(['verifying'])), 'text-sky-300')}${stat('Received', inr(sum(['paid'])), 'text-emerald-300')}${stat('Drafts', list.filter((i) => i.status === 'draft').length)}</div>
        <div class="card mt-4 flex flex-col gap-3 p-3 md:flex-row"><input id="inv-q" class="field" placeholder="Search invoice no. or client"><select id="inv-st" class="field md:!w-48"><option value="">All statuses</option>${opts(['draft', 'due', 'verifying', 'paid', 'cancelled'])}</select></div>
        <div class="card mt-4 overflow-x-auto p-2"><table class="w-full min-w-[760px] text-left text-sm"><thead class="text-xs text-stone-500"><tr><th class="px-3 py-3 font-medium">Invoice</th><th class="font-medium">Client</th><th class="font-medium">Issued</th><th class="font-medium">Amount</th><th class="font-medium">Status</th><th class="px-3 text-right font-medium">Actions</th></tr></thead><tbody id="inv-body" class="divide-y divide-white/[0.05]"></tbody></table></div>`;
      const draw = () => {
        const q = $('#inv-q').value.toLowerCase(), st = $('#inv-st').value;
        $('#inv-body').innerHTML = list.filter((i) => (!st || i.status === st) && (!q || (i.number + ' ' + i.clientName).toLowerCase().includes(q))).map((i) => `<tr data-id="${i.id}"><td class="px-3 py-3"><b class="text-white">${esc(i.number)}</b><span class="block text-xs text-stone-500">${esc(i.title || '')}</span></td><td class="text-stone-300">${esc(i.clientName)}</td><td class="text-stone-400">${AM.date(i.issueDate)}</td><td class="font-semibold text-white">${inr(i.total)}</td>
          <td>${badge(i.status)}${i.status === 'verifying' && i.claim ? `<span class="block text-xs text-sky-300">${esc(i.claim.method)} ref: ${esc(i.claim.ref)}</span>` : ''}</td>
          <td class="px-3"><div class="flex justify-end gap-1.5">${i.status === 'verifying' ? '<button class="btn-primary btn-sm" data-paid title="Payment found in your bank / UPI — mark paid and email the tax invoice">Approve &amp; email invoice</button><button class="btn-ghost btn-sm" data-reject>Reject</button>' : ''}${['due', 'paid', 'verifying'].includes(i.status) ? `<button class="btn-ghost btn-sm" data-email title="Email ${i.status === 'paid' ? 'the tax invoice' : 'the payment request'} again">${icon('mail')}</button>` : ''}${i.status === 'due' ? '<button class="btn-ghost btn-sm" data-paid>Mark paid</button><button class="btn-wa btn-sm" data-remind>' + icon('whatsapp') + '</button>' : ''}<a class="btn-ghost btn-sm" href="/invoice?id=${encodeURIComponent(i.id)}" target="_blank">${icon('printer')}</a><button class="btn-ghost btn-sm" data-edit>${icon('edit')}</button></div></td></tr>`).join('') || '<tr><td colspan="6" class="py-10 text-center text-stone-400">No invoices.</td></tr>';
      };
      draw(); $('#inv-q').addEventListener('input', draw); $('#inv-st').addEventListener('change', draw);
      $('#inv-new').addEventListener('click', () => editInvoice(null));
      $('#inv-csv').addEventListener('click', () => csv([['Number', 'Client', 'Email', 'Issued', 'Due', 'Subtotal', 'Discount', 'Tax', 'Total', 'Status', 'Paid on', 'Paid via', 'Reference'], ...list.map((i) => [i.number, i.clientName, i.clientEmail, i.issueDate, i.dueDate, i.subtotal, i.discount, i.tax, i.total, i.status, i.paidAt ? new Date(i.paidAt).toISOString().slice(0, 10) : '', i.paidVia, i.paidRef])], `invoices-${today()}.csv`));
      $('#inv-body').addEventListener('click', async (e) => {
        const row = e.target.closest('[data-id]'); if (!row) return; const inv = list.find((i) => i.id === row.dataset.id);
        try {
          if (e.target.closest('[data-edit]')) editInvoice(inv);
          if (e.target.closest('[data-paid]')) { const via = prompt('Paid via? (UPI / Bank transfer / Cash / Card / Razorpay / Cheque / Other)', (inv.claim && inv.claim.method) || 'UPI'); if (via === null) return; const ref = prompt('Reference / UTR (optional)', (inv.claim && inv.claim.ref) || '') ?? ''; const pr = await api('invoice.status', { id: inv.id, status: 'paid', paidVia: via, paidRef: ref }); Object.assign(inv, pr.invoice); toast('Marked paid · added to Hisab book' + mailNote(pr.mail).replace('emailed to client', 'tax invoice emailed')); draw(); refreshBadges(); }
          if (e.target.closest('[data-reject]')) { if (!confirm('Reject this payment claim? The invoice goes back to "due" and the client is emailed.')) return; const r = await api('invoice.status', { id: inv.id, status: 'due' }); Object.assign(inv, r.invoice); toast('Claim rejected' + mailNote(r.mail)); draw(); refreshBadges(); }
          if (e.target.closest('[data-email]')) { const r = await api('invoice.email', { id: inv.id }); toast((inv.status === 'paid' ? 'Tax invoice' : 'Payment request') + mailNote(r.mail)); }
          if (e.target.closest('[data-remind]')) { const P = (C.settings || {}).payment || {}; window.open(waLink(inv.clientPhone, `Hi ${inv.clientName}, a payment request from Ashtavakra Media:\n\nInvoice ${inv.number}: ${inr(inv.total)}${inv.dueDate ? `\nDue: ${AM.date(inv.dueDate)}` : ''}${P.upi ? `\nUPI: ${P.upi}` : ''}\n\nPay & download the bill here: ${location.origin}/dashboard#billing`), '_blank', 'noopener'); }
        } catch (ex) { fail(ex); }
      });
    };
    async function editInvoice(inv, presetUser, prefill) {
      if (!C.clients) await load('clients', 'clients.list');
      if (!C.settings) await load('settings', 'settings.get');
      const S = C.settings;
      if (prefill) { const pre = inv; inv = null; var preX = pre; }
      const x = preX ? JSON.parse(JSON.stringify(preX)) : inv ? JSON.parse(JSON.stringify(inv)) : { userId: presetUser || '', title: '', items: [{ desc: '', qty: 1, rate: 0 }], discount: 0, taxRate: S.invoice.taxRate, issueDate: today(), dueDate: '', notes: '', terms: S.invoice.terms, status: 'due' };
      const b = drawer(inv ? `Edit ${inv.number}` : 'New invoice / payment request', `
        <form id="inv-form" class="space-y-4">
          <div class="grid gap-4 sm:grid-cols-2">${field('Client *', `<select name="userId" class="field" required><option value="">Choose client</option>${C.clients.map((c) => `<option value="${c.id}" ${c.id === x.userId ? 'selected' : ''}>${esc(c.name)} — ${esc(c.email)}</option>`).join('')}</select>`)}${field('Title', inp('title', x.title, 'placeholder="e.g. Website – first milestone"'))}
            ${field('Issue date', inp('issueDate', x.issueDate, 'type="date"'))}${field('Due date', inp('dueDate', x.dueDate, 'type="date"'))}${field("Client's GSTIN (if registered)", inp('clientGstin', x.clientGstin || '', 'maxlength="15" placeholder="optional"'))}</div>
          <p class="text-xs text-stone-500">Status “Due” emails the client a payment request with every service, charge and GST. When you mark it Paid, a numbered GST tax invoice is emailed automatically.</p>
          <div><label class="label">Items</label><div id="items" class="space-y-2"></div><button type="button" class="btn-ghost btn-sm mt-2" id="add-item">${icon('plus')} Add item</button></div>
          <div class="grid gap-4 sm:grid-cols-3">${field('Discount (₹)', inp('discount', x.discount, 'type="number" min="0" step="0.01"'))}${field(`${esc(S.invoice.taxLabel)} %`, inp('taxRate', x.taxRate, 'type="number" min="0" max="50" step="0.01"'))}${field('Status', `<select name="status" class="field">${opts([['draft', 'Draft (hidden from client)'], ['due', 'Due — send payment request'], ['verifying', 'Verifying'], ['paid', 'Paid'], ['cancelled', 'Cancelled']], x.status)}</select>`)}</div>
          <div class="card flex items-center justify-between p-4"><span class="text-stone-400">Total</span><span class="font-display text-2xl font-bold text-white" id="inv-total">₹0</span></div>
          ${field('Notes for client', `<textarea name="notes" class="field" rows="2">${esc(x.notes || '')}</textarea>`)}${field('Terms', `<textarea name="terms" class="field" rows="2">${esc(x.terms || '')}</textarea>`)}${field('Internal note (never shown to client)', `<textarea name="internalNote" class="field" rows="2">${esc(x.internalNote || '')}</textarea>`)}
          <div class="flex flex-wrap gap-2"><button class="btn-primary">${inv ? 'Save invoice' : 'Create invoice'}</button>${inv ? `<button type="button" class="btn-ghost !text-rose-300" id="inv-del">${icon('trash')} Delete</button>` : ''}</div>
          ${S.payment.upi || S.payment.accountNo ? '' : '<p class="text-xs text-amber-300">Tip: add your UPI ID / bank details in Settings so clients can pay directly.</p>'}
        </form>`);
      const items = $('#items', b);
      const addRow = (it) => {
        const r = el('div', 'grid grid-cols-[1fr_84px_60px_100px_auto] gap-2');
        r.innerHTML = `<input class="field !py-2" data-k="desc" placeholder="Service / description" value="${esc(it.desc)}"><input class="field !py-2" data-k="sac" placeholder="SAC" title="SAC code (e.g. 998361 advertising, 998314 IT/web design)" value="${esc(it.sac || S.invoice.sac || '')}" maxlength="8"><input class="field !py-2" data-k="qty" type="number" min="0" step="0.01" value="${it.qty}" title="Qty"><input class="field !py-2" data-k="rate" type="number" min="0" step="0.01" value="${it.rate}" placeholder="Rate ₹"><button type="button" class="btn-ghost btn-sm !px-3" aria-label="Remove">${icon('x')}</button>`;
        $('button', r).addEventListener('click', () => { r.remove(); total(); });
        items.appendChild(r);
      };
      const read = () => $$('#items > div', b).map((r) => ({ desc: $('[data-k=desc]', r).value, sac: $('[data-k=sac]', r).value, qty: +$('[data-k=qty]', r).value || 0, rate: +$('[data-k=rate]', r).value || 0 }));
      const total = () => { const f = $('#inv-form', b); const sub = read().reduce((s, i) => s + i.qty * i.rate, 0); const disc = Math.min(sub, +f.discount.value || 0); const tax = (sub - disc) * (+f.taxRate.value || 0) / 100; $('#inv-total', b).textContent = inr(Math.round((sub - disc + tax) * 100) / 100); };
      (x.items.length ? x.items : [{ desc: '', qty: 1, rate: 0 }]).forEach(addRow);
      $('#add-item', b).addEventListener('click', () => addRow({ desc: '', qty: 1, rate: 0 }));
      $('#inv-form', b).addEventListener('input', total); total();
      $('#inv-form', b).addEventListener('submit', async (e) => {
        e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
        try { const r = await api('invoice.save', { invoice: { ...x, ...f, discount: +f.discount || 0, taxRate: +f.taxRate || 0, items: read() } }); toast(`Saved ${r.invoice.number}` + mailNote(r.mail)); closeDrawer(); if (route() === 'billing') render(); else refreshBadges(); }
        catch (ex) { fail(ex); }
      });
      const del = $('#inv-del', b); if (del) del.addEventListener('click', async () => { if (!confirm('Delete this invoice permanently?')) return; await api('invoice.delete', { id: inv.id }).catch(fail); closeDrawer(); render(); });
    }

    /* ---------------- quotations ---------------- */
    const QSTAT = { draft: 'b-gray', sent: 'b-blue', viewed: 'b-amber', accepted: 'b-green', declined: 'b-red', expired: 'b-gray' };
    SECTIONS.quotes = async (v) => {
      const [list] = await Promise.all([load('quotes', 'quotes.list'), C.clients ? null : load('clients', 'clients.list'), C.settings ? null : load('settings', 'settings.get')]);
      const sum = (st) => list.filter((q) => st.includes(q.status)).reduce((s, q) => s + q.feeTotal, 0);
      v.innerHTML = head('Quotations', 'Send a professional quotation — your fees, GST, ad budget, scope and timeline — to the client’s email and dashboard in one click.', `<button class="btn-primary btn-sm" id="q-new">${icon('plus')} New quotation</button>`) + `
        <div class="grid gap-3 sm:grid-cols-4">${stat('Sent / viewed', inr(sum(['sent', 'viewed'])), 'text-sky-300')}${stat('Accepted', inr(sum(['accepted'])), 'text-emerald-300')}${stat('Declined', list.filter((q) => q.status === 'declined').length)}${stat('Drafts', list.filter((q) => q.status === 'draft').length)}</div>
        <div class="card mt-4 overflow-x-auto p-2"><table class="w-full min-w-[820px] text-left text-sm"><thead class="text-xs text-stone-500"><tr><th class="px-3 py-3 font-medium">Quotation</th><th class="font-medium">For</th><th class="font-medium">Our fee</th><th class="font-medium">Ad budget</th><th class="font-medium">Valid until</th><th class="font-medium">Status</th><th class="px-3 text-right font-medium">Actions</th></tr></thead>
        <tbody id="q-body">${list.map((q) => `<tr data-id="${q.id}"><td class="px-3 py-3"><b class="text-white">${esc(q.number)}</b><span class="block text-xs text-stone-500">${esc(q.title)}</span></td><td class="text-stone-300">${esc(q.clientName)}<span class="block text-xs text-stone-500">${q.userId ? 'Client' : 'Prospect'} · ${esc(q.clientEmail || '')}</span></td><td class="text-white">${inr(q.feeTotal)}</td><td class="text-stone-300">${q.adTotal ? inr(q.adTotal) : '—'}</td><td class="text-stone-400">${AM.date(q.validUntil)}</td><td><span class="${QSTAT[q.status] || 'b-gray'}">${esc(q.status)}</span>${q.invoiceId ? '<span class="block text-[11px] text-emerald-300">payment request created</span>' : ''}</td>
          <td class="px-3"><div class="flex justify-end gap-1.5">${q.status === 'accepted' && !q.invoiceId ? `<button class="btn-primary btn-sm" data-inv>${icon('file')} Create payment request</button>` : ''}<a class="btn-ghost btn-sm" href="/quote?id=${encodeURIComponent(q.id)}" target="_blank" rel="noopener" title="View / PDF">${icon('eye')}</a><button class="btn-ghost btn-sm" data-send title="Email again">${icon('mail')}</button><button class="btn-ghost btn-sm" data-edit>${icon('edit')}</button></div></td></tr>`).join('') || '<tr><td colspan="7" class="py-10 text-center text-stone-400">No quotations yet. Click “New quotation”.</td></tr>'}</tbody></table></div>`;
      $('#q-new').onclick = () => editQuote(null);
      $('#q-body').addEventListener('click', async (e) => {
        const row = e.target.closest('[data-id]'); if (!row) return; const q = list.find((x) => x.id === row.dataset.id);
        try {
          if (e.target.closest('[data-edit]')) editQuote(q);
          if (e.target.closest('[data-send]')) { const r = await api('quote.save', { quote: q, send: true }); toast('Quotation ' + q.number + mailNote(r.mail)); render(); }
          if (e.target.closest('[data-inv]')) {
            if (!q.userId) return toast('This is a prospect — create a client account for them first (Clients → Add client), then edit the quotation and choose the client.', 'err');
            const items = q.fees.map((f) => ({ desc: f.desc, sac: f.sac, qty: f.qty, rate: f.rate }));
            if (q.adsMode === 'via-us') q.ads.forEach((a) => items.push({ desc: `${a.platform} ad budget${a.goal ? ' — ' + a.goal : ''} (${a.months} month${a.months > 1 ? 's' : ''})`, sac: '998366', qty: a.months, rate: a.monthly }));
            editInvoice({ userId: q.userId, title: q.title, items, discount: q.discount, taxRate: q.taxRate, issueDate: today(), dueDate: '', notes: `As per quotation ${q.number}.${q.paymentTerms ? '\n' + q.paymentTerms : ''}`, terms: C.settings.invoice.terms, status: 'due', fromQuote: q.id, clientGstin: '' }, null, true);
          }
        } catch (ex) { fail(ex); }
      });
    };
    async function editQuote(q, preset) {
      if (!C.clients) await load('clients', 'clients.list');
      if (!C.settings) await load('settings', 'settings.get');
      const S = C.settings;
      const plus15 = new Date(Date.now() + 15 * 864e5).toISOString().slice(0, 10);
      const x = q ? JSON.parse(JSON.stringify(q)) : { userId: '', clientName: '', clientEmail: '', clientPhone: '', clientBusiness: '', title: '', intro: '', fees: [{ desc: '', sac: S.invoice.sac, qty: 1, rate: 0, unit: 'month' }], ads: [], adsMode: 'direct', discount: 0, taxRate: S.invoice.taxRate, scope: [], timeline: '', paymentTerms: '50% advance to start, balance on delivery. Monthly services are billed in advance.', notes: '', terms: 'Prices exclude third-party costs unless listed. Ad budget results depend on market conditions; we optimise every week for the best cost per lead.', validUntil: plus15, internalNote: '', ...(preset || {}) };
      const b = drawer(q ? `Edit ${q.number}` : 'New quotation', `
        <form id="q-form" class="space-y-5">
          <div class="card space-y-3 p-4"><p class="text-sm font-semibold text-white">Who is it for?</p>
            ${field('Existing client', `<select name="userId" class="field"><option value="">— Not a client yet (enter details below) —</option>${C.clients.map((c) => `<option value="${c.id}" ${c.id === x.userId ? 'selected' : ''}>${esc(c.name)} — ${esc(c.email)}</option>`).join('')}</select>`)}
            <div id="q-prospect" class="grid gap-3 sm:grid-cols-2">${field('Name', inp('clientName', x.userId ? '' : x.clientName))}${field('Email', inp('clientEmail', x.userId ? '' : x.clientEmail, 'type="email"'))}${field('Phone', inp('clientPhone', x.userId ? '' : x.clientPhone))}${field('Business', inp('clientBusiness', x.userId ? '' : x.clientBusiness))}</div>
            <p class="text-xs text-stone-500">Clients see the quotation in their dashboard and email. Prospects get it by email with a private link — no login needed.</p></div>
          <div class="grid gap-4 sm:grid-cols-[1fr_170px]">${field('Title', inp('title', x.title, 'placeholder="e.g. Social media & Meta ads – 3 months" required'))}${field('Valid until', inp('validUntil', x.validUntil, 'type="date"'))}</div>
          ${field('Introduction (optional)', `<textarea name="intro" class="field" rows="2" placeholder="A short note: what you understood about their goals and what you recommend">${esc(x.intro || '')}</textarea>`)}
          <div><label class="label">1 · Our fees (GST is added)</label><div class="mb-1 hidden grid-cols-[1fr_78px_56px_74px_96px_auto] gap-2 px-1 text-[11px] text-stone-500 sm:grid"><span>Service</span><span>SAC</span><span>Qty</span><span>Unit</span><span>Rate ₹</span><span></span></div><div id="q-fees" class="space-y-2"></div><button type="button" class="btn-ghost btn-sm mt-2" id="q-add-fee">${icon('plus')} Add service</button></div>
          <div class="grid gap-4 sm:grid-cols-2">${field('Discount on fees (₹)', inp('discount', x.discount, 'type="number" min="0" step="0.01"'))}${field('GST %', inp('taxRate', x.taxRate, 'type="number" min="0" max="50" step="0.01"'))}</div>
          <div><label class="label">2 · Advertising budget (optional)</label><div id="q-ads" class="space-y-2"></div><button type="button" class="btn-ghost btn-sm mt-2" id="q-add-ad">${icon('plus')} Add platform</button>
            <div class="mt-3 grid gap-2 sm:grid-cols-2"><label class="flex items-start gap-2 text-sm text-stone-300"><input type="radio" name="adsMode" value="direct" class="mt-1 accent-orange-500" ${x.adsMode !== 'via-us' ? 'checked' : ''}> Client pays the platforms directly (not part of our fee)</label><label class="flex items-start gap-2 text-sm text-stone-300"><input type="radio" name="adsMode" value="via-us" class="mt-1 accent-orange-500" ${x.adsMode === 'via-us' ? 'checked' : ''}> We collect the ad budget and run it</label></div></div>
          <div class="card grid gap-2 p-4 text-sm sm:grid-cols-3"><div><span class="text-stone-400">Our fee incl. GST</span><b class="block font-display text-xl text-white" id="q-fee">₹0</b></div><div><span class="text-stone-400">Ad budget</span><b class="block font-display text-xl text-white" id="q-ad">₹0</b></div><div><span class="text-stone-400">Total investment</span><b class="block font-display text-xl text-gold-300" id="q-all">₹0</b></div></div>
          ${field('3 · What you get (one point per line)', `<textarea name="scope" class="field" rows="5" placeholder="12 posts + 8 reels per month&#10;Meta ads setup, pixel & tracking&#10;Weekly optimisation&#10;Monthly report call">${esc((x.scope || []).join('\n'))}</textarea>`)}
          <div class="grid gap-4 sm:grid-cols-2">${field('Timeline', `<textarea name="timeline" class="field" rows="2" placeholder="Kick-off in 3 days, first campaign live in week 1">${esc(x.timeline || '')}</textarea>`)}${field('Payment terms', `<textarea name="paymentTerms" class="field" rows="2">${esc(x.paymentTerms || '')}</textarea>`)}</div>
          ${field('Notes', `<textarea name="notes" class="field" rows="2">${esc(x.notes || '')}</textarea>`)}${field('Terms', `<textarea name="terms" class="field" rows="2">${esc(x.terms || '')}</textarea>`)}${field('Internal note (never shown)', `<textarea name="internalNote" class="field" rows="2">${esc(x.internalNote || '')}</textarea>`)}
          <div class="sticky bottom-0 -mx-1 flex flex-wrap gap-2 bg-ink-900/95 px-1 py-3"><button class="btn-primary" data-sendnow>${icon('send')} Save &amp; email to client</button><button class="btn-ghost" data-draft>Save draft</button>${q ? `<button type="button" class="btn-ghost !text-rose-300" id="q-del">${icon('trash')}</button>` : ''}</div>
        </form>`);
      const fees = $('#q-fees', b), ads = $('#q-ads', b), form = $('#q-form', b);
      const feeRow = (f) => { const r = el('div', 'grid grid-cols-[1fr_78px_56px_74px_96px_auto] gap-2'); r.innerHTML = `<input class="field !py-2" data-k="desc" placeholder="e.g. Social media management" value="${esc(f.desc)}"><input class="field !py-2" data-k="sac" value="${esc(f.sac || '')}" maxlength="8" placeholder="SAC"><input class="field !py-2" data-k="qty" type="number" min="0" step="0.5" value="${f.qty}"><input class="field !py-2" data-k="unit" value="${esc(f.unit || '')}" placeholder="month"><input class="field !py-2" data-k="rate" type="number" min="0" step="0.01" value="${f.rate}"><button type="button" class="btn-ghost btn-sm !px-3">${icon('x')}</button>`; $('button', r).onclick = () => { r.remove(); calc(); }; fees.appendChild(r); };
      const adRow = (a) => { const r = el('div', 'grid grid-cols-[minmax(150px,170px)_1fr_100px_64px_auto] gap-2'); r.innerHTML = `<select class="field !py-2" data-k="platform">${opts(['Meta (FB + Insta)', 'Google Search', 'YouTube', 'Google Maps / PMax', 'LinkedIn', 'Other'], a.platform || 'Meta (FB + Insta)')}</select><input class="field !py-2" data-k="goal" placeholder="Goal, e.g. leads in Jaipur" value="${esc(a.goal || '')}"><input class="field !py-2" data-k="monthly" type="number" min="0" step="100" placeholder="₹ / month" value="${a.monthly || ''}"><input class="field !py-2" data-k="months" type="number" min="1" max="60" value="${a.months || 1}" title="Months"><button type="button" class="btn-ghost btn-sm !px-3">${icon('x')}</button>`; $('button', r).onclick = () => { r.remove(); calc(); }; ads.appendChild(r); };
      const readFees = () => $$('#q-fees > div', b).map((r) => ({ desc: $('[data-k=desc]', r).value, sac: $('[data-k=sac]', r).value, qty: +$('[data-k=qty]', r).value || 0, unit: $('[data-k=unit]', r).value, rate: +$('[data-k=rate]', r).value || 0 }));
      const readAds = () => $$('#q-ads > div', b).map((r) => ({ platform: $('[data-k=platform]', r).value, goal: $('[data-k=goal]', r).value, monthly: +$('[data-k=monthly]', r).value || 0, months: +$('[data-k=months]', r).value || 1 }));
      const calc = () => { const sub = readFees().reduce((s, f) => s + f.qty * f.rate, 0); const disc = Math.min(sub, +form.discount.value || 0); const fee = (sub - disc) * (1 + (+form.taxRate.value || 0) / 100); const ad = readAds().reduce((s, a) => s + a.monthly * a.months, 0); $('#q-fee', b).textContent = inr(Math.round(fee * 100) / 100); $('#q-ad', b).textContent = inr(ad); $('#q-all', b).textContent = inr(Math.round((fee + ad) * 100) / 100); };
      (x.fees.length ? x.fees : [{ desc: '', sac: S.invoice.sac, qty: 1, rate: 0, unit: 'month' }]).forEach(feeRow); (x.ads || []).forEach(adRow);
      $('#q-add-fee', b).onclick = () => { feeRow({ desc: '', sac: S.invoice.sac, qty: 1, rate: 0, unit: 'month' }); };
      $('#q-add-ad', b).onclick = () => { adRow({ months: 3 }); };
      const toggleProspect = () => { $('#q-prospect', b).hidden = !!form.userId.value; };
      form.userId.addEventListener('change', toggleProspect); toggleProspect();
      form.addEventListener('input', calc); calc();
      let sendNow = true; $('[data-sendnow]', b).onclick = () => (sendNow = true); $('[data-draft]', b).onclick = () => (sendNow = false);
      form.addEventListener('submit', async (e) => {
        e.preventDefault(); const f = Object.fromEntries(new FormData(form));
        const quote = { ...x, ...f, scope: String(f.scope || '').split('\n'), fees: readFees(), ads: readAds(), discount: +f.discount || 0, taxRate: +f.taxRate || 0 };
        try { const r = await api('quote.save', { quote, send: sendNow }); toast(`${sendNow ? 'Sent' : 'Saved'} ${r.quote.number}` + mailNote(r.mail)); closeDrawer(); if (route() === 'quotes') render(); }
        catch (ex) { fail(ex); }
      });
      const del = $('#q-del', b); if (del) del.onclick = async () => { if (!confirm('Delete this quotation?')) return; await api('quote.delete', { id: q.id }).catch(fail); closeDrawer(); render(); };
    }

    /* ---------------- projects & ads ---------------- */
    SECTIONS.projects = async (v) => {
      const [list] = await Promise.all([load('projects', 'projects.list'), C.clients ? null : load('clients', 'clients.list')]);
      v.innerHTML = head('Projects & ads', 'What clients see in their dashboard — progress, deliverables, updates and ad results.', `<button class="btn-primary btn-sm" id="pj-new">${icon('plus')} New project</button>`) + '<div id="pj" class="grid gap-4 xl:grid-cols-2"></div>';
      list.forEach((p) => {
        const spend = (p.campaigns || []).reduce((s, c) => s + c.spend, 0), leads = (p.campaigns || []).reduce((s, c) => s + c.leads, 0);
        const d = el('button', 'card card-hover p-5 text-left');
        d.innerHTML = `<div class="flex items-start justify-between gap-3"><div><p class="text-xs text-stone-500">${esc(p.clientName)} · ${esc(p.service || '')}</p><p class="mt-1 font-display text-lg font-bold text-white">${esc(p.title)}</p></div>${badge(p.status)}</div>
          <div class="mt-4 h-2 overflow-hidden rounded-full bg-white/10"><div class="h-full rounded-full" style="width:${p.progress}%;background:var(--grad)"></div></div>
          <div class="mt-3 flex flex-wrap gap-3 text-xs text-stone-400"><span>${p.progress}% done</span>${(p.campaigns || []).length ? `<span>${p.campaigns.length} campaigns · ${inr(spend)} spent · ${leads} leads</span>` : ''}<span>${p.showAds ? '👁 ads visible to client' : (p.campaigns || []).length ? '🔒 ads hidden from client' : ''}</span>${p.visible === false ? '<span class="text-rose-300">hidden project</span>' : ''}</div>`;
        d.addEventListener('click', () => editProject(p));
        const wrap = el('div', 'flex flex-col gap-2'); const rep = el('button', 'btn-ghost btn-sm self-start'); rep.innerHTML = `${icon('mail')} Email progress report`;
        rep.onclick = async () => { try { const r = await api('project.report', { id: p.id }); toast('Progress report' + mailNote(r.mail)); } catch (ex) { fail(ex); } };
        wrap.append(d, rep); $('#pj').appendChild(wrap);
      });
      if (!list.length) $('#pj').innerHTML = '<div class="card p-10 text-center text-stone-400 xl:col-span-2">No projects yet. Create one for a client — they will see it in their dashboard.</div>';
      $('#pj-new').addEventListener('click', () => editProject(null));
    };
    async function editProject(p, presetUser) {
      if (!C.clients) await load('clients', 'clients.list');
      const x = p ? JSON.parse(JSON.stringify(p)) : {};
      x.userId = x.userId || presetUser || ''; x.deliverables = x.deliverables || []; x.updates = x.updates || []; x.campaigns = x.campaigns || [];
      if (x.visible === undefined) x.visible = true;
      const b = drawer(p && p.id ? `Edit: ${p.title}` : 'New project', `
        <form id="pj-form" class="space-y-5">
          <div class="grid gap-4 sm:grid-cols-2">${field('Client *', `<select name="userId" class="field" required><option value="">Choose client</option>${C.clients.map((c) => `<option value="${c.id}" ${c.id === x.userId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>`)}${field('Title *', inp('title', x.title, 'required'))}
            ${field('Service', inp('service', x.service))}${field('Status', `<select name="status" class="field">${opts(['planning', 'in-progress', 'live', 'paused', 'completed'], x.status || 'planning')}</select>`)}
            ${field('Start date', inp('startDate', x.startDate, 'type="date"'))}${field('Target date', inp('endDate', x.endDate, 'type="date"'))}
            ${field('Live link (website, ad, drive…)', inp('liveUrl', x.liveUrl, 'placeholder="https://"'), 'sm:col-span-2')}</div>
          <div><label class="label">Progress: <b id="pg-val" class="text-white">${x.progress || 0}%</b></label><input type="range" name="progress" min="0" max="100" value="${x.progress || 0}" class="w-full accent-orange-500"></div>
          ${field('Description (visible to client)', `<textarea name="description" class="field" rows="3">${esc(x.description || '')}</textarea>`)}
          <div><label class="label">Deliverables</label><div id="dl" class="space-y-2"></div><button type="button" class="btn-ghost btn-sm mt-2" id="dl-add">${icon('plus')} Add deliverable</button></div>
          <div><label class="label">Post an update for the client</label><textarea id="upd-new" class="field" rows="2" placeholder="e.g. Homepage design is ready for review"></textarea>
            <div class="mt-2 space-y-2" id="upd-list">${x.updates.slice().sort((a, b2) => b2.at - a.at).map((u, i) => `<div class="flex items-start justify-between gap-2 rounded-xl bg-white/[0.04] p-3 text-sm"><span><span class="text-xs text-stone-500">${fmtDT(u.at)}</span><br><span class="whitespace-pre-line text-stone-300">${esc(u.text)}</span></span><button type="button" data-rmupd="${u.at}" class="text-stone-500 hover:text-rose-300">${icon('x')}</button></div>`).join('')}</div></div>
          <div class="card p-4"><div class="flex flex-wrap items-center justify-between gap-2"><p class="font-semibold text-white">${icon('target', 'ic text-saffron-400')} Ad campaigns</p>
            <label class="flex items-center gap-2 text-sm text-stone-300"><input type="checkbox" name="showAds" class="h-4 w-4 accent-orange-500" ${x.showAds ? 'checked' : ''}> Approve &amp; show ad data to client</label></div>
            <p class="mt-1 text-xs text-stone-500">Update spend, clicks and leads from Meta Ads Manager / Google Ads. Clients see this live once approved.</p>
            <div id="cp" class="mt-3 space-y-3"></div><button type="button" class="btn-ghost btn-sm mt-3" id="cp-add">${icon('plus')} Add campaign</button></div>
          ${field('Internal notes (never shown)', `<textarea name="adminNotes" class="field" rows="2">${esc(x.adminNotes || '')}</textarea>`)}
          <label class="flex items-center gap-2 text-sm text-stone-300"><input type="checkbox" name="visible" class="h-4 w-4 accent-orange-500" ${x.visible !== false ? 'checked' : ''}> Show this project in the client's dashboard</label>
          <div class="flex flex-wrap gap-2"><button class="btn-primary">Save project</button>${p && p.id ? `<button type="button" class="btn-ghost !text-rose-300" id="pj-del">${icon('trash')} Delete</button>` : ''}</div>
        </form>`);
      const f = $('#pj-form', b);
      f.progress.addEventListener('input', () => ($('#pg-val', b).textContent = f.progress.value + '%'));
      const dl = $('#dl', b);
      const addDl = (d) => { const r = el('div', 'flex items-center gap-2'); r.innerHTML = `<input type="checkbox" class="h-4 w-4 accent-orange-500" ${d.done ? 'checked' : ''}><input class="field !py-2" value="${esc(d.text)}" placeholder="Deliverable"><button type="button" class="btn-ghost btn-sm !px-3">${icon('x')}</button>`; $('button', r).onclick = () => r.remove(); dl.appendChild(r); };
      x.deliverables.forEach(addDl); $('#dl-add', b).onclick = () => addDl({ text: '', done: false });
      $('#upd-list', b).addEventListener('click', (e) => { const btn = e.target.closest('[data-rmupd]'); if (!btn) return; x.updates = x.updates.filter((u) => String(u.at) !== btn.dataset.rmupd); btn.parentElement.remove(); });
      const cp = $('#cp', b);
      const addCp = (c) => {
        const r = el('div', 'rounded-xl border border-white/[0.06] p-3'); r.dataset.id = c.id || '';
        const n = (k, l, step = '1') => `<label class="text-[11px] text-stone-500">${l}<input class="field !py-1.5 text-sm" data-k="${k}" type="number" min="0" step="${step}" value="${c[k] || 0}"></label>`;
        r.innerHTML = `<div class="grid gap-2 sm:grid-cols-[1fr_120px_120px_auto]"><input class="field !py-1.5 text-sm" data-k="name" placeholder="Campaign name" value="${esc(c.name || '')}"><select class="field !py-1.5 text-sm" data-k="platform">${opts(['Meta', 'Google', 'YouTube', 'Instagram', 'LinkedIn', 'Other'], c.platform || 'Meta')}</select><select class="field !py-1.5 text-sm" data-k="status">${opts(['active', 'learning', 'paused', 'ended'], c.status || 'active')}</select><button type="button" class="btn-ghost btn-sm !px-3">${icon('x')}</button></div>
          <div class="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-7">${n('budget', 'Budget ₹', '0.01')}${n('spend', 'Spend ₹', '0.01')}${n('impressions', 'Impressions')}${n('clicks', 'Clicks')}${n('leads', 'Leads')}${n('conversions', 'Sales')}${n('revenue', 'Revenue ₹', '0.01')}</div>`;
        $('button', r).onclick = () => r.remove(); cp.appendChild(r);
      };
      x.campaigns.forEach(addCp); $('#cp-add', b).onclick = () => addCp({});
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(f));
        const updates = x.updates.slice(); const nu = $('#upd-new', b).value.trim(); if (nu) updates.push({ text: nu, at: Date.now() });
        const project = {
          ...x, ...fd, progress: +fd.progress, showAds: !!fd.showAds, visible: !!fd.visible, updates,
          deliverables: $$('#dl > div', b).map((r) => ({ done: $('input[type=checkbox]', r).checked, text: $('input:not([type=checkbox])', r).value })),
          campaigns: $$('#cp > div', b).map((r) => { const o = { id: r.dataset.id || undefined, updatedAt: Date.now() }; $$('[data-k]', r).forEach((i) => (o[i.dataset.k] = i.type === 'number' ? +i.value : i.value)); return o; }),
        };
        try { const r = await api('project.save', { project }); toast('Project saved — client dashboard updated' + (r.mail ? mailNote(r.mail).replace('to client', 'progress update') : '')); closeDrawer(); if (route() === 'projects') render(); }
        catch (ex) { fail(ex); }
      });
      const del = $('#pj-del', b); if (del) del.onclick = async () => { if (!confirm('Delete this project?')) return; await api('project.delete', { id: p.id }).catch(fail); closeDrawer(); render(); };
    }

    /* ---------------- live support ---------------- */
    SECTIONS.support = async (v) => {
      const { threads } = await api('chats.list');
      const sel = location.hash.split('/')[1] || (threads[0] && threads[0].userId) || '';
      v.innerHTML = head('Live support', 'Chats from the website and client dashboards. New messages appear automatically.') + `
        <div class="grid gap-4 lg:grid-cols-[280px_1fr]">
          <div class="card max-h-[70vh] overflow-y-auto p-2" id="threads">${threads.map((t) => `<a href="#support/${t.userId}" class="block rounded-xl px-3 py-2.5 hover:bg-white/5 ${t.userId === sel ? 'bg-saffron-500/15' : ''}"><div class="flex items-center justify-between gap-2"><b class="truncate text-sm text-white">${esc(t.name || t.email)}${t.guest ? ' <span class="b-blue ml-1">Website</span>' : ''}</b>${t.unreadAdmin ? `<span class="rounded-full bg-saffron-500 px-1.5 text-[11px] font-bold text-ink-950">${t.unreadAdmin}</span>` : ''}</div><p class="truncate text-xs text-stone-400">${t.lastFrom === 'admin' ? 'You: ' : ''}${esc(t.lastText || '')}</p><p class="text-[10px] text-stone-500">${t.lastAt ? fmtDT(t.lastAt) : ''}</p></a>`).join('') || '<p class="p-6 text-center text-sm text-stone-400">No conversations yet. Visitors can chat from the website and clients from their dashboard.</p>'}</div>
          <div class="card flex h-[70vh] flex-col overflow-hidden" id="convo">${sel ? '' : '<p class="m-auto text-stone-400">Select a conversation</p>'}</div>
        </div>`;
      if (!sel) return;
      const t = threads.find((x) => x.userId === sel) || { name: 'Client' };
      $('#convo').innerHTML = `<div class="flex items-center justify-between border-b border-white/[0.06] p-4"><div><p class="font-semibold text-white">${esc(t.name || '')}</p><p class="text-xs text-stone-400">${esc(t.email || '')}</p></div><div class="flex gap-2">${t.guest ? `<a class="btn-ghost btn-sm" href="mailto:${esc(t.email || '')}">${icon('mail')} Email</a>` : `<button class="btn-ghost btn-sm" id="open-client">${icon('user')} Profile</button>`}<button class="btn-ghost btn-sm !text-rose-300" id="del-chat" title="Delete conversation">${icon('trash')}</button></div></div>
        <div id="log" class="flex-1 space-y-3 overflow-y-auto p-4"></div>
        <form id="send" class="flex gap-2 border-t border-white/[0.06] p-3"><textarea rows="1" class="field resize-none" placeholder="Reply…" aria-label="Reply"></textarea><button class="btn-primary !px-4">${icon('send')}</button></form>`;
      if ($('#open-client')) $('#open-client').onclick = () => openClient(sel);
      $('#del-chat').onclick = async () => { if (!confirm('Delete this whole conversation?')) return; await api('chat.delete', { userId: sel }).catch(fail); location.hash = 'support'; render(); };
      let next = 0; const log = $('#log');
      const poll = async () => {
        try {
          const r = await api('chat.get', { userId: sel, after: next });
          r.messages.forEach((m) => { const mine = m.from === 'admin'; const d = el('div', `flex ${mine ? 'justify-end' : ''}`); d.innerHTML = `<div class="max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${mine ? 'rounded-br-md bg-saffron-500 text-ink-950' : 'rounded-bl-md bg-white/[0.07] text-stone-100'}">${m.text ? `<p class="whitespace-pre-line break-words">${esc(m.text)}</p>` : ''}<p class="mt-1 text-[10px] opacity-60">${fmtDT(m.at)}</p></div>`; if (m.att) d.firstChild.insertBefore(AM.att.render(m.att, (id) => api('att.get', { attId: id })), d.firstChild.firstChild); log.appendChild(d); });
          if (r.messages.length) log.scrollTop = log.scrollHeight; next = r.next;
        } catch {}
      };
      await poll(); refreshBadges();
      chatTimer = setInterval(() => { if (!document.hidden) poll(); }, 5000);
      const ta = $('#send textarea');
      $('#send').classList.add('flex-wrap');
      AM.att.composer($('#send'), { post: (body) => api(body.action, { ...body, userId: sel }), send: async (attId) => { await api('chat.send', { userId: sel, text: '', attId }); await poll(); } });
      ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#send').requestSubmit(); } });
      $('#send').addEventListener('submit', async (e) => { e.preventDefault(); const text = ta.value.trim(); if (!text) return; ta.value = ''; try { await api('chat.send', { userId: sel, text }); await poll(); } catch (ex) { fail(ex); ta.value = text; } });
    };

    /* ---------------- hisab book (accounts) ---------------- */
    const CATS = { income: ['Client payment', 'Advance', 'Retainer', 'Ad budget received', 'Other income'], expense: ['Ad spend', 'Salaries', 'Freelancers', 'Software & tools', 'Rent', 'Internet & phone', 'Equipment', 'Travel', 'Marketing', 'Taxes & GST', 'Bank charges', 'Office', 'Other expense'] };
    SECTIONS.accounts = async (v) => {
      const [entries, invoices] = await Promise.all([load('ledger', 'ledger.list', 'entries'), load('invoices', 'invoices.list')]);
      const months = [...new Set(entries.map((e) => e.date.slice(0, 7)).concat(today().slice(0, 7)))].sort().reverse();
      v.innerHTML = head('Hisab book', 'Income, expenses, profit and GST — paid invoices are added automatically.', `<button class="btn-ghost btn-sm" id="ac-csv">${icon('download')} CSV</button><button class="btn-ghost btn-sm" data-new="expense">${icon('plus')} Expense</button><button class="btn-primary btn-sm" data-new="income">${icon('plus')} Income</button>`) + `
        <div class="card mb-4 grid gap-3 p-3 md:grid-cols-4"><select id="ac-m" class="field"><option value="">All time</option>${months.map((m) => `<option value="${m}">${new Date(m + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</option>`).join('')}</select><select id="ac-t" class="field"><option value="">Income &amp; expense</option><option value="income">Income only</option><option value="expense">Expenses only</option></select><select id="ac-c" class="field"><option value="">All categories</option>${[...CATS.income, ...CATS.expense].map((c) => `<option>${c}</option>`).join('')}</select><input id="ac-q" class="field" placeholder="Search party / note / ref"></div>
        <div id="ac-stats" class="grid gap-3 sm:grid-cols-2 xl:grid-cols-5"></div>
        <div class="mt-4 grid gap-4 xl:grid-cols-[1.4fr_1fr]"><div class="card p-5"><h3 class="font-display font-bold text-white">Last 12 months</h3><div id="ac-chart" class="mt-4 flex h-44 items-end gap-2"></div><div class="mt-2 flex gap-4 text-xs text-stone-400"><span><span class="mr-1 inline-block h-2 w-2 rounded-full bg-emerald-400"></span>Income</span><span><span class="mr-1 inline-block h-2 w-2 rounded-full bg-rose-400"></span>Expense</span></div></div>
          <div class="card p-5"><h3 class="font-display font-bold text-white">By category</h3><div id="ac-cats" class="mt-4 space-y-2 text-sm"></div></div></div>
        <div class="card mt-4 overflow-x-auto p-2"><table class="w-full min-w-[760px] text-left text-sm"><thead class="text-xs text-stone-500"><tr><th class="px-3 py-3 font-medium">Date</th><th class="font-medium">Category</th><th class="font-medium">Party</th><th class="font-medium">Mode</th><th class="font-medium">Note</th><th class="text-right font-medium">Amount</th><th class="px-3"></th></tr></thead><tbody id="ac-body" class="divide-y divide-white/[0.05]"></tbody></table></div>`;
      const filtered = () => { const m = $('#ac-m').value, t = $('#ac-t').value, c = $('#ac-c').value, q = $('#ac-q').value.toLowerCase(); return entries.filter((e) => (!m || e.date.startsWith(m)) && (!t || e.type === t) && (!c || e.category === c) && (!q || [e.party, e.note, e.ref, e.category].join(' ').toLowerCase().includes(q))).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt); };
      const draw = () => {
        const list = filtered();
        const inc = list.filter((e) => e.type === 'income').reduce((s, e) => s + e.amount, 0), exp = list.filter((e) => e.type === 'expense').reduce((s, e) => s + e.amount, 0);
        const gst = list.filter((e) => e.type === 'income').reduce((s, e) => s + (e.gst || 0), 0);
        const recv = invoices.filter((i) => i.status === 'due' || i.status === 'verifying').reduce((s, i) => s + i.total, 0);
        $('#ac-stats').innerHTML = stat('Income', inr(inc), 'text-emerald-300') + stat('Expenses', inr(exp), 'text-rose-300') + stat('Profit', inr(inc - exp), inc - exp >= 0 ? 'text-white' : 'text-rose-300') + stat('GST collected', inr(gst), 'text-sky-300') + stat('To receive (invoices)', inr(recv), 'text-gold-300');
        // 12-month chart (independent of month filter)
        const now = new Date(); const ms = []; for (let i = 11; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); ms.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`); }
        const agg = ms.map((m) => ({ m, inc: entries.filter((e) => e.type === 'income' && e.date.startsWith(m)).reduce((s, e) => s + e.amount, 0), exp: entries.filter((e) => e.type === 'expense' && e.date.startsWith(m)).reduce((s, e) => s + e.amount, 0) }));
        const max = Math.max(1, ...agg.flatMap((a) => [a.inc, a.exp]));
        $('#ac-chart').innerHTML = agg.map((a) => `<div class="flex h-full flex-1 flex-col items-center justify-end gap-1" title="${a.m}: income ${inr(a.inc)}, expense ${inr(a.exp)}"><div class="flex h-full w-full items-end justify-center gap-0.5"><div class="w-1/2 rounded-t bg-emerald-400/80" style="height:${(a.inc / max) * 100}%"></div><div class="w-1/2 rounded-t bg-rose-400/80" style="height:${(a.exp / max) * 100}%"></div></div><span class="text-[10px] text-stone-500">${new Date(a.m + '-01').toLocaleDateString('en-IN', { month: 'short' })}</span></div>`).join('');
        const byCat = {}; list.forEach((e) => { const k = e.type + '|' + e.category; byCat[k] = (byCat[k] || 0) + e.amount; });
        const catMax = Math.max(1, ...Object.values(byCat));
        $('#ac-cats').innerHTML = Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([k, val]) => { const [t, c] = k.split('|'); return `<div><div class="flex justify-between"><span class="text-stone-300">${esc(c)}</span><span class="${t === 'income' ? 'text-emerald-300' : 'text-rose-300'}">${inr(val)}</span></div><div class="mt-1 h-1.5 rounded-full bg-white/5"><div class="h-full rounded-full ${t === 'income' ? 'bg-emerald-400' : 'bg-rose-400'}" style="width:${(val / catMax) * 100}%"></div></div></div>`; }).join('') || '<p class="text-stone-500">No entries.</p>';
        $('#ac-body').innerHTML = list.map((e) => `<tr data-id="${e.id}" class="cursor-pointer hover:bg-white/[0.03]"><td class="px-3 py-2.5 text-stone-300">${AM.date(e.date)}</td><td class="text-stone-300">${esc(e.category)}${e.invoiceId ? ' <span class="b-gray">auto</span>' : ''}</td><td class="text-stone-300">${esc(e.party || '—')}</td><td class="text-stone-400">${esc(e.mode)}</td><td class="max-w-[220px] truncate text-stone-400">${esc(e.note || '')}${e.ref ? ' · ' + esc(e.ref) : ''}</td><td class="text-right font-semibold ${e.type === 'income' ? 'text-emerald-300' : 'text-rose-300'}">${e.type === 'income' ? '+' : '−'} ${inr(e.amount)}</td><td class="px-3 text-right text-stone-500">${icon('edit')}</td></tr>`).join('') || '<tr><td colspan="7" class="py-10 text-center text-stone-400">No entries for this filter.</td></tr>';
      };
      draw(); ['#ac-m', '#ac-t', '#ac-c'].forEach((s) => $(s).addEventListener('change', draw)); $('#ac-q').addEventListener('input', draw);
      $$('[data-new]', v).forEach((b) => b.addEventListener('click', () => editEntry({ type: b.dataset.new })));
      $('#ac-body').addEventListener('click', (e) => { const r = e.target.closest('[data-id]'); if (r) editEntry(entries.find((x) => x.id === r.dataset.id)); });
      $('#ac-csv').addEventListener('click', () => csv([['Date', 'Type', 'Category', 'Amount', 'GST', 'Mode', 'Party', 'Reference', 'Note'], ...filtered().map((e) => [e.date, e.type, e.category, e.amount, e.gst || 0, e.mode, e.party, e.ref, e.note])], `hisab-${$('#ac-m').value || 'all'}.csv`));
    };
    function editEntry(e) {
      const x = { type: 'income', date: today(), mode: 'UPI', category: '', amount: '', gst: '', party: '', ref: '', note: '', ...e };
      const b = drawer(e && e.id ? 'Edit entry' : x.type === 'income' ? 'Add income' : 'Add expense', `
        <form id="le" class="space-y-4"><div class="grid gap-4 sm:grid-cols-2">
          ${field('Type', `<select name="type" class="field">${opts([['income', 'Income (paisa aaya)'], ['expense', 'Expense (paisa gaya)']], x.type)}</select>`)}${field('Date', inp('date', x.date, 'type="date"'))}
          ${field('Amount ₹ *', inp('amount', x.amount, 'type="number" min="0" step="0.01" required'))}${field('GST included ₹ (optional)', inp('gst', x.gst, 'type="number" min="0" step="0.01"'))}
          ${field('Category', `<select name="category" class="field" id="le-cat"></select><input class="field mt-2" id="le-cat-own" placeholder="Type your own category" hidden maxlength="60">`)}${field('Payment mode', `<select name="mode" class="field">${opts(['UPI', 'Bank transfer', 'Cash', 'Card', 'Razorpay', 'Cheque', 'Other'], x.mode)}</select>`)}
          ${field('Party (client / vendor)', inp('party', x.party))}${field('Reference / UTR', inp('ref', x.ref))}</div>
          ${field('Note', `<textarea name="note" class="field" rows="2">${esc(x.note || '')}</textarea>`)}
          <div class="flex gap-2"><button class="btn-primary">Save</button>${e && e.id ? `<button type="button" id="le-del" class="btn-ghost !text-rose-300">${icon('trash')} Delete</button>` : ''}</div></form>`);
      // category list follows the chosen type, so an expense can't be filed as income
      const typeSel = $('[name=type]', b), catSel = $('#le-cat', b), own = $('#le-cat-own', b);
      const fillCats = () => {
        const list = CATS[typeSel.value] || CATS.income; const keep = catSel.value || x.category;
        const custom = keep && ![...CATS.income, ...CATS.expense].includes(keep) ? keep : '';
        catSel.innerHTML = list.map((c) => `<option ${c === keep ? 'selected' : ''}>${esc(c)}</option>`).join('') + `<option value="__own" ${custom ? 'selected' : ''}>Other (type your own)…</option>`;
        if (!list.includes(keep) && !custom) catSel.value = list[list.length - 1];
        own.hidden = catSel.value !== '__own'; if (custom) own.value = custom;
      };
      typeSel.addEventListener('change', fillCats); catSel.addEventListener('change', () => { own.hidden = catSel.value !== '__own'; if (!own.hidden) own.focus(); });
      fillCats();
      $('#le', b).addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const data = Object.fromEntries(new FormData(ev.target));
        if (data.category === '__own') { data.category = own.value.trim(); if (!data.category) { own.focus(); return toast('Type a category name'); } }
        try { await api('ledger.save', { entry: { ...x, ...data } }); toast('Saved'); closeDrawer(); render(); } catch (ex) { fail(ex); }
      });
      const del = $('#le-del', b); if (del) del.onclick = async () => { if (!confirm('Delete this entry?')) return; await api('ledger.delete', { id: e.id }).catch(fail); closeDrawer(); render(); };
    }

    /* ---------------- reviews ---------------- */
    SECTIONS.reviews = async (v) => {
      const list = await load('reviews', 'reviews.list');
      v.innerHTML = head('Reviews', 'Only approved reviews appear on the website.') + '<div id="rv" class="grid gap-4 md:grid-cols-2"></div>';
      list.forEach((r) => {
        const d = el('article', 'card p-5');
        d.innerHTML = `<div class="flex items-center justify-between"><span class="text-gold-400">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>${r.approved ? '<span class="b-green">Live on site</span>' : '<span class="b-amber">Pending</span>'}</div><p class="mt-3 whitespace-pre-line text-sm text-stone-200">${esc(r.message || '(no text)')}</p><p class="mt-2 text-xs text-stone-500">${esc(r.name)} · ${fmtDT(r.createdAt)}</p>
          <div class="mt-4 flex gap-2"><button class="${r.approved ? 'btn-ghost' : 'btn-primary'} btn-sm" data-t>${r.approved ? 'Hide' : 'Approve & show'}</button><button class="btn-ghost btn-sm !text-rose-300" data-d>Delete</button></div>`;
        $('[data-t]', d).onclick = async () => { await api('review.update', { id: r.id, approved: !r.approved }).catch(fail); refreshBadges(); render(); };
        $('[data-d]', d).onclick = async () => { if (!confirm('Delete review?')) return; await api('review.delete', { id: r.id }).catch(fail); render(); };
        $('#rv').appendChild(d);
      });
      if (!list.length) $('#rv').innerHTML = '<div class="card p-10 text-center text-stone-400 md:col-span-2">No reviews yet.</div>';
    };

    /* ---------------- site content ---------------- */
    SECTIONS.content = async (v) => {
      const { content: c, palettes } = await api('content.get');
      v.innerHTML = head('Site content', 'Publish updates to the public website.') + `
        <div class="space-y-5">
          <form id="theme-form" class="card space-y-4 p-5">
            <h2 class="font-display font-bold text-white">Website theme</h2>
            <p class="text-sm text-stone-400" id="theme-help">Preview any of the ${palettes.length} palettes. The published choice applies to the public website.</p>
            <div class="max-w-sm"><label class="label" for="site-theme">Colour palette</label>
              <select name="theme" id="site-theme" class="field" aria-describedby="theme-help">${opts(palettes.map(({ id, name }) => [id, name]), c.theme)}</select>
            </div>
            <div id="theme-preview" class="site-palette-preview" data-site-theme="${esc(c.theme)}" aria-hidden="true">
              <div class="palette-preview-copy"><span>Homepage preview</span><strong>${esc(c.hero.title)} <em>${esc(c.hero.highlight)}</em></strong></div>
              <span class="palette-preview-action">Book a strategy call</span>
            </div>
            <div class="flex flex-wrap items-center gap-3">
              <button id="publish-theme" type="submit" class="btn-primary" disabled>Publish theme</button>
              <a href="/" target="_blank" rel="noopener" class="nav-link inline-block">Open public website</a>
              <p id="theme-status" class="text-sm text-stone-400" role="status">Published palette selected.</p>
            </div>
          </form>
          <form id="apk-form" class="card space-y-3 p-5">
            <h2 class="font-display font-bold text-white">Android download</h2>
            <label class="label" for="apk-url">Direct APK link</label>
            <input id="apk-url" type="url" maxlength="2048" class="field" value="${esc(c.apkUrl || '')}" placeholder="https://example.com/app.apk" aria-describedby="apk-help">
            <p id="apk-help" class="text-sm text-stone-400">Leave blank to show the browser’s Install App button.</p>
            <button type="submit" class="btn-primary">Publish download link</button>
            <p id="apk-status" class="text-sm text-stone-400" role="status"></p>
          </form>
          <form id="ct" class="space-y-5">
          <div class="card space-y-4 p-5"><h2 class="font-display font-bold text-white">Offer bar</h2><label class="flex items-center gap-2 text-sm text-stone-300"><input type="checkbox" name="offer.enabled" class="h-4 w-4 accent-orange-500" ${c.offer.enabled ? 'checked' : ''}> Show the offer bar</label><div class="grid gap-4 sm:grid-cols-3">${field('Text', inp('offer.text', c.offer.text), 'sm:col-span-2')}${field('Button', inp('offer.cta', c.offer.cta))}</div></div>
          <div class="card space-y-4 p-5"><h2 class="font-display font-bold text-white">Hero</h2>${field('Small label', inp('hero.eyebrow', c.hero.eyebrow))}<div class="grid gap-4 sm:grid-cols-2">${field('Headline line 1', inp('hero.title', c.hero.title))}${field('Headline line 2 (gold)', inp('hero.highlight', c.hero.highlight))}</div>${field('Sub-headline', `<textarea name="hero.subtitle" class="field" rows="3">${esc(c.hero.subtitle)}</textarea>`)}</div>
          <div class="card space-y-4 p-5"><h2 class="font-display font-bold text-white">Animated numbers</h2><p class="text-xs text-stone-500">Only use numbers that are true.</p><div class="grid gap-3 md:grid-cols-2">${[0, 1, 2, 3].map((i) => { const s = c.stats[i] || {}; return `<div class="grid grid-cols-4 gap-2 rounded-xl bg-white/[0.03] p-3">${inp(`stats.${i}.value`, s.value, 'placeholder="30"')}${inp(`stats.${i}.suffix`, s.suffix, 'placeholder="+"')}<div class="col-span-2">${inp(`stats.${i}.label`, s.label, 'placeholder="Label"')}</div></div>`; }).join('')}</div></div>
          <div class="card space-y-4 p-5"><h2 class="font-display font-bold text-white">Contact</h2><div class="grid gap-4 sm:grid-cols-2">${field('Phone', inp('contact.phone', c.contact.phone))}${field('WhatsApp (digits with country code)', inp('contact.whatsapp', c.contact.whatsapp))}${field(c.activeMailbox ? 'Backup email · using ' + esc(c.activeMailbox) : 'Email', inp('contact.email', c.contact.email, c.activeMailbox ? 'readonly' : ''))}${field('Instagram username', inp('contact.instagram', c.contact.instagram))}${field('LinkedIn URL', inp('contact.linkedin', c.contact.linkedin), 'sm:col-span-2')}</div></div>
          <div class="sticky bottom-4 flex justify-end"><button class="btn-primary">Save &amp; publish</button></div></form></div>`;
      const picker = $('#site-theme');
      const publishTheme = $('#publish-theme');
      const themeStatus = $('#theme-status');
      const preview = $('#theme-preview');
      let publishedTheme = c.theme;
      picker.addEventListener('change', () => {
        preview.dataset.siteTheme = picker.value;
        publishTheme.disabled = picker.value === publishedTheme;
        themeStatus.textContent = publishTheme.disabled ? 'Published palette selected.' : 'Preview only';
      });
      $('#theme-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        if (picker.value === publishedTheme || publishTheme.disabled) return;
        const theme = picker.value;
        picker.disabled = publishTheme.disabled = true;
        try {
          const saved = await api('theme.save', { theme });
          publishedTheme = saved.theme;
          if (preview.isConnected) window.AMPublicTheme?.remember(saved.theme, preview);
          themeStatus.textContent = 'Theme published. It may take a minute to appear.';
        } catch (error) {
          themeStatus.textContent = error.message;
        } finally {
          picker.disabled = false;
          publishTheme.disabled = picker.value === publishedTheme;
        }
      });
      $('#apk-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const field = $('#apk-url', form);
        const status = $('#apk-status', form);
        const button = $('button', form);
        button.disabled = true;
        try {
          const saved = await api('apk.save', { url: field.value });
          c.apkUrl = field.value = saved.url;
          status.textContent = saved.url ? 'Download link published.' : 'Browser install button published.';
        } catch (error) { status.textContent = error.message; }
        finally { button.disabled = false; }
      });
      $('#ct').addEventListener('submit', async (e) => {
        e.preventDefault(); const f = e.target; const g = (k) => f.elements[k].value;
        const content = { offer: { enabled: f.elements['offer.enabled'].checked, text: g('offer.text'), cta: g('offer.cta') }, hero: { eyebrow: g('hero.eyebrow'), title: g('hero.title'), highlight: g('hero.highlight'), subtitle: g('hero.subtitle') },
          stats: [0, 1, 2, 3].map((i) => ({ value: g(`stats.${i}.value`), suffix: g(`stats.${i}.suffix`), label: g(`stats.${i}.label`) })).filter((s) => s.label),
          contact: { phone: g('contact.phone'), whatsapp: g('contact.whatsapp'), email: g('contact.email'), instagram: g('contact.instagram'), linkedin: g('contact.linkedin') } };
        const submit = f.querySelector('button[type="submit"], button:not([type])');
        submit.disabled = true;
        try { await api('content.save', { content }); toast('Published!'); }
        catch (ex) { fail(ex); } finally { submit.disabled = false; }
      });
    };

    /* ---------------- settings ---------------- */
    const IN_STATES = ['Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];
    const MAIL_KINDS = [['lead', 'New enquiry alerts when business email is on'], ['quote', 'Quotation sent to a client'], ['quoteResponse', 'Client response to a quotation'], ['paymentRequest', 'Payment request (when an invoice is set to Due)'], ['taxInvoice', 'GST tax invoice after you approve the payment'], ['claimRejected', 'Payment not found (when you reject a claim)'], ['progress', 'Progress report when you post a project update'], ['meeting', 'Meeting confirmed with the Google Meet link'], ['welcome', 'Welcome email after sign-up'], ['claimToAdmin', 'Alert to me when a client says they paid']];
    SECTIONS.settings = async (v) => {
      const S = await load('settings', 'settings.get');
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      v.innerHTML = head('Settings', 'Business details, payment details, invoices and meeting availability.') + `
        <form id="titan-form" class="card mb-5 space-y-4 p-5" autocomplete="off" method="post">
          <h2 class="font-display font-bold text-white">${icon('mail', 'ic text-saffron-400')} GoDaddy Titan</h2>
          <p id="titan-status" class="text-sm text-stone-300" role="status">Checking saved connection…</p>
          <div class="grid gap-4 sm:grid-cols-2">
            <div><label class="label" for="titan-email">Business email</label><input class="field" type="email" id="titan-email" readonly value="info@ashtavakramedia.agency"></div>
            <div><label class="label" for="titan-password">Titan email or app password</label><input class="field" id="titan-password" type="password" maxlength="512" autocomplete="off" required placeholder="Enter to connect or update"></div>
          </div>
          <p class="text-sm text-stone-400">Use your Titan app password if available. Keep your GoDaddy account password private. Only an encrypted copy is saved on the server after Titan accepts a test to this inbox.</p>
          <div class="flex flex-wrap items-center gap-3">
            <button class="btn-primary" id="titan-connect" type="submit">Connect &amp; send test</button>
            <button class="btn-ghost" id="titan-remove" type="button" hidden>Disconnect Titan</button>
          </div>
          <p role="status" id="titan-result" class="text-sm text-saffron-400"></p>
        </form>
        <form id="business-mail" class="card mb-5 space-y-4 p-5">
          <h2 class="font-display font-bold text-white">Business email</h2>
          <p class="text-sm text-stone-300">${S.activeMailbox
            ? 'In use for website contacts, new invoices, alerts and client emails. Restore previous addresses to pause Titan before disconnecting.'
            : 'Check your inbox and spam folder for the test. Confirm receipt below to switch your website, new invoices, alerts and client emails.'}</p>
          ${S.activeMailbox ? '' : '<label class="flex items-start gap-2 text-sm text-stone-300"><input type="checkbox" required id="inbox-confirmed" class="mt-1 h-4 w-4 accent-orange-500"> I received a test email in the new inbox and checked the sending setup.</label>'}
          <button type="submit" class="${S.activeMailbox ? 'btn-ghost' : 'btn-primary'}">${S.activeMailbox ? 'Restore previous addresses' : 'Use business email everywhere'}</button>
        </form>
        <form id="st" class="space-y-5">
          <div class="card space-y-4 p-5"><h2 class="font-display font-bold text-white">${icon('briefcase', 'ic text-saffron-400')} Business (printed on invoices)</h2><div class="grid gap-4 sm:grid-cols-2">${field('Business name', inp('business.name', S.business.name))}${field('GSTIN (optional)', inp('business.gstin', S.business.gstin))}${field(S.activeMailbox ? 'Backup invoice email' : 'Email', inp('business.email', S.business.email, S.activeMailbox ? 'readonly' : ''))}${field('Phone', inp('business.phone', S.business.phone))}${field('Website', inp('business.website', S.business.website))}${field('Address', `<textarea name="business.address" class="field" rows="2">${esc(S.business.address)}</textarea>`)}</div></div>
          <div class="card space-y-4 p-5"><h2 class="font-display font-bold text-white">${icon('wallet', 'ic text-saffron-400')} Payment details (shown to clients)</h2><div class="grid gap-4 sm:grid-cols-2">${field('UPI ID', inp('payment.upi', S.payment.upi, 'placeholder="yourname@okhdfcbank"'))}${field('Payee name', inp('payment.payee', S.payment.payee))}${field('Bank name', inp('payment.bankName', S.payment.bankName))}${field('Account holder', inp('payment.accountName', S.payment.accountName))}${field('Account number', inp('payment.accountNo', S.payment.accountNo))}${field('IFSC', inp('payment.ifsc', S.payment.ifsc))}</div>${field('Note shown on payment screen', inp('payment.note', S.payment.note))}</div>
          <div class="card space-y-4 p-5"><h2 class="font-display font-bold text-white">${icon('file', 'ic text-saffron-400')} Invoices</h2><div class="grid gap-4 sm:grid-cols-3">${field('Number prefix', inp('invoice.prefix', S.invoice.prefix))}${field('Tax name', inp('invoice.taxLabel', S.invoice.taxLabel))}${field('Default tax %', inp('invoice.taxRate', S.invoice.taxRate, 'type="number" min="0" max="50" step="0.01"'))}${field('Default SAC code', inp('invoice.sac', S.invoice.sac || '998361', 'maxlength="8" placeholder="998361"'))}${field('Your business state (for CGST/SGST vs IGST)', `<select name="business.state" class="field"><option value="">Choose state</option>${IN_STATES.map((st) => `<option ${st === S.business.state ? 'selected' : ''}>${esc(st)}</option>`).join('')}</select>`)}</div>
          <p class="text-xs text-stone-500">Clients in your state are billed CGST + SGST (half each); other states and foreign clients are billed IGST. Common SAC codes: 998361 advertising, 998314 web / IT design, 998391 photography & video, 998397 branding.</p>${field('Default terms', `<textarea name="invoice.terms" class="field" rows="2">${esc(S.invoice.terms)}</textarea>`)}</div>
          <div class="card space-y-4 p-5"><h2 class="font-display font-bold text-white">${icon('calendar', 'ic text-saffron-400')} Meeting availability (IST)</h2>
            <label class="flex items-center gap-2 text-sm text-stone-300"><input type="checkbox" name="booking.enabled" class="h-4 w-4 accent-orange-500" ${S.booking.enabled ? 'checked' : ''}> Allow online booking</label>
            <div class="flex flex-wrap gap-2">${days.map((d, i) => `<label class="chip cursor-pointer"><input type="checkbox" data-day="${i}" class="accent-orange-500" ${S.booking.days.includes(i) ? 'checked' : ''}> ${d}</label>`).join('')}</div>
            <div class="grid gap-4 sm:grid-cols-5">${field('From', inp('booking.start', S.booking.start, 'type="time"'))}${field('Until', inp('booking.end', S.booking.end, 'type="time"'))}${field('Slot length', `<select name="booking.slot" class="field">${opts([[15, '15 min'], [20, '20 min'], [30, '30 min'], [45, '45 min'], [60, '60 min']], S.booking.slot)}</select>`)}${field('Min notice (hours)', inp('booking.leadHours', S.booking.leadHours, 'type="number" min="0" max="168"'))}${field('Book up to (days)', inp('booking.maxDays', S.booking.maxDays, 'type="number" min="1" max="90"'))}</div>
            ${field('Holidays / blocked dates (comma separated, YYYY-MM-DD)', inp('booking.blocked', (S.booking.blocked || []).join(', '), 'placeholder="2026-12-25, 2027-01-01"'))}</div>
          <div class="sticky bottom-4 flex justify-end"><button class="btn-primary">Save settings</button></div></form>
        <div class="card mt-5 space-y-4 p-5" id="mail-card"><h2 class="font-display font-bold text-white">${icon('mail', 'ic text-saffron-400')} Client emails and alerts</h2><div id="mail-state" class="text-sm text-stone-400">Checking…</div></div>
        <form id="apw" class="card mt-5 space-y-4 p-5" autocomplete="off"><h2 class="font-display font-bold text-white">${icon('key', 'ic text-saffron-400')} Change admin password</h2>
          <div class="grid gap-4 sm:grid-cols-3">${field('Current password', '<input name="current" type="password" class="field" autocomplete="current-password" required>')}${field('New password (12+ characters)', '<input name="next" type="password" class="field" autocomplete="new-password" minlength="12" required>')}${field('Repeat new password', '<input name="again" type="password" class="field" autocomplete="new-password" required>')}</div>
          <div class="flex flex-wrap items-center gap-3"><button class="btn-primary">Update password</button><p class="text-xs text-stone-500">Forgot it later? In Cloudflare → Settings → Variables add <b>ADMIN_RESET</b> = <b>yes</b>, redeploy, log in with your original ADMIN_PASSWORD, change the password here, then delete ADMIN_RESET.</p></div></form>`;
      const settingsForm = $('#st');
      let dirty = false;
      settingsForm.oninput = $('#mail-card').oninput = e => { if (e.target.form === settingsForm) dirty = true; };
      const titanForm = $('#titan-form');
      const connect = $('#titan-connect'), remove = $('#titan-remove'), result = $('#titan-result');
      const status = $('#titan-status'), password = $('#titan-password');
      function showTitan(saved) {
        status.textContent = saved
          ? (S.activeMailbox ? 'Titan selected for outgoing emails.' : 'Titan saved. Waiting for activation below.')
          : 'Connect your mailbox directly over encrypted SMTP.';
        remove.hidden = !saved || !!S.activeMailbox;
        connect.textContent = saved ? 'Update & send test' : 'Connect & send test';
      }
      let changed = false;
      async function changeTitan(disconnect) {
        if (dirty) return toast('Save your settings first.', 'err');
        if (disconnect && !confirm('Remove the saved Titan password from this website?')) return;
        connect.disabled = remove.disabled = true;
        result.textContent = disconnect ? 'Disconnecting…' : 'Connecting and sending a test…';
        try {
          const pending = disconnect ? api('mail.titan.disconnect') :
            api('mail.titan.connect', {email: $('#titan-email').value, password: password.value});
          password.value = '';
          const data = await pending;
          changed = true;
          showTitan(data.connected);
          result.textContent = data.connected ? 'Titan accepted the test. Check your inbox.' : 'Saved password removed.';
          if (S.activeMailbox && titanForm.isConnected) await render();
        } catch (ex) { result.textContent = ex.message; }
        finally { password.value = ''; connect.disabled = remove.disabled = false; }
      }
      titanForm.onsubmit = e => { e.preventDefault(); changeTitan(false); };
      remove.onclick = () => changeTitan(true);
      $('#business-mail').onsubmit = async e => {
        e.preventDefault();
        if (connect.disabled) return toast('Wait for the Titan connection test.', 'err');
        if (dirty) return toast('Save your settings before switching email.', 'err');
        const button = $('button', e.target);
        button.disabled = true;
        try {
          const result = await api('mail.business', { enabled: !S.activeMailbox, confirmed: !!$('#inbox-confirmed')?.checked });
          toast(result.activeMailbox ? 'Business email selected' : 'Previous addresses restored');
          if (route() === 'settings') await render();
        } catch (ex) { fail(ex); } finally { button.disabled = false; }
      };
      (async () => {
        const state = $('#mail-state');
        try {
          const ms = await api('mail.status'); const M = S.mail || {};
          if (!state.isConnected) return;
          if (!changed) showTitan(ms.titanSaved);
          state.innerHTML = `${ms.ready ? `<p class="break-all text-sm text-stone-300">${ms.titanActive ? 'Titan' : 'Sender'} configured as ${esc(ms.from)}. Use Send test to check delivery.</p>` : '<p class="text-sm text-stone-300">Automatic sending is off. Connect and activate Titan above.</p>'}
            <div class="grid gap-2 sm:grid-cols-2">${MAIL_KINDS.map(([k, l]) => `<label class="flex items-start gap-2 text-sm text-stone-300"><input type="checkbox" form="st" name="mail.${k}" class="mt-1 h-4 w-4 accent-orange-500" ${M[k] !== false ? 'checked' : ''}> ${esc(l)}</label>`).join('')}</div>
            <div class="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">${field(S.activeMailbox ? 'Backup alert email' : 'Alerts go to', `<input ${S.activeMailbox ? 'readonly' : ''} name="mail.notifyEmail" form="st" class="field" value="${esc(M.notifyEmail || '')}" placeholder="${esc(S.business.email || 'info@ashtavakramedia.agency')}">`)}${field('Send a test email to', `<input id="mail-to" class="field" type="email" value="${esc(S.activeMailbox || '')}" placeholder="you@example.com">`)}<button type="button" class="btn-ghost" id="mail-test">${icon('send')} Send test</button></div>
            <p class="text-xs text-stone-500">Toggles and the alert address are saved with “Save settings” above.</p>
            ${ms.log.length ? `<details><summary class="cursor-pointer text-sm text-stone-300">Recent emails (${ms.log.length})</summary><div class="mt-2 max-h-64 space-y-1 overflow-y-auto text-xs">${ms.log.map((x) => `<div class="flex flex-wrap justify-between gap-2 border-b border-white/[0.05] py-1.5"><span class="text-stone-300">${esc(x.subject)}<span class="block text-stone-500">${esc(x.to || '')}</span></span><span class="${x.status === 'sent' ? 'text-emerald-300' : 'text-amber-300'}">${esc(x.status)} · ${fmtDT(x.at)}</span></div>`).join('')}</div></details>` : ''}`;
          $('#mail-test').onclick = async () => { const to = $('#mail-to').value.trim(); if (!to) return toast('Type an email address', 'err'); try { const r = await api('mail.test', { to }); toast(r.mail && r.mail.status === 'sent' ? 'Test email sent ✓ — check the inbox' : 'Not sent: ' + ((r.mail && (r.mail.skipped || r.mail.status)) || 'unknown'), r.mail && r.mail.status === 'sent' ? '' : 'err'); } catch (ex) { fail(ex); } };
        } catch (ex) { state.textContent = ex.message; if (!changed) status.textContent = 'Could not check connection status.'; }
      })();
      $('#apw').addEventListener('submit', async (e) => {
        e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
        if (f.next !== f.again) return toast('The two new passwords do not match', 'err');
        try { await api('admin.password', { current: f.current, next: f.next }); e.target.reset(); toast('Admin password changed — use the new one next time you log in'); } catch (ex) { fail(ex); }
      });
      $('#st').addEventListener('submit', async (e) => {
        e.preventDefault(); const f = e.target; const g = (k) => f.elements[k].value;
        const settings = {
          business: { name: g('business.name'), gstin: g('business.gstin'), state: g('business.state'), email: g('business.email'), phone: g('business.phone'), website: g('business.website'), address: g('business.address') },
          payment: { upi: g('payment.upi'), payee: g('payment.payee'), bankName: g('payment.bankName'), accountName: g('payment.accountName'), accountNo: g('payment.accountNo'), ifsc: g('payment.ifsc'), note: g('payment.note') },
          invoice: { prefix: g('invoice.prefix'), taxLabel: g('invoice.taxLabel'), taxRate: g('invoice.taxRate'), terms: g('invoice.terms'), sac: g('invoice.sac') },
          mail: f.elements['mail.notifyEmail'] ? { ...Object.fromEntries(MAIL_KINDS.map(([k]) => [k, f.elements['mail.' + k].checked])), notifyEmail: g('mail.notifyEmail') } : S.mail,
          booking: { enabled: f.elements['booking.enabled'].checked, days: $$('[data-day]', f).filter((x) => x.checked).map((x) => +x.dataset.day), start: g('booking.start'), end: g('booking.end'), slot: +g('booking.slot'), leadHours: g('booking.leadHours'), maxDays: g('booking.maxDays'), blocked: g('booking.blocked').split(',').map((s) => s.trim()).filter(Boolean) },
        };
        try { C.settings = (await api('settings.save', { settings })).settings; dirty = false; toast('Settings saved'); } catch (ex) { fail(ex); }
      });
    };

    /* ---------------- world clock ---------------- */
    const CLOCK_KEY = 'ashtavakra_clock_zones';
    const DEFAULT_ZONES = [{ tz: 'Asia/Kolkata', label: 'India' }, { tz: 'Asia/Dubai', label: 'Dubai' }, { tz: 'Europe/London', label: 'London' }, { tz: 'America/New_York', label: 'New York' }, { tz: 'America/Los_Angeles', label: 'Los Angeles' }, { tz: 'Asia/Singapore', label: 'Singapore' }, { tz: 'Australia/Sydney', label: 'Sydney' }, { tz: 'Asia/Tokyo', label: 'Tokyo' }];
    let zones = DEFAULT_ZONES; try { const z = JSON.parse(localStorage.getItem(CLOCK_KEY) || 'null'); if (Array.isArray(z) && z.length) zones = z; } catch {}
    const saveZones = () => { try { localStorage.setItem(CLOCK_KEY, JSON.stringify(zones)); } catch {} };
    const ALL_TZ = Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : DEFAULT_ZONES.map((z) => z.tz);
    const cityOf = (tz) => tz.split('/').pop().replace(/_/g, ' ');
    function parts(tz, date) { const p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short' }).formatToParts(date).forEach((x) => (p[x.type] = x.value)); return p; }
    function offMin(tz, date) { const p = parts(tz, date); return Math.round((Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - Math.floor(date.getTime() / 1000) * 1000) / 60000); }
    const f12 = (h, m) => `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
    const work = (h) => h >= 9 && h < 18;
    function tickClocks() {
      const now = new Date(); const p = parts('Asia/Kolkata', now); $('#mini-clock').textContent = f12(+p.hour % 24, +p.minute);
      $$('#clocks [data-i]').forEach((card) => {
        const z = zones[+card.dataset.i]; if (!z) return; const q = parts(z.tz, now); const h = +q.hour % 24, m = +q.minute, s = +q.second;
        $('.t', card).textContent = f12(h, m); $('.d', card).textContent = `${q.weekday}, ${q.day}/${q.month}/${q.year}`;
        const diff = offMin(z.tz, now) - offMin('Asia/Kolkata', now); $('.o', card).textContent = diff ? `${diff > 0 ? '+' : '−'}${Math.floor(Math.abs(diff) / 60)}h${Math.abs(diff) % 60 ? ' ' + (Math.abs(diff) % 60) + 'm' : ''} vs IST` : 'Same as IST';
        const night = h < 6 || h >= 21; const st = $('.s', card); st.textContent = work(h) ? '● Working hours' : night ? '☾ Night' : '○ Off hours'; st.className = 's ' + (work(h) ? 'b-green' : night ? 'b-blue' : 'b-amber');
        $('.hh', card).setAttribute('transform', `rotate(${(h % 12) * 30 + m * 0.5} 50 50)`); $('.mm', card).setAttribute('transform', `rotate(${m * 6 + s * 0.1} 50 50)`); $('.ss', card).setAttribute('transform', `rotate(${s * 6} 50 50)`);
      });
    }
    setInterval(tickClocks, 1000);
    SECTIONS.clock = async (v) => {
      v.innerHTML = head('World clock', 'Plan calls with clients anywhere.') + `
        <div class="card mb-4 grid gap-3 p-4 md:grid-cols-[1fr_220px_auto]"><input id="tz-in" class="field" list="tz-list" placeholder="Add a city, e.g. Toronto"><input id="tz-lb" class="field" maxlength="30" placeholder="Label (optional)"><button id="tz-add" class="btn-primary">${icon('plus')} Add clock</button><datalist id="tz-list">${ALL_TZ.map((tz) => `<option value="${esc(cityOf(tz))} — ${esc(tz)}">`).join('')}</datalist></div>
        <div id="clocks" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"></div>
        <div class="card mt-5 p-5"><h2 class="font-display font-bold text-white">Meeting planner</h2><p class="mt-1 text-xs text-stone-400">Pick an IST time to see it in every city. Green = 9am–6pm working hours.</p><div class="mt-4 flex flex-wrap gap-3"><input id="mp-d" type="date" class="field !w-auto" value="${today()}"><input id="mp-t" type="time" class="field !w-auto" value="11:00"></div><div id="mp" class="mt-4 divide-y divide-white/[0.05] text-sm"></div></div>`;
      const cg = $('#clocks');
      zones.forEach((z, i) => {
        const c = el('div', 'card relative p-5'); c.dataset.i = i;
        c.innerHTML = `<button class="absolute right-3 top-3 text-stone-500 hover:text-rose-300" data-rm aria-label="Remove">${icon('x')}</button><div class="flex items-center gap-4"><svg viewBox="0 0 100 100" class="h-20 w-20 flex-none"><circle cx="50" cy="50" r="46" fill="rgba(255,255,255,.03)" stroke="#e3b778" stroke-width="2.5"/>${Array.from({ length: 12 }, (_, k) => `<line x1="50" y1="8" x2="50" y2="${k % 3 ? 12 : 15}" stroke="#78716c" stroke-width="${k % 3 ? 1.5 : 2.5}" transform="rotate(${k * 30} 50 50)"/>`).join('')}<line class="hh" x1="50" y1="50" x2="50" y2="28" stroke="#fff" stroke-width="4" stroke-linecap="round"/><line class="mm" x1="50" y1="50" x2="50" y2="17" stroke="#ecc9a0" stroke-width="3" stroke-linecap="round"/><line class="ss" x1="50" y1="56" x2="50" y2="13" stroke="#f43f5e" stroke-width="1.5"/><circle cx="50" cy="50" r="3.5" fill="#c8834a"/></svg>
          <div class="min-w-0"><p class="truncate font-display font-bold text-white">${esc(z.label || cityOf(z.tz))}</p><p class="t font-display text-2xl font-bold text-white"></p><p class="d text-xs text-stone-400"></p></div></div><div class="mt-3 flex items-center justify-between text-xs"><span class="o text-stone-400"></span><span class="s"></span></div>`;
        $('[data-rm]', c).onclick = () => { zones.splice(i, 1); saveZones(); render(); };
        cg.appendChild(c);
      });
      tickClocks();
      const plan = () => {
        const d = $('#mp-d').value, t = $('#mp-t').value; if (!d || !t) return;
        const inst = new Date(`${d}T${t}:00+05:30`);
        $('#mp').innerHTML = zones.map((z) => { const q = parts(z.tz, inst); const h = +q.hour % 24; return `<div class="flex items-center justify-between py-2.5"><span class="font-semibold text-white">${esc(z.label || cityOf(z.tz))}</span><span class="flex items-center gap-2"><span class="text-xs text-stone-400">${q.weekday} ${q.day}/${q.month}</span><span class="${work(h) ? 'b-green' : 'b-red'} font-mono">${f12(h, +q.minute)}</span></span></div>`; }).join('');
      };
      plan(); $('#mp-d').onchange = plan; $('#mp-t').oninput = plan;
      $('#tz-add').onclick = () => {
        const raw = $('#tz-in').value.trim();
        const tz = raw.includes('—') ? raw.split('—').pop().trim() : ALL_TZ.find((x) => x.toLowerCase() === raw.toLowerCase() || cityOf(x).toLowerCase() === raw.toLowerCase());
        if (!tz || !ALL_TZ.includes(tz)) return toast('Pick a city from the suggestions', 'err');
        zones.push({ tz, label: $('#tz-lb').value.trim() || cityOf(tz) }); saveZones(); render();
      };
    };

    /* ---------------- boot ---------------- */
    if (token) api('status').then((d) => start(d.dbConfigured)).catch(() => logout());
  });
})();
