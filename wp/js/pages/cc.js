/* ==========================================================================
   ARGENTUM PREMIUM: MY GARAGE, workshop-team portal (staff + admin).
   The file keeps its old name (/command-centre/) but
   the UI is always "My Garage" with the kicker "Workshop team".
   Every write goes through AGStore, which saves + broadcasts; every module
   re-renders on AGStore.on('*') so other open tabs (client My Garage, another
   workshop-team tab) update without a reload. Client WhatsApp messages open
   in WhatsApp ready to send and are kept in the Message log (outbox).
   ========================================================================== */
(function () {
  const S = window.AGStore; const A = window.AGP;
  const { $, $$, esc, ic } = A;
  const STAGES = AG.STAGES; const LAST = STAGES.length - 1;
  let me = S.session();
  if (!me || me.role === 'client') { location.replace('/login/?next=' + encodeURIComponent('/command-centre/' + location.hash)); return; }
  A.pin(me);
  let imported = null;
  if (/^#import=/.test(location.hash)) { imported = S.importSnap(location.hash.slice(8)); history.replaceState(null, '', '/command-centre/#bookings'); }
  addEventListener('hashchange', () => {   // a booking link opened while the dashboard is already open
    if (!/^#import=/.test(location.hash)) return;
    const bk = S.importSnap(location.hash.slice(8)); history.replaceState(null, '', '/command-centre/#bookings');
    if (bk) setTimeout(() => { A.toast(`${bk.ref} is on the dashboard`, 'Added from the booking link.'); openBooking(bk.id); }, 300); else A.toast('That booking link is incomplete', 'Ask the client to send it again.');
  });
  const isAdmin = () => (S.session() || me).role === 'admin';

  /* ---------- date + money helpers ---------- */
  const U = S.utils; const T = () => A.todayISO();
  const addD = (iso, n) => U.iso(U.addDays(U.parse(iso), n));
  const monday = (iso) => { const d = U.parse(iso); return U.iso(U.addDays(d, -((d.getDay() + 6) % 7))); };
  const live = () => S.all('bookings').filter((b) => b.status !== 'cancelled');
  const revBetween = (a, b) => live().filter((x) => x.date >= a && x.date <= b).reduce((s, x) => s + (x.total || 0), 0);
  const cname = (uid) => (A.user(uid).name || 'Guest');
  const first = (n) => String(n || '').split(' ')[0];
  const lastUpd = (bid) => S.where('updates', (u) => u.booking === bid).sort((a, b) => b.at - a.at)[0];
  const k = (n) => (n >= 1e6 ? 'R' + (n / 1e6).toFixed(2) + 'm' : n >= 1e4 ? 'R' + Math.round(n / 1e3) + 'k' : AG.fmt(n));
  const days = (iso) => U.parse(iso).toLocaleDateString('en-ZA', { weekday: 'short' });
  const HOLI = { '01-01': 'New Year’s Day', '03-21': 'Human Rights Day', '04-27': 'Freedom Day', '05-01': 'Workers’ Day', '06-16': 'Youth Day', '08-09': 'Women’s Day', '08-10': 'Women’s Day (obs.)', '09-24': 'Heritage Day', '12-16': 'Day of Reconciliation', '12-25': 'Christmas Day', '12-26': 'Day of Goodwill', '12-27': 'Public holiday (obs.)' };
  const holiName = (iso) => HOLI[iso.slice(5)] || 'Public holiday';
  const kindLabel = (iso) => { const kd = S.dayKind(iso); return kd === 'blocked' ? 'Blocked' : kd === 'holiday' ? holiName(iso) : kd === 'sunday' ? 'Closed' : ''; };

  const st = {
    cal: { view: 'bays', anchor: T() }, bk: { f: 'active', q: '' }, crm: { q: '', tag: 'all', sel: null }, inbox: { ch: 'all', sel: null, open: false },
    qi: { tab: 'quotes' }, content: { tab: 'projects' }, rep: { range: 90 }, dealer: { sel: null, month: T().slice(0, 7) }, ci: { id: null }, act: { q: '' }, ob: { ch: 'all' },
    fresh: null, dragging: false,
  };

  const NAV = [
    { id: 'dashboard', label: 'Dashboard', short: 'Home', icon: 'dash', group: '' },
    { id: 'board', label: 'Live Job Board', short: 'Board', icon: 'board', group: '' },
    { id: 'calendar', label: 'Calendar', short: 'Calendar', icon: 'cal', group: '' },
    { id: 'bookings', label: 'Bookings', short: 'Bookings', icon: 'list', group: '' },
    { id: 'inbox', label: 'Messages', short: 'Inbox', icon: 'inbox', group: '' },
    { id: 'clients', label: 'Clients', icon: 'users', group: '' },
    { id: 'quotes', label: 'Quotes & Invoices', icon: 'file', group: '' },
    { id: 'fleet', label: 'Courtesy Fleet', icon: 'key', group: '' },
    { id: 'settings', label: 'Settings', icon: 'cog', group: '', admin: true },
    // kept as routes (linked from the dashboard and other pages) but out of the menu
    { id: 'checkin', label: 'Vehicle Check-in', icon: 'clip', group: '', hidden: true },
    { id: 'staff', label: 'Staff & Technicians', icon: 'team', group: '', hidden: true },
    { id: 'dealers', label: 'Dealer & Fleet Accounts', icon: 'building', group: '', hidden: true },
    { id: 'leads', label: 'Leads', icon: 'spark', group: '', hidden: true },
    { id: 'reviews', label: 'Reviews', icon: 'star', group: '', hidden: true },
    { id: 'pricing', label: 'Services & Pricing', icon: 'tag', group: '', admin: true, hidden: true },
    { id: 'reports', label: 'Reports', icon: 'chart', group: '', admin: true, hidden: true },
    { id: 'content', label: 'Content', icon: 'edit', group: '', admin: true, hidden: true },
    { id: 'activity', label: 'Activity Log', icon: 'activity', group: '', hidden: true },
    { id: 'outbox', label: 'Message log', icon: 'send', group: '', hidden: true },
  ];
  const nav = NAV.filter((n) => !n.admin || isAdmin());
  const app = A.shell({
    title: 'Team dashboard', kicker: 'Argentum workshop', docTitle: 'Team dashboard · Argentum', nav, tabs: ['dashboard', 'board', 'calendar', 'inbox'], defaultRoute: 'dashboard', user: me, roleLabel: me.role === 'admin' ? 'Owner · Admin' : 'Technician',
    topExtra: `<span class="pt-live" id="liveP" title="Real-time: changes from every open tab appear instantly"><span class="dot-live"></span><span class="t">Live</span></span><span class="pt-clock" id="clk" aria-label="Workshop time"></span>`,
    sideFoot: `<p class="pt-side__note">Clients are emailed automatically at every stage, quote, invoice and message. WhatsApp updates open ready to send. Everything is kept in the <a href="#outbox">Message log</a>.</p>`,
    userMenu: `<a href="#outbox">${ic('send', 18)} Message log</a>`,
    render,
  });
  const view = app.view;
  const clk = () => { const n = new Date(); const el = $('#clk'); if (el) el.innerHTML = `<b>${n.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</b> <span>${n.toLocaleDateString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short' })}</span>`; };
  clk(); setInterval(clk, 1000);
  if (imported) setTimeout(() => { A.toast(`${imported.ref} is on the dashboard`, 'Added from the booking link.'); openBooking(imported.id); }, 400);
  else if (location.hash === '#import=' || /^#import/.test(location.hash)) A.toast('That booking link is incomplete', 'Ask the client to send it again.');

  function badges() {
    A.badge('inbox', S.where('threads', (t) => t.unread).length);
    A.badge('bookings', S.where('bookings', (b) => b.status === 'pending').length);
    A.badge('leads', S.where('leads', (l) => l.status === 'new').length);
    A.badge('board', S.where('bookings', (b) => b.status === 'ready').length);
  }

  /* ---------- render ---------- */
  const M = {};
  function render(route, param) {
    const n = NAV.find((x) => x.id === route);
    if (n && n.admin && !isAdmin()) { view.innerHTML = head('—', n.label, 'Admin <span class="serif-o">only.</span>', 'This area is limited to the workshop owner. Sign in with an admin account to manage it.') + `<div class="empty-s"><b>Locked</b>Your role: technician.</div>`; return; }
    view.innerHTML = M[route](param || '');
    if (M[route + 'After']) M[route + 'After'](param || '');
    A.armGauges(view); badges();
  }
  function head(n, label, title, sub, right) {
    return `<div class="ph"><div><span class="plabel"><span class="n">${n}</span> / ${esc(label)}</span><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${right ? `<div class="ph__r">${right}</div>` : ''}</div>`;
  }
  const empty = (t, s, cta) => `<div class="empty-s"><b>${t}</b>${s || ''}${cta ? `<div>${cta}</div>` : ''}</div>`;
  const kpi = (label, icon, value, d, cls, extra) => `<div class="pc kpi ${cls || ''}"><div class="kpi__k">${label} ${ic(icon, 18)}</div><div class="kpi__v">${value}</div>${extra || ''}<div class="kpi__d">${d || ''}</div></div>`;

  /* ---------- charts (inline SVG, no libraries) ---------- */
  function bars(data, o = {}) {
    const w = o.w || 640, h = o.h || 190, pad = 26, n = data.length, gap = o.gap != null ? o.gap : Math.max(6, 60 / n);
    const max = Math.max(1, ...data.map((d) => d.v)); const bw = (w - gap * (n - 1)) / n;
    const grid = [0, 0.5, 1].map((g) => `<line class="gl" x1="0" x2="${w}" y1="${(h - h * g).toFixed(1)}" y2="${(h - h * g).toFixed(1)}"/>`).join('');
    const rects = data.map((d, i) => { const bh = Math.max(2, (d.v / max) * (h - 18)); const x = i * (bw + gap); return `<g><rect class="b ${d.hi ? 'hi' : ''}" x="${x.toFixed(1)}" y="${(h - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="4"><title>${esc(d.label)}: ${esc(o.fmt ? o.fmt(d.v) : d.v)}</title></rect>${d.hi || o.allValues ? `<text class="v" x="${(x + bw / 2).toFixed(1)}" y="${(h - bh - 6).toFixed(1)}" text-anchor="middle">${esc(o.fmt ? o.fmt(d.v) : d.v)}</text>` : ''}<text x="${(x + bw / 2).toFixed(1)}" y="${h + 18}" text-anchor="middle">${esc(d.label)}</text></g>`; }).join('');
    return `<svg class="chart" viewBox="0 -14 ${w} ${h + pad + 14}" role="img" aria-label="${esc(o.label || 'Chart')}">${grid}${rects}</svg>`;
  }
  function spark(vals) {
    const w = 200, h = 34, max = Math.max(1, ...vals), min = Math.min(...vals, 0); const st2 = w / Math.max(1, vals.length - 1);
    const pts = vals.map((v, i) => [i * st2, h - ((v - min) / (max - min || 1)) * (h - 4) - 2]);
    const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    const l = pts[pts.length - 1];
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path class="a" d="${d} L${w} ${h} L0 ${h} Z"/><path class="l" d="${d}"/></svg>`;
  }
  function hbars(rows, fmt) {
    const max = Math.max(1, ...rows.map((r) => r.v));
    return `<div class="hb">${rows.map((r, i) => `<div class="hb__r"><span title="${esc(r.label)}">${esc(r.label)}</span><div class="bar ${i ? 'bar--grey' : ''}"><i style="--v:${(r.v / max).toFixed(3)}"></i></div><b>${fmt ? fmt(r.v) : r.v}</b></div>`).join('')}</div>`;
  }
  function donut(parts) {
    const tot = parts.reduce((s, p) => s + p.v, 0) || 1; const R = 52, C = 2 * Math.PI * R; let off = 0;
    const cols = ['var(--orange)', 'var(--head)', 'var(--text)', 'var(--line-2)', 'var(--muted)', 'var(--line)'];
    const segs = parts.map((p, i) => { const len = (p.v / tot) * C; const s = `<circle cx="70" cy="70" r="${R}" stroke="${cols[i % cols.length]}" stroke-dasharray="${len.toFixed(1)} ${(C - len).toFixed(1)}" stroke-dashoffset="${(-off).toFixed(1)}"><title>${esc(p.label)}: ${p.v}</title></circle>`; off += len; return s; }).join('');
    return `<div style="display:flex;gap:22px;align-items:center;flex-wrap:wrap"><svg class="donut" viewBox="0 0 140 140" aria-hidden="true"><circle cx="70" cy="70" r="${R}" stroke="var(--line)"/>${segs}</svg><ul style="display:grid;gap:8px;font-size:13px;flex:1;min-width:150px">${parts.map((p, i) => `<li style="display:flex;align-items:center;gap:10px"><i style="width:10px;height:10px;border-radius:3px;background:${cols[i % cols.length]};flex:0 0 10px"></i><span class="head" style="flex:1">${esc(p.label)}</span><b class="num">${p.v}</b><span class="pmuted" style="width:40px;text-align:right">${Math.round((p.v / tot) * 100)}%</span></li>`).join('')}</ul></div>`;
  }

  /* ======================= DASHBOARD ======================= */
  M.dashboard = () => {
    const t = T(); const mon = monday(t); const mStart = t.slice(0, 8) + '01'; const mEnd = U.iso(new Date(U.parse(t).getFullYear(), U.parse(t).getMonth() + 1, 0));
    const all = live(); const studio = all.filter(A.active); const bays = S.settings().bays || [];
    const occ = bays.filter((b) => studio.some((x) => x.bay === b)).length;
    const weeks = Array.from({ length: 8 }, (_, i) => { const s = addD(mon, (i - 4) * 7); return { s, v: revBetween(s, addD(s, 6)) }; });
    const dayRev = Array.from({ length: 14 }, (_, i) => revBetween(addD(t, i - 13), addD(t, i - 13)));
    const priced = all.filter((b) => b.total > 0); const avg = priced.length ? priced.reduce((s, b) => s + b.total, 0) / priced.length : 0;
    const since = addD(t, -7); const newB = all.filter((b) => (b.created || '') >= since);
    const newSpark = Array.from({ length: 14 }, (_, i) => all.filter((b) => b.created === addD(t, i - 13)).length);
    const b30 = all.filter((b) => (b.created || '') >= addD(t, -30)).length; const openLeads = S.where('leads', (l) => ['new', 'contacted'].includes(l.status)).length;
    const conv = b30 + openLeads ? Math.round((b30 / (b30 + openLeads)) * 100) : 0;
    const drops = all.filter((b) => b.date === t && !['collected'].includes(b.status));
    const colls = all.filter((b) => b.status === 'ready' || (b.status === 'in-studio' && A.handBack(b) === t));
    const pend = S.where('bookings', (b) => b.status === 'pending');
    const pq = S.where('quotes', (q) => q.status === 'sent' || q.status === 'draft');
    const wk = Array.from({ length: 7 }, (_, i) => addD(t, i));
    const feed = S.all('activity').slice(0, 9);
    const hr = new Date().getHours();
    return head('01', 'Dashboard', `${hr < 12 ? 'Morning' : hr < 17 ? 'Afternoon' : 'Evening'}, <span class="serif-o">${esc(first(me.name))}.</span>`, `${A.fmtD(t, { weekday: 'long', day: 'numeric', month: 'long' })} · ${studio.length} cars in the workshop · ${drops.length} drop-off${drops.length === 1 ? '' : 's'} and ${colls.length} collection${colls.length === 1 ? '' : 's'} today`,
      `<button class="btn btn--primary" type="button" data-act="bookin">${ic('plus', 16)} Book a car in</button><a class="btn" href="#board">${ic('board', 16)} Job board</a><a class="btn" href="#calendar">${ic('cal', 16)} Calendar</a>`)
      + onSite(all, t)
      + `<div class="pg pg--4 mt-2">
        ${kpi('Revenue today', 'bolt', k(revBetween(t, t)), `${drops.length} drop-off${drops.length === 1 ? '' : 's'} booked`)}
        ${kpi('This week', 'cal', k(revBetween(mon, addD(mon, 6))), `${A.fmtD(mon, { weekday: 'short', day: 'numeric', month: 'short' })} – ${A.fmtD(addD(mon, 6), { weekday: 'short', day: 'numeric', month: 'short' })}`)}
        ${kpi('This month', 'chart', k(revBetween(mStart, mEnd)), `${U.parse(t).toLocaleDateString('en-ZA', { month: 'long' })} bookings`, 'kpi--hi', spark(dayRev))}
        ${kpi('Average job value', 'tag', k(avg), `${priced.length} priced jobs`)}
      </div>
      <div class="pg pg--4 mt-2">
        ${kpi('Cars in workshop', 'car', studio.length, studio.map((b) => esc(A.veh(b.vehicle).model)).slice(0, 3).join(' · ') || 'Workshop is clear')}
        <div class="pc kpi" style="flex-direction:row;align-items:center;gap:16px">${A.gauge(bays.length ? occ / bays.length : 0, 96, `<span class="gauge-num" style="font-size:20px">${occ}/${bays.length}</span>`)}<div><div class="kpi__k" style="justify-content:flex-start">Bay occupancy</div><div class="kpi__v" style="font-size:30px;margin-top:6px">${bays.length ? Math.round((occ / bays.length) * 100) : 0}%</div><div class="kpi__d mt-1">${bays.length - occ} bay${bays.length - occ === 1 ? '' : 's'} free</div></div></div>
        ${kpi('New bookings · 7 days', 'plus', newB.length, `<b>${pend.length}</b> awaiting approval`, '', spark(newSpark))}
        ${kpi('Conversion rate', 'spark', conv + '<small>%</small>', `${b30} bookings ÷ (${b30} + ${openLeads} open leads), 30 days`)}
      </div>
      <div class="pg pg--side mt-2">
        <div class="pc"><div class="pc__hd"><h3>Revenue by week <small>booked value · 4 weeks back, 4 ahead</small></h3><a href="#reports">Reports</a></div>${bars(weeks.map((w, i) => ({ label: U.parse(w.s).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' }), v: w.v, hi: i === 4 })), { fmt: k, allValues: true, label: 'Revenue by week' })}</div>
        <div class="pc"><div class="pc__hd"><h3>Today <small>${A.fmtShort(t)}</small></h3><a href="#calendar">Day view</a></div>
          <span class="plabel"><span class="n">${drops.length}</span> Drop-offs</span><div class="rows mt-1 mb-3">${drops.length ? drops.map(rowB).join('') : '<p class="pmuted">No drop-offs today.</p>'}</div>
          <span class="plabel"><span class="n">${colls.length}</span> Collections</span><div class="rows mt-1">${colls.length ? colls.map(rowB).join('') : '<p class="pmuted">Nothing to hand back today.</p>'}</div></div>
      </div>
      <div class="pg pg--3 mt-2">
        <div class="pc span-2"><div class="pc__hd"><h3>Upcoming week at a glance <small>capacity ${S.settings().capacity} cars / day</small></h3><a href="#calendar">Open calendar</a></div>
          <div class="week">${wk.map((d) => { const L = S.dayLoad(d); const drp = all.filter((b) => b.date === d).length; return `<button type="button" class="week__d ${d === t ? 'is-today' : ''} ${L.status === 'closed' ? 'is-closed' : ''}" data-act="calday" data-id="${d}" aria-label="${S.fmtDate(d)}: ${L.status === 'closed' ? 'closed' : `${L.booked} of ${L.capacity} bays`}"><small>${days(d)}</small><b>${U.parse(d).getDate()}</b><div class="week__col ${L.status === 'full' ? 'is-full' : ''}"><i style="--v:${L.status === 'closed' ? 0 : Math.min(1, L.booked / L.capacity).toFixed(2)}"></i></div><span>${L.status === 'closed' ? esc(kindLabel(d) || 'Closed') : `${L.booked}/${L.capacity} · ${drp} in`}</span></button>`; }).join('')}</div></div>
        <div class="pc"><div class="pc__hd"><h3>Needs attention</h3></div><div class="rows">
          ${pend.map((b) => `<button class="rowi" data-act="open" data-id="${b.id}"><div class="thumb"><img src="${esc(A.vphoto(A.veh(b.vehicle)))}" alt=""></div><div class="rowi__m"><b>Approve ${esc(b.ref)}</b><span>${esc(cname(b.user))} · ${A.fmtShort(b.date)}</span></div><div class="rowi__r">${A.pill('pending', 'Pending')}</div></button>`).join('')}
          ${pq.map((q) => `<a class="rowi" href="#quotes"><div class="thumb thumb--av">${ic('file', 18)}</div><div class="rowi__m"><b>${esc(q.no)} · ${k(S.quoteTotalOf(q))}</b><span>${esc(cname(q.user))} · valid to ${A.fmtShort(q.valid)}</span></div><div class="rowi__r">${A.pill(q.status)}</div></a>`).join('')}
          ${!pend.length && !pq.length ? '<p class="pmuted">All clear.</p>' : ''}</div></div>
      </div>
      <div class="pg pg--side mt-2">
        <div class="pc"><div class="pc__hd"><h3>Bays right now</h3><a href="#board">Job board</a></div><div class="bays">${bays.map((bay) => { const b = studio.find((x) => x.bay === bay); return `<div class="bay"><div class="bay__img">${b ? `<img src="${esc(A.vphoto(A.veh(b.vehicle)))}" alt="">` : 'Free'}<span class="glass-tag">${esc(bay)}</span></div><div class="bay__bd">${b ? `<b>${esc(A.vname(b.vehicle))}</b><span>${esc(STAGES[b.stage || 0])}</span><div class="kc__bar" style="--v:${A.stageP(b)}"><i></i></div>` : '<b>Available</b><span>Ready for the next car</span>'}</div></div>`; }).join('')}</div></div>
        <div class="pc"><div class="pc__hd"><h3>Live activity</h3><a href="#activity">All</a></div><div class="feed">${feed.map((f, i) => `<div class="feed__i ${Date.now() - f.at < 6e5 ? 'is-new' : ''}"><i></i><span>${esc(f.what)}<small>${esc(f.who)}</small></span><time>${A.ago(f.at)}</time></div>`).join('')}</div></div>
      </div>`;
  };
  /* cars physically at the workshop: in progress, ready, and today's drop-offs and walk-ins */
  function onSite(all, t) {
    const cars = all.filter((b) => A.active(b) || b.status === 'ready' || (b.date === t && ['confirmed', 'pending'].includes(b.status)))
      .sort((a, c) => (c.source === 'Walk-in') - (a.source === 'Walk-in') || (c.stage || 0) - (a.stage || 0));
    const row = (b) => { const v = A.veh(b.vehicle), u = A.user(b.user); const s = A.active(b) ? b.stage || 0 : 0;
      return `<div class="rowi" style="align-items:center"><div class="thumb"><img src="${esc(A.vphoto(v))}" alt=""></div>
        <div class="rowi__m"><b>${esc(A.vname(b.vehicle))}${v.reg ? ` <span class="pmuted">· ${esc(v.reg)}</span>` : ''}${b.source === 'Walk-in' ? ' <span class="tagc tagc--o">Walk-in</span>' : ''}</b>
          <span>${esc(u.name || 'Client')} · ${esc(u.mobile || '')} · ${esc(A.pkgName(b.pkg))}</span>
          <span>${b.status === 'ready' ? 'Ready for collection' : s ? `Stage ${s + 1}/${STAGES.length} · ${esc(STAGES[s])}` : `Arriving ${S.slotTime(b.slot)} · not checked in`}${b.bay ? ' · ' + esc(b.bay) : ''}${b.tech ? ' · ' + esc(first(A.user(b.tech).name)) : ''}</span></div>
        <div class="rowi__r" style="gap:6px">${!b.checkin && ['confirmed', 'pending'].includes(b.status) ? `<a class="btn btn--xs" href="#checkin/${b.id}">${ic('clip', 14)} Check in</a>` : ''}
          <button class="picon picon--sm" data-act="jobcard" data-id="${b.id}" title="Job card" aria-label="Job card for ${esc(b.ref)}">${ic('print', 14)}</button>
          ${u.mobile ? `<button class="picon picon--sm" data-act="tracker" data-id="${b.id}" title="Send the tracker to the client" aria-label="Send tracker to ${esc(u.name || 'client')}">${A.waIcon(14)}</button>` : ''}
          <button class="picon picon--sm" data-act="open" data-id="${b.id}" title="Open" aria-label="Open ${esc(b.ref)}">${ic('arrow', 14)}</button></div></div>`; };
    return `<div class="pc mt-2"><div class="pc__hd"><h3>Cars on site <small>${cars.length} today · walk-ins first</small></h3><button class="btn btn--xs btn--primary" type="button" data-act="bookin">${ic('plus', 14)} Add a walk-in</button></div>
      ${cars.length ? `<div class="rows">${cars.map(row).join('')}</div>` : `<div class="empty-s"><b>No cars on site</b>When a client walks in, press <em>Add a walk-in</em>: their details, vehicle and the work go on the board, and they get a WhatsApp with a live tracker.</div>`}</div>`;
  }
  function rowB(b) {
    return `<button class="rowi" data-act="open" data-id="${b.id}"><div class="thumb"><img src="${esc(A.vphoto(A.veh(b.vehicle)))}" alt=""></div><div class="rowi__m"><b>${esc(A.vname(b.vehicle))}</b><span>${esc(cname(b.user))} · ${esc(A.pkgName(b.pkg))}</span></div><div class="rowi__r">${A.pill(b.status)}</div></button>`;
  }

  /* ======================= LIVE JOB BOARD (Kanban) ======================= */
  const NOTE = ['Moved back to booked.', 'Checked in. Keys, mileage and condition recorded.', 'Inspection complete under studio lighting.', 'Snow foam, iron fallout and clay decontamination done.', 'Machine correction under way.', 'Protection applied panel by panel.', 'Curing under IR lamps.', 'Final quality check under inspection lights.', 'All done — ready for collection.'];
  M.board = () => {
    const t = T(); const lim = addD(t, 7);
    const jobs = live().filter((b) => A.active(b) || (['confirmed', 'pending'].includes(b.status) && !(b.stage > 0)));
    const cols = STAGES.map((name, i) => {
      let list = jobs.filter((b) => (A.active(b) ? b.stage || 0 : 0) === i);
      let more = 0;
      if (i === 0) { list.sort((a, b) => (a.date < b.date ? -1 : 1)); const near = list.filter((b) => b.date <= lim); more = list.length - near.length; list = near; }
      return `<section class="kb__col" data-stage="${i}" aria-label="${esc(name)}"><header class="kb__hd"><span class="n">${String(i + 1).padStart(2, '0')}</span><b>${esc(name)}</b><span class="c">${list.length}</span></header>
        <div class="kb__list">${list.map(kcard).join('')}${more ? `<p class="kb__more">+ ${more} later this month · <a class="link-u" href="#calendar">calendar</a></p>` : ''}${!list.length && !more ? '<p class="kb__more">Drop a car here</p>' : ''}</div></section>`;
    }).join('');
    return head('02', 'Live Job Board', 'Every car, <span class="serif-o">every stage.</span>', 'Drag a card to the next stage (or use “Move to…”). The client’s live tracker updates instantly and WhatsApp opens with the update ready to send.', `<span class="pt-live"><span class="dot-live"></span>${jobs.filter(A.active).length} in workshop</span><button class="btn btn--primary" type="button" data-act="bookin">${ic('plus', 16)} Book a car in</button><button class="btn" type="button" data-act="jobcards">${ic('print', 16)} Print job cards</button><a class="btn" href="#checkin">${ic('clip', 16)} Check in a car</a>`)
      + `<div class="kb" id="kb" aria-describedby="kbHelp">${cols}</div><p class="pmuted" id="kbHelp" style="font-size:12px">Tip: on a phone or tablet, drag with the grip handle ${'⋮⋮'} or use the “Move to…” menu on each card.</p>`;
  };
  function kcard(b) {
    const v = A.veh(b.vehicle), u = A.user(b.user), last = lastUpd(b.id); const s = A.active(b) ? b.stage || 0 : 0;
    return `<article class="kc ${st.fresh === b.id ? 'is-fresh' : ''}" data-id="${b.id}" data-stage="${s}">
      <div class="kc__top"><div class="kc__img"><img src="${esc(A.vphoto(v))}" alt=""></div><div class="kc__m"><b>${esc(A.vname(b.vehicle))}</b><span>${esc(u.name || 'Guest')} · ${esc(b.ref)}</span><span>${esc(A.pkgName(b.pkg))}</span></div>
        <button class="kc__grip" type="button" aria-label="Drag ${esc(b.ref)} to another stage">${A.grip}</button></div>
      <div class="kc__meta">${b.status === 'pending' ? '<span class="tagc tagc--o">Needs approval</span>' : ''}${s === 0 ? `<span class="tagc">${A.fmtShort(b.date)} · ${S.slotTime(b.slot)}</span>` : `<span class="tagc">Due ${A.fmtShort(A.handBack(b))}</span>`}${b.bay ? `<span class="tagc">${esc(b.bay)}</span>` : ''}${b.tech ? `<span class="tagc">${esc(first(A.user(b.tech).name))}</span>` : s > 0 ? '<span class="tagc tagc--o">No tech</span>' : ''}${(u.tags || []).includes('Dealer') ? '<span class="tagc tagc--o">Dealer</span>' : ''}${b.courtesy ? `<span class="tagc">${ic('key', 12)}</span>` : ''}</div>
      ${last && last.note && s > 0 ? `<p class="kc__note">${esc(last.note)}</p>` : ''}
      <div class="kc__bar" style="--v:${(s / LAST).toFixed(3)}"><i></i></div>
      <div class="kc__ft"><label class="sr-only" for="mv_${b.id}">Move ${esc(b.ref)} to stage</label><select class="select" id="mv_${b.id}" data-move="${b.id}">${STAGES.map((n, i) => `<option value="${i}" ${i === s ? 'selected' : ''}>${i === s ? `Move to…` : `${String(i + 1).padStart(2, '0')} ${n}`}</option>`).join('')}</select>
        ${waBtn(b.user, S.waText(b, STAGES[s]), 'picon')}
        <button class="picon" type="button" data-act="snap" data-id="${b.id}" aria-label="Post a stage photo for ${esc(b.ref)}" title="Post photo">${ic('camera', 16)}</button>
        ${b.status === 'ready' ? `<button class="picon" type="button" data-act="collect" data-id="${b.id}" aria-label="Hand back ${esc(b.ref)}" title="Hand back">${ic('check', 16)}</button>` : ''}
        <button class="picon" type="button" data-act="jobcard" data-id="${b.id}" aria-label="Job card for ${esc(b.ref)}" title="Job card">${ic('print', 16)}</button>
        <button class="picon" type="button" data-act="open" data-id="${b.id}" aria-label="Open ${esc(b.ref)}" title="Open booking">${ic('arrow', 16)}</button></div></article>`;
  }
  M.boardAfter = () => {
    const kb = $('#kb'); if (!kb) return;
    let drag = null;
    const cleanup = () => { if (!drag) return; drag.ghost && drag.ghost.remove(); drag.card.classList.remove('is-drag-src'); $$('.kb__col.is-over', kb).forEach((c) => c.classList.remove('is-over')); document.documentElement.classList.remove('is-dragging'); cancelAnimationFrame(drag.raf); drag = null; st.dragging = false; };
    kb.addEventListener('pointerdown', (e) => {
      const card = e.target.closest('.kc'); if (!card || e.button > 0) return;
      const grip = e.target.closest('.kc__grip');
      if (!grip && e.target.closest('select,button,a,input,label')) return;
      if (e.pointerType !== 'mouse' && !grip) return; // touch scrolls; drag via grip
      drag = { card, id: card.dataset.id, from: +card.dataset.stage, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, on: false, pid: e.pointerId, raf: 0 };
      if (grip) e.preventDefault();
      try { card.setPointerCapture(e.pointerId); } catch (er) {}
    });
    const begin = () => {
      const r = drag.card.getBoundingClientRect(); drag.dx = drag.sx - r.left; drag.dy = drag.sy - r.top;
      drag.ghost = drag.card.cloneNode(true); drag.ghost.classList.add('kghost'); drag.ghost.style.width = r.width + 'px'; drag.ghost.removeAttribute('id'); $$('[id]', drag.ghost).forEach((x) => x.removeAttribute('id'));
      document.body.appendChild(drag.ghost); drag.card.classList.add('is-drag-src'); document.documentElement.classList.add('is-dragging'); drag.on = true; st.dragging = true;
      const loop = () => { if (!drag) return; const kr = kb.getBoundingClientRect(); if (drag.x > kr.right - 60) kb.scrollLeft += 14; else if (drag.x < kr.left + 60) kb.scrollLeft -= 14; drag.raf = requestAnimationFrame(loop); };
      drag.raf = requestAnimationFrame(loop);
    };
    kb.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.pid) return;
      drag.x = e.clientX; drag.y = e.clientY;
      if (!drag.on) { if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 6) return; begin(); }
      e.preventDefault();
      drag.ghost.style.left = e.clientX - drag.dx + 'px'; drag.ghost.style.top = e.clientY - drag.dy + 'px';
      const col = document.elementFromPoint(e.clientX, e.clientY); const c = col && col.closest('.kb__col');
      $$('.kb__col', kb).forEach((x) => x.classList.toggle('is-over', x === c && +x.dataset.stage !== drag.from));
      drag.over = c ? +c.dataset.stage : null;
    });
    kb.addEventListener('pointerup', (e) => {
      if (!drag || e.pointerId !== drag.pid) return;
      const d = drag; const was = d.on; cleanup();
      if (was && d.over != null && d.over !== d.from) moveDialog(d.id, d.over);
    });
    kb.addEventListener('pointercancel', cleanup);
    kb.addEventListener('lostpointercapture', () => { if (drag && !drag.on) drag = null; });
    kb.addEventListener('change', (e) => { const s = e.target.closest('[data-move]'); if (!s) return; const to = +s.value; const id = s.dataset.move; const b = S.find('bookings', id); s.value = A.active(b) ? b.stage || 0 : 0; if (to !== +s.value) moveDialog(id, to); });
    kb.addEventListener('keydown', (e) => { const g = e.target.closest('.kc__grip'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); const sel = g.closest('.kc').querySelector('select'); sel && sel.focus(); } });
  };
  function photoField(id) {
    return `<div class="field"><span>Stage photo <span class="pmuted" style="letter-spacing:0;text-transform:none;font-weight:500">(optional — shown to the client)</span></span>
      <label class="upl"><input type="file" accept="image/*" capture="environment" id="${id}File"><span>${ic('camera', 24)}</span><span><b>Take or upload a photo</b><span>From your phone in the bay — resized on the device</span></span><img class="upl__prev" id="${id}Prev" alt="" hidden></label></div>`;
  }
  function bindPhoto(el, id, onSet) {
    const prev = $('#' + id + 'Prev', el);
    const set = (src, data) => { prev.src = src; prev.hidden = false; onSet(data || src); };
    $$('.picker button', el).forEach((b) => b.addEventListener('click', () => { $$('.picker button', el).forEach((x) => x.setAttribute('aria-pressed', x === b)); set(b.dataset.src); }));
    $('#' + id + 'File', el).addEventListener('change', async (e) => { try { const r = await A.imgFile(e.target.files[0], 1000, 0.74); $$('.picker button', el).forEach((x) => x.setAttribute('aria-pressed', 'false')); set(r.preview, r.data); } catch (er) { A.toast('Could not read that file', 'Choose a JPG or PNG photo.'); } });
  }
  function moveDialog(id, to) {
    const b = S.find('bookings', id); if (!b) return; const u = A.user(b.user); let photo = null;
    const from = A.active(b) ? b.stage || 0 : 0;
    const ch = [u.prefs && u.prefs.whatsapp !== false ? 'WhatsApp' : '', S.mailsOn(u) ? 'email' : ''].filter(Boolean).join(' + ') || 'WhatsApp';
    A.modal({
      title: `${esc(STAGES[from])} → <span class="serif-o">${esc(STAGES[to])}</span>`, label: `${b.ref} · ${A.vname(b.vehicle)}`,
      html: `<div class="pf"><label class="field"><span>Note for the client</span><textarea class="textarea" id="mvNote" rows="3">${esc(NOTE[to])}</textarea></label>${photoField('mv')}
        <label class="check mt-2"><input type="checkbox" id="mvWa" ${u.mobile ? 'checked' : 'disabled'}><span>${A.waIcon(16)} Send ${esc(first(u.name) || 'the client')} a WhatsApp update now${u.mobile ? ` <span class="pmuted">(${esc(u.mobile)})</span>` : ' <span class="pmuted">(no mobile on file)</span>'}</span></label>
        <p class="pmuted" style="font-size:12.5px;margin:6px 0 0">The live tracker in My Garage updates straight away${S.mailsOn(u) ? ` and ${esc(first(u.name) || 'the client')} gets an email automatically` : ''}. WhatsApp opens with the message written; press send.</p></div>`,
      actions: `<button class="btn btn--sm" data-close>Cancel</button><button class="btn btn--sm btn--primary" data-ok>${ic('check', 16)} Move &amp; notify</button>`,
      onMount(el, close) {
        bindPhoto(el, 'mv', (p) => (photo = p));
        $('[data-ok]', el).addEventListener('click', () => {
          if (to >= 1 && b.status === 'pending') S.setBooking(b.id, { status: 'confirmed' });
          const note = $('#mvNote', el).value.trim(); const sendWa = $('#mvWa', el).checked && u.mobile;
          st.fresh = b.id; S.setStage(b.id, to, note, photo); close();
          if (sendWa) waOpen(S.waText(S.find('bookings', b.id), STAGES[to]) + (note ? `\n\n${note}` : ''), u.mobile);
          const mailed = to >= 1 && S.mailsOn(u); A.toast(`${b.ref} → ${STAGES[to]}`, [sendWa ? `WhatsApp opened for ${first(u.name)}` : '', mailed ? 'email sent' : '', 'tracker updated live'].filter(Boolean).join(' · ') + '.');
        });
      },
    });
  }
  function snapDialog(id) {
    const b = S.find('bookings', id); if (!b) return; let photo = null;
    A.modal({ title: 'Post a stage photo', label: `${b.ref} · ${STAGES[b.stage || 0]}`,
      html: `<div class="pf">${photoField('sn')}<label class="field"><span>Caption</span><textarea class="textarea" id="snNote" rows="2" placeholder="What are we looking at?"></textarea></label></div>`,
      actions: `<button class="btn btn--sm" data-close>Cancel</button><button class="btn btn--sm btn--primary" data-ok>Post to tracker</button>`,
      onMount(el, close) { bindPhoto(el, 'sn', (p) => (photo = p)); $('[data-ok]', el).addEventListener('click', () => { if (!photo) { A.toast('Add a photo first'); return; } S.postUpdate(b.id, $('#snNote', el).value.trim(), photo); close(); A.toast('Photo posted', `${first(cname(b.user))} can see it in their tracker now.`); }); } });
  }

  /* ======================= BOOKINGS CALENDAR ======================= */
  M.calendar = () => {
    const c = st.cal; const s = S.settings();
    const views = [['bays', 'Bays'], ['day', 'Day'], ['week', 'Week'], ['month', 'Month']];
    const label = c.view === 'month' ? U.parse(c.anchor).toLocaleDateString('en-ZA', { month: 'long', year: 'numeric' }) : c.view === 'week' ? `Week of ${A.fmtShort(monday(c.anchor))}` : c.view === 'day' ? A.fmtD(c.anchor, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : `${A.fmtShort(c.anchor)} – ${A.fmtShort(addD(c.anchor, 13))}`;
    const hrs = Object.entries(s.hours || {}).map(([d, h]) => `${d.slice(0, 1).toUpperCase() + d.slice(1)} ${h}`).join(' · ');
    let body = '';
    if (c.view === 'bays') body = baysView(c.anchor);
    if (c.view === 'day') body = dayView(c.anchor);
    if (c.view === 'week') body = weekView(c.anchor);
    if (c.view === 'month') body = monthView(c.anchor);
    return head('03', 'Bookings Calendar', 'Workshop <span class="serif-o">capacity.</span>', 'Drag a job along the bay timeline to reschedule or move bays. Block out days and set capacity — the booking page and the Concierge read this availability live.')
      + `<div class="tbar"><div class="seg seg--sm" role="group" aria-label="Calendar view">${views.map(([v, l]) => `<button type="button" data-act="calview" data-id="${v}" aria-pressed="${c.view === v}">${l}</button>`).join('')}</div>
        <div class="row" style="gap:6px"><button class="picon" data-act="calnav" data-id="-1" aria-label="Previous">${ic('back', 18)}</button><button class="btn btn--xs" data-act="calnav" data-id="0">Today</button><button class="picon" data-act="calnav" data-id="1" aria-label="Next">${ic('arrow', 18)}</button></div>
        <b class="head" style="font-family:var(--font-display);font-size:18px;letter-spacing:-.02em" aria-live="polite">${esc(label)}</b>
        <span class="grow"></span>
        ${isAdmin() ? `<div class="row" style="gap:8px"><span class="pmuted" style="font-size:13px">Capacity / day</span><button class="picon picon--sm" data-act="cap" data-id="-1" aria-label="Decrease capacity">−</button><b class="num" style="min-width:20px;text-align:center">${s.capacity}</b><button class="picon picon--sm" data-act="cap" data-id="1" aria-label="Increase capacity">+</button></div>` : `<span class="pmuted">Capacity ${s.capacity} / day</span>`}
      </div>${body}
      <div class="legend mt-3"><span><i class="s"></i>In workshop</span><span><i></i>Booked</span><span><i class="o"></i>Full day</span><span><i class="c"></i>Closed · holiday · blocked</span><span>${ic('clock', 14)} ${esc(hrs)}</span></div>
      <div class="notice mt-2">${ic('bolt')}<span><b>Live availability.</b> Changes here (reschedules, blocked days, capacity) feed the public booking page and the AI Concierge instantly via the same availability engine.</span></div>`;
  };
  function baysView(anchor) {
    const N = 14; const ds = Array.from({ length: N }, (_, i) => addD(anchor, i)); const end = ds[N - 1]; const t = T();
    const bays = [...(S.settings().bays || []), 'Unassigned'];
    const jobs = live().filter((b) => b.status !== 'collected').map((b) => ({ b, s: b.date, e: A.handBack(b) })).filter((j) => j.e >= anchor && j.s <= end);
    const rows = bays.map((bay) => {
      const mine = jobs.filter((j) => (bay === 'Unassigned' ? !j.b.bay || !bays.includes(j.b.bay) : j.b.bay === bay)).sort((a, b) => (a.s < b.s ? -1 : 1));
      const lanes = []; mine.forEach((j) => { let l = lanes.findIndex((end2) => end2 < j.s); if (l < 0) { l = lanes.length; lanes.push(''); } lanes[l] = j.e; j.lane = l; });
      const nL = Math.max(1, lanes.length);
      const cells = ds.map((d, i) => `<div class="btl__cell ${S.isClosed(d) ? 'is-closed' : ''} ${d === t ? 'is-today' : ''}" data-d="${d}" data-bay="${esc(bay)}" style="grid-column:${i + 1};grid-row:1 / span ${nL}"></div>`).join('');
      const barsH = mine.map((j) => {
        const si = Math.max(0, ds.indexOf(j.s) < 0 ? (j.s < anchor ? 0 : N) : ds.indexOf(j.s)); const ei = ds.indexOf(j.e) < 0 ? N - 1 : ds.indexOf(j.e);
        const v = A.veh(j.b.vehicle);
        return `<button type="button" class="btl__bar ${A.active(j.b) ? 'is-studio' : ''} ${j.b.status === 'pending' ? 'is-pending' : ''}" data-bar="${j.b.id}" data-off="${ds.indexOf(j.s) < 0 ? -1 : 0}" style="grid-column:${si + 1} / ${ei + 2};grid-row:${j.lane + 1}" aria-label="${esc(j.b.ref)} ${esc(A.vname(j.b.vehicle))}, ${esc(bay)}, ${A.fmtShort(j.s)} to ${A.fmtShort(j.e)}. Arrow keys move it, Enter opens it."><img src="${esc(A.vphoto(v))}" alt=""><div><b>${esc(A.vname(j.b.vehicle))}</b><span>${esc(first(cname(j.b.user)))} · ${esc(j.b.ref)} · ${esc(STAGES[j.b.stage || 0])}</span></div></button>`;
      }).join('');
      return `<div class="btl__bay" style="grid-column:1">${esc(bay)}</div><div style="grid-column:2 / -1;display:grid;grid-template-columns:repeat(${N},minmax(78px,1fr));grid-template-rows:repeat(${nL},76px)">${cells}${barsH}</div>`;
    }).join('');
    return `<div class="btl" id="btl"><div class="btl__grid" style="--days:${N}"><div class="btl__corner">Bay</div>${ds.map((d) => { const L = S.dayLoad(d); return `<div class="btl__hc ${d === t ? 'is-today' : ''} ${L.status === 'closed' ? 'is-closed' : ''}" title="${esc(kindLabel(d))}"><small>${days(d)}</small><b>${U.parse(d).getDate()}</b><small style="color:${L.status === 'full' ? 'var(--orange-ink)' : ''}">${L.status === 'closed' ? esc((kindLabel(d) || 'Closed').split(' ')[0]) : `${L.booked}/${L.capacity}`}</small></div>`; }).join('')}${rows}</div></div>`;
  }
  M.calendarAfter = () => {
    const root = $('#btl'); if (!root) return;
    let drag = null;
    root.addEventListener('pointerdown', (e) => {
      const bar = e.target.closest('.btl__bar'); if (!bar || e.button > 0) return;
      const cell = root.querySelector('.btl__cell'); const cw = cell ? cell.getBoundingClientRect().width : 80;
      const r = bar.getBoundingClientRect();
      drag = { bar, id: bar.dataset.bar, sx: e.clientX, sy: e.clientY, on: false, off: Math.floor((e.clientX - r.left) / cw), dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width, pid: e.pointerId };
      try { bar.setPointerCapture(e.pointerId); } catch (er) {}
    });
    root.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.pid) return;
      if (!drag.on) { if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 6) return; drag.on = true; st.dragging = true; drag.ghost = drag.bar.cloneNode(true); drag.ghost.classList.add('btl__ghost'); drag.ghost.style.width = drag.w + 'px'; document.body.appendChild(drag.ghost); drag.bar.classList.add('is-moving'); document.documentElement.classList.add('is-dragging'); }
      e.preventDefault();
      drag.ghost.style.left = e.clientX - drag.dx + 'px'; drag.ghost.style.top = e.clientY - drag.dy + 'px';
      $$('.btl__cell.is-target', root).forEach((c) => c.classList.remove('is-target'));
      const el = document.elementFromPoint(e.clientX, e.clientY); const c = el && el.closest('.btl__cell');
      const rr = root.getBoundingClientRect(); if (e.clientX > rr.right - 50) root.scrollLeft += 12; else if (e.clientX < rr.left + 170) root.scrollLeft -= 12;
      if (c) { const cs = $$(`.btl__cell[data-bay="${CSS.escape(c.dataset.bay)}"]`, root); const i = cs.indexOf(c); const tgt = cs[Math.max(0, i - drag.off)]; if (tgt) { tgt.classList.add('is-target'); drag.tgt = { d: tgt.dataset.d, bay: tgt.dataset.bay }; } }
      else drag.tgt = null;
    });
    const end = (e, cancel) => {
      if (!drag) return; const d = drag; drag = null; st.dragging = false;
      d.ghost && d.ghost.remove(); d.bar.classList.remove('is-moving'); document.documentElement.classList.remove('is-dragging'); $$('.btl__cell.is-target', root).forEach((c) => c.classList.remove('is-target'));
      if (cancel) return;
      if (!d.on) { openBooking(d.id); return; }
      if (d.tgt) applyMove(d.id, d.tgt.d, d.tgt.bay);
    };
    root.addEventListener('pointerup', (e) => end(e));
    root.addEventListener('pointercancel', (e) => end(e, true));
    root.addEventListener('click', (e) => { if (e.detail === 0) { const bar = e.target.closest('.btl__bar'); if (bar) openBooking(bar.dataset.bar); } });
    root.addEventListener('keydown', (e) => {
      const bar = e.target.closest('.btl__bar'); if (!bar) return;
      const b = S.find('bookings', bar.dataset.bar); const bays = [...(S.settings().bays || []), 'Unassigned'];
      const curBay = b.bay && bays.includes(b.bay) ? b.bay : 'Unassigned';
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); let d = b.date; const dir = e.key === 'ArrowRight' ? 1 : -1; do { d = addD(d, dir); } while (S.isClosed(d)); applyMove(b.id, d, curBay, true); }
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); const i = bays.indexOf(curBay) + (e.key === 'ArrowDown' ? 1 : -1); if (i >= 0 && i < bays.length) applyMove(b.id, b.date, bays[i], true); }
    });
  };
  function applyMove(id, date, bay, keyboard) {
    const b = S.find('bookings', id); if (!b) return;
    const newBay = bay === 'Unassigned' ? null : bay;
    if (date !== b.date && S.isClosed(date)) { A.toast('Workshop closed that day', `${A.fmtShort(date)} is ${kindLabel(date).toLowerCase() || 'closed'} — pick another day.`); return; }
    if (date === b.date && newBay === (b.bay || null)) return;
    if (newBay && newBay !== b.bay) S.setBooking(b.id, { bay: newBay }, `${me.name} moved ${b.ref} to ${newBay}`);
    if (!newBay && b.bay && bay === 'Unassigned') S.setBooking(b.id, { bay: null }, `${me.name} unassigned ${b.ref} from ${b.bay}`);
    if (date !== b.date) {
      S.reschedule(b.id, date, null, me.name);
      const over = S.workingDaysFrom(date, b.days || 1).filter((d) => S.dayLoad(d).booked > S.dayLoad(d).capacity);
      A.toast(`${b.ref} moved to ${A.fmtShort(date)}`, over.length ? `Heads-up: over capacity on ${over.map(A.fmtShort).join(', ')}.` : `${first(cname(b.user))} has been emailed the new date.`);
    } else A.toast(`${b.ref} → ${bay}`, 'Bay updated.');
    if (keyboard) setTimeout(() => { const nb = $(`.btl__bar[data-bar="${id}"]`); nb && nb.focus(); }, 160);
  }
  function dayView(d) {
    const L = S.dayLoad(d); const kd = S.dayKind(d); const jobs = live().filter((b) => b.status !== 'collected' && S.workingDaysFrom(b.date, b.days || 1).includes(d));
    return `<div class="pg pg--side"><div class="pc"><div class="pc__hd"><h3>${jobs.length} job${jobs.length === 1 ? '' : 's'} in the workshop <small>${L.status === 'closed' ? esc(kindLabel(d)) : `${L.booked} of ${L.capacity} bays`}</small></h3></div>
      ${jobs.length ? `<div class="rows">${jobs.map((b) => `<button class="rowi" data-act="open" data-id="${b.id}"><div class="thumb"><img src="${esc(A.vphoto(A.veh(b.vehicle)))}" alt=""></div><div class="rowi__m"><b>${esc(A.vname(b.vehicle))} ${b.date === d ? '<span class="tagc tagc--o">Drop-off ' + S.slotTime(b.slot) + '</span>' : A.handBack(b) === d ? '<span class="tagc tagc--o">Hand-back</span>' : ''}</b><span>${esc(cname(b.user))} · ${esc(A.pkgName(b.pkg))} · ${esc(b.bay || 'No bay')}</span></div><div class="rowi__r">${A.pill(b.status)}</div></button>`).join('')}</div>` : empty('Nothing on', kd === 'open' ? 'This day is open for bookings.' : 'The workshop is closed.')}</div>
      <div class="pc"><div class="pc__hd"><h3>Availability</h3></div><div class="pg" style="gap:14px">
        <div class="frow"><span class="pmuted">Status</span>${L.status === 'closed' ? A.pill('cancelled', kindLabel(d) || 'Closed') : L.status === 'full' ? A.pill('ready', 'Full') : L.status === 'limited' ? A.pill('pending', 'Limited') : A.pill('confirmed', 'Open')}</div>
        <div class="frow"><span class="pmuted">Drop-off slots left</span><b class="num">${S.slotsFor(d).map((x) => x.time).join(', ') || 'None'}</b></div>
        <div class="bar"><i style="--v:${L.capacity ? Math.min(1, L.booked / L.capacity) : 0}"></i></div>
        ${kd === 'sunday' || kd === 'holiday' ? `<p class="pmuted" style="margin:0">${kd === 'holiday' ? esc(holiName(d)) + ' — public holiday.' : 'Closed on Sundays.'}</p>` : `<button class="btn btn--sm ${kd === 'blocked' ? 'btn--primary' : 'btn--danger'}" data-act="block" data-id="${d}">${kd === 'blocked' ? 'Re-open this day' : 'Block out this day'}</button>`}
      </div></div></div>`;
  }
  function weekView(a) {
    const m = monday(a); const ds = Array.from({ length: 7 }, (_, i) => addD(m, i)); const t = T();
    return `<div class="calw">${ds.map((d) => { const L = S.dayLoad(d); const jobs = live().filter((b) => b.status !== 'collected' && S.workingDaysFrom(b.date, b.days || 1).includes(d)).sort((x, y) => (x.date === d ? -1 : 1));
      return `<div class="calw__d ${d === t ? 'is-today' : ''} ${L.status === 'closed' ? 'is-closed' : ''}"><div class="calw__h"><b>${days(d)} ${U.parse(d).getDate()}</b><small>${L.status === 'closed' ? esc(kindLabel(d)) : `${L.booked}/${L.capacity}`}</small></div>
        ${jobs.map((b) => `<button class="calw__ev ${b.date === d ? 'is-drop' : ''}" data-act="open" data-id="${b.id}"><b>${esc(A.veh(b.vehicle).model || '')}</b>${esc(first(cname(b.user)))} · ${b.date === d ? 'drop-off ' + S.slotTime(b.slot) : esc(STAGES[b.stage || 0])}</button>`).join('')}
        <button class="btn btn--xs btn--ghost" style="margin-top:auto" data-act="calday" data-id="${d}">Day view</button></div>`; }).join('')}</div>`;
  }
  function monthView(a) {
    const d0 = U.parse(a); const y = d0.getFullYear(), mo = d0.getMonth(); const fst = new Date(y, mo, 1); const pad = (fst.getDay() + 6) % 7;
    const start = U.iso(U.addDays(fst, -pad)); const t = T(); const cap = S.settings().capacity;
    const cells = Array.from({ length: 42 }, (_, i) => addD(start, i));
    return `<div class="calm">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((x) => `<div class="calm__h">${x}</div>`).join('')}${cells.map((d) => { const L = S.dayLoad(d); const drops = live().filter((b) => b.date === d && b.status !== 'collected');
      return `<button type="button" class="calm__d ${U.parse(d).getMonth() !== mo ? 'is-out' : ''} ${d === t ? 'is-today' : ''} ${L.status === 'closed' ? 'is-closed' : ''}" data-act="calday" data-id="${d}" aria-label="${S.fmtDate(d)} — ${L.status === 'closed' ? 'closed' : `${L.booked} of ${L.capacity} booked`}"><span class="calm__n">${U.parse(d).getDate()}<small>${L.status === 'closed' ? esc(kindLabel(d).split(' ')[0]) : L.status === 'full' ? 'Full' : ''}</small></span>${drops.slice(0, 2).map((b) => `<span class="calm__ev">${esc(A.veh(b.vehicle).model || '')}</span>`).join('')}${drops.length > 2 ? `<span class="calm__ev is-cont">+${drops.length - 2} more</span>` : ''}
        ${L.status !== 'closed' ? `<span class="calm__load ${L.status === 'full' ? 'is-full' : ''}" style="--cap:${cap}">${Array.from({ length: cap }, (_, i) => `<i class="${i < L.booked ? 'on' : ''}"></i>`).join('')}</span>` : ''}</button>`; }).join('')}</div>`;
  }

  /* ======================= BOOKING MANAGEMENT ======================= */
  M.bookings = () => {
    const f = st.bk.f; const q = st.bk.q.toLowerCase();
    const F = [['active', 'Active'], ['pending', 'Pending'], ['confirmed', 'Confirmed'], ['in-studio', 'In workshop'], ['ready', 'Ready'], ['collected', 'Collected'], ['cancelled', 'Cancelled'], ['all', 'All']];
    const all = S.all('bookings');
    const match = (b) => (f === 'all' || (f === 'active' ? !['collected', 'cancelled'].includes(b.status) : b.status === f)) && (!q || [b.ref, cname(b.user), A.vname(b.vehicle), A.pkgName(b.pkg), A.veh(b.vehicle).reg].join(' ').toLowerCase().includes(q));
    const list = all.filter(match).sort((a, b) => (a.date < b.date ? (f === 'collected' ? 1 : -1) : (f === 'collected' ? -1 : 1)));
    return head('04', 'Booking Management', 'Every <span class="serif-o">reservation.</span>', 'Approve, reschedule, assign a technician and bay, check in and convert to a job.', `<a class="btn" href="/reserve/" target="_blank" rel="noopener">${ic('plus', 16)} New booking</a><button class="btn" data-act="csvb">${ic('download', 16)} CSV</button>`)
      + `<div class="tbar"><div class="search grow">${ic('search', 18)}<label class="sr-only" for="bkQ">Search bookings</label><input class="input" id="bkQ" placeholder="Search ref, client, car, reg…" value="${esc(st.bk.q)}"></div></div>
      <div class="chips mb-3" role="group" aria-label="Filter by status">${F.map(([id, l]) => `<button class="chip" data-act="bkf" data-id="${id}" aria-pressed="${f === id}">${l} <span class="cnt">${all.filter((b) => id === 'all' || (id === 'active' ? !['collected', 'cancelled'].includes(b.status) : b.status === id)).length}</span></button>`).join('')}</div>
      ${list.length ? `<div class="ptbl-wrap"><table class="ptbl"><thead><tr><th>Ref</th><th>Client &amp; vehicle</th><th>Package</th><th>Drop-off</th><th>Hand-back</th><th>Bay · Tech</th><th class="r">Total</th><th>Status</th></tr></thead><tbody>${list.map((b) => `<tr data-open="${b.id}" tabindex="0" aria-label="Open ${esc(b.ref)}"><td><b>${esc(b.ref)}</b><br><span class="pmuted" style="font-size:12px">${esc(b.source || '')}</span></td><td><div style="display:flex;gap:12px;align-items:center"><div class="thumb" style="width:44px;height:44px"><img src="${esc(A.vphoto(A.veh(b.vehicle)))}" alt=""></div><div><b>${esc(cname(b.user))}</b><br><span class="pmuted">${esc(A.vname(b.vehicle))}</span></div>${waBtn(b.user, S.waText(b, b.status === 'collected' ? 'collected' : b.status === 'cancelled' ? 'cancellation' : undefined))}</div></td><td>${esc(A.pkgName(b.pkg))}${(b.addons || []).length ? `<br><span class="pmuted" style="font-size:12px">+${b.addons.length} add-on${b.addons.length > 1 ? 's' : ''}</span>` : ''}</td><td class="mono">${A.fmtShort(b.date)}<br><span class="pmuted">${S.slotTime(b.slot)}</span></td><td class="mono">${A.fmtShort(A.handBack(b))}</td><td>${esc(b.bay || '—')}<br><span class="pmuted">${b.tech ? esc(first(A.user(b.tech).name)) : '—'}</span></td><td class="r"><b class="num">${A.money(b.total, b.from)}</b></td><td>${A.pill(b.status)}</td></tr>`).join('')}</tbody></table></div>` : empty('No bookings match', 'Try another filter or search.')}`;
  };
  M.bookingsAfter = () => {
    const q = $('#bkQ'); if (q) { q.addEventListener('input', () => { st.bk.q = q.value; const pos = q.selectionStart; render('bookings'); const n = $('#bkQ'); n.focus(); n.setSelectionRange(pos, pos); }); }
    view.querySelectorAll('tr[data-open]').forEach((tr) => tr.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openBooking(tr.dataset.open); } }));
  };
  function openBooking(id) {
    const b = S.find('bookings', id); if (!b) return; const u = A.user(b.user); const v = A.veh(b.vehicle); const P = AG.pkg(b.pkg) || {};
    const techs = S.staff(); const bays = S.settings().bays || []; const inv = S.where('invoices', (i) => i.booking === b.id)[0];
    const adds = (b.addons || []).map((a) => AG.addon(a)).filter(Boolean);
    const car = b.courtesy && AG.FLEET.find((f) => f.id === b.courtesy);
    A.modal({
      title: `${esc(A.vname(b.vehicle))} <span class="serif-o">${esc(b.ref)}</span>`, label: `${A.STATUS[b.status] ? A.STATUS[b.status][0] : b.status} · ${b.source || 'Website'}`, wide: true,
      html: `<div class="pg pg--side" style="gap:22px"><div class="pg" style="gap:16px;align-content:start">
          <div class="car-hero" style="min-height:220px"><img src="${esc(A.vphoto(v))}" alt=""><div class="car-hero__in" style="display:block"><span class="plabel">${esc(P.name || '')}</span><div class="row mt-1">${A.pill(b.status)}${b.stage ? `<span class="glass-tag">${esc(STAGES[b.stage])}</span>` : ''}</div></div></div>
          <dl class="kvs"><dt>Drop-off</dt><dd>${A.fmtD(b.date, { weekday: 'short', day: 'numeric', month: 'short' })} · ${S.slotTime(b.slot)}</dd><dt>Est. hand-back</dt><dd>${A.fmtShort(A.handBack(b))} (${b.days || 1} working day${(b.days || 1) > 1 ? 's' : ''})</dd><dt>Add-ons</dt><dd>${adds.map((a) => esc(a.name)).join(', ') || '—'}</dd><dt>Courtesy car</dt><dd>${car ? esc(car.name) : '—'}</dd><dt>Total</dt><dd><b class="num">${A.money(b.total, b.from)}</b></dd><dt>Invoice</dt><dd>${inv ? `${esc(inv.no)} · ${esc(inv.status)}` : '—'}</dd></dl>
          <div class="pf pf--2"><label class="field"><span>Technician</span><select class="select" id="bmTech"><option value="">Unassigned</option>${techs.map((t2) => `<option value="${t2.id}" ${b.tech === t2.id ? 'selected' : ''}>${esc(t2.name)}</option>`).join('')}</select></label>
            <label class="field"><span>Bay</span><select class="select" id="bmBay"><option value="">No bay</option>${bays.map((x) => `<option ${b.bay === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label></div>
          <div class="pf pf--2"><label class="field"><span>Drop-off date</span><input class="input" type="date" id="bmDate" value="${b.date}"></label><label class="field"><span>Slot</span><select class="select" id="bmSlot"><option value="morning" ${b.slot === 'morning' ? 'selected' : ''}>Morning · 08:00</option><option value="afternoon" ${b.slot === 'afternoon' ? 'selected' : ''}>Afternoon · 13:00</option></select></label></div>
          <label class="field"><span>Internal notes</span><textarea class="textarea" id="bmNotes" rows="3" placeholder="Visible to the team only">${esc(b.notes || '')}</textarea></label>
          <div class="row"><button class="btn btn--sm btn--primary" data-x="save">${ic('check', 14)} Save changes</button></div>
        </div>
        <div class="pg" style="gap:16px;align-content:start">
          <div class="pc pc--panel"><div class="pc__hd" style="margin-bottom:10px"><h3>${esc(u.name || 'Guest')}</h3>${(u.tags || []).map((t2) => `<span class="tagc tagc--o">${esc(t2)}</span>`).join('')}</div>
            <p class="pmuted" style="margin:0 0 12px">${esc(u.mobile || '')}<br>${esc(u.email || '')}</p>
            <div class="row"><a class="btn btn--xs" href="tel:${esc((u.mobile || '').replace(/\s/g, ''))}">${ic('phone', 14)} Call</a><a class="btn btn--xs btn--wa" href="${S.waLink(S.waText(b), u.mobile)}" target="_blank" rel="noopener">${A.waIcon(14)} WhatsApp</a><a class="btn btn--xs" href="#clients/${b.user}" data-close>Profile</a></div></div>
          <div class="pc pc--panel"><div class="pc__hd" style="margin-bottom:10px"><h3>Actions</h3></div><div class="pg" style="gap:8px">
            ${b.status === 'pending' ? `<button class="btn btn--sm btn--primary btn--block" data-x="approve">${ic('check', 14)} Approve booking</button>` : ''}
            ${['confirmed', 'pending'].includes(b.status) ? `<a class="btn btn--sm btn--block" href="#checkin/${b.id}" data-close>${ic('clip', 14)} Check in (inspection form)</a><button class="btn btn--sm btn--block" data-x="job">${ic('board', 14)} Convert to job</button>` : ''}
            ${b.status === 'in-studio' ? `<button class="btn btn--sm btn--block" data-x="ready">${ic('check', 14)} Mark ready for collection</button>` : ''}
            ${b.status === 'ready' ? `<button class="btn btn--sm btn--primary btn--block" data-x="collect">${ic('key', 14)} Hand back &amp; issue warranty</button>` : ''}
            ${!inv && b.status !== 'cancelled' ? `<button class="btn btn--sm btn--block" data-x="invoice">${ic('file', 14)} Raise invoice</button>` : ''}
            <a class="btn btn--sm btn--block" href="/my-garage/?ref=${esc(b.ref)}" target="_blank" rel="noopener">${ic('track', 14)} Open client tracker</a>
            <button class="btn btn--sm btn--block" data-x="jobcard">${ic('print', 14)} Job card (print / PDF)</button>
            ${u.mobile ? `<button class="btn btn--sm btn--block btn--wa" data-x="tracker">${A.waIcon(14)} Send tracker to client</button>` : ''}
            <button class="btn btn--sm btn--block" data-x="copy">${ic('copy', 14)} Copy tracking link</button>
            ${!['cancelled', 'collected'].includes(b.status) ? `<button class="btn btn--sm btn--block btn--danger" data-x="cancel">Cancel booking</button>` : ''}
          </div></div></div></div>`,
      onMount(el, close) {
        el.addEventListener('click', async (e) => {
          const x = e.target.closest('[data-x]'); if (!x) return; const a = x.dataset.x;
          if (a === 'save') {
            const patch = { tech: $('#bmTech', el).value || null, bay: $('#bmBay', el).value || null, notes: $('#bmNotes', el).value };
            const nd = $('#bmDate', el).value, ns = $('#bmSlot', el).value;
            S.setBooking(b.id, patch, `${me.name} updated ${b.ref} (tech, bay, notes)`);
            if (nd && (nd !== b.date || ns !== b.slot)) { if (S.isClosed(nd)) { A.toast('Workshop closed that day', 'Choose another date.'); return; } S.reschedule(b.id, nd, ns, me.name); }
            close(); A.toast('Booking saved', b.ref);
          }
          if (a === 'approve') { S.setBooking(b.id, { status: 'confirmed' }, `${me.name} approved ${b.ref}`); S.queue('whatsapp', S.find('bookings', b.id), 'confirmation'); S.setBooking(b.id, {}); close(); if (u.mobile) waOpen(S.waText(S.find('bookings', b.id)), u.mobile); A.toast('Approved', u.mobile ? `WhatsApp opened with ${first(u.name)}’s confirmation.` : 'Booking confirmed.'); }
          if (a === 'jobcard') { jobCard(b.id); }
          if (a === 'tracker') { sendTracker(b.id); }
          if (a === 'job') { close(); moveDialog(b.id, 1); }
          if (a === 'ready') { close(); moveDialog(b.id, LAST); }
          if (a === 'collect') { close(); collect(b.id); }
          if (a === 'invoice') { const i = S.createInvoice(b.id); close(); A.toast('Invoice raised', `${i.no} · ${AG.fmt(i.amount)}`); }
          if (a === 'copy') { const l = S.trackLink(b); (navigator.clipboard ? navigator.clipboard.writeText(l) : Promise.reject()).then(() => A.toast('Tracking link copied', l)).catch(() => A.toast('Tracking link', l, 8000)); }
          if (a === 'cancel') { if (await A.confirm(`Cancel ${b.ref}?`, `${esc(u.name || 'The client')} gets a WhatsApp to let them know.`, 'Cancel booking', true)) { S.cancelBooking(b.id, me.name); close(); if (u.mobile) waOpen(S.waText(S.find('bookings', b.id), 'cancellation'), u.mobile); A.toast('Booking cancelled', b.ref); } }
        });
      },
    });
  }

  /* ======================= WHATSAPP · BOOK A CAR IN · JOB CARDS ======================= */
  /* a small WhatsApp button for any client with a mobile number */
  function waBtn(uid, text, cls) { const u = A.user(uid) || {}; if (!u.mobile) return ''; return `<a class="${cls || 'picon picon--sm'} btn--wa" href="${S.waLink(text || `Hi ${first(u.name)}, `, u.mobile)}" target="_blank" rel="noopener" aria-label="WhatsApp ${esc(u.name || 'the client')}" title="WhatsApp ${esc(first(u.name) || 'client')}">${A.waIcon(15)}</a>`; }
  function waOpen(text, mobile) { const w = window.open(S.waLink(text, mobile), '_blank', 'noopener'); if (!w) A.toast('Allow pop-ups to open WhatsApp', 'Or use the WhatsApp button on the booking.'); }

  function bookIn() {
    const pk = AG.allPackages(); const t = T();
    const opt = (v, l, sel) => `<option value="${esc(v)}" ${sel ? 'selected' : ''}>${esc(l)}</option>`;
    A.modal({
      title: 'Book a car <span class="serif-o">in</span>', label: 'Walk-in, phone or WhatsApp booking', wide: true,
      html: `<form class="pf" id="biForm" novalidate>
        <p class="plabel"><span class="n">01</span> Client</p>
        <div class="pf pf--3"><label class="field"><span>Full name *</span><input class="input" name="name" autocomplete="off" placeholder="First and last name"></label>
          <label class="field"><span>Mobile *</span><input class="input" name="mobile" type="tel" placeholder="072 555 0142"></label>
          <label class="field"><span>Email</span><input class="input" name="email" type="email" placeholder="Optional"></label></div>
        <div id="biKnown" class="notice" style="display:none;margin:-4px 0 6px;font-size:13px;flex-direction:column;align-items:flex-start;gap:6px"></div>
        <p class="plabel mt-2"><span class="n">02</span> Vehicle</p>
        <div class="pf pf--3"><label class="field"><span>Make *</span><input class="input" name="make" placeholder="BMW"></label>
          <label class="field"><span>Model *</span><input class="input" name="model" placeholder="X5 M Sport"></label>
          <label class="field"><span>Year</span><input class="input" name="year" inputmode="numeric" placeholder="${new Date().getFullYear()}"></label>
          <label class="field"><span>Registration</span><input class="input" name="reg" placeholder="ND 123-456"></label>
          <label class="field"><span>Colour</span><input class="input" name="colour" placeholder="Black"></label>
          <label class="field"><span>Size</span><select class="select" name="size">${AG.SIZES.map((z) => opt(z.id, `${z.label} · ${z.hint}`, z.id === 'sedan')).join('')}</select></label></div>
        <p class="plabel mt-2"><span class="n">03</span> Work</p>
        <div class="pf pf--2"><label class="field"><span>Package *</span><select class="select" name="pkg">${AG.SERVICES.map((sv) => `<optgroup label="${esc(sv.name)}">${sv.packages.map((x) => opt(x.id, x.name.replace(/^PPF — /, 'PPF · ')))}</optgroup>`).join('')}</select></label>
          <label class="field"><span>Price for this car</span><input class="input" id="biPrice" readonly></label></div>
        <div class="field"><span>Add-ons</span><div class="chips">${AG.ADDONS.map((a) => `<label class="chip"><input type="checkbox" name="addons" value="${a.id}" style="margin-right:6px">${esc(a.name)}${a.price ? ' · ' + AG.fmt(a.price) : ' · on quote'}</label>`).join('')}</div></div>
        <p class="plabel mt-2"><span class="n">04</span> When</p>
        <div class="pf pf--3"><label class="field"><span>Drop-off date</span><input class="input" type="date" name="date" value="${t}"></label>
          <label class="field"><span>Slot</span><select class="select" name="slot">${opt('morning', 'Morning · 08:00', true)}${opt('afternoon', 'Afternoon · 13:00')}</select></label>
          <label class="field"><span>Bay</span><select class="select" name="bay"><option value="">No bay yet</option>${(S.settings().bays || []).map((x) => opt(x, x)).join('')}</select></label></div>
        <label class="check"><input type="checkbox" name="here" checked><span>The car is here now: put it straight on the job board and open the check-in</span></label>
        <label class="check"><input type="checkbox" name="wa" checked><span>${A.waIcon(16)} Send the client their booking confirmation on WhatsApp</span></label>
        <label class="field"><span>Notes for the job card</span><textarea class="textarea" name="notes" rows="2" placeholder="Client requests, existing marks, keys, accessories left in the car"></textarea></label>
        <p class="ferr" aria-live="assertive"></p></form>`,
      actions: `<button class="btn btn--sm" data-close>Cancel</button><button class="btn btn--sm btn--primary" data-ok>${ic('check', 16)} Book in</button>`,
      onMount(el, close) {
        const f = $('#biForm', el);
        const price = () => { const v = Object.fromEntries(new FormData(f).entries()); const ad = $$('input[name=addons]:checked', f).map((c) => c.value); const q = S.quoteTotal(v.pkg, ad, v.size); $('#biPrice', el).value = q.total ? (q.from ? 'From ' : '') + AG.fmt(q.total) + (q.from ? ' · confirmed on inspection' : '') : 'Quoted after inspection'; };
        f.addEventListener('input', price); f.addEventListener('change', price); price();
        const known = () => {
          const box = $('#biKnown', el); const u = S.userByContact(f.elements.mobile.value);
          if (!u) { box.style.display = 'none'; box.innerHTML = ''; return; }
          const typed = f.elements.name.value.trim(); const same = !typed || typed.toLowerCase() === (u.name || '').trim().toLowerCase();
          box.style.display = 'flex';
          box.innerHTML = `<b>This mobile number already belongs to ${esc(u.name)}${u.email ? ' (' + esc(u.email) + ')' : ''}.</b>
            <label class="check" style="margin:0"><input type="radio" name="who" value="existing" ${same ? 'checked' : ''}><span>Book for ${esc(u.name)}: the booking, updates and emails go on their record</span></label>
            <label class="check" style="margin:0"><input type="radio" name="who" value="new" ${same ? '' : 'checked'}><span>This is a different person${typed && !same ? ' (' + esc(typed) + ')' : ''}: create a new client with this number</span></label>`;
          if (same && !typed) f.elements.name.value = u.name || '';
          if (same && !f.elements.email.value && u.email) f.elements.email.value = u.email;
        };
        f.elements.mobile.addEventListener('blur', known); f.elements.name.addEventListener('blur', known);
        $('[data-ok]', el).addEventListener('click', () => {
          const v = Object.fromEntries(new FormData(f).entries()); const errEl = $('.ferr', f);
          const mob = (v.mobile || '').replace(/[\s-]/g, '');
          if ((v.name || '').trim().split(/\s+/).length < 2) { errEl.textContent = 'Enter the client’s first and last name.'; return; }
          if (!/^(\+?27|0)\d{9}$/.test(mob)) { errEl.textContent = 'Enter a South African mobile number.'; return; }
          if (!v.make.trim() || !v.model.trim()) { errEl.textContent = 'Enter the vehicle make and model.'; return; }
          if (S.isClosed(v.date) && !v.here) { errEl.textContent = 'The workshop is closed on that date. Choose another day.'; return; }
          const P = AG.pkg(v.pkg);
          const known1 = S.userByContact(v.mobile);
          if (known1 && !v.who) { known(); errEl.textContent = `This mobile number belongs to ${known1.name}. Choose whether the booking is for them or for a new client.`; return; }
          const existing = known1 && v.who !== 'new' ? known1 : null;
          st.quiet = Date.now(); const b = S.createBooking({ staff: true, vehicle: { make: v.make.trim(), model: v.model.trim(), year: +v.year || '', reg: v.reg.trim(), colour: v.colour.trim(), size: v.size }, vehicleId: null,
            service: P ? P.service : '', pkg: v.pkg, addons: $$('input[name=addons]:checked', f).map((c) => c.value), date: v.date, slot: v.slot, courtesy: null, collection: false,
            contact: { name: (existing && existing.name) || v.name.trim(), mobile: v.mobile.trim(), email: v.email.trim(), pref: 'whatsapp', notes: v.notes.trim() }, confirmVia: ['whatsapp'], source: 'Walk-in', newClient: known1 && !existing });
          S.setBooking(b.id, { bay: v.bay || null, notes: v.notes.trim() }, `${me.name} booked in ${b.ref} (${v.make} ${v.model})`);
          close();
          if (v.wa && v.mobile) waOpen(S.waText(S.find('bookings', b.id)), v.mobile);
          A.toast(`${b.ref} booked in`, `${v.make} ${v.model} · ${P ? P.name : ''}`);
          if (v.here) app.go('checkin/' + b.id); else render(location.hash.slice(1).split('/')[0] || 'dashboard');
        });
      },
    });
  }

  function jobCardHTML(b) {
    const u = A.user(b.user), v = A.veh(b.vehicle), P = AG.pkg(b.pkg) || {}; const c = b.checkin || {};
    const adds = (b.addons || []).map((a) => AG.addon(a)).filter(Boolean);
    const ups = S.where('updates', (x) => x.booking === b.id).sort((a, c2) => a.at - c2.at);
    const tech = b.tech ? A.user(b.tech).name : ''; const B = AG.BIZ;
    const row = (k, val) => `<tr><th style="width:32%">${esc(k)}</th><td>${val || '—'}</td></tr>`;
    const dt = (ms) => new Date(ms).toLocaleString('en-ZA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    return `<div class="prt" style="page-break-after:always">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:20px"><div><img src="/wp-content/uploads/argentum/assets/brand/logo-on-light.png" style="height:46px" alt=""><p style="margin:6px 0 0;font-size:11px;color:#555">${esc(B.address)} · ${esc(B.phone)} · ${esc(B.email)}</p></div>
        <div style="text-align:right"><h1 style="margin:0">Job card</h1><p style="margin:2px 0;font-size:15px"><b>${esc(b.ref)}</b></p><p style="margin:0;font-size:11px;color:#555">Printed ${dt(Date.now())}</p></div></div>
      <table><tbody>
        ${row('Client', `${esc(u.name || '')}<br>${esc(u.mobile || '')}${u.email ? ' · ' + esc(u.email) : ''}`)}
        ${row('Vehicle', `${esc([v.year, v.make, v.model].filter(Boolean).join(' '))}${v.colour ? ' · ' + esc(v.colour) : ''}${v.reg ? ' · <b>' + esc(v.reg) + '</b>' : ''} · ${esc((AG.SIZES.find((z) => z.id === v.size) || {}).label || '')}`)}
        ${row('Package', esc(P.name || ''))}
        ${row('Add-ons', adds.map((a) => esc(a.name) + (a.price ? ' (' + AG.fmt(a.price) + ')' : ' (on quote)')).join('<br>'))}
        ${row('Estimate', b.total ? (b.from ? 'From ' : '') + AG.fmt(b.total) + (b.from ? ', confirmed on inspection' : '') : 'Quoted after inspection')}
        ${row('Drop-off', `${A.fmtD(b.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · ${S.slotTime(b.slot)}`)}
        ${row('Est. hand-back', A.fmtD(A.handBack(b), { weekday: 'long', day: 'numeric', month: 'long' }))}
        ${row('Bay · technician', [b.bay, tech].filter(Boolean).map(esc).join(' · '))}
        ${row('Current stage', `${esc(STAGES[b.stage || 0])} · ${esc(A.STATUS[b.status] ? A.STATUS[b.status][0] : b.status)}`)}
        ${row('Source', esc(b.source || 'Website'))}
        ${row('Notes', esc(b.notes || '').replace(/\n/g, '<br>'))}
      </tbody></table>
      <h2 style="font-size:15px;margin:18px 0 4px">Check-in</h2>
      ${c.at ? `<table><tbody>${row('Checked in', `${dt(c.at)}${c.by ? ' by ' + esc(c.by) : ''}`)}${row('Mileage', c.km ? Number(c.km).toLocaleString('en-ZA') + ' km' : '')}${row('Fuel', esc(c.fuel || ''))}${row('Checklist', (c.checks || []).map(esc).join(' · '))}${row('Existing damage', (c.damage || []).map((m, i) => `${i + 1}. ${esc(m.type)}${m.note ? ' (' + esc(m.note) + ')' : ''}`).join('<br>') || 'None recorded')}${row('Signed by client', esc(c.signedBy || ''))}</tbody></table>
        ${(c.photos || []).length ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">${c.photos.slice(0, 6).map((ph) => `<img src="${ph}" style="width:110px;height:80px;object-fit:cover;border:1px solid #ddd" alt="">`).join('')}</div>` : ''}
        ${c.signature ? `<img src="${c.signature}" alt="Client signature" style="height:60px;margin-top:8px;border-bottom:1px solid #999">` : ''}`
      : '<p style="font-size:12px;color:#555;margin:4px 0">Not checked in yet. Mileage ______ km · Fuel ______ · Existing damage: ________________________________</p>'}
      <h2 style="font-size:15px;margin:18px 0 4px">Work log</h2>
      <table><thead><tr><th>When</th><th>Stage</th><th>By</th><th>Note</th></tr></thead><tbody>${ups.length ? ups.map((x) => `<tr><td>${dt(x.at)}</td><td>${esc(STAGES[x.stage] || '')}</td><td>${esc(x.by || '')}</td><td>${esc(x.note || '')}</td></tr>`).join('') : '<tr><td colspan="4">No stage updates yet.</td></tr>'}</tbody></table>
      <h2 style="font-size:15px;margin:18px 0 4px">Stages</h2>
      <table><tbody>${STAGES.map((n, i) => `<tr><td style="width:24px">${i <= (b.stage || 0) && A.active(b) ? '✔' : '☐'}</td><td>${String(i + 1).padStart(2, '0')} ${esc(n)}</td><td style="width:30%">Initials ________</td></tr>`).join('')}</tbody></table>
      <div style="display:flex;gap:30px;margin-top:26px;font-size:12px"><div style="flex:1">Technician sign-off<br><br>______________________________</div><div style="flex:1">Quality check<br><br>______________________________</div><div style="flex:1">Client collection<br><br>______________________________</div></div>
    </div>`;
  }
  function sendTracker(id) {
    const b = S.find('bookings', id); if (!b) return; const u = A.user(b.user); if (!u.mobile) return A.toast('No mobile on file', 'Add the client’s mobile number first.');
    const s = A.active(b) ? STAGES[b.stage || 0] : b.status === 'ready' ? 'Ready for collection' : 'Booked';
    waOpen(`Hi ${first(u.name)}, follow your ${A.vname(b.vehicle)} live at Argentum Bespoke Motorworks.\nRef: ${b.ref}\nNow: ${s}\n\nYour tracker (the vehicle, the work and every update): ${S.trackLink(b)}`, u.mobile);
    S.log(`${me.name} sent the tracker for ${b.ref} to ${u.name}`);
  }
  function jobCard(id) { const b = S.find('bookings', id); if (!b) return; A.printHTML(jobCardHTML(b)); S.log(`${me.name} printed the job card for ${b.ref}`); }
  function jobCards() {
    const jobs = live().filter((b) => A.active(b) || (b.status === 'confirmed' && b.date === T())).sort((a, c) => (a.date < c.date ? -1 : 1));
    if (!jobs.length) return A.toast('No open jobs', 'Book a car in or check one in first.');
    A.printHTML(jobs.map(jobCardHTML).join('')); S.log(`${me.name} printed ${jobs.length} job card${jobs.length > 1 ? 's' : ''}`);
  }
  async function collect(id) {
    const b = S.find('bookings', id); if (!b) return;
    if (!(await A.confirm(`Hand back ${b.ref}?`, `Marks the job collected, issues the 1-year warranty certificate, raises the invoice if needed and opens a thank-you WhatsApp to ${esc(first(cname(b.user)))}.`, 'Hand back'))) return;
    S.collect(id); const cu = A.user(b.user);
    if (cu.mobile) waOpen(`Hi ${first(cu.name)}, thank you for trusting Argentum Bespoke Motorworks with your ${A.vname(b.vehicle)}. Your 1-year warranty certificate is in My Garage: ${S.trackLink(b)}\n\nIf you are happy with the work, a Google review would mean a lot to the team.`, cu.mobile);
    A.toast('Handed back', `${A.vname(b.vehicle)} · warranty issued.`);
  }

  /* ======================= VEHICLE CHECK-IN ======================= */
  const FUEL = ['Empty', '1/8', '1/4', '3/8', '1/2', '5/8', '3/4', '7/8', 'Full'];
  const DMG = ['Stone chip', 'Scratch', 'Dent', 'Scuff', 'Swirl marks', 'Kerbed wheel', 'Crack'];
  const carSVG = (marks) => `<svg viewBox="0 0 300 560" role="img" aria-label="Vehicle outline, top view. Click to mark existing damage." id="ciSvg">
    <text class="lbl" x="150" y="16">FRONT</text><text class="lbl" x="150" y="556">REAR</text><text class="lbl" x="14" y="284" transform="rotate(-90 14 284)">LEFT</text><text class="lbl" x="288" y="284" transform="rotate(90 288 284)">RIGHT</text>
    <rect class="body" x="62" y="30" width="176" height="500" rx="74"/>
    <rect class="detail" x="44" y="108" width="20" height="70" rx="8"/><rect class="detail" x="236" y="108" width="20" height="70" rx="8"/><rect class="detail" x="44" y="378" width="20" height="70" rx="8"/><rect class="detail" x="236" y="378" width="20" height="70" rx="8"/>
    <path class="detail" d="M84 70 Q150 44 216 70"/><path class="detail" d="M96 120 L204 120"/>
    <path class="glass" d="M86 170 Q150 146 214 170 L204 226 Q150 214 96 226 Z"/>
    <rect class="glass" x="98" y="236" width="104" height="128" rx="14"/>
    <path class="glass" d="M96 376 Q150 386 204 376 L212 420 Q150 438 88 420 Z"/>
    <path class="detail" d="M70 210 L52 200 L52 226 L70 228"/><path class="detail" d="M230 210 L248 200 L248 226 L230 228"/>
    <path class="detail" d="M64 300 L236 300"/><path class="detail" d="M90 480 Q150 506 210 480"/>
    <g id="ciMarks">${(marks || []).map((m, i) => `<g class="mk"><circle cx="${m.x}" cy="${m.y}" r="11"/><text x="${m.x}" y="${m.y}">${i + 1}</text></g>`).join('')}</g></svg>`;
  M.checkin = (param) => {
    if (param) st.ci.id = param;
    const t = T();
    const cands = live().filter((b) => (['confirmed', 'pending'].includes(b.status) && b.date <= addD(t, 3)) || (A.active(b) && !b.checkin)).sort((a, b) => (a.date < b.date ? -1 : 1));
    const b = S.find('bookings', st.ci.id) || cands[0]; if (b) st.ci.id = b.id;
    const pick = `<label class="field" style="max-width:520px"><span>Booking</span><select class="select" id="ciPick">${(b && !cands.includes(b) ? [b, ...cands] : cands).map((x) => `<option value="${x.id}" ${b && x.id === b.id ? 'selected' : ''}>${esc(x.ref)} · ${esc(A.vname(x.vehicle))} · ${esc(cname(x.user))} · ${A.fmtShort(x.date)}</option>`).join('')}</select></label>`;
    const hd = head('05', 'Vehicle Check-in', 'Digital <span class="serif-o">inspection.</span>', 'Record mileage, fuel and existing damage with photos, then capture the client’s signature on the tablet. Saved to the booking and the client’s record.');
    if (!b) return hd + empty('No cars due for check-in', 'Upcoming drop-offs for the next three days appear here.');
    const v = A.veh(b.vehicle); const u = A.user(b.user);
    if (b.checkin && !st.ci.redo) {
      const c = b.checkin;
      return hd + pick + `<div class="pg pg--side mt-3"><div class="pc"><div class="pc__hd"><h3>Checked in <small>${A.fmtDT(c.at)} · ${esc(c.by)}</small></h3><button class="lnk" data-act="ciredo">Redo inspection</button></div>
        <dl class="kvs"><dt>Mileage</dt><dd>${Number(c.km || 0).toLocaleString('en-ZA')} km</dd><dt>Fuel</dt><dd>${esc(c.fuel)}</dd><dt>Checklist</dt><dd>${(c.checks || []).map(esc).join(' · ') || '—'}</dd><dt>Signed by</dt><dd>${esc(c.signedBy || '')}</dd></dl>
        ${c.damage && c.damage.length ? `<div class="mlist mt-3">${c.damage.map((m, i) => `<div class="mlist__i"><em>${i + 1}</em><span class="head" style="font-size:14px">${esc(m.type)}${m.note ? ' — ' + esc(m.note) : ''}</span><span></span></div>`).join('')}</div>` : '<p class="pmuted mt-2">No existing damage recorded.</p>'}
        ${c.photos && c.photos.length ? `<div class="thumbs mt-3">${c.photos.map((p) => `<button type="button" data-act="lb" data-id="${esc(p)}"><img src="${esc(p)}" alt="Check-in photo"></button>`).join('')}</div>` : ''}
        ${c.signature ? `<div class="mt-3" style="background:#fff;border-radius:12px;padding:8px;max-width:360px"><img src="${c.signature}" alt="Client signature"></div>` : ''}</div>
        <div class="ci-car">${carSVG(c.damage)}</div></div>`;
    }
    return hd + pick + `<form id="ciForm" class="pg pg--side mt-3" novalidate>
      <div class="pg" style="align-content:start">
        <div class="pc pc--panel" style="display:flex;gap:14px;align-items:center"><div class="thumb thumb--lg"><img src="${esc(A.vphoto(v))}" alt=""></div><div><b class="head" style="font-family:var(--font-display);font-size:20px">${esc(A.vname(b.vehicle))}</b><div class="pmuted">${esc(u.name || '')} · ${esc(v.reg || '')} · ${esc(v.colour || '')}</div><div class="pmuted">${esc(A.pkgName(b.pkg))}</div></div></div>
        <div class="pc pf"><div class="pf pf--2"><label class="field"><span>Odometer (km)</span><input class="input" id="ciKm" inputmode="numeric" placeholder="e.g. 4210" required></label>
          <div class="field"><span>Fuel level</span><div class="fuel">${ic('fuel', 22)}<input type="range" id="ciFuel" min="0" max="8" step="1" value="4" aria-label="Fuel level" aria-valuetext="1/2"><b id="ciFuelV">1/2</b></div></div></div>
          <div class="field"><span>Checklist</span><div class="pg pg--2" style="gap:8px">${['Valuables removed', 'Spare key received', 'Wheels & tyres checked', 'Walk-around with client', 'Warning lights noted', 'Service book in car'].map((x) => `<label class="check"><input type="checkbox" name="checks" value="${esc(x)}"><span>${esc(x)}</span></label>`).join('')}</div></div>
          <div class="field"><span>Photos of existing damage</span><label class="upl"><input type="file" accept="image/*" capture="environment" multiple id="ciPh"><span>${ic('camera', 24)}</span><span><b>Add photos</b><span>Up to 6 · resized on this device</span></span></label><div class="thumbs mt-1" id="ciThumbs"></div></div>
        </div>
        <div class="pc pf"><div class="field"><span>Client signature</span><div class="sig"><canvas id="ciSig" aria-label="Signature pad — sign with a finger, stylus or mouse"></canvas><span class="sig__line"></span><span class="sig__hint">Sign above</span></div></div>
          <div class="pf pf--2"><label class="field"><span>Signed by</span><input class="input" id="ciBy" value="${esc(u.name || '')}"></label><div class="field" style="justify-content:flex-end"><button type="button" class="btn btn--sm" data-act="sigclr">Clear signature</button></div></div>
          <p class="pmuted" style="font-size:13px;margin:0">By signing, the client confirms the vehicle’s condition at drop-off as recorded on this sheet.</p>
          <p class="ferr" id="ciErr"></p><button class="btn btn--primary btn--lg" type="submit">${ic('check', 18)} Save check-in &amp; start job</button></div>
      </div>
      <div class="pg" style="align-content:start"><div class="ci-car">${carSVG([])}</div><div class="pc"><div class="pc__hd"><h3>Damage markers <small id="ciCount">0 marked</small></h3></div><div class="mlist" id="ciList"><p class="pmuted" style="margin:0">Tap the outline where there’s existing damage.</p></div></div></div>
    </form>`;
  };
  M.checkinAfter = () => {
    const p = $('#ciPick'); p && p.addEventListener('change', () => { st.ci.id = p.value; st.ci.redo = false; render('checkin'); });
    const form = $('#ciForm'); if (!form) return;
    const marks = []; const photos = [];
    const svg = $('#ciSvg'); const list = $('#ciList');
    const drawMarks = () => {
      $('#ciMarks').innerHTML = marks.map((m, i) => `<g class="mk"><circle cx="${m.x}" cy="${m.y}" r="11"/><text x="${m.x}" y="${m.y}">${i + 1}</text></g>`).join('');
      $('#ciCount').textContent = `${marks.length} marked`;
      list.innerHTML = marks.length ? marks.map((m, i) => `<div class="mlist__i"><em>${i + 1}</em><div class="pf pf--2" style="gap:8px"><label class="sr-only" for="mt${i}">Type</label><select class="select" id="mt${i}" data-mi="${i}" data-f="type">${DMG.map((d) => `<option ${d === m.type ? 'selected' : ''}>${d}</option>`).join('')}</select><label class="sr-only" for="mn${i}">Note</label><input class="input" id="mn${i}" data-mi="${i}" data-f="note" placeholder="Note" value="${esc(m.note)}"></div><button type="button" class="picon picon--sm" data-rm="${i}" aria-label="Remove marker ${i + 1}">${ic('x', 14)}</button></div>`).join('') : '<p class="pmuted" style="margin:0">Tap the outline where there’s existing damage.</p>';
    };
    svg.addEventListener('click', (e) => { const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const q = pt.matrixTransform(svg.getScreenCTM().inverse()); marks.push({ x: Math.round(q.x), y: Math.round(q.y), type: 'Stone chip', note: '' }); drawMarks(); });
    list.addEventListener('change', (e) => { const i = e.target.dataset.mi; if (i != null) marks[+i][e.target.dataset.f] = e.target.value; });
    list.addEventListener('input', (e) => { const i = e.target.dataset.mi; if (i != null) marks[+i][e.target.dataset.f] = e.target.value; });
    list.addEventListener('click', (e) => { const r = e.target.closest('[data-rm]'); if (r) { marks.splice(+r.dataset.rm, 1); drawMarks(); } });
    const fuel = $('#ciFuel'); fuel.addEventListener('input', () => { $('#ciFuelV').textContent = FUEL[fuel.value]; fuel.setAttribute('aria-valuetext', FUEL[fuel.value]); });
    $('#ciPh').addEventListener('change', async (e) => { for (const f of Array.from(e.target.files).slice(0, 6 - photos.length)) { try { const r = await A.imgFile(f, 900, 0.7); photos.push(r.data); $('#ciThumbs').insertAdjacentHTML('beforeend', `<img src="${r.preview}" alt="Damage photo ${photos.length}">`); } catch (er) {} } });
    // signature pad
    const cv = $('#ciSig'); const ctx = cv.getContext('2d'); let drawing = false, has = false, lastP = null;
    const size = () => { const r = cv.getBoundingClientRect(); const dpr = window.devicePixelRatio || 1; cv.width = r.width * dpr; cv.height = r.height * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#111'; };
    size();
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    cv.addEventListener('pointerdown', (e) => { drawing = true; has = true; lastP = pos(e); try { cv.setPointerCapture(e.pointerId); } catch (er) {} e.preventDefault(); });
    cv.addEventListener('pointermove', (e) => { if (!drawing) return; const p2 = pos(e); ctx.beginPath(); ctx.moveTo(lastP[0], lastP[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke(); lastP = p2; });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => cv.addEventListener(ev, () => { drawing = false; }));
    view.addEventListener('click', function clr(e) { if (e.target.closest('[data-act="sigclr"]')) { ctx.clearRect(0, 0, cv.width, cv.height); has = false; } });
    form.addEventListener('submit', (e) => {
      e.preventDefault(); const err = $('#ciErr'); const km = $('#ciKm').value.replace(/\D/g, '');
      if (!km) { err.textContent = 'Enter the odometer reading.'; $('#ciKm').focus(); return; }
      if (!has) { err.textContent = 'Ask the client to sign before saving.'; cv.scrollIntoView({ block: 'center' }); return; }
      const b = S.find('bookings', st.ci.id);
      S.checkIn(b.id, { km: +km, fuel: FUEL[fuel.value], damage: marks, photos, checks: $$('input[name=checks]:checked', form).map((c) => c.value), signature: cv.toDataURL('image/png'), signedBy: $('#ciBy').value.trim() });
      st.ci.redo = false; A.toast('Checked in', `${b.ref} is on the job board · ${first(cname(b.user))} notified.`); app.go('board');
    });
  };

  /* ======================= COURTESY FLEET ======================= */
  M.fleet = () => {
    const t = T(); const logs = S.all('fleetLog');
    const cards = AG.FLEET.map((f) => {
      const out = logs.find((l) => l.car === f.id && l.status === 'out');
      const bk = live().filter((b) => b.courtesy === f.id && !['collected'].includes(b.status)).sort((a, b) => (a.date < b.date ? -1 : 1));
      const cur = out ? S.find('bookings', out.booking) : null; const next = bk.find((b) => !out || b.id !== out.booking);
      const stt = out ? ['out', `On hire · due ${A.fmtShort(out.due)}`] : next && next.date <= t ? ['pending', 'Hand over today'] : next ? ['confirmed', `Reserved ${A.fmtShort(next.date)}`] : ['done', 'Available'];
      return `<article class="pc vcard"><div class="vcard__img"><img src="${esc(f.img)}" alt="${esc(f.name)}" loading="lazy"></div>
        <div class="vcard__bd"><div class="frow"><h3 style="font-size:18px">${esc(f.name)}</h3>${A.pill(stt[0], stt[1])}</div>
          <div class="vcard__meta"><span class="tagc">${esc(f.trans)}</span><span class="tagc">${f.seats} seats</span><span class="tagc">${AG.fmt(f.rate)}/day</span></div>
          ${cur ? `<p class="pmuted" style="margin:0">With ${esc(cname(cur.user))} · ${esc(cur.ref)} · out ${Number(out.km).toLocaleString('en-ZA')} km, ${esc(out.fuel)}</p>` : next ? `<p class="pmuted" style="margin:0">Next: ${esc(cname(next.user))} · ${esc(next.ref)} · ${A.fmtShort(next.date)}</p>` : '<p class="pmuted" style="margin:0">No upcoming assignments.</p>'}
          <div class="row" style="margin-top:auto">${out ? `<button class="btn btn--xs btn--primary" data-act="fret" data-id="${out.id}">Return car</button>` : next ? `<button class="btn btn--xs ${next.date <= t ? 'btn--primary' : ''}" data-act="fout" data-id="${next.id}" data-car="${f.id}">Hand over</button>` : ''}</div></div></article>`;
    }).join('');
    const rows = logs.map((l) => { const f = AG.FLEET.find((x) => x.id === l.car) || {}; const b = S.find('bookings', l.booking) || {}; return `<tr><td><b>${esc(f.name || l.car)}</b></td><td>${esc(b.ref || '')}<br><span class="pmuted">${esc(cname(b.user))}</span></td><td class="mono">${A.fmtShort(l.out)}</td><td class="mono">${A.fmtShort(l.due)}</td><td class="mono r">${Number(l.km).toLocaleString('en-ZA')}${l.kmIn ? ` → ${Number(l.kmIn).toLocaleString('en-ZA')}<br><span class="pmuted">${(l.kmIn - l.km).toLocaleString('en-ZA')} km</span>` : ''}</td><td>${esc(l.fuel)}${l.fuelIn ? ` → ${esc(l.fuelIn)}` : ''}</td><td>${A.pill(l.status)}</td></tr>`; }).join('');
    return head('06', 'Courtesy Fleet', 'Courtesy <span class="serif-o">fleet.</span>', 'Availability, assignments, hand-overs and returns with mileage and fuel. No deposit for clients.')
      + `<div class="pg pg--auto">${cards}</div><div class="pc__hd mt-5"><h3>Mileage &amp; fuel log</h3></div>${rows ? `<div class="ptbl-wrap"><table class="ptbl"><thead><tr><th>Car</th><th>Booking</th><th>Out</th><th>Due</th><th class="r">Km</th><th>Fuel</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></div>` : empty('No hand-overs yet')}`;
  };
  function fleetDialog(kind, id, car) {
    const isOut = kind === 'out';
    A.modal({ title: isOut ? 'Hand over courtesy car' : 'Return courtesy car', label: 'Courtesy Fleet',
      html: `<div class="pf pf--2"><label class="field"><span>Odometer (km)</span><input class="input" id="flKm" inputmode="numeric" required></label><label class="field"><span>Fuel</span><select class="select" id="flFuel">${FUEL.slice().reverse().map((f) => `<option>${f}</option>`).join('')}</select></label></div><p class="ferr"></p>`,
      actions: `<button class="btn btn--sm" data-close>Cancel</button><button class="btn btn--sm btn--primary" data-ok>${isOut ? 'Hand over' : 'Log return'}</button>`,
      onMount(el, close) { $('[data-ok]', el).addEventListener('click', () => { const km = $('#flKm', el).value.replace(/\D/g, ''); if (!km) { $('.ferr', el).textContent = 'Enter the odometer reading.'; return; } if (isOut) S.fleetHandover(car, id, km, $('#flFuel', el).value); else S.fleetReturn(id, km, $('#flFuel', el).value); close(); A.toast(isOut ? 'Handed over' : 'Returned', 'Fleet log updated.'); }); } });
  }

  /* ======================= STAFF ======================= */
  M.staff = () => {
    const t = T(); const m = monday(t); const wk = Array.from({ length: 7 }, (_, i) => addD(m, i));
    const ups = S.all('updates');
    const cards = S.staff().map((s) => {
      const mine = live().filter((b) => b.tech === s.id);
      const act = mine.filter(A.active); const done = mine.filter((b) => b.status === 'collected');
      const times = mine.map((b) => { const u1 = ups.find((u) => u.booking === b.id && u.stage === 1); const u8 = ups.find((u) => u.booking === b.id && u.stage === LAST); return u1 && u8 ? (u8.at - u1.at) / 36e5 : null; }).filter((x) => x != null);
      const avg = times.length ? times.reduce((a, b) => a + b, 0) / times.length : null;
      return `<article class="pc"><div class="frow" style="align-items:center"><div style="display:flex;gap:14px;align-items:center"><span class="pt-av" style="width:48px;height:48px;font-size:15px">${esc(A.initials(s.name))}</span><div><b class="head" style="font-family:var(--font-display);font-size:19px">${esc(s.name)}</b><div class="pmuted">${s.role === 'admin' ? 'Owner · Admin' : 'Technician'} · ${esc(s.mobile || '')}</div></div></div>${act.length ? A.pill('in-studio', `${act.length} active`) : A.pill('done', 'Free')}</div>
        <div class="pg pg--3 mt-3" style="gap:10px"><div class="pc pc--panel" style="padding:12px"><div class="kpi__k">Active</div><div class="kpi__v" style="font-size:26px">${act.length}</div></div><div class="pc pc--panel" style="padding:12px"><div class="kpi__k">Completed</div><div class="kpi__v" style="font-size:26px">${done.length}</div></div><div class="pc pc--panel" style="padding:12px"><div class="kpi__k">Avg job</div><div class="kpi__v" style="font-size:26px">${avg != null ? avg.toFixed(0) + '<small>h</small>' : '—'}</div></div></div>
        <div class="week mt-3" style="gap:4px">${wk.map((d) => { const n = mine.filter((b) => b.status !== 'collected' && S.workingDaysFrom(b.date, b.days || 1).includes(d)).length; return `<div class="week__d ${d === t ? 'is-today' : ''} ${S.isClosed(d) ? 'is-closed' : ''}" style="padding:8px 2px"><small>${days(d)}</small><b style="font-size:16px">${S.isClosed(d) ? '—' : n}</b></div>`; }).join('')}</div>
        <div class="rows mt-3">${act.map((b) => `<button class="rowi" data-act="open" data-id="${b.id}"><div class="thumb"><img src="${esc(A.vphoto(A.veh(b.vehicle)))}" alt=""></div><div class="rowi__m"><b>${esc(A.vname(b.vehicle))}</b><span>${esc(STAGES[b.stage || 0])} · ${esc(b.bay || '')}</span></div><div class="rowi__r"><span class="pmuted">${A.fmtShort(A.handBack(b))}</span></div></button>`).join('') || '<p class="pmuted" style="margin:0">No active jobs.</p>'}</div></article>`;
    }).join('');
    const un = live().filter((b) => (A.active(b) || (b.status === 'confirmed' && b.date <= addD(t, 7))) && !b.tech);
    return head('07', 'Staff & Technicians', 'The <span class="serif-o">team.</span>', 'Schedules, assigned jobs and job times. Assign technicians straight from here.')
      + `<div class="pg pg--side"><div class="pg pg--2">${cards}</div><div class="pc" style="align-self:start"><div class="pc__hd"><h3>Needs a technician <small>${un.length}</small></h3></div>${un.length ? `<div class="rows">${un.map((b) => `<div class="rowi"><div class="thumb"><img src="${esc(A.vphoto(A.veh(b.vehicle)))}" alt=""></div><div class="rowi__m"><b>${esc(A.vname(b.vehicle))}</b><span>${esc(b.ref)} · ${A.fmtShort(b.date)}</span></div><div class="rowi__r"><label class="sr-only" for="as_${b.id}">Assign ${esc(b.ref)}</label><select class="select" id="as_${b.id}" data-assign="${b.id}" style="height:38px;font-size:13px;width:140px"><option value="">Assign…</option>${S.staff().map((s) => `<option value="${s.id}">${esc(first(s.name))}</option>`).join('')}</select></div></div>`).join('')}</div>` : '<p class="pmuted">Every job has a technician.</p>'}</div></div>`;
  };

  /* ======================= MESSAGES INBOX ======================= */
  const lastAt = (t) => (t.msgs.length ? t.msgs[t.msgs.length - 1].at : 0);
  const tName = (t) => (t.user ? cname(t.user) : (t.guest && t.guest.name) || 'Guest');
  const chIcon = (c) => (c === 'WhatsApp' ? A.waIcon(16) : c === 'Email' ? ic('mail', 16) : c === 'Concierge' ? ic('spark', 16) : ic('msg', 16));
  function inboxList() {
    const ch = st.inbox.ch;
    const ts = S.all('threads').filter((t) => ch === 'all' || t.channel === ch).sort((a, b) => lastAt(b) - lastAt(a));
    return ts.map((t) => { const l = t.msgs[t.msgs.length - 1]; return `<button type="button" class="thr__it ${t.unread ? 'is-unread' : ''}" data-act="thr" data-id="${t.id}" aria-current="${t.id === st.inbox.sel}"><span class="pt-av" style="width:40px;height:40px;background:var(--card);color:var(--head);border:1px solid var(--line)">${chIcon(t.channel)}</span><span style="min-width:0"><b><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(tName(t))}</span><small>${l ? A.ago(l.at) : ''}</small></b><span>${esc(t.subject)}</span><span>${l ? (l.from === 'studio' ? 'You: ' : '') + esc(l.text) : ''}</span></span></button>`; }).join('') || '<div class="pc__pad pmuted">No conversations.</div>';
  }
  function inboxBody(t) {
    let lastDay = '';
    return t.msgs.map((m) => { const day = new Date(m.at).toDateString(); const sep = day !== lastDay ? `<span class="thr__day">${new Date(m.at).toLocaleDateString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short' })}</span>` : ''; lastDay = day;
      return `${sep}<div class="bub ${m.from === 'studio' ? 'bub--me' : m.from === 'concierge' ? 'bub--ai' : 'bub--them'}">${esc(m.text)}<small>${m.from === 'studio' ? 'Argentum' : m.from === 'concierge' ? 'Ask Argentum (AI)' : esc(first(tName(t)))} · ${A.fmtTime(m.at)}</small></div>`; }).join('');
  }
  M.inbox = () => {
    const chs = ['all', 'WhatsApp', 'Email', 'Website', 'Concierge'];
    const ts = S.all('threads'); if (!st.inbox.sel || !S.find('threads', st.inbox.sel)) st.inbox.sel = (ts.slice().sort((a, b) => lastAt(b) - lastAt(a))[0] || {}).id;
    const t = S.find('threads', st.inbox.sel); const u = t && t.user ? A.user(t.user) : (t && t.guest) || {};
    return head('08', 'Messages Inbox', 'One <span class="serif-o">inbox.</span>', 'Website, email and AI Concierge conversations in one place. Reply here, or tap WhatsApp on a thread to continue on the client’s phone.')
      + `<div class="chips mb-3" role="group" aria-label="Channel">${chs.map((c) => `<button class="chip" data-act="inch" data-id="${c}" aria-pressed="${st.inbox.ch === c}">${c === 'all' ? 'All' : c} <span class="cnt">${c === 'all' ? ts.length : ts.filter((x) => x.channel === c).length}</span></button>`).join('')}</div>
      <div class="thr ${st.inbox.open ? 'is-open' : ''}"><div class="thr__list" id="inList">${inboxList()}</div>
      <div class="thr__main">${t ? `<div class="thr__hd"><button class="picon picon--sm thr__back" data-act="inback" aria-label="Back to conversations">${ic('back', 16)}</button><span class="pt-av">${esc(A.initials(tName(t)))}</span><div style="min-width:0"><b>${esc(tName(t))}</b><small>${esc(t.channel)} · ${esc(t.subject)}</small></div>
          <div class="rowi__r">${u.mobile ? `<a class="picon picon--sm" href="${S.waLink(threadMsg(t), u.mobile)}" target="_blank" rel="noopener" aria-label="Open WhatsApp chat">${A.waIcon(16)}</a>` : ''}${t.user ? `<a class="picon picon--sm" href="#clients/${t.user}" aria-label="Open client profile">${ic('user', 16)}</a>` : ''}</div></div>
        <div class="thr__body" id="inBody" aria-live="polite">${inboxBody(t)}</div>
        <form class="thr__ft" id="inForm"><label class="sr-only" for="inIn">Reply</label><textarea id="inIn" rows="1" placeholder="Reply to ${esc(first(tName(t)))}${t.channel === 'WhatsApp' ? ' on WhatsApp' : t.channel === 'Email' ? ' by email' : ''}…"></textarea><button class="thr__send" aria-label="Send reply">${ic('send', 20)}</button></form>` : `<div class="pc__pad" style="margin:auto">${empty('No conversation selected')}</div>`}</div></div>`;
  };
  M.inboxAfter = () => { const b = $('#inBody'); if (b) b.scrollTop = b.scrollHeight; if (st.inbox.sel) S.markThreadRead(st.inbox.sel); };
  function inboxRefresh() { const l = $('#inList'); if (l) l.innerHTML = inboxList(); const t = S.find('threads', st.inbox.sel); const b = $('#inBody'); if (b && t) { b.innerHTML = inboxBody(t); b.scrollTop = b.scrollHeight; if (t.unread) S.markThreadRead(t.id); } badges(); }

  /* ======================= CLIENTS CRM ======================= */
  M.clients = (param) => {
    if (param) st.crm.sel = param;
    const q = st.crm.q.toLowerCase(); const tag = st.crm.tag;
    const spend = (uid) => live().filter((b) => b.user === uid).reduce((s, b) => s + (b.total || 0), 0);
    const cl = S.clients().filter((u) => (tag === 'all' || (u.tags || []).includes(tag)) && (!q || [u.name, u.email, u.mobile].join(' ').toLowerCase().includes(q))).sort((a, b) => spend(b.id) - spend(a.id));
    if (!st.crm.sel || !S.find('users', st.crm.sel)) st.crm.sel = cl[0] && cl[0].id;
    const u = S.find('users', st.crm.sel);
    const list = `<div class="pc pc--flush" style="align-self:start"><div class="pc__pad" style="padding-bottom:12px"><div class="search">${ic('search', 18)}<label class="sr-only" for="crmQ">Search clients</label><input class="input" id="crmQ" placeholder="Search clients" value="${esc(st.crm.q)}"></div><div class="chips mt-2">${['all', 'VIP', 'Dealer', 'Fleet'].map((t2) => `<button class="chip" data-act="crmtag" data-id="${t2}" aria-pressed="${tag === t2}">${t2 === 'all' ? 'All' : t2}</button>`).join('')}</div></div>
      <div class="rows" style="max-height:68svh;overflow:auto;padding:0 18px">${cl.map((c) => `<button class="rowi" data-act="crm" data-id="${c.id}" ${c.id === st.crm.sel ? 'style="box-shadow:inset 2px 0 0 var(--orange)"' : ''}><span class="thumb thumb--av" style="width:42px;height:42px">${esc(A.initials(c.name))}</span><div class="rowi__m"><b>${esc(c.name)}</b><span>${esc(c.mobile)} · ${k(spend(c.id))}</span></div><div class="rowi__r">${(c.tags || []).map((t2) => `<span class="tagc tagc--o">${esc(t2)}</span>`).join('')}</div></button>`).join('') || '<p class="pmuted">No clients match.</p>'}</div></div>`;
    let det = empty('Select a client');
    if (u) {
      const bks = S.where('bookings', (b) => b.user === u.id).sort((a, b) => (a.date < b.date ? 1 : -1)); const vs = S.where('vehicles', (v) => v.owner === u.id);
      const ws = S.where('warranties', (w) => w.user === u.id); const ths = S.where('threads', (t) => t.user === u.id); const obs = S.where('outbox', (o) => o.name === u.name).slice(0, 8);
      const comm = [...ths.flatMap((t) => t.msgs.map((m) => ({ at: m.at, ch: t.channel, text: m.text, dir: m.from === 'studio' ? 'out' : 'in' }))), ...obs.map((o) => ({ at: o.at, ch: o.channel === 'stage' ? 'WhatsApp' : o.channel, text: o.text || `${o.kind} · ${o.ref}`, dir: 'out', sys: true }))].sort((a, b) => b.at - a.at).slice(0, 10);
      det = `<div class="pg" style="align-content:start"><div class="pc"><div class="frow" style="align-items:flex-start"><div style="display:flex;gap:16px;align-items:center"><span class="pt-av" style="width:58px;height:58px;font-size:18px">${esc(A.initials(u.name))}</span><div><h2 class="h3">${esc(u.name)}</h2><div class="pmuted">${esc(u.mobile)} · ${esc(u.email)}</div><div class="pmuted" style="font-size:12px">Client since ${A.fmtD(u.created)}${u.dealer ? ' · Dealer account' : ''}</div></div></div>
          <div class="row"><a class="btn btn--xs btn--wa" href="${S.waLink(`Hi ${first(u.name)},${SIGN}`, u.mobile)}" target="_blank" rel="noopener">${A.waIcon(14)} WhatsApp</a><a class="btn btn--xs" href="mailto:${esc(u.email)}">${ic('mail', 14)} Email</a><button class="btn btn--xs" data-act="newq" data-id="${u.id}">${ic('file', 14)} Quote</button></div></div>
          <div class="chips mt-3" role="group" aria-label="Tags">${['VIP', 'Dealer', 'Fleet'].map((t2) => `<button class="chip" data-act="tag" data-id="${u.id}" data-tag="${t2}" aria-pressed="${(u.tags || []).includes(t2)}">${t2}</button>`).join('')}</div>
          <div class="pg pg--4 mt-3" style="gap:10px">${[['Lifetime spend', k(spend(u.id))], ['Visits', bks.filter((b) => b.status !== 'cancelled').length], ['Vehicles', vs.length], ['Warranties', ws.filter((w) => w.end >= T()).length + ' active']].map(([l, v]) => `<div class="pc pc--panel" style="padding:12px"><div class="kpi__k">${l}</div><div class="kpi__v" style="font-size:24px;margin-top:6px">${v}</div></div>`).join('')}</div></div>
        <div class="pg pg--2"><div class="pc"><div class="pc__hd"><h3>Vehicles</h3></div><div class="rows">${vs.map((v) => `<div class="rowi"><div class="thumb"><img src="${esc(A.vphoto(v))}" alt=""></div><div class="rowi__m"><b>${esc(v.make)} ${esc(v.model)}</b><span>${esc(v.year || '')} · ${esc(v.colour || '')} · ${esc(v.reg || '')}</span></div></div>`).join('') || '<p class="pmuted">None yet.</p>'}</div></div>
          <div class="pc"><div class="pc__hd"><h3>Notes</h3></div><label class="sr-only" for="crmN">Notes about ${esc(u.name)}</label><textarea class="textarea" id="crmN" rows="5" placeholder="Preferences, history, follow-ups…">${esc(u.notes || '')}</textarea><button class="btn btn--xs mt-2" data-act="crmsave" data-id="${u.id}">Save notes</button></div></div>
        <div class="pc"><div class="pc__hd"><h3>History</h3></div>${bks.length ? `<div class="rows">${bks.map((b) => `<button class="rowi" data-act="open" data-id="${b.id}"><div class="thumb"><img src="${esc(A.vphoto(A.veh(b.vehicle)))}" alt=""></div><div class="rowi__m"><b>${esc(A.pkgName(b.pkg))}</b><span>${A.fmtD(b.date)} · ${esc(b.ref)} · ${esc(A.vname(b.vehicle))}</span></div><div class="rowi__r"><span class="num">${A.money(b.total, b.from)}</span>${A.pill(b.status)}</div></button>`).join('')}</div>` : '<p class="pmuted">No bookings yet.</p>'}</div>
        <div class="pg pg--2"><div class="pc"><div class="pc__hd"><h3>Warranties</h3></div>${ws.map((w) => `<div class="frow" style="padding:8px 0;border-bottom:1px solid var(--line)"><span class="head" style="font-size:14px">${esc(w.service)}</span><span class="pmuted">to ${A.fmtD(w.end)}</span></div>`).join('') || '<p class="pmuted">None.</p>'}</div>
          <div class="pc"><div class="pc__hd"><h3>Communication log</h3></div><div class="feed">${comm.map((c) => `<div class="feed__i ${c.dir === 'in' ? 'is-new' : ''}"><i></i><span>${esc(c.text.length > 90 ? c.text.slice(0, 90) + '…' : c.text)}<small>${esc(c.ch)} · ${c.dir === 'in' ? 'from client' : c.sys ? 'automated (Outbox)' : 'studio'}</small></span><time>${A.ago(c.at)}</time></div>`).join('') || '<p class="pmuted">Nothing yet.</p>'}</div></div></div></div>`;
    }
    return head('09', 'Clients CRM', 'Your <span class="serif-o">clients.</span>', 'Profiles, vehicles, history, spend, notes and tags.') + `<div class="pg pg--sideL">${list}<div id="crmDet">${det}</div></div>`;
  };
  M.clientsAfter = () => { const q = $('#crmQ'); if (q) q.addEventListener('input', () => { st.crm.q = q.value; const p = q.selectionStart; render('clients'); const n = $('#crmQ'); n.focus(); n.setSelectionRange(p, p); }); };

  /* ======================= DEALER / FLEET ACCOUNTS ======================= */
  M.dealers = () => {
    const ds = S.clients().filter((u) => u.dealer || (u.tags || []).includes('Dealer') || (u.tags || []).includes('Fleet')); ds.forEach((u) => { if (!u.dealer) u.dealer = u.name; });
    if (!st.dealer.sel || !ds.find((d) => d.id === st.dealer.sel)) st.dealer.sel = ds[0] && ds[0].id;
    const d = S.find('users', st.dealer.sel);
    const months = Array.from({ length: 6 }, (_, i) => { const x = new Date(U.parse(T()).getFullYear(), U.parse(T()).getMonth() - i, 1); return U.iso(x).slice(0, 7); });
    const cards = ds.map((u) => { const jb = live().filter((b) => b.user === u.id); return `<button class="pc card--link" data-act="dealer" data-id="${u.id}" style="text-align:left;${u.id === st.dealer.sel ? 'border-color:var(--orange)' : ''}"><div class="kpi__k">${ic('building', 18)} Partner</div><h3 class="h4 mt-2">${esc(u.dealer)}</h3><div class="frow mt-2"><span class="pmuted">${jb.length} job${jb.length === 1 ? '' : 's'} · ${jb.filter(A.active).length} in workshop</span><b class="num">${k(jb.reduce((s, b) => s + (b.total || 0), 0))}</b></div></button>`; }).join('');
    let det = '';
    if (d) {
      const jb = S.where('bookings', (b) => b.user === d.id).sort((a, b) => (a.date < b.date ? 1 : -1));
      const mj = jb.filter((b) => b.date.slice(0, 7) === st.dealer.month && b.status !== 'cancelled');
      det = `<div class="pg pg--side mt-3"><div class="pc"><div class="pc__hd"><h3>${esc(d.dealer)} · job list</h3><span class="pmuted">${esc(d.email)}</span></div>${jb.length ? `<div class="rows">${jb.map((b) => `<button class="rowi" data-act="open" data-id="${b.id}"><div class="thumb"><img src="${esc(A.vphoto(A.veh(b.vehicle)))}" alt=""></div><div class="rowi__m"><b>${esc(A.vname(b.vehicle))} · ${esc(A.veh(b.vehicle).reg || '')}</b><span>${esc(A.pkgName(b.pkg))} · ${A.fmtD(b.date)} · ${esc(b.ref)}</span></div><div class="rowi__r"><span class="num">${A.money(b.total, b.from)}</span>${A.pill(b.status)}</div></button>`).join('')}</div>` : '<p class="pmuted">No jobs yet.</p>'}</div>
        <div class="pc" style="align-self:start"><div class="pc__hd"><h3>Monthly statement</h3></div><label class="field"><span>Month</span><select class="select" id="dlM">${months.map((m) => `<option value="${m}" ${m === st.dealer.month ? 'selected' : ''}>${U.parse(m + '-01').toLocaleDateString('en-ZA', { month: 'long', year: 'numeric' })}</option>`).join('')}</select></label>
          <div class="rows mt-2">${mj.map((b) => `<div class="frow" style="padding:9px 0;border-bottom:1px solid var(--line)"><span class="head" style="font-size:14px">${A.fmtShort(b.date)} · ${esc(A.veh(b.vehicle).model || '')}</span><span class="num">${A.money(b.total, b.from)}</span></div>`).join('') || '<p class="pmuted">No jobs this month.</p>'}</div>
          <div class="frow mt-2"><span class="pmuted">Total</span><b class="num" style="font-size:22px">${AG.fmt(mj.reduce((s, b) => s + (b.total || 0), 0))}</b></div>
          <div class="row mt-2"><button class="btn btn--xs" data-act="stmt">${ic('print', 14)} Print / PDF</button><button class="btn btn--xs" data-act="stmtcsv">${ic('download', 14)} CSV</button></div></div></div>`;
    }
    return head('10', 'Dealer & Fleet Accounts', 'Dealer &amp; fleet <span class="serif-o">accounts.</span>', 'Job lists and monthly statements for dealer and fleet clients. Tag a client as Dealer in Clients to add them here.') + `<div class="pg pg--3">${cards}</div>${det}`;
  };
  M.dealersAfter = () => { const m = $('#dlM'); m && m.addEventListener('change', () => { st.dealer.month = m.value; render('dealers'); }); };
  function statement(csvOnly) {
    const d = S.find('users', st.dealer.sel); const mj = S.where('bookings', (b) => b.user === d.id && b.date.slice(0, 7) === st.dealer.month && b.status !== 'cancelled');
    if (csvOnly) return A.download(`statement-${d.dealer.replace(/\s+/g, '-').toLowerCase()}-${st.dealer.month}.csv`, A.csv([['Date', 'Ref', 'Vehicle', 'Reg', 'Service', 'Status', 'Amount'], ...mj.map((b) => [b.date, b.ref, A.vname(b.vehicle), A.veh(b.vehicle).reg || '', A.pkgName(b.pkg), b.status, b.total || 0])]));
    A.printHTML(`<div class="prt"><img src="/wp-content/uploads/argentum/assets/brand/logo-on-light.png" style="height:48px" alt=""><h1>Statement · ${esc(d.dealer)}</h1><p>${U.parse(st.dealer.month + '-01').toLocaleDateString('en-ZA', { month: 'long', year: 'numeric' })} · ${esc(AG.BIZ.name)}</p><table><thead><tr><th>Date</th><th>Ref</th><th>Vehicle</th><th>Service</th><th>Amount</th></tr></thead><tbody>${mj.map((b) => `<tr><td>${b.date}</td><td>${esc(b.ref)}</td><td>${esc(A.vname(b.vehicle))} ${esc(A.veh(b.vehicle).reg || '')}</td><td>${esc(A.pkgName(b.pkg))}</td><td>${A.money(b.total, b.from)}</td></tr>`).join('')}</tbody></table><h2>Total ${AG.fmt(mj.reduce((s, b) => s + (b.total || 0), 0))}</h2></div>`);
  }

  /* ======================= LEADS ======================= */
  M.leads = () => {
    const ls = S.all('leads').slice().sort((a, b) => b.at - a.at);
    return head('11', 'Leads', 'Warm <span class="serif-o">leads.</span>', 'Enquiries and abandoned bookings. One click opens a WhatsApp follow-up with the details filled in.')
      + `<div class="pg pg--4 mb-3">${[['new', 'New'], ['contacted', 'Contacted'], ['converted', 'Converted'], ['lost', 'Lost']].map(([s, l]) => kpi(l, 'spark', ls.filter((x) => x.status === s).length, '')).join('')}</div>`
      + (ls.length ? `<div class="pg">${ls.map((l) => { const msg = `Hi ${first(l.name)}, it’s ${first(me.name)} from Argentum Bespoke Motorworks. You were looking at ${l.interest}. Would you like me to hold a slot for you this week? Courtesy car included, no deposit.`;
        return `<article class="pc" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:16px;align-items:center"><div style="min-width:0"><div class="row" style="gap:10px"><b class="head" style="font-family:var(--font-display);font-size:19px">${esc(l.name)}</b>${A.pill(l.status)}<span class="tagc">${esc(l.source)}</span></div><p style="margin:6px 0 0" class="head">${esc(l.interest)}</p><p class="pmuted" style="margin:4px 0 0">${esc(l.mobile || '')}${l.email ? ' · ' + esc(l.email) : ''} · ${A.ago(l.at)}</p></div>
          <div class="row" style="justify-content:flex-end">${l.mobile ? `<a class="btn btn--xs btn--wa" href="${S.waLink(msg, l.mobile)}" target="_blank" rel="noopener" data-act="leadwa" data-id="${l.id}">${A.waIcon(14)} Follow up</a>` : ''}${l.email ? `<a class="btn btn--xs" href="mailto:${esc(l.email)}?subject=${encodeURIComponent('Your Argentum enquiry')}&body=${encodeURIComponent(msg)}" data-act="leadwa" data-id="${l.id}">${ic('mail', 14)} Email</a>` : ''}<label class="sr-only" for="ls_${l.id}">Status for ${esc(l.name)}</label><select class="select" id="ls_${l.id}" data-lead="${l.id}" style="height:34px;font-size:12px;width:140px">${['new', 'contacted', 'converted', 'lost'].map((s) => `<option value="${s}" ${l.status === s ? 'selected' : ''}>${A.STATUS[s][0]}</option>`).join('')}</select></div></article>`; }).join('')}</div>` : empty('No leads right now'));
  };

  /* ======================= REVIEWS ======================= */
  M.reviews = () => {
    const revs = AG.REVIEWS; const avg = revs.length ? revs.reduce((s, r) => s + r.stars, 0) / revs.length : 0;
    const rr = S.all('reviewRequests'); const coll = S.where('bookings', (b) => b.status === 'collected').sort((a, b) => (a.date < b.date ? 1 : -1));
    return head('12', 'Reviews', 'Reputation, <span class="serif-o">earned.</span>', 'Ask for a Google review after every hand-back and keep an eye on the rating.', `<a class="btn" href="https://search.google.com/local/reviews?placeid=ChIJeTzG240H9x4R8jDibD00iD8" target="_blank" rel="noopener">${ic('ext', 16)} Google profile</a>`)
      + `<div class="pg pg--4">${kpi('Google rating', 'star', avg.toFixed(1) + '<small>/ 5</small>', `<span class="stars">${'★'.repeat(Math.round(avg))}</span>`, 'kpi--hi')}${kpi('Reviews', 'msg', revs.length, 'More Google reviews coming soon')}${kpi('Requests sent', 'send', rr.length, `${rr.filter((r) => r.status === 'reviewed').length} reviewed`)}${kpi('Response rate', 'chart', (rr.length ? Math.round((rr.filter((r) => r.status === 'reviewed').length / rr.length) * 100) : 0) + '<small>%</small>', 'Of review requests')}</div>
      <div class="pg pg--side mt-3"><div class="pc"><div class="pc__hd"><h3>After collection</h3><small class="pmuted">Request goes out on WhatsApp (Outbox)</small></div>${coll.length ? `<div class="rows">${coll.map((b) => { const r = rr.find((x) => x.booking === b.id); return `<div class="rowi"><div class="thumb"><img src="${esc(A.vphoto(A.veh(b.vehicle)))}" alt=""></div><div class="rowi__m"><b>${esc(cname(b.user))}</b><span>${esc(A.vname(b.vehicle))} · collected ${A.fmtShort(b.date)}</span></div><div class="rowi__r">${r ? `${A.pill(r.status === 'reviewed' ? 'reviewed' : 'sent', r.status === 'reviewed' ? `Reviewed ${'★'.repeat(r.stars || 5)}` : 'Requested')}${r.status !== 'reviewed' ? `<button class="btn btn--xs" data-act="rvdone" data-id="${r.id}">Mark reviewed</button>` : ''}` : `<button class="btn btn--xs btn--primary" data-act="rvreq" data-id="${b.id}">${ic('send', 14)} Request review</button>`}</div></div>`; }).join('')}</div>` : empty('No collections yet')}</div>
        <div class="pc" style="align-self:start"><div class="pc__hd"><h3>Latest Google review</h3></div>${revs.map((r) => `<div class="stars">${'★'.repeat(r.stars)}</div><p class="quote" style="font-size:26px;margin:10px 0">“${esc(r.text)}”</p><p class="pmuted" style="margin:0">${esc(r.name)} · ${esc(r.source)}</p>`).join('')}<p class="pmuted mt-3" style="font-size:13px">More Google reviews coming soon — new ones appear here once the Google Business profile is connected.</p></div></div>`;
  };

  /* ======================= QUOTES & INVOICES ======================= */
  M.quotes = (param) => {
    if (param && param.startsWith('new')) { st.qi.tab = 'new'; st.qi.user = param.split(':')[1] || st.qi.user; }
    const tab = st.qi.tab; const qs = S.all('quotes').slice().sort((a, b) => (a.created < b.created ? 1 : -1)); const is = S.all('invoices').slice().sort((a, b) => (a.date < b.date ? 1 : -1));
    const tabs = `<div class="tabs-u" role="tablist">${[['quotes', `Quotes · ${qs.length}`], ['invoices', `Invoices · ${is.length}`], ['new', 'New quote']].map(([id, l]) => `<button role="tab" aria-selected="${tab === id}" data-act="qitab" data-id="${id}">${l}</button>`).join('')}</div>`;
    let body = '';
    if (tab === 'quotes') body = `<div class="row mb-3" style="justify-content:flex-end"><button class="btn btn--xs" data-act="csvq">${ic('download', 14)} Export CSV</button></div>` + (qs.length ? `<div class="ptbl-wrap"><table class="ptbl"><thead><tr><th>Quote</th><th>Client</th><th>Vehicle</th><th class="r">Total</th><th>Created</th><th>Valid</th><th>Status</th><th class="r"><span class="sr-only">Actions</span></th></tr></thead><tbody>${qs.map((q) => { const u = A.user(q.user); return `<tr><td><b>${esc(q.no)}</b></td><td>${esc(u.name || '')}</td><td>${esc(A.vname(q.vehicle))}</td><td class="r"><b class="num">${AG.fmt(S.quoteTotalOf(q))}</b></td><td class="mono">${A.fmtShort(q.created)}</td><td class="mono">${A.fmtShort(q.valid)}</td><td>${A.pill(q.status)}</td><td class="r"><div class="row" style="justify-content:flex-end;flex-wrap:nowrap"><button class="btn btn--xs" data-act="qview" data-id="${q.id}">View</button><a class="btn btn--xs btn--wa" href="${S.waLink(quoteMsg(q), u.mobile)}" target="_blank" rel="noopener" data-act="qsend" data-id="${q.id}" data-ch="whatsapp" aria-label="Send ${esc(q.no)} on WhatsApp">${A.waIcon(14)}</a>${u.email ? `<button class="btn btn--xs" data-act="qsend" data-id="${q.id}" data-ch="email" aria-label="Email ${esc(q.no)} to the client" title="Email to client">${ic('mail', 14)}</button>` : ''}${q.status === 'accepted' && !S.where('invoices', (i) => i.quote === q.id).length ? `<button class="btn btn--xs btn--primary" data-act="q2inv" data-id="${q.id}">Invoice</button>` : ''}<label class="sr-only" for="qs_${q.id}">Status</label><select class="select" id="qs_${q.id}" data-qstatus="${q.id}" style="width:120px">${['draft', 'sent', 'accepted', 'declined'].map((s) => `<option value="${s}" ${q.status === s ? 'selected' : ''}>${A.STATUS[s][0]}</option>`).join('')}</select></div></td></tr>`; }).join('')}</tbody></table></div>` : empty('No quotes yet'));
    if (tab === 'invoices') body = `<div class="pg pg--3 mb-3">${kpi('Unpaid', 'clock', AG.fmt(is.filter((i) => i.status !== 'paid').reduce((s, i) => s + i.amount, 0)), `${is.filter((i) => i.status !== 'paid').length} invoices`, 'kpi--hi')}${kpi('Paid', 'check', AG.fmt(is.filter((i) => i.status === 'paid').reduce((s, i) => s + i.amount, 0)), `${is.filter((i) => i.status === 'paid').length} invoices`)}${kpi('Accepted quotes', 'file', AG.fmt(qs.filter((q) => q.status === 'accepted').reduce((s, q) => s + S.quoteTotalOf(q), 0)), `${qs.filter((q) => q.status === 'accepted').length} quotes`)}</div><div class="row mb-3" style="justify-content:flex-end"><button class="btn btn--xs" data-act="csvi">${ic('download', 14)} Export CSV</button></div>`
      + (is.length ? `<div class="ptbl-wrap"><table class="ptbl"><thead><tr><th>Invoice</th><th>Client</th><th>Booking</th><th>Date</th><th class="r">Amount</th><th>Status</th><th class="r"><span class="sr-only">Actions</span></th></tr></thead><tbody>${is.map((i) => { const b = S.find('bookings', i.booking) || {}; return `<tr><td><b>${esc(i.no)}</b></td><td>${esc(cname(i.user))}</td><td>${esc(b.ref || '')}<br><span class="pmuted">${esc(A.pkgName(b.pkg))}</span></td><td class="mono">${A.fmtShort(i.date)}</td><td class="r"><b class="num">${AG.fmt(i.amount)}</b></td><td>${A.pill(i.status)}</td><td class="r"><div class="row" style="justify-content:flex-end;flex-wrap:nowrap"><button class="btn btn--xs" data-act="iview" data-id="${i.id}">View</button><button class="btn btn--xs" data-act="ipdf" data-id="${i.id}" aria-label="Download ${esc(i.no)} as PDF" title="Download PDF">${ic('download', 14)}</button>${waBtn(i.user, invMsg(i), 'btn btn--xs')}${A.user(i.user).email ? `<button class="btn btn--xs" data-act="isend" data-id="${i.id}" aria-label="Email ${esc(i.no)} to the client" title="Email to client">${ic('mail', 14)}</button>` : ''}${i.status !== 'paid' ? `<button class="btn btn--xs btn--primary" data-act="ipaid" data-id="${i.id}">Mark paid</button>` : `<button class="btn btn--xs" data-act="iunpaid" data-id="${i.id}">Undo</button>`}</div></td></tr>`; }).join('')}</tbody></table></div>` : empty('No invoices yet'));
    if (tab === 'new') body = quoteBuilder();
    return head('13', 'Quotes & Invoices', 'Quotes &amp; <span class="serif-o">invoices.</span>', 'Build a quote from packages and add-ons, send it on WhatsApp or email, track acceptance and payment, export to CSV.', `<button class="btn btn--primary" data-act="qitab" data-id="new">${ic('plus', 16)} New quote</button>`) + tabs + body;
  };
  function threadMsg(t) { const last = (t.msgs || []).slice().reverse().find((m) => m.from !== 'client'); return `Hi ${first(tName(t))},\n\n${last ? last.text : `Thank you for your message about "${t.subject || 'your vehicle'}".`}${SIGN}`; }
  const SIGN = '\n\nKind regards,\nThe Argentum Bespoke Motorworks team';
  const invMsg = (i) => `Hi ${first(cname(i.user))},\n\nPlease find your invoice *${i.no}*${i.vehicle ? ` for your ${A.vname(i.vehicle)}` : ''}.\n${(i.items || []).length ? i.items.map(([n, p]) => `• ${n}: ${AG.fmt(p || 0)}`).join('\n') + '\n' : ''}Amount due: *${AG.fmt(i.amount)}*${i.status === 'paid' ? ' (paid, thank you)' : ''}\n\nView and download it in My Garage: ${location.origin}/my-garage/#invoices${SIGN}`;
  const quoteMsg = (q) => `Hi ${first(cname(q.user))},\n\nThank you for your enquiry. Here is your quote *${q.no}* for your ${A.vname(q.vehicle)}:\n\n${q.items.map(([n, p]) => `• ${n}: ${p ? AG.fmt(p) : 'on quote'}`).join('\n')}\n\nTotal: *${AG.fmt(S.quoteTotalOf(q))}*\nValid until ${A.fmtD(q.valid)}.\n\nYou can accept it with one tap in My Garage: ${location.origin}/my-garage/#quotes${SIGN}`;
  function quoteBuilder() {
    const cl = S.clients(); const uid = st.qi.user && S.find('users', st.qi.user) ? st.qi.user : (cl[0] || {}).id; st.qi.user = uid;
    const vs = S.where('vehicles', (v) => v.owner === uid);
    return `<form class="pg pg--side" id="qbForm" novalidate><div class="pc pf"><div class="pf pf--2"><label class="field"><span>Client</span><select class="select" id="qbU">${cl.map((u) => `<option value="${u.id}" ${u.id === uid ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select></label>
        <label class="field"><span>Vehicle</span><select class="select" id="qbV">${vs.map((v) => `<option value="${v.id}">${esc(v.make)} ${esc(v.model)} · ${esc((AG.SIZES.find((s) => s.id === v.size) || {}).label || '')}</option>`).join('') || '<option value="">No vehicles on file</option>'}</select></label></div>
      <label class="field"><span>Package</span><select class="select" id="qbP"><option value="">— Choose a package —</option>${AG.SERVICES.map((s) => `<optgroup label="${esc(s.name)}">${s.packages.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>
      <div class="field"><span>Add-ons</span><div class="pg pg--2" style="gap:8px">${AG.ADDONS.map((a) => `<label class="check"><input type="checkbox" name="qbA" value="${a.id}"><span>${esc(a.name)} <span class="pmuted">${a.quote ? 'quote' : AG.fmt(a.price)}</span></span></label>`).join('')}</div></div>
      <div class="pf" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr)"><label class="field"><span>Custom line</span><input class="input" id="qbCn" placeholder="e.g. Film ceramic coating over PPF"></label><label class="field"><span>Amount (R)</span><input class="input" id="qbCa" inputmode="numeric" placeholder="2500"></label></div>
      <label class="field"><span>Note on the quote</span><textarea class="textarea" id="qbNote" rows="2" placeholder="Final price confirmed after inspection in the workshop."></textarea></label></div>
      <div class="pc" style="align-self:start;position:sticky;top:calc(var(--top-h) + 16px)"><div class="pc__hd"><h3>Quote preview</h3></div><div id="qbLines"></div><div class="frow mt-2"><span class="pmuted">Total</span><b class="num" id="qbTot" style="font-size:28px">R0</b></div>
        <p class="ferr" id="qbErr"></p><div class="pg mt-2" style="gap:8px"><button type="button" class="btn btn--primary btn--block" data-act="qbsend">${A.waIcon(16)} Create &amp; send on WhatsApp</button><button type="button" class="btn btn--block" data-act="qbsave">Save as draft</button></div>
        <p class="pmuted mt-2" style="font-size:12px">Prices come live from the Services &amp; Pricing Manager for the vehicle’s size.</p></div></form>`;
  }
  function qbItems() {
    const v = S.find('vehicles', ($('#qbV') || {}).value) || {}; const size = v.size || 'sedan'; const items = [];
    const P = AG.pkg(($('#qbP') || {}).value); if (P) items.push([P.name, AG.priceOf(P, size)]);
    $$('input[name=qbA]:checked').forEach((c) => { const a = AG.addon(c.value); if (a) items.push([a.name, a.price]); });
    const cn = ($('#qbCn') || {}).value; const ca = +(($('#qbCa') || {}).value || '').replace(/\D/g, ''); if (cn && cn.trim()) items.push([cn.trim(), ca || 0]);
    return items;
  }
  function qbPreview() { const it = qbItems(); const L = $('#qbLines'); if (!L) return; L.innerHTML = it.length ? it.map(([n, p]) => `<div class="frow" style="padding:9px 0;border-bottom:1px solid var(--line)"><span class="head" style="font-size:14px">${esc(n)}</span><span class="num">${p ? AG.fmt(p) : 'On quote'}</span></div>`).join('') : '<p class="pmuted">Choose a package or add a line.</p>'; $('#qbTot').textContent = AG.fmt(it.reduce((s, x) => s + (x[1] || 0), 0)); }
  M.quotesAfter = () => {
    const f = $('#qbForm'); if (!f) return;
    f.addEventListener('change', (e) => { if (e.target.id === 'qbU') { st.qi.user = e.target.value; render('quotes'); return; } qbPreview(); });
    f.addEventListener('input', qbPreview); qbPreview();
  };
  function qbCreate(send) {
    const it = qbItems(); const err = $('#qbErr'); const vid = $('#qbV').value;
    if (!it.length) { err.textContent = 'Add at least one line.'; return; } if (!vid) { err.textContent = 'This client has no vehicle on file yet.'; return; }
    const q = S.createQuote({ user: st.qi.user, vehicle: vid, items: it, note: $('#qbNote').value.trim(), status: send ? 'sent' : 'draft' });
    if (send) { const u = A.user(q.user); S.notify('whatsapp', q.user, quoteMsg(q), 'quote'); window.open(S.waLink(quoteMsg(q), u.mobile), '_blank', 'noopener'); }
    st.qi.tab = 'quotes'; render('quotes'); A.toast(send ? `${q.no} sent` : `${q.no} saved`, send ? 'Emailed to the client and opened in WhatsApp. They can accept it in My Garage.' : 'Saved as a draft.');
  }

  /* ======================= SERVICES & PRICING ======================= */
  M.pricing = () => {
    const sizes = AG.SIZES;
    return head('14', 'Services & Pricing', 'Prices, <span class="serif-o">live.</span>', 'Edit package prices per vehicle size. Saving publishes instantly to the pricing page, service pages, the booking flow and the Concierge — they all read AG.priceOf().', `<a class="btn" href="/pricing/" target="_blank" rel="noopener">${ic('ext', 16)} View pricing page</a>`)
      + AG.SERVICES.map((s) => `<div class="pc pc--flush mb-3"><div class="pc__pad" style="padding-bottom:0"><div class="pc__hd"><h3>${esc(s.name)} <small>${esc(s.tag)}</small></h3></div></div><div style="overflow-x:auto"><table class="ptbl" style="min-width:820px"><thead><tr><th>Package</th><th>Days</th>${sizes.map((z) => `<th class="r">${esc(z.label)}</th>`).join('')}<th class="r"><span class="sr-only">Actions</span></th></tr></thead><tbody>${s.packages.map((p) => { const ov = S.priceOverride(p.id); return `<tr data-pkg="${p.id}"><td><b>${esc(p.name)}</b>${ov ? ' <span class="tagc tagc--o">Edited</span>' : ''}${p.quote ? '<br><span class="pmuted" style="font-size:12px">0 = priced on inspection</span>' : ''}</td><td class="mono">${p.days}</td>${sizes.map((z) => `<td class="r"><div class="price-in" style="margin-left:auto"><label class="sr-only" for="pr_${p.id}_${z.id}">${esc(p.name)} — ${esc(z.label)}</label><input class="input" id="pr_${p.id}_${z.id}" data-size="${z.id}" inputmode="numeric" value="${AG.priceOf(p, z.id)}"></div></td>`).join('')}<td class="r"><div class="row" style="justify-content:flex-end;flex-wrap:nowrap"><button class="btn btn--xs btn--primary" data-act="psave" data-id="${p.id}" disabled>Save</button>${ov ? `<button class="btn btn--xs" data-act="preset" data-id="${p.id}">Reset</button>` : ''}</div></td></tr>`; }).join('')}</tbody></table></div></div>`).join('')
      + `<div class="pc"><div class="pc__hd"><h3>Add-ons <small>published prices</small></h3></div><div class="rows">${AG.ADDONS.map((a) => `<div class="frow" style="padding:9px 0;border-bottom:1px solid var(--line)"><span class="head" style="font-size:14px">${esc(a.name)}</span><span class="num">${a.quote ? 'On quote' : AG.fmt(a.price)}</span></div>`).join('')}</div><p class="pmuted mt-2" style="font-size:13px">Durations and add-on prices are set in the content file for now; package prices above are fully editable.</p></div>`;
  };
  M.pricingAfter = () => {
    view.addEventListener('input', function pi(e) { const tr = e.target.closest('tr[data-pkg]'); if (!tr || app.current !== 'pricing') return; e.target.value = e.target.value.replace(/[^\d]/g, ''); tr.classList.add('is-dirty'); tr.querySelector('[data-act="psave"]').disabled = false; });
  };

  /* ======================= REPORTS ======================= */
  M.reports = () => {
    const r = st.rep.range; const from = addD(T(), -r); const to = addD(T(), 30);
    const bs = live().filter((b) => b.date >= from && b.date <= to);
    const rev = bs.reduce((s, b) => s + (b.total || 0), 0);
    const bySvc = AG.SERVICES.map((s) => ({ label: s.name, v: bs.filter((b) => b.service === s.id).reduce((x, b) => x + (b.total || 0), 0) })).sort((a, b) => b.v - a.v);
    const srcs = {}; bs.forEach((b) => { srcs[b.source || 'Website'] = (srcs[b.source || 'Website'] || 0) + 1; });
    const pk = {}; bs.forEach((b) => { pk[b.pkg] = (pk[b.pkg] || 0) + 1; });
    const pop = Object.entries(pk).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const wd = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']; const byDay = wd.map((d, i) => ({ label: d, v: bs.filter((b) => (U.parse(b.date).getDay() + 6) % 7 === i).length }));
    const maxD = Math.max(...byDay.map((x) => x.v)); byDay.forEach((x) => (x.hi = x.v === maxD && maxD > 0));
    const tech = S.staff().map((s) => { const m = bs.filter((b) => b.tech === s.id); return { s, n: m.length, rev: m.reduce((x, b) => x + (b.total || 0), 0), done: m.filter((b) => b.status === 'collected').length }; });
    return head('15', 'Reports', 'The <span class="serif-o">numbers.</span>', `Bookings with drop-off from ${A.fmtD(from)} to ${A.fmtD(to)} (includes the next 30 days already booked).`, `<div class="seg seg--sm" role="group" aria-label="Range">${[30, 90, 365].map((d) => `<button type="button" data-act="rng" data-id="${d}" aria-pressed="${r === d}">${d === 365 ? '12 months' : d + ' days'}</button>`).join('')}</div><button class="btn btn--sm" data-act="repcsv">${ic('download', 14)} CSV</button><button class="btn btn--sm" data-act="reppdf">${ic('print', 14)} PDF</button>`)
      + `<div class="pg pg--4">${kpi('Revenue', 'chart', k(rev), `${bs.length} bookings`, 'kpi--hi')}${kpi('Average job', 'tag', k(bs.filter((b) => b.total).length ? rev / bs.filter((b) => b.total).length : 0), 'Priced jobs only')}${kpi('Top service', 'star', esc((bySvc[0] || {}).label ? AG.service(AG.SERVICES.find((s) => s.name === bySvc[0].label).id).short : '—'), bySvc[0] ? k(bySvc[0].v) : '')}${kpi('Top source', 'spark', esc((Object.entries(srcs).sort((a, b) => b[1] - a[1])[0] || ['—'])[0]), `${(Object.entries(srcs).sort((a, b) => b[1] - a[1])[0] || [0, 0])[1]} bookings`)}</div>
      <div class="pg pg--2 mt-2"><div class="pc"><div class="pc__hd"><h3>Revenue by service</h3></div>${hbars(bySvc, k)}</div><div class="pc"><div class="pc__hd"><h3>Bookings by source</h3></div>${donut(Object.entries(srcs).sort((a, b) => b[1] - a[1]).map(([l, v]) => ({ label: l, v })))}</div></div>
      <div class="pg pg--2 mt-2"><div class="pc"><div class="pc__hd"><h3>Busiest days <small>drop-offs by weekday</small></h3></div>${bars(byDay, { allValues: true, label: 'Bookings by weekday', h: 160 })}</div>
        <div class="pc"><div class="pc__hd"><h3>Popular packages</h3></div><div class="rows">${pop.map(([id, n], i) => `<div class="rowi" style="grid-template-columns:28px minmax(0,1fr) auto"><span class="num" style="color:${i ? 'var(--muted)' : 'var(--orange-ink)'}">${String(i + 1).padStart(2, '0')}</span><div class="rowi__m"><b>${esc(A.pkgName(id))}</b><span>${esc((AG.service((AG.pkg(id) || {}).service) || {}).name || '')}</span></div><div class="rowi__r"><b class="num">${n}</b></div></div>`).join('')}</div></div></div>
      <div class="pc mt-2"><div class="pc__hd"><h3>Technician output</h3></div><div class="ptbl-wrap"><table class="ptbl"><thead><tr><th>Technician</th><th class="r">Jobs</th><th class="r">Completed</th><th class="r">Revenue</th></tr></thead><tbody>${tech.map((t2) => `<tr><td><b>${esc(t2.s.name)}</b></td><td class="r mono">${t2.n}</td><td class="r mono">${t2.done}</td><td class="r"><b class="num">${k(t2.rev)}</b></td></tr>`).join('')}<tr><td><b>Unassigned</b></td><td class="r mono">${bs.filter((b) => !b.tech).length}</td><td class="r mono">${bs.filter((b) => !b.tech && b.status === 'collected').length}</td><td class="r"><b class="num">${k(bs.filter((b) => !b.tech).reduce((x, b) => x + (b.total || 0), 0))}</b></td></tr></tbody></table></div></div>`;
  };
  function reportRows() { const from = addD(T(), -st.rep.range), to = addD(T(), 30); return live().filter((b) => b.date >= from && b.date <= to).sort((a, b) => (a.date < b.date ? -1 : 1)); }

  /* ======================= CONTENT ======================= */
  M.content = () => {
    const tab = st.content.tab;
    const tabs = `<div class="tabs-u" role="tablist">${[['projects', 'Case Files'], ['gallery', 'Gallery'], ['collection', 'The Collection'], ['faqs', 'FAQ']].map(([id, l]) => `<button role="tab" aria-selected="${tab === id}" data-act="ctab" data-id="${id}">${l}</button>`).join('')}</div>`;
    let body = '';
    if (tab === 'projects') { const ov = S.content('projects'); body = `<div class="pg pg--auto">${AG.PROJECTS.map((p) => { const o = ov[p.id] || {}; const img = p.cover; return `<article class="pc vcard">${img && !p.pending ? `<div class="vcard__img"><img src="${esc(img)}" alt="" loading="lazy"></div>` : `<div class="vcard__img" style="display:grid;place-items:center;color:var(--muted);font-size:12px;letter-spacing:.14em;text-transform:uppercase;font-weight:500">Reel only · stills pending</div>`}<div class="vcard__bd"><div class="frow"><h3 style="font-size:17px">${esc(o.car || p.car)}</h3>${o.hidden ? A.pill('cancelled', 'Hidden') : (o.featured != null ? o.featured : p.featured) ? A.pill('ready', 'Featured') : ''}</div><p class="pmuted" style="margin:0;font-size:13px">${esc((o.problem || p.problem).slice(0, 120))}${(o.problem || p.problem).length > 120 ? '…' : ''}</p><div class="row" style="margin-top:auto"><button class="btn btn--xs" data-act="cedit" data-id="${p.id}">${ic('edit', 14)} Edit</button>${o.at ? `<span class="tagc tagc--o">Edited</span>` : ''}</div></div></article>`; }).join('')}</div>`; }
    if (tab === 'gallery') { const ov = S.content('gallery'); body = `<div class="pg pg--auto">${A.ASSETS.map((src) => { const o = ov[src] || {}; return `<div class="pc pc--flush"><div style="aspect-ratio:4/3;overflow:hidden;${o.hidden ? 'opacity:.35' : ''}"><img src="${src}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover"></div><div class="pc__pad pf" style="gap:10px"><label class="field"><span>Caption</span><input class="input" data-gal="${src}" value="${esc(o.caption || '')}" placeholder="${esc(src.split('/').pop().replace('.jpg', '').replace(/-/g, ' '))}"></label><label class="trow" style="padding:0;border:0;cursor:pointer"><span><b style="font-size:13px">Show on Gallery</b></span><span class="toggle"><input type="checkbox" data-galv="${src}" ${o.hidden ? '' : 'checked'} aria-label="Show on gallery"><i></i></span></label></div></div>`; }).join('')}</div>`; }
    if (tab === 'collection') { const ord = (S.content('collection').order || {}).ids || AG.PROJECTS.filter((p) => p.photos).map((p) => p.id); body = `<div class="pc"><div class="pc__hd"><h3>Collection order <small>cars with real photos only</small></h3></div><div class="rows">${ord.map((id, i) => { const p = AG.PROJECTS.find((x) => x.id === id); if (!p) return ''; return `<div class="rowi"><div class="thumb"><img src="${esc(p.cover)}" alt=""></div><div class="rowi__m"><b>${String(i + 1).padStart(2, '0')} · ${esc(p.car)}</b><span>${esc(p.services.map((s) => (AG.service(s) || {}).short).join(' · '))}</span></div><div class="rowi__r"><button class="picon picon--sm" data-act="cord" data-id="${id}" data-dir="-1" aria-label="Move ${esc(p.car)} up" ${i === 0 ? 'disabled' : ''}>↑</button><button class="picon picon--sm" data-act="cord" data-id="${id}" data-dir="1" aria-label="Move ${esc(p.car)} down" ${i === ord.length - 1 ? 'disabled' : ''}>↓</button></div></div>`; }).join('')}</div></div>`; }
    if (tab === 'faqs') { const ov = S.content('faqs'); const items = [...AG.FAQS.map((f, i) => ({ id: 'f' + i, ...f, ...(ov['f' + i] || {}) })), ...Object.entries(ov).filter(([id]) => id.startsWith('new')).map(([id, f]) => ({ id, ...f }))]; body = `<div class="row mb-3" style="justify-content:flex-end"><button class="btn btn--sm btn--primary" data-act="fedit">${ic('plus', 14)} Add question</button></div><div class="pc"><div class="rows">${items.map((f) => `<div class="rowi" style="grid-template-columns:minmax(0,1fr) auto"><div class="rowi__m"><b style="white-space:normal">${esc(f.q)} ${f.hidden ? A.pill('cancelled', 'Hidden') : ''}</b><span style="white-space:normal">${esc(f.a.slice(0, 160))}${f.a.length > 160 ? '…' : ''}</span></div><div class="rowi__r"><span class="tagc">${esc(f.g)}</span><button class="btn btn--xs" data-act="fedit" data-id="${f.id}">Edit</button></div></div>`).join('')}</div></div>`; }
    return head('16', 'Content', 'Content, <span class="serif-o">no code.</span>', 'Lightweight editors for Case Files, Gallery, The Collection and FAQ. Changes are saved to the store as overrides (AGStore.content()) for the public pages to read.') + tabs + body;
  };
  function contentEdit(kind, id) {
    if (kind === 'projects') {
      const p = AG.PROJECTS.find((x) => x.id === id); const o = S.content('projects')[id] || {};
      A.modal({ title: `Edit ${esc(p.car)}`, label: 'Case File', html: `<div class="pf"><label class="field"><span>Title</span><input class="input" id="ceT" value="${esc(o.car || p.car)}"></label><label class="field"><span>The brief</span><textarea class="textarea" id="ceP" rows="4">${esc(o.problem || p.problem)}</textarea></label><label class="check"><input type="checkbox" id="ceF" ${(o.featured != null ? o.featured : p.featured) ? 'checked' : ''}><span>Featured on the home page</span></label><label class="check"><input type="checkbox" id="ceH" ${o.hidden ? 'checked' : ''}><span>Hide from Case Files</span></label></div>`,
        actions: `${o.at ? '<button class="btn btn--sm btn--ghost" data-reset>Revert to original</button>' : ''}<button class="btn btn--sm" data-close>Cancel</button><button class="btn btn--sm btn--primary" data-ok>Save</button>`,
        onMount(el, close) { $('[data-ok]', el).addEventListener('click', () => { S.setContent('projects', id, { car: $('#ceT', el).value.trim(), problem: $('#ceP', el).value.trim(), featured: $('#ceF', el).checked, hidden: $('#ceH', el).checked }); close(); A.toast('Case File saved', p.car); }); const r = $('[data-reset]', el); r && r.addEventListener('click', () => { S.setContent('projects', id, null); close(); }); } });
    }
    if (kind === 'faqs') {
      const ov = S.content('faqs'); const base = id && id.startsWith('f') ? AG.FAQS[+id.slice(1)] : null; const f = { g: 'general', q: '', a: '', ...(base || {}), ...(id ? ov[id] || {} : {}) };
      A.modal({ title: id ? 'Edit question' : 'Add a question', label: 'FAQ', html: `<div class="pf"><label class="field"><span>Topic</span><select class="select" id="fqG">${['general', 'ppf', 'ceramic', 'detailing', 'wrap'].map((g) => `<option ${f.g === g ? 'selected' : ''}>${g}</option>`).join('')}</select></label><label class="field"><span>Question</span><input class="input" id="fqQ" value="${esc(f.q)}"></label><label class="field"><span>Answer</span><textarea class="textarea" id="fqA" rows="5">${esc(f.a)}</textarea></label><label class="check"><input type="checkbox" id="fqH" ${f.hidden ? 'checked' : ''}><span>Hide this question</span></label><p class="ferr"></p></div>`,
        actions: `<button class="btn btn--sm" data-close>Cancel</button><button class="btn btn--sm btn--primary" data-ok>Save</button>`,
        onMount(el, close) { $('[data-ok]', el).addEventListener('click', () => { const q = $('#fqQ', el).value.trim(), a = $('#fqA', el).value.trim(); if (!q || !a) { $('.ferr', el).textContent = 'Add a question and an answer.'; return; } S.setContent('faqs', id || 'new_' + Date.now().toString(36), { g: $('#fqG', el).value, q, a, hidden: $('#fqH', el).checked }); close(); A.toast('FAQ saved'); }); } });
    }
  }

  /* ======================= SETTINGS ======================= */
  M.settings = () => {
    const s = S.settings(); const t = s.templates || {}; const team = S.staff();
    const sec = (id, title, sub, inner) => `<form class="pc pf" data-set="${id}" novalidate><div class="pc__hd" style="margin-bottom:4px"><h3>${title} ${sub ? `<small>${sub}</small>` : ''}</h3><button class="btn btn--xs btn--primary" type="submit">Save</button></div>${inner}</form>`;
    return head('17', 'Settings', 'Workshop <span class="serif-o">settings.</span>', 'Hours, capacity, deposit and cancellation rules, notification templates and team access.')
      + `<div class="pg pg--2">
        ${sec('hours', 'Business hours', 'used by the booking page', `<div class="pf pf--2">${Object.entries(s.hours || {}).map(([d, h]) => `<label class="field"><span>${d}</span><input class="input" name="${d}" value="${esc(h)}" placeholder="08:00-17:00 or closed"></label>`).join('')}</div><p class="pmuted" style="font-size:12px;margin:0">${esc(AG.BIZ.hoursNote)}.</p>`)}
        ${sec('cap', 'Capacity &amp; bays', '', `<div class="pf pf--2"><label class="field"><span>Cars per day</span><input class="input" name="capacity" inputmode="numeric" value="${s.capacity}"></label><label class="field"><span>Bays (comma separated)</span><input class="input" name="bays" value="${esc((s.bays || []).join(', '))}"></label></div>
          <div class="field"><span>Blocked days</span><div class="chips">${(s.blocked || []).sort().map((d) => `<button type="button" class="chip" data-act="unblock" data-id="${d}" aria-label="Unblock ${S.fmtDate(d)}">${A.fmtShort(d)} ✕</button>`).join('') || '<span class="pmuted">None</span>'}</div></div>
          <div class="pf" style="grid-template-columns:1fr auto;align-items:end"><label class="field"><span>Block a day</span><input class="input" type="date" id="blkD" min="${T()}"></label><button type="button" class="btn btn--sm" data-act="blkadd">Block</button></div>`)}
        ${sec('rules', 'Deposit &amp; cancellation', '', `<label class="trow" style="cursor:pointer"><span><b>Require a deposit</b><span>Currently off — courtesy car and booking need no deposit</span></span><span class="toggle"><input type="checkbox" name="depOn" ${s.deposit && s.deposit.enabled ? 'checked' : ''} aria-label="Require a deposit"><i></i></span></label>
          <label class="field"><span>Deposit (%)</span><input class="input" name="depPct" inputmode="numeric" value="${(s.deposit || {}).percent || 20}"></label><label class="field"><span>Cancellation policy</span><textarea class="textarea" name="cancellation" rows="3">${esc(s.cancellation || '')}</textarea></label>`)}
        ${sec('tpl', 'Notification templates', 'WhatsApp &amp; email', `<div class="chips">${['{Name}', '{Vehicle}', '{Stage}', '{Note}', '{Ref}', '{Date}'].map((v) => `<span class="tagc">${v}</span>`).join('')}</div>
          <label class="field"><span>WhatsApp — booking confirmed</span><textarea class="textarea" name="whatsapp" rows="2">${esc(t.whatsapp || '')}</textarea></label>
          <label class="field"><span>WhatsApp — stage update</span><textarea class="textarea" name="stage" rows="2">${esc(t.stage || '')}</textarea></label>
          <label class="field"><span>Email — booking confirmed</span><textarea class="textarea" name="email" rows="3">${esc(t.email || 'Hi {Name},\n\nYour reservation {Ref} for your {Vehicle} is confirmed for {Date}. Track your car live in My Garage.\n\nArgentum Bespoke Motorworks')}</textarea></label>
          <div class="notice">${ic('bolt')}<span>Preview: ${esc((t.stage || '').replace('{Name}', 'Jane').replace('{Vehicle}', 'BMW X5').replace('{Stage}', 'Curing').replace('{Note}', 'Curing under IR lamps.'))}</span></div>`)}
      </div>
      <div class="pc mt-2"><div class="pc__hd"><h3>Team access &amp; roles</h3></div><div class="rows">${team.map((u) => `<div class="rowi"><span class="pt-av" style="width:42px;height:42px">${esc(A.initials(u.name))}</span><div class="rowi__m"><b>${esc(u.name)}${u.id === me.id ? ' <span class="tagc">You</span>' : ''}</b><span>${esc(u.email)}${u.invited ? ' · invited' : ''}</span></div><div class="rowi__r"><label class="sr-only" for="role_${u.id}">Role for ${esc(u.name)}</label><select class="select" id="role_${u.id}" data-role="${u.id}" style="height:38px;width:170px;font-size:13px" ${u.id === me.id ? 'disabled' : ''}><option value="staff" ${u.role === 'staff' ? 'selected' : ''}>Technician (staff)</option><option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Owner (admin)</option></select></div></div>`).join('')}</div>
        <form class="pf pf--3 mt-3" id="invForm" novalidate style="align-items:end"><label class="field"><span>Name</span><input class="input" name="name" placeholder="New team member"></label><label class="field"><span>Email</span><input class="input" name="email" type="email" placeholder="name@argentumbespoke.co.za"></label><div class="pf" style="grid-template-columns:1fr auto;align-items:end"><label class="field"><span>Role</span><select class="select" name="role"><option value="staff">Technician</option><option value="admin">Owner</option></select></label><button class="btn btn--sm btn--primary" type="submit">Invite</button></div></form>
        <p class="pmuted mt-2" style="font-size:12px">Technicians see operations, clients and messages. Pricing, reports, content and settings are owner-only. New team members sign in with the email and the temporary password you give them.</p></div>`;
  };

  /* ======================= ACTIVITY + OUTBOX ======================= */
  M.activity = () => {
    const q = st.act.q.toLowerCase(); const all = S.all('activity').filter((a) => !q || (a.what + ' ' + a.who).toLowerCase().includes(q));
    let lastDay = ''; const rows = all.slice(0, 200).map((a) => { const d = new Date(a.at).toDateString(); const sep = d !== lastDay ? `<div class="thr__day" style="align-self:flex-start;margin:18px 0 6px">${new Date(a.at).toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long' })}</div>` : ''; lastDay = d; return `${sep}<div class="feed__i ${Date.now() - a.at < 6e5 ? 'is-new' : ''}"><i></i><span>${esc(a.what)}<small>${esc(a.who)}</small></span><time>${A.fmtTime(a.at)}</time></div>`; }).join('');
    return head('18', 'Activity Log', 'Every <span class="serif-o">change.</span>', 'A running record of who did what — bookings, stage moves, prices, settings.', `<button class="btn btn--sm" data-act="actcsv">${ic('download', 14)} CSV</button>`)
      + `<div class="tbar"><div class="search grow">${ic('search', 18)}<label class="sr-only" for="actQ">Filter activity</label><input class="input" id="actQ" placeholder="Filter by name, ref or action" value="${esc(st.act.q)}"></div></div><div class="pc"><div class="feed" style="display:flex;flex-direction:column">${rows || '<p class="pmuted">Nothing matches.</p>'}</div></div>`;
  };
  M.activityAfter = () => { const q = $('#actQ'); q && q.addEventListener('input', () => { st.act.q = q.value; const p = q.selectionStart; render('activity'); const n = $('#actQ'); n.focus(); n.setSelectionRange(p, p); }); };
  M.outbox = () => {
    const ch = st.ob.ch; const all = S.all('outbox');
    const F = [['all', 'All'], ['whatsapp', 'WhatsApp'], ['stage', 'Stage updates'], ['email', 'Email'], ['reminder', 'Reminders']];
    const list = all.filter((o) => ch === 'all' || o.channel === ch);
    const icn = (c) => (c === 'email' ? ic('mail', 18) : c === 'reminder' ? ic('clock', 18) : A.waIcon(18));
    const lab = (o) => (o.channel === 'stage' ? `Stage update · ${o.kind}` : o.channel === 'reminder' ? `Reminder · ${o.kind} before drop-off` : `${o.channel === 'email' ? 'Email' : 'WhatsApp'} · ${o.kind}`);
    return head('19', 'Message log', 'Every <span class="serif-o">message.</span>', 'Every WhatsApp, email and reminder written for a client, newest first. Tap the WhatsApp icon on a row to open it ready to send. Automatic email and reminder sending switches on with the WordPress setup.')
      + `<div class="pg pg--4 mb-3">${kpi('Messages', 'send', all.length, 'All time')}${kpi('Stage updates', 'board', all.filter((o) => o.channel === 'stage').length, 'One per job-board move')}${kpi('Scheduled reminders', 'clock', all.filter((o) => o.status === 'scheduled').length, '24 h and 2 h before drop-off')}${kpi('WhatsApp', 'bolt', 'Ready to send', 'Open any WhatsApp below to send it for real')}</div>
      <div class="chips mb-3">${F.map(([id, l]) => `<button class="chip" data-act="obf" data-id="${id}" aria-pressed="${ch === id}">${l} <span class="cnt">${id === 'all' ? all.length : all.filter((o) => o.channel === id).length}</span></button>`).join('')}</div>
      <div class="pc">${list.length ? list.slice(0, 120).map((o) => `<div class="ob" data-ob="${o.id}"><span class="ob__ic ${o.channel !== 'email' && o.channel !== 'reminder' ? 'wa' : ''}">${icn(o.channel)}</span><div class="ob__m"><b>${esc(o.name || '')}</b><small>${esc(o.to || '')} · ${esc(lab(o))}${o.ref ? ' · ' + esc(o.ref) : ''}</small>${o.text ? `<p>${esc(o.text.split('\n')[0])}</p><pre>${esc(o.text)}</pre>` : `<p>${esc(o.channel === 'email' ? 'Branded confirmation email with calendar invite and tracking link.' : 'Reminder with drop-off details and directions.')}</p>`}</div>
        <div class="rowi__r">${A.pill(o.status)}<span class="pmuted" style="font-size:12px;white-space:nowrap">${A.ago(o.at)}</span>${o.text ? `<button class="picon picon--sm" data-act="obx" data-id="${o.id}" aria-label="Show full message" aria-expanded="false">${ic('list', 14)}</button>` : ''}${o.text && o.channel !== 'email' && o.to ? `<a class="picon picon--sm" href="${S.waLink(o.text, o.to)}" target="_blank" rel="noopener" aria-label="Open in WhatsApp">${A.waIcon(14)}</a>` : ''}</div></div>`).join('') : empty('Nothing queued')}</div>`;
  };

  /* ======================= delegated actions ======================= */
  view.addEventListener('click', async (e) => {
    const row = e.target.closest('tr[data-open]'); if (row && !e.target.closest('a,button,select,input')) { openBooking(row.dataset.open); return; }
    const t = e.target.closest('[data-act]'); if (!t) return;
    const id = t.dataset.id; const act = t.dataset.act;
    switch (act) {
      case 'open': return openBooking(id);
      case 'bookin': return bookIn();
      case 'jobcard': return jobCard(id);
      case 'jobcards': return jobCards();
      case 'tracker': return sendTracker(id);
      case 'snap': return snapDialog(id);
      case 'collect': return collect(id);
      case 'calview': st.cal.view = id; return render('calendar');
      case 'calnav': { const n = +id; const c = st.cal; if (!n) c.anchor = T(); else if (c.view === 'month') { const d = U.parse(c.anchor); c.anchor = U.iso(new Date(d.getFullYear(), d.getMonth() + n, 1)); } else c.anchor = addD(c.anchor, n * (c.view === 'day' ? 1 : 7)); return render('calendar'); }
      case 'calday': st.cal.view = 'day'; st.cal.anchor = id; return app.current === 'calendar' ? render('calendar') : app.go('calendar');
      case 'cap': { const s = S.settings(); const n = Math.max(1, Math.min(12, (s.capacity || 4) + +id)); S.setSettings({ capacity: n }); return A.toast(`Capacity ${n} cars / day`, 'Booking page and Concierge updated live.'); }
      case 'block': { const on = S.toggleBlocked(id); return A.toast(on ? 'Day blocked out' : 'Day re-opened', `${A.fmtShort(id)} · availability updated everywhere.`); }
      case 'bkf': st.bk.f = id; return render('bookings');
      case 'csvb': return A.download(`argentum-bookings-${T()}.csv`, A.csv([['Ref', 'Status', 'Client', 'Mobile', 'Vehicle', 'Package', 'Add-ons', 'Drop-off', 'Slot', 'Hand-back', 'Bay', 'Technician', 'Source', 'Total'], ...S.all('bookings').map((b) => [b.ref, b.status, cname(b.user), A.user(b.user).mobile || '', A.vname(b.vehicle), A.pkgName(b.pkg), (b.addons || []).map((a) => (AG.addon(a) || {}).name).join('; '), b.date, b.slot, A.handBack(b), b.bay || '', b.tech ? A.user(b.tech).name : '', b.source || '', b.total || 0])]));
      case 'ciredo': st.ci.redo = true; return render('checkin');
      case 'lb': return A.lightbox(id, 'Check-in photo');
      case 'fout': return fleetDialog('out', id, t.dataset.car);
      case 'fret': return fleetDialog('ret', id);
      case 'thr': st.inbox.sel = id; st.inbox.open = true; return render('inbox');
      case 'inback': st.inbox.open = false; return render('inbox');
      case 'inch': st.inbox.ch = id; return render('inbox');
      case 'crm': st.crm.sel = id; render('clients'); if (innerWidth < 1000) { const d = $('#crmDet'); d && d.scrollIntoView({ behavior: A.RM ? 'auto' : 'smooth' }); } return;
      case 'crmtag': st.crm.tag = id; return render('clients');
      case 'tag': { const u = S.find('users', id); const tags = new Set(u.tags || []); tags.has(t.dataset.tag) ? tags.delete(t.dataset.tag) : tags.add(t.dataset.tag); S.updateUser(id, { tags: [...tags] }, `${me.name} tagged ${u.name}: ${[...tags].join(', ') || 'none'}`); return; }
      case 'crmsave': S.updateUser(id, { notes: $('#crmN').value }, `${me.name} updated notes for ${cname(id)}`); return A.toast('Notes saved');
      case 'newq': st.qi.tab = 'new'; st.qi.user = id; return app.go('quotes');
      case 'dealer': st.dealer.sel = id; return render('dealers');
      case 'stmt': return statement(false);
      case 'stmtcsv': return statement(true);
      case 'leadwa': { const l = S.find('leads', id); if (l && l.status === 'new') S.update('leads', id, { status: 'contacted', contactedAt: Date.now() }); return; }
      case 'rvreq': S.requestReview(id); return A.toast('Review requested', 'The client has been emailed your Google review link.');
      case 'rvdone': S.update('reviewRequests', id, { status: 'reviewed', stars: 5 }); return A.toast('Marked as reviewed');
      case 'qitab': st.qi.tab = id; return app.current === 'quotes' ? render('quotes') : app.go('quotes');
      case 'qview': case 'iview': { const doc = act === 'qview' ? S.find('quotes', id) : S.find('invoices', id); const html = act === 'qview' ? A.quoteDoc(doc) : A.invoiceDoc(doc); return A.modal({ title: `${act === 'qview' ? 'Quote' : 'Invoice'} ${esc(doc.no)}`, label: act === 'qview' ? 'Quotation' : 'Invoice', wide: true, html, actions: `<button class="btn btn--sm btn--primary" data-p>${ic('download', 16)} Download PDF</button>`, onMount(el) { $('[data-p]', el).addEventListener('click', () => A.printHTML(html)); } }); }
      case 'qsend': { const q = S.find('quotes', id); S.notify(t.dataset.ch, q.user, quoteMsg(q), 'quote'); if (q.status === 'draft') S.setQuoteStatus(id, 'sent'); else if (t.dataset.ch === 'email') S.update('quotes', id, { mailedAt: Date.now() }); return A.toast(`${q.no} sent by ${t.dataset.ch === 'email' ? 'email' : 'WhatsApp'}`, t.dataset.ch === 'email' ? 'The client gets the branded quote email now.' : 'Logged in the Message log.'); }
      case 'q2inv': { const i = S.invoiceFromQuote(id); if (!i) return; st.qi.tab = 'invoices'; render('quotes'); const iu = A.user(i.user); return A.toast('Invoice raised', `${i.no} · ${AG.fmt(i.amount)}${iu.email && !(iu.prefs && iu.prefs.email === false) ? ' · the client has been emailed' : ' · no email on file, send it on WhatsApp'}.`); }
      case 'isend': { const i = S.find('invoices', id); if (!i) return; S.update('invoices', id, { mailedAt: Date.now() }); S.notify('email', i.user, `Invoice ${i.no}`, 'invoice'); return A.toast(`${i.no} emailed`, 'The client gets the branded invoice email now.'); }
      case 'ipdf': { const i = S.find('invoices', id); return i && A.printHTML(A.invoiceDoc(i)); }
      case 'ipaid': S.setInvoiceStatus(id, 'paid'); return A.toast('Marked as paid');
      case 'iunpaid': S.setInvoiceStatus(id, 'unpaid'); return;
      case 'csvq': return A.download(`argentum-quotes-${T()}.csv`, A.csv([['Quote', 'Client', 'Vehicle', 'Items', 'Total', 'Created', 'Valid', 'Status'], ...S.all('quotes').map((q) => [q.no, cname(q.user), A.vname(q.vehicle), q.items.map((i) => i[0]).join('; '), S.quoteTotalOf(q), q.created, q.valid, q.status])]));
      case 'csvi': return A.download(`argentum-invoices-${T()}.csv`, A.csv([['Invoice', 'Client', 'Booking', 'Date', 'Amount', 'Status'], ...S.all('invoices').map((i) => [i.no, cname(i.user), (S.find('bookings', i.booking) || {}).ref || '', i.date, i.amount, i.status])]));
      case 'qbsend': return qbCreate(true);
      case 'qbsave': return qbCreate(false);
      case 'psave': { const tr = t.closest('tr'); const tbl = {}; $$('input[data-size]', tr).forEach((i) => (tbl[i.dataset.size] = +i.value || 0)); tr.classList.remove('is-dirty'); S.setPrice(id, tbl); if (!$('tr.is-dirty')) render('pricing'); const P = AG.pkg(id); return A.toast('Price published', `${P.name}: ${AG.SIZES.map((z) => `${z.label} ${AG.fmt(AG.priceOf(P, z.id))}`).join(' · ')}`, 6000); }
      case 'preset': S.setPrice(id, null); return A.toast('Reset to published price', AG.pkg(id).name);
      case 'rng': st.rep.range = +id; return render('reports');
      case 'repcsv': return A.download(`argentum-report-${st.rep.range}d-${T()}.csv`, A.csv([['Date', 'Ref', 'Service', 'Package', 'Source', 'Technician', 'Status', 'Total'], ...reportRows().map((b) => [b.date, b.ref, (AG.service(b.service) || {}).name || b.service, A.pkgName(b.pkg), b.source || '', b.tech ? A.user(b.tech).name : '', b.status, b.total || 0])]));
      case 'reppdf': { const rows = reportRows(); const tot = rows.reduce((s, b) => s + (b.total || 0), 0); return A.printHTML(`<div class="prt"><img src="/wp-content/uploads/argentum/assets/brand/logo-on-light.png" style="height:48px" alt=""><h1>Workshop report · last ${st.rep.range} days + booked ahead</h1><p>${rows.length} bookings · ${AG.fmt(tot)}</p><h2>Revenue by service</h2><table><tbody>${AG.SERVICES.map((s) => `<tr><td>${esc(s.name)}</td><td>${AG.fmt(rows.filter((b) => b.service === s.id).reduce((x, b) => x + (b.total || 0), 0))}</td></tr>`).join('')}</tbody></table><h2>Bookings</h2><table><thead><tr><th>Date</th><th>Ref</th><th>Package</th><th>Source</th><th>Status</th><th>Total</th></tr></thead><tbody>${rows.map((b) => `<tr><td>${b.date}</td><td>${esc(b.ref)}</td><td>${esc(A.pkgName(b.pkg))}</td><td>${esc(b.source || '')}</td><td>${esc(b.status)}</td><td>${A.money(b.total, b.from)}</td></tr>`).join('')}</tbody></table></div>`); }
      case 'ctab': st.content.tab = id; return render('content');
      case 'cedit': return contentEdit('projects', id);
      case 'fedit': return contentEdit('faqs', id);
      case 'cord': { const ord = ((S.content('collection').order || {}).ids || AG.PROJECTS.filter((p) => p.photos).map((p) => p.id)).slice(); const i = ord.indexOf(id); const j = i + +t.dataset.dir; if (j < 0 || j >= ord.length) return; [ord[i], ord[j]] = [ord[j], ord[i]]; S.setContent('collection', 'order', { ids: ord }); return render('content'); }
      case 'unblock': S.toggleBlocked(id, false); return render('settings');
      case 'blkadd': { const d = $('#blkD').value; if (!d) return; S.toggleBlocked(d, true); A.toast('Day blocked', A.fmtShort(d)); return render('settings'); }
      case 'reset': if (await A.confirm('Clear all data on this device?', 'Bookings, clients, messages and price changes stored on this device are removed. Everyone on this device is signed out.', 'Reset', true)) { S.reset(); S.logout(); location.href = '/login/'; } return;
      case 'actcsv': return A.download(`argentum-activity-${T()}.csv`, A.csv([['Time', 'Who', 'What'], ...S.all('activity').map((a) => [new Date(a.at).toISOString(), a.who, a.what])]));
      case 'obf': st.ob.ch = id; return render('outbox');
      case 'obx': { const row = t.closest('.ob'); const o = row.classList.toggle('is-open'); t.setAttribute('aria-expanded', o); return; }
      default: return;
    }
  });
  view.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.assign) { const b = S.find('bookings', el.dataset.assign); S.setBooking(b.id, { tech: el.value || null }, `${me.name} assigned ${b.ref} to ${A.user(el.value).name}`); A.toast('Technician assigned', `${b.ref} → ${first(A.user(el.value).name)}`); }
    if (el.dataset.lead) { S.update('leads', el.dataset.lead, { status: el.value }); A.toast('Lead updated', A.STATUS[el.value][0]); }
    if (el.dataset.qstatus) S.setQuoteStatus(el.dataset.qstatus, el.value);
    if (el.dataset.role) { const u = S.find('users', el.dataset.role); S.updateUser(u.id, { role: el.value }, `${me.name} changed ${u.name}'s role to ${el.value}`); A.toast('Role updated', `${u.name} · ${el.value === 'admin' ? 'Owner' : 'Technician'}`); }
    if (el.dataset.galv) S.setContent('gallery', el.dataset.galv, { hidden: !el.checked });
    if (el.dataset.gal != null && el.matches('[data-gal]')) S.setContent('gallery', el.dataset.gal, { caption: el.value.trim() });
  });
  view.addEventListener('submit', (e) => {
    const f = e.target;
    if (f.id === 'inForm') { e.preventDefault(); const i = $('#inIn'); const v = i.value.trim(); const t = S.find('threads', st.inbox.sel); if (!v || !t) return; S.sendMessage(t.id, 'studio', v); if (t.user && (t.channel === 'WhatsApp' || t.channel === 'Email')) S.notify(t.channel === 'Email' ? 'email' : 'whatsapp', t.user, v, 'reply'); i.value = ''; i.style.height = ''; inboxRefresh(); i.focus(); return; }
    if (f.dataset.set) {
      e.preventDefault(); const o = Object.fromEntries(new FormData(f).entries()); const s = S.settings(); const which = f.dataset.set;
      if (which === 'hours') S.setSettings({ hours: { ...s.hours, ...o } });
      if (which === 'cap') S.setSettings({ capacity: Math.max(1, +o.capacity || s.capacity), bays: o.bays.split(',').map((x) => x.trim()).filter(Boolean) });
      if (which === 'rules') S.setSettings({ deposit: { enabled: !!o.depOn, percent: Math.max(0, Math.min(100, +o.depPct || 0)) }, cancellation: o.cancellation.trim() });
      if (which === 'tpl') S.setSettings({ templates: { ...s.templates, whatsapp: o.whatsapp, stage: o.stage, email: o.email } });
      A.toast('Settings saved', 'Live across the site.'); return;
    }
    if (f.id === 'invForm') { e.preventDefault(); const o = Object.fromEntries(new FormData(f).entries()); if (!o.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o.email)) { A.toast('Add a name and a valid email'); return; } const r = S.inviteMember(o); if (r.error) { A.toast('Could not invite', r.error); return; } A.toast('Invite created', `${o.name} · simulated, no email sent.`); }
  });
  view.addEventListener('keydown', (e) => { if (e.target.id === 'inIn' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#inForm').requestSubmit(); } });
  view.addEventListener('input', (e) => { if (e.target.id === 'inIn') { e.target.style.height = 'auto'; e.target.style.height = Math.min(160, e.target.scrollHeight) + 'px'; } });

  /* ======================= live ======================= */
  const NOLIVE = ['checkin', 'settings'];
  const rerender = A.live((evt) => {
    if (st.dragging) { setTimeout(() => rerender(evt), 400); return; }
    const r = app.current;
    if (NOLIVE.includes(r)) return;
    if (r === 'pricing' && $('tr.is-dirty')) return;
    if (r === 'quotes' && st.qi.tab === 'new') return;
    if (r === 'content' && st.content.tab === 'gallery' && evt && evt.type === 'content') return;
    const y = window.scrollY; const kb = $('#kb'); const kx = kb ? kb.scrollLeft : 0; const bt = $('#btl'); const bx = bt ? bt.scrollLeft : 0;
    render(r, '');
    window.scrollTo(0, y); const kb2 = $('#kb'); if (kb2) kb2.scrollLeft = kx; const bt2 = $('#btl'); if (bt2) bt2.scrollLeft = bx;
    // a car that just moved slides into view on the board, so it never seems to disappear off the edge
    const moved = st.fresh && kb2 && kb2.querySelector(`.kc[data-id="${st.fresh}"]`);
    if (moved) { const col = moved.parentElement.closest('[data-col], section, div') || moved; const r1 = kb2.getBoundingClientRect(), r2 = moved.getBoundingClientRect(); if (r2.left < r1.left || r2.right > r1.right) kb2.scrollTo({ left: kb2.scrollLeft + (r2.left - r1.left) - 24, behavior: 'smooth' }); }
    st.fresh = null;
  });
  S.on('*', (evt) => {
    if (evt && evt.type === 'auth') return;
    const sess = S.session(); if (!sess) { location.href = '/login/?signedout=1'; return; }
    me = sess;
    const p = $('#liveP'); if (p) { p.classList.remove('is-ping'); void p.offsetWidth; p.classList.add('is-ping'); }
    badges();
    if (evt && evt.type === 'message') {
      const t = S.find('threads', evt.id); const l = t && t.msgs[t.msgs.length - 1];
      if (l && l.from === 'client') { if (app.current !== 'inbox') A.toast(`New message · ${tName(t)}`, esc(l.text.slice(0, 90))); }
      if (app.current === 'inbox') { inboxRefresh(); return; }
    }
    if (evt && evt.type === 'booking:new' && evt.ref && Date.now() - (st.quiet || 0) > 2000 && st.lastNew !== evt.ref) { st.lastNew = evt.ref; A.toast('New booking', `${evt.ref} just came in.`); }
    if (evt && evt.type === 'quotes') { const q = S.find('quotes', evt.id); if (q && q.status === 'accepted' && Date.now() - (q.accepted || 0) < 5000) A.toast(`${q.no} accepted`, `${cname(q.user)} · ${AG.fmt(S.quoteTotalOf(q))}`); }
    if (evt && evt.type === 'stage' && evt.id) st.fresh = evt.id;
    rerender(evt);
  });
  app.route();
})();
