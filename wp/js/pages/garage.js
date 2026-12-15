/* ==========================================================================
   ARGENTUM PREMIUM: MY GARAGE, client portal (ported from the first site)
   Live: subscribes to AGStore events, so a stage move in the studio-team view
   (another tab) re-renders the Live Build Tracker instantly. The tracker and
   its bay updates are text only (client decision: no images in the tracker).
   Without a session, ?ref=ARG-XXXXX opens a read-only tracker (WhatsApp links).
   ========================================================================== */
(function () {
  const S = window.AGStore; const A = window.AGP;
  const { $, $$, esc, ic } = A;
  const STAGES = AG.STAGES; const LAST = STAGES.length - 1;
  // declared up here: the guest tracker (?ref=) renders before the client-portal section below runs
  const STAGE_INFO = ['Your slot is confirmed', 'Walk-around, photos and keys handed over', 'Paint-depth readings and swirl-light check', 'Foam, iron-fallout, tar and clay', 'Staged machine polishing', 'Film or coating laid panel by panel', 'Left to cure in a controlled bay', 'Studio-light inspection, every panel', 'Washed, signed off and ready for you'];
  const qs = new URLSearchParams(location.search);
  if (qs.get('d')) S.importSnap(qs.get('d'));   // tracker links carry the latest booking snapshot
  const refQ = (qs.get('ref') || '').trim().toUpperCase();
  let me = S.session();

  if (!me && !refQ) { location.replace('/login/?next=' + encodeURIComponent('/my-garage/' + location.hash)); return; }
  if (me && me.role !== 'client' && !refQ) { location.replace('/command-centre/'); return; }

  let cdTimer = null;
  const seen = (() => { try { return JSON.parse(localStorage.getItem('ag.g.seen')) || {}; } catch (e) { return {}; } })();
  const isUnread = (t) => { const l = t.msgs[t.msgs.length - 1]; return !!l && l.from !== 'client' && (seen[t.id] || 0) < l.at; };
  const st = { trk: null, thread: null, gal: 'all', btab: 'upcoming', fresh: null, mcal: null };
  const sizeLabel = (id) => (AG.SIZES.find((s) => s.id === id) || {}).label || '';
  const fleetCar = (id) => AG.FLEET.find((f) => f.id === id);
  const handTime = (d) => (S.utils.parse(d).getDay() === 6 ? '12:00' : '16:00');
  const dropTs = (b) => { const d = S.utils.parse(b.date); d.setHours(+S.slotTime(b.slot).split(':')[0], 0, 0, 0); return d.getTime(); };
  const updatesOf = (bid) => S.where('updates', (u) => u.booking === bid).sort((a, b) => a.at - b.at);
  const first = (n) => String(n || '').split(' ')[0];
  const reserveLink = (b, v) => { const P = AG.pkg(b.pkg) || {}; return `/reserve/?service=${encodeURIComponent(b.service)}&pkg=${encodeURIComponent(b.pkg)}&size=${encodeURIComponent((v && v.size) || 'sedan')}`; };

  /* ======================= GUEST: track by reference ======================= */
  if (!me || me.role !== 'client') { guest(); return; }

  /* ======================= CLIENT PORTAL ======================= */
  A.pin(me);
  const data = () => {
    me = S.session() || me;
    const vehicles = S.where('vehicles', (v) => v.owner === me.id);
    const bookings = S.where('bookings', (b) => b.user === me.id).sort((a, b) => (a.date < b.date ? -1 : 1));
    return {
      vehicles, bookings,
      active: bookings.filter(A.active),
      upcoming: bookings.filter(A.upcoming),
      past: bookings.filter((b) => b.status === 'collected' || b.status === 'cancelled' || (!A.active(b) && !A.upcoming(b))).reverse(),
      quotes: S.where('quotes', (q) => q.user === me.id),
      invoices: S.where('invoices', (i) => i.user === me.id).sort((a, b) => (a.date < b.date ? 1 : -1)),
      warranties: S.where('warranties', (w) => w.user === me.id).sort((a, b) => (a.end < b.end ? 1 : -1)),
      threads: S.where('threads', (t) => t.user === me.id).sort((a, b) => lastAt(b) - lastAt(a)),
    };
  };
  const lastAt = (t) => (t.msgs.length ? t.msgs[t.msgs.length - 1].at : 0);

  const NAV = [
    { id: 'overview', label: 'Overview', icon: 'dash', group: '' },
    { id: 'vehicles', label: 'My Vehicles', short: 'Vehicles', icon: 'car', group: '' },
    { id: 'bookings', label: 'Bookings', icon: 'cal', group: '' },
    { id: 'quotes', label: 'Quotes', icon: 'file', group: '' },
    { id: 'invoices', label: 'Invoices', icon: 'tag', group: '' },
    { id: 'messages', label: 'Messages', icon: 'msg', group: '' },
    { id: 'profile', label: 'Profile', short: 'Profile', icon: 'user', group: '' },
    // still reachable from links inside the portal, just not in the menu
    { id: 'tracker', label: 'Live Build Tracker', short: 'Tracker', icon: 'track', group: '', hidden: true },
    { id: 'courtesy', label: 'Courtesy Car', icon: 'key', group: '', hidden: true },
    { id: 'gallery', label: 'Before & After', icon: 'image', group: '', hidden: true },
    { id: 'warranty', label: 'Warranty & Aftercare', icon: 'shield', group: '', hidden: true },
    { id: 'refer', label: 'Refer a Friend', icon: 'gift', group: '', hidden: true },
  ];
  const app = A.shell({
    title: 'My Garage', kicker: 'Client portal', docTitle: 'My Garage · Argentum', nav: NAV, tabs: ['overview', 'vehicles', 'bookings', 'messages'], defaultRoute: 'overview', user: me, roleLabel: 'Client',
    topExtra: `<span class="pt-live" title="Live — updates from the workshop appear instantly"><span class="dot-live"></span><span class="t">Live</span></span>`,
    sideFoot: `<button type="button" class="pt-nav__a" data-chat>${ic('spark')}<span class="t">Ask the Concierge</span></button><a class="pt-nav__a" href="${S.waLink('Hi Argentum, a question about my car.')}" target="_blank" rel="noopener">${A.waIcon(20)}<span class="t">WhatsApp the workshop</span></a>`,
    userMenu: `<a href="#profile">${ic('user', 18)} Profile &amp; preferences</a><a href="/reserve/">${ic('cal', 18)} Reserve a slot</a>`,
    render,
  });
  const view = app.view;

  if (refQ) { const b = S.bookingByRef(refQ); if (b && b.user === me.id) { st.trk = b.id; history.replaceState(null, '', '/my-garage/#tracker'); } }
  if (qs.get('welcome')) { setTimeout(() => A.toast(`Welcome, ${first(me.name)}`, 'Add your car and reserve your first slot — we’ll keep everything here.'), 600); history.replaceState(null, '', '/my-garage/' + location.hash); }

  if (S.preview && S.preview()) {
    const pv = S.preview(); const bar = document.createElement('div');
    bar.setAttribute('role', 'status');
    bar.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:200;background:#FF4E00;color:#fff;padding:10px 16px;border-radius:999px;font:600 13px/1.3 system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.35);display:flex;gap:12px;align-items:center';
    bar.innerHTML = `<span>Viewing as ${esc(pv.name)}. Read-only: nothing you do here is saved.</span><a href="${esc(pv.exit)}" style="color:#fff;text-decoration:underline">Exit</a>`;
    document.body.appendChild(bar);
  }

  function badges() {
    const d = data();
    A.badge('messages', d.threads.filter((t) => isUnread(t)).length);
    A.badge('bookings', d.active.length);
    A.badge('quotes', d.quotes.filter((q) => q.status === 'sent').length);
    A.badge('invoices', d.invoices.filter((i) => i.status === 'unpaid').length);
  }

  /* ---------- router render ---------- */
  function render(route, param, meta) {
    const R = { overview, tracker, vehicles, bookings, courtesy, gallery, quotes, invoices, warranty, messages, profile, refer }[route];
    view.innerHTML = R(param);
    after(route);
    badges();
  }
  function after(route) {
    A.armGauges(view);
    if (route === 'warranty') AGUI.accordions(view);
    if (route === 'gallery') AGUI.baSliders(view);
    if (route === 'messages') { const b = $('.thr__body', view); if (b) b.scrollTop = b.scrollHeight; markSeen(); }
    tick();
  }

  /* ---------- shared bits ---------- */
  function head(n, label, title, sub, right) {
    return `<div class="ph"><div><span class="plabel"><span class="n">${n}</span> / ${esc(label)}</span><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${right ? `<div class="ph__r">${right}</div>` : ''}</div>`;
  }
  function stageBlock(b, big) {
    const v = A.veh(b.vehicle); const p = A.stageP(b); const s = b.stage || 0;
    const now = b.status === 'collected' ? 'Collected' : STAGES[s];
    return `<div class="trk__gauge">${A.gauge(p, big ? 132 : 108, `<span class="gauge-num">${Math.round(p * 100)}<small>%</small></span>`)}
      <div><span class="plabel">${b.status === 'ready' ? 'Ready now' : 'Current stage'}</span><p class="trk__stage">${esc(now)}</p><p class="pmuted" style="margin:6px 0 0">${b.status === 'ready' ? 'Collect any time during workshop hours' : `Est. hand-back ${A.fmtShort(A.handBack(b))} by ${handTime(A.handBack(b))}`}</p></div></div>`;
  }
  function cd(ts) { return `<div class="cd" data-cd="${ts}" aria-label="Countdown to drop-off"><div><b>0</b><span>Days</span></div><div><b>00</b><span>Hrs</span></div><div><b>00</b><span>Min</span></div><div><b>00</b><span>Sec</span></div></div>`; }
  function tick() {
    const els = $$('[data-cd]'); clearInterval(cdTimer); if (!els.length) return;
    const f = () => els.forEach((el) => {
      let s = Math.max(0, Math.floor((+el.dataset.cd - Date.now()) / 1000));
      const d = Math.floor(s / 86400); s -= d * 86400; const h = Math.floor(s / 3600); s -= h * 3600; const m = Math.floor(s / 60); s -= m * 60;
      const b = el.querySelectorAll('b'); b[0].textContent = d; b[1].textContent = String(h).padStart(2, '0'); b[2].textContent = String(m).padStart(2, '0'); b[3].textContent = String(s).padStart(2, '0');
    });
    f(); cdTimer = setInterval(f, 1000);
  }
  const empty = (t, s, cta) => `<div class="empty-s"><b>${t}</b>${s}${cta ? `<div>${cta}</div>` : ''}</div>`;

  /* ======================= OVERVIEW ======================= */
  function overview() {
    const d = data(); const a = d.active[0]; const nx = d.upcoming[0];
    const activeW = d.warranties.filter((w) => w.end >= A.todayISO());
    const spend = d.bookings.filter((b) => b.status !== 'cancelled').reduce((s, b) => s + (b.total || 0), 0);
    const sub = [a ? `${d.active.length} car${d.active.length > 1 ? 's' : ''} in the workshop right now` : 'No cars in the workshop right now', nx ? `next drop-off ${A.fmtShort(nx.date)}` : 'nothing booked yet'].join(' · ');
    let hero;
    if (a) {
      const v = A.veh(a.vehicle);
      hero = `<article class="car-hero car-hero--text" style="min-height:440px">
        <div class="car-hero__top"><span class="glass-tag"><span class="dot-live"></span>In the workshop · Live</span><span class="glass-tag">${esc(a.bay || 'Bay')} · ${esc(a.ref)}</span></div>
        <div class="car-hero__in"><div><span class="plabel">${esc(A.pkgName(a.pkg))}</span><h2 class="h2" style="margin-top:12px;font-size:clamp(30px,3.4vw,52px)">${esc(A.vname(a.vehicle))}</h2>
        <div class="mt-3">${stageBlock(a, true)}</div></div>
        <a class="btn btn--primary" href="#tracker/${a.id}">Open live tracker ${AGUI.I.arrow}</a></div></article>`;
    } else if (nx) {
      const v = A.veh(nx.vehicle);
      hero = `<article class="car-hero" style="min-height:440px"><img src="${esc(A.vphoto(v))}" alt="${esc(A.vname(nx.vehicle))}">
        <div class="car-hero__top"><span class="glass-tag">Next up · ${esc(nx.ref)}</span></div>
        <div class="car-hero__in"><div style="flex:1;min-width:260px"><span class="plabel">${esc(A.pkgName(nx.pkg))}</span><h2 class="h2" style="margin-top:12px;font-size:clamp(30px,3.4vw,52px)">${esc(A.vname(nx.vehicle))}</h2>
        <p class="pmuted" style="margin:10px 0 18px">Drop-off ${A.fmtD(nx.date, { weekday: 'long', day: 'numeric', month: 'long' })} at ${S.slotTime(nx.slot)}</p></div>
        <a class="btn btn--primary" href="#bookings">Manage booking ${AGUI.I.arrow}</a></div></article>`;
    } else {
      hero = `<article class="car-hero" style="min-height:440px"><img src="/wp-content/uploads/argentum/assets/photo/supercar-white.jpg" alt="A white supercar photographed against a black background">
        <div class="car-hero__in"><div><span class="plabel">Your garage is ready</span><h2 class="h2" style="margin-top:12px">Ready to give your vehicle some <span class="serif">love?</span></h2></div><a class="btn btn--primary" href="/reserve/">Reserve your slot ${AGUI.I.arrow}</a></div></article>`;
    }
    const nextCard = nx ? `<div class="pc"><div class="pc__hd"><h3>Next drop-off <small>${esc(nx.ref)}</small></h3><a href="#bookings">Manage</a></div>${cd(dropTs(nx))}
        <div class="rowi mt-2" style="padding-bottom:0"><div class="thumb"><img src="${esc(A.vphoto(A.veh(nx.vehicle)))}" alt=""></div><div class="rowi__m"><b>${esc(A.vname(nx.vehicle))}</b><span>${esc(A.pkgName(nx.pkg))} · ${A.fmtShort(nx.date)}, ${S.slotTime(nx.slot)}</span></div><div class="rowi__r">${A.pill(nx.status)}</div></div></div>`
      : `<div class="pc"><div class="pc__hd"><h3>Next drop-off</h3></div>${empty('Nothing booked yet', 'Choose a package and a date in under a minute.', '<a class="btn btn--sm btn--primary" href="/reserve/">Reserve</a>')}</div>`;
    const wNear = activeW.slice().sort((a, b) => (a.end < b.end ? -1 : 1))[0];
    const wCard = `<div class="pc"><div class="pc__hd"><h3>Warranty <small>${activeW.length} active</small></h3><a href="#warranty">Certificates</a></div>
      ${activeW.length ? activeW.slice(0, 3).map((w) => { const tot = A.daysBetween(w.start, w.end), left = Math.max(0, A.daysBetween(A.todayISO(), w.end)); return `<div style="margin-bottom:14px"><div class="frow" style="margin-bottom:8px"><b class="head" style="font-size:14px">${esc(w.service)}</b><span class="pmuted">${left} days left</span></div><div class="bar"><i style="--v:${(left / tot).toFixed(3)}"></i></div><span class="pmuted" style="font-size:12px">${esc(A.vname(w.vehicle))} · until ${A.fmtD(w.end)}</span></div>`; }).join('') : empty('No active warranties', 'Every Argentum service carries a 1-year warranty.')}
      ${wNear && A.daysBetween(A.todayISO(), wNear.end) < 60 ? `<div class="notice notice--o mt-2">${ic('shield')}<span>Your ${esc(wNear.service)} warranty ends soon. <a class="link-u" href="#warranty">Book a check-up</a></span></div>` : ''}</div>`;
    const ups = d.bookings.flatMap((b) => updatesOf(b.id).map((u) => ({ ...u, b }))).sort((x, y) => y.at - x.at).slice(0, 4);
    const feed = `<div class="pc span-2"><div class="pc__hd"><h3>Latest from the bay</h3>${a ? `<a href="#tracker/${a.id}">Live tracker</a>` : ''}</div>
      ${ups.length ? `<div class="pg pg--2">${ups.map((u) => `<div class="upd upd--np" style="animation:none"><div><span class="tagc tagc--o">${esc(STAGES[u.stage])}</span><p style="margin-top:8px">${esc(u.note || 'Update from the workshop.')}</p><small>${esc(A.vname(u.b.vehicle))} · ${A.ago(u.at)}</small></div></div>`).join('')}</div>` : empty('No updates yet', 'Notes from the bay appear here at every stage of your build.')}</div>`;
    const lastDone = d.bookings.filter((b) => b.status === 'collected').slice(-3).reverse();
    const again = `<div class="pc"><div class="pc__hd"><h3>Reserve again</h3></div>
      ${lastDone.length ? `<div class="rows">${lastDone.map((b) => { const v = A.veh(b.vehicle); return `<a class="rowi" href="${reserveLink(b, v)}"><div class="thumb"><img src="${esc(A.vphoto(v))}" alt=""></div><div class="rowi__m"><b>${esc(A.pkgName(b.pkg))}</b><span>${esc(A.vname(b.vehicle))} · ${A.fmtD(b.date, { month: 'short', year: 'numeric' })}</span></div><div class="rowi__r">${ic('arrow', 18)}</div></a>`; }).join('')}</div>` : ''}
      <a class="btn btn--block btn--sm mt-2" href="/reserve/">New reservation</a>
      <a class="btn btn--block btn--sm btn--ghost mt-1" href="/reserve/?service=detailing&pkg=det-decon">Book a maintenance wash</a></div>`;
    const openQ = d.quotes.filter((q) => q.status === 'sent'), unpaid = d.invoices.filter((i) => i.status === 'unpaid'), unread = d.threads.filter((t) => isUnread(t));
    const line = (href, icon, label, val, note) => `<a class="rowi" href="${href}"><div class="thumb" style="display:grid;place-items:center">${ic(icon, 18)}</div><div class="rowi__m"><b>${label}</b><span>${note}</span></div><div class="rowi__r"><b class="head">${val}</b></div></a>`;
    const mine = `<div class="pc"><div class="pc__hd"><h3>Your garage</h3></div><div class="rows">
      ${line('#vehicles', 'car', 'My vehicles', d.vehicles.length, d.vehicles.length ? esc(d.vehicles.slice(0, 2).map((v) => A.vname(v.id)).join(', ')) : 'Add your car')}
      ${line('#bookings', 'cal', 'Bookings', d.bookings.filter((b) => b.status !== 'cancelled').length, d.active.length ? `${d.active.length} in the workshop now` : (nx ? `Next on ${A.fmtShort(nx.date)}` : 'Nothing booked'))}
      ${line('#quotes', 'file', 'Quotes', openQ.length, openQ.length ? `${openQ.length} to review` : 'Nothing waiting')}
      ${line('#invoices', 'tag', 'Invoices', unpaid.length, unpaid.length ? `${unpaid.length} unpaid` : 'All paid')}
      ${line('#messages', 'msg', 'Messages', unread.length, unread.length ? `${unread.length} unread` : 'No new messages')}
    </div></div>`;
    const stats = `<div class="pg pg--4 mt-3">
      <div class="pc kpi"><div class="kpi__k">Vehicles ${ic('car', 18)}</div><div class="kpi__v">${d.vehicles.length}</div><div class="kpi__d"><a class="link-u" href="#vehicles">Manage garage</a></div></div>
      <div class="pc kpi"><div class="kpi__k">Workshop visits ${ic('cal', 18)}</div><div class="kpi__v">${d.bookings.filter((b) => b.status !== 'cancelled').length}</div><div class="kpi__d">Since ${A.fmtD(me.created, { month: 'short', year: 'numeric' })}</div></div>
      <div class="pc kpi"><div class="kpi__k">Active warranties ${ic('shield', 18)}</div><div class="kpi__v">${activeW.length}</div><div class="kpi__d">1 year on every service</div></div>
      <div class="pc kpi kpi--hi"><div class="kpi__k">Protection invested ${ic('star', 18)}</div><div class="kpi__v">${AG.fmt(spend)}</div><div class="kpi__d">Across ${d.vehicles.length} vehicle${d.vehicles.length === 1 ? '' : 's'}</div></div></div>`;
    return head('01', 'My Garage', `${A.greeting()}, <span class="serif-o">${esc(first(me.name))}.</span>`, sub, `<a class="btn btn--primary" href="/reserve/">${d.bookings.length ? 'Reserve again' : 'Reserve your slot'} ${AGUI.I.arrow}</a>`)
      + `<div class="pg pg--side">${hero}<div class="pg">${nextCard}${mine}</div></div><div class="pg mt-3">${feed.replace('pc span-2', 'pc')}</div>`;
  }

  /* ======================= LIVE BUILD TRACKER ======================= */
  function trackerCore(b, opts = {}) {
    const v = A.veh(b.vehicle); const ups = updatesOf(b.id); const s = b.stage || 0; const done = b.status === 'collected';
    const tech = b.tech ? first(A.user(b.tech).name) : 'Assigned on check-in';
    const notStarted = s === 0 && !done;
    const n = STAGES.length;
    const pct = done ? 100 : Math.round((s / (n - 1)) * 100);
    const stageName = done ? 'Delivered' : STAGES[s];
    const now = done ? 'Handed back' : notStarted ? 'Awaiting drop-off' : s === LAST ? 'Ready to collect' : 'In progress now';
    const hb = b.status === 'ready' ? 'Today' : A.fmtShort(A.handBack(b));
    const segs = STAGES.map((nm, i) => `<i class="${done || i < s ? 'done' : i === s ? 'on' : ''}" title="${esc(nm)}"></i>`).join('');
    const band = `<div class="trk2__band">
        <div class="trk2__stage"><span class="trk2__k">${notStarted ? 'Drop-off' : 'Current stage'}</span><b>${notStarted ? A.fmtD(b.date, { weekday: 'short', day: 'numeric', month: 'short' }) + ', ' + S.slotTime(b.slot) : esc(stageName)}</b><span class="trk2__now">${A.active(b) ? '<span class="dot-live"></span>' : ''}${now}</span></div>
        <div class="trk2__prog"><div class="trk2__pct"><b>${pct}<i>%</i></b><span>${done ? 'Complete' : `Stage ${s + 1} of ${n}`}</span></div><div class="trk2__segs" aria-label="${pct}% complete">${segs}</div></div>
        <dl class="trk2__facts"><div><dt>Hand-back</dt><dd>${hb}</dd></div><div><dt>Bay</dt><dd>${esc(b.bay || 'On arrival')}</dd></div><div><dt>Technician</dt><dd>${esc(tech)}</dd></div></dl>
      </div>`;
    const hero = `<div class="trk__hero"><article class="trk2__car">
        <div class="trk2__tags"><span class="trk2__ref">${A.active(b) ? '<span class="dot-live"></span>Live' : done ? 'Delivered' : 'Booked'} · ${esc(b.ref)}</span>${v.reg ? `<span class="plate">${esc(v.reg)}</span>` : ''}</div>
        <div class="trk2__cap"><span>${esc(A.pkgName(b.pkg))}</span><b>${esc(A.vname(b.vehicle))}</b></div>
        <dl class="trk2__rows">
          <div><dt>Status</dt><dd>${now}</dd></div>
          <div><dt>Drop-off</dt><dd>${A.fmtD(b.date, { weekday: 'short', day: 'numeric', month: 'short' })}, ${S.slotTime(b.slot)}</dd></div>
          <div><dt>Hand-back</dt><dd>${hb}</dd></div>
          <div><dt>Next up</dt><dd>${done ? 'Enjoy the drive' : s < LAST ? esc(STAGES[s + 1]) : 'Collection'}</dd></div>
        </dl>
        ${notStarted ? `<div class="trk2__cd">${cd(dropTs(b))}</div>` : ''}
      </article>
      ${opts.guest ? '' : `<div class="notice mt-2">${ic('bolt')}<span>You’ll get ${[me.prefs && me.prefs.whatsapp ? 'WhatsApp' : '', me.prefs && me.prefs.email ? 'email' : '', me.prefs && me.prefs.push ? 'push' : ''].filter(Boolean).join(' + ') || 'an'} update at every stage. <a class="link-u" href="#profile">Change</a></span></div>`}
    </div>`;
    const items = STAGES.map((name, i) => {
      const isDone = done || i < s; const isNow = !done && i === s;
      const su = ups.filter((u) => u.stage === i);
      const t = su.length ? su[0].at : i === 0 ? (b.createdAt || S.utils.parse(b.created || b.date).getTime()) : null;
      const cls = isDone ? 'is-done' : isNow ? 'is-now' : 'is-next';
      return `<li class="tl__i ${cls} ${st.fresh === b.id + ':' + i ? 'is-fresh' : ''}" ${isNow ? 'aria-current="step"' : ''}>
        <span class="tl__dot">${isDone ? ic('check', 18) : `<span>${String(i + 1).padStart(2, '0')}</span>`}</span>
        <div class="tl__b"><div class="tl__h"><b>${esc(name)}</b>${(isDone || isNow) && t ? `<time datetime="${new Date(t).toISOString()}">${i === 0 && !su.length && !b.createdAt ? A.fmtD(S.utils.iso(new Date(t))) : A.fmtDT(t)}</time>` : ''}</div>
          ${isNow ? `<span class="tl__now"><span class="dot-live"></span>${i === LAST ? 'Ready — come and collect' : i === 0 ? 'Awaiting drop-off' : 'In progress now'}</span>` : ''}
          ${!isDone && !isNow ? `<span class="tl__info">${STAGE_INFO[i] || ''}</span>` : ''}
          ${su.length ? `<div class="tl__u">${su.map((u) => updHTML(u, true)).join('')}</div>` : ''}
        </div></li>`;
    }).join('');
    const extra = ups.filter((u) => u.stage > s && !done);
    return `${band}<div class="trk">${hero}<div class="pc"><div class="pc__hd"><h3>Build timeline <small>${done ? 'Delivered' : `${s + 1} of ${n}`}</small></h3>${opts.guest ? '' : `<button class="lnk" data-act="msgcar" data-id="${b.id}">${ic('msg', 16)} Message the team</button>`}</div><ol class="tl" aria-label="Build stages">${items}</ol>${extra.length ? extra.map((u) => updHTML(u, true)).join('') : ''}</div></div>`;
  }
  function updHTML(u, noMedia) {
    const media = noMedia === true ? '' : u.video ? `<div class="upd__m"><video src="${esc(u.video)}" muted playsinline controls preload="metadata"></video></div>`
      : u.photo ? `<div class="upd__m"><img src="${esc(u.photo)}" alt="${esc(STAGES[u.stage])} photo" loading="lazy"><button type="button" data-act="photo" data-src="${esc(u.photo)}" data-cap="${esc(STAGES[u.stage])}" aria-label="Open photo full size"></button></div>` : '';
    return `<div class="upd ${media ? '' : 'upd--np'}">${media}<div><p>${esc(u.note || 'Stage complete.')}</p><small>${esc(u.by === 'system' ? 'Argentum' : first((S.find('users', u.by) || {}).name || u.by))} · ${A.ago(u.at)}</small></div></div>`;
  }
  function tracker(param) {
    const d = data();
    const cands = [...d.active, ...d.upcoming, ...d.bookings.filter((b) => b.status === 'collected').slice(-2).reverse()];
    if (param && cands.some((b) => b.id === param)) st.trk = param;
    let b = cands.find((x) => x.id === st.trk) || cands[0];
    if (!b) return head('03', 'Live Build Tracker', 'Live build <span class="serif-o">tracker.</span>', 'Follow your car through every stage, live from the bay.') + empty('No builds to track yet', 'When your car is with us you’ll see every stage here — inspection, decontamination, correction, protection, curing and the final quality check.', '<a class="btn btn--sm btn--primary" href="/reserve/">Reserve your slot</a>');
    st.trk = b.id;
    const pick = cands.length > 1 ? `<div class="trk-pick" role="group" aria-label="Choose a vehicle">${cands.map((c) => `<button type="button" data-act="trk" data-id="${c.id}" aria-pressed="${c.id === b.id}">${esc(A.vname(c.vehicle))} · ${A.active(c) ? 'In workshop' : c.status === 'collected' ? 'Delivered' : A.fmtShort(c.date)}</button>`).join('')}</div>` : '';
    return head('03', 'Live Build Tracker', `Your ${esc(A.veh(b.vehicle).model || 'car')}, <span class="serif-o">live.</span>`, 'Every stage, the moment the team posts it. No refresh needed.', `<span class="pt-live"><span class="dot-live"></span>Updating live</span>`) + pick + trackerCore(b);
  }

  /* ======================= VEHICLES ======================= */
  function vehicles() {
    const d = data();
    const cards = d.vehicles.map((v) => {
      const hist = d.bookings.filter((b) => b.vehicle === v.id).reverse();
      const war = d.warranties.filter((w) => w.vehicle === v.id && w.end >= A.todayISO());
      const act = hist.find(A.active);
      return `<article class="pc vcard"><div class="vcard__img"><img src="${esc(A.vphoto(v))}" alt="${esc(v.make)} ${esc(v.model)}" loading="lazy">${act ? `<span class="glass-tag"><span class="dot-live"></span>In the workshop</span>` : ''}</div>
        <div class="vcard__bd"><div class="frow"><h3>${esc(v.make)} ${esc(v.model)}</h3>${v.reg ? `<span class="plate">${esc(v.reg)}</span>` : ''}</div>
          <div class="vcard__meta">${v.year ? `<span class="tagc">${esc(v.year)}</span>` : ''}${v.colour ? `<span class="tagc">${esc(v.colour)}</span>` : ''}${v.size ? `<span class="tagc">${esc(sizeLabel(v.size))}</span>` : ''}${war.length ? `<span class="tagc tagc--o">${war.length} warranty</span>` : ''}</div>
          <div><span class="pmuted" style="font-size:11px;letter-spacing:.18em;text-transform:uppercase;font-weight:500">Service history</span>
          ${hist.length ? `<div class="rows mt-1">${hist.map((b) => `<div class="rowi" style="grid-template-columns:minmax(0,1fr) auto;padding:10px 0"><div class="rowi__m"><b style="font-size:14px">${esc(A.pkgName(b.pkg))}</b><span>${A.fmtD(b.date)} · ${esc(b.ref)}</span></div><div class="rowi__r">${A.pill(b.status)}</div></div>`).join('')}</div>` : `<p class="pmuted mt-1">No visits yet.</p>`}</div>
          <div class="row" style="margin-top:auto"><button class="btn btn--xs" data-act="veh" data-id="${v.id}">${ic('edit', 14)} Edit</button><a class="btn btn--xs btn--primary" href="/reserve/?size=${esc(v.size || '')}">Book</a>${act ? `<a class="btn btn--xs" href="#tracker/${act.id}">Track</a>` : ''}</div></div></article>`;
    }).join('');
    return head('02', 'My Vehicles', 'Your <span class="serif-o">garage.</span>', 'Every car you trust us with, with its full service history and warranties.', `<button class="btn btn--primary" data-act="veh">${ic('plus', 16)} Add a vehicle</button>`)
      + `<div class="pg pg--auto">${cards}<button class="pc empty-s" data-act="veh" style="min-height:320px;display:grid;place-content:center;border-style:dashed">${ic('plus', 28)}<b class="mt-2">Add a vehicle</b>Make, model, colour and a photo.</button></div>`;
  }
  function vehicleModal(id) {
    const v = id ? A.veh(id) : { size: 'sedan', photo: A.ASSETS[0] };
    let photo = v.photo || A.ASSETS[0];
    A.modal({
      title: id ? `Edit ${esc(v.make)} ${esc(v.model)}` : 'Add a vehicle', label: 'My Vehicles', wide: true,
      html: `<form class="pf" id="vForm" novalidate>
        <div class="pf pf--3"><label class="field"><span>Make</span><input class="input" name="make" value="${esc(v.make || '')}" placeholder="BMW" required></label>
        <label class="field"><span>Model</span><input class="input" name="model" value="${esc(v.model || '')}" placeholder="X5 M Sport" required></label>
        <label class="field"><span>Year</span><input class="input" name="year" inputmode="numeric" value="${esc(v.year || '')}" placeholder="2025"></label></div>
        <div class="pf pf--3"><label class="field"><span>Colour</span><input class="input" name="colour" value="${esc(v.colour || '')}" placeholder="Black Sapphire"></label>
        <label class="field"><span>Registration</span><input class="input" name="reg" value="${esc(v.reg || '')}" placeholder="ND 123-456"></label>
        <label class="field"><span>Size</span><select class="select" name="size">${AG.SIZES.map((s) => `<option value="${s.id}" ${v.size === s.id ? 'selected' : ''}>${s.label} — ${s.hint}</option>`).join('')}</select></label></div>
        <div class="field"><span>Photo</span>
          <label class="upl"><input type="file" accept="image/*" id="vFile"><span>${ic('camera', 24)}</span><span><b>Upload your own photo</b><span>JPG or PNG — resized on your device</span></span><img class="upl__prev" id="vPrev" src="${esc(photo)}" alt="Selected photo"></label>
          <span class="pmuted" style="font-size:12px;margin-top:6px">…or choose one from the workshop</span>
          <div class="picker" role="group" aria-label="Workshop photos">${A.ASSETS.map((src) => `<button type="button" data-src="${src}" aria-pressed="${src === photo}" aria-label="Use photo ${src.split('/').pop()}"><img src="${src}" alt="" loading="lazy"></button>`).join('')}</div></div>
        <p class="ferr"></p></form>`,
      actions: `<button class="btn btn--sm" data-close>Cancel</button><button class="btn btn--sm btn--primary" data-save>${id ? 'Save changes' : 'Add to garage'}</button>`,
      onMount(el, close) {
        const setP = (src) => { photo = src; $('#vPrev', el).src = src; $$('.picker button', el).forEach((b) => b.setAttribute('aria-pressed', b.dataset.src === src)); };
        $$('.picker button', el).forEach((b) => b.addEventListener('click', () => setP(b.dataset.src)));
        $('#vFile', el).addEventListener('change', async (e) => { try { const r = await A.imgFile(e.target.files[0], 1200); $('#vPrev', el).src = r.preview; photo = r.data; $$('.picker button', el).forEach((b) => b.setAttribute('aria-pressed', 'false')); } catch (er) { $('.ferr', el).textContent = 'That file could not be read as an image.'; } });
        $('[data-save]', el).addEventListener('click', () => {
          const f = $('#vForm', el); const o = Object.fromEntries(new FormData(f).entries());
          if (!o.make.trim() || !o.model.trim()) { $('.ferr', el).textContent = 'Please add the make and model.'; return; }
          S.saveVehicle({ ...(id ? { id } : {}), owner: me.id, make: o.make.trim(), model: o.model.trim(), year: o.year ? +o.year || o.year : '', colour: o.colour.trim(), reg: o.reg.trim().toUpperCase(), size: o.size, photo });
          close(); A.toast(id ? 'Vehicle updated' : 'Vehicle added', `${o.make} ${o.model} is in your garage.`);
        });
      },
    });
  }

  /* ======================= BOOKINGS ======================= */
  function bookingCard(b) {
    const v = A.veh(b.vehicle); const adds = (b.addons || []).map((a) => (AG.addon(a) || {}).name).filter(Boolean);
    const car = b.courtesy && fleetCar(b.courtesy);
    const up = A.upcoming(b), act = A.active(b);
    const cal = up ? S.calLinks(b) : null;
    return `<article class="pc" style="display:grid;grid-template-columns:auto minmax(0,1fr);gap:18px;align-items:start">
      <div class="thumb thumb--lg"><img src="${esc(A.vphoto(v))}" alt=""></div>
      <div style="min-width:0"><div class="frow" style="align-items:flex-start"><div style="min-width:0"><b class="head" style="font-size:18px;font-family:var(--font-display);letter-spacing:-.02em">${esc(A.pkgName(b.pkg))}</b><div class="pmuted">${esc(A.vname(b.vehicle))} · ${esc(b.ref)}</div></div>${A.pill(b.status)}</div>
        <dl class="kvs kvs--4 mt-2">
          <dt>Drop-off</dt><dd>${A.fmtShort(b.date)}, ${S.slotTime(b.slot)}</dd><dt>Hand-back</dt><dd>${A.fmtShort(A.handBack(b))}</dd>
          <dt>Total</dt><dd>${A.money(b.total, b.from)}</dd><dt>Courtesy</dt><dd>${car ? esc(car.name) : '—'}</dd></dl>
        ${adds.length ? `<div class="vcard__meta mt-2">${adds.map((a) => `<span class="tagc">+ ${esc(a)}</span>`).join('')}</div>` : ''}
        <div class="row mt-2">
          ${act ? `<a class="btn btn--xs btn--primary" href="#tracker/${b.id}">${ic('track', 14)} Live tracker</a>` : ''}
          ${up ? `<button class="btn btn--xs" data-act="resched" data-id="${b.id}">${ic('cal', 14)} Reschedule</button><button class="btn btn--xs" data-act="addons" data-id="${b.id}">${ic('plus', 14)} Add-ons</button><a class="btn btn--xs" href="${cal.ics}" download="argentum-${esc(b.ref)}.ics">${ic('download', 14)} Calendar</a><a class="btn btn--xs" href="${cal.google}" target="_blank" rel="noopener">Google</a><button class="btn btn--xs btn--danger" data-act="cancel" data-id="${b.id}">Cancel</button>` : ''}
          ${b.status === 'collected' ? `<a class="btn btn--xs" href="${reserveLink(b, v)}">Book again</a>${S.where('invoices', (i) => i.booking === b.id)[0] ? `<button class="btn btn--xs" data-act="inv" data-id="${S.where('invoices', (i) => i.booking === b.id)[0].id}">${ic('file', 14)} Invoice</button>` : ''}` : ''}
        </div></div></article>`;
  }
  function bookings() {
    const d = data();
    const tabs = [['upcoming', 'Upcoming', d.upcoming], ['studio', 'In the workshop', d.active], ['past', 'Past', d.past]];
    const cur = tabs.find((t) => t[0] === st.btab) || tabs[0];
    return head('03', 'Bookings', 'Your <span class="serif-o">reservations.</span>', `Reschedule, add extras or cancel — ${esc(S.settings().cancellation || '')}`, `<a class="btn btn--primary" href="/reserve/">${ic('plus', 16)} New reservation</a>`)
      + `<div class="tabs-u" role="tablist">${tabs.map(([id, l, arr]) => `<button role="tab" aria-selected="${id === cur[0]}" data-act="btab" data-id="${id}">${l} <span class="pmuted">${arr.length}</span></button>`).join('')}</div>`
      + (cur[2].length ? `<div class="pg">${cur[2].map(bookingCard).join('')}</div>` : empty(cur[0] === 'upcoming' ? 'No upcoming reservations' : cur[0] === 'studio' ? 'Nothing in the workshop right now' : 'No past visits yet', 'Your reservations will appear here.', cur[0] !== 'past' ? '<a class="btn btn--sm btn--primary" href="/reserve/">Reserve your slot</a>' : ''));
  }
  function mcalHTML(b, ym, sel) {
    const [y, m] = ym; const firstD = new Date(y, m, 1); const startPad = (firstD.getDay() + 6) % 7; const dim = new Date(y, m + 1, 0).getDate();
    const min = S.utils.iso(S.utils.addDays(S.utils.today(), 1));
    let cells = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x) => `<span>${x}</span>`).join('') + '<i></i>'.repeat(startPad).replace(/<i><\/i>/g, '<span></span>');
    for (let i = 1; i <= dim; i++) {
      const k = S.utils.iso(new Date(y, m, i)); const load = S.dayLoad(k);
      const fits = S.workingDaysFrom(k, b.days || 1).every((d) => { const L = S.dayLoad(d); if (L.status === 'closed') return false; const self = (L.bookings || []).some((x) => x.id === b.id) ? 1 : 0; return L.booked - self < L.capacity; });
      const ok = k >= min && k !== b.date && !S.isClosed(k) && fits && (S.slotsFor(k).length > 0 || k === b.date);
      cells += `<button type="button" data-d="${k}" ${ok ? '' : 'disabled'} class="${load.status === 'limited' ? 'is-limited' : ''}" aria-pressed="${k === sel}" aria-label="${S.fmtDate(k)}${ok ? (load.status === 'limited' ? ', limited' : ', available') : ', unavailable'}">${i}</button>`;
    }
    return `<div class="mcal"><div class="mcal__hd"><button type="button" class="picon picon--sm" data-m="-1" aria-label="Previous month">${ic('back', 16)}</button><b>${firstD.toLocaleDateString('en-ZA', { month: 'long', year: 'numeric' })}</b><button type="button" class="picon picon--sm" data-m="1" aria-label="Next month">${ic('arrow', 16)}</button></div><div class="mcal__g">${cells}</div>
      <div class="legend mt-2"><span><i style="background:var(--ok)"></i>Open</span><span><i class="o"></i>Limited</span><span><i class="c"></i>Closed / full</span></div></div>`;
  }
  function reschedModal(id) {
    const b = S.find('bookings', id); if (!b) return;
    const t = S.utils.today(); let ym = [t.getFullYear(), t.getMonth()]; let sel = null, slot = null;
    A.modal({
      title: 'Choose a new drop-off', label: `Reschedule · ${b.ref}`,
      html: `<p class="pmuted" style="margin-top:0">${esc(A.pkgName(b.pkg))} takes about ${b.days || 1} working day${(b.days || 1) > 1 ? 's' : ''}. Dates reflect live workshop availability.</p><div id="mc"></div><div id="slots" class="mt-3"></div>`,
      actions: `<button class="btn btn--sm" data-close>Keep current date</button><button class="btn btn--sm btn--primary" data-ok disabled>Confirm new date</button>`,
      onMount(el, close) {
        const ok = $('[data-ok]', el);
        const draw = () => { $('#mc', el).innerHTML = mcalHTML(b, ym, sel); };
        const drawSlots = () => {
          if (!sel) { $('#slots', el).innerHTML = ''; return; }
          const sl = S.slotsFor(sel); if (!sl.find((s) => s.id === slot)) slot = sl[0] && sl[0].id;
          $('#slots', el).innerHTML = `<span class="plabel">Drop-off time · ${A.fmtShort(sel)}</span><div class="slots mt-1">${sl.map((s) => `<button type="button" class="slot" data-s="${s.id}" aria-pressed="${s.id === slot}"><b>${s.label}</b><span>${s.time}</span></button>`).join('')}</div><p class="pmuted mt-2" style="font-size:13px">Est. hand-back ${A.fmtD(S.handBack(sel, b.days || 1), { weekday: 'long', day: 'numeric', month: 'long' })}</p>`;
          ok.disabled = !slot;
        };
        el.addEventListener('click', (e) => {
          const m = e.target.closest('[data-m]'); if (m) { ym = [ym[0], ym[1] + +m.dataset.m]; if (ym[1] < 0) ym = [ym[0] - 1, 11]; if (ym[1] > 11) ym = [ym[0] + 1, 0]; draw(); return; }
          const d = e.target.closest('[data-d]'); if (d && !d.disabled) { sel = d.dataset.d; draw(); drawSlots(); return; }
          const s = e.target.closest('[data-s]'); if (s) { slot = s.dataset.s; drawSlots(); }
        });
        ok.addEventListener('click', () => { S.reschedule(b.id, sel, slot, me.name); close(); A.toast('Reservation moved', `${b.ref} is now ${A.fmtShort(sel)} at ${S.slotTime(slot)}. We’ve sent the confirmation.`); });
        draw();
      },
    });
  }
  function addonsModal(id) {
    const b = S.find('bookings', id); if (!b) return;
    const opts = AG.ADDONS.filter((a) => !(b.addons || []).includes(a.id) && (!a.needs || a.needs === b.service));
    A.modal({
      title: 'Add finishing touches', label: `Add-ons · ${b.ref}`,
      html: opts.length ? `<div class="rows">${opts.map((a) => `<label class="trow check" style="cursor:pointer"><span style="display:flex;gap:12px;align-items:flex-start"><input type="checkbox" value="${a.id}"><span><b>${esc(a.name)}</b><span>${a.quote ? 'Priced after inspection' : 'Applied during your visit'}</span></span></span><span class="num">${a.quote ? 'Quote' : AG.fmt(a.price)}</span></label>`).join('')}</div><div class="frow mt-3"><span class="pmuted">New estimated total</span><b class="num" id="adTot" style="font-size:22px">${A.money(b.total, b.from)}</b></div>` : empty('Everything’s already on', 'This booking already includes every add-on.'),
      actions: opts.length ? `<button class="btn btn--sm" data-close>Cancel</button><button class="btn btn--sm btn--primary" data-ok disabled>Add to booking</button>` : '',
      onMount(el, close) {
        const ok = $('[data-ok]', el); if (!ok) return;
        const sel = () => $$('input:checked', el).map((i) => i.value);
        el.addEventListener('change', () => { const s = sel(); ok.disabled = !s.length; const q = S.quoteTotal(b.pkg, [...(b.addons || []), ...s], A.veh(b.vehicle).size || 'sedan'); $('#adTot', el).textContent = A.money(q.total, q.from); });
        ok.addEventListener('click', () => { S.addAddons(b.id, sel()); close(); A.toast('Add-ons added', 'Your booking and total have been updated.'); });
      },
    });
  }

  /* ======================= COURTESY ======================= */
  function courtesy() {
    const d = data();
    const withCar = d.bookings.filter((b) => b.courtesy && b.status !== 'cancelled').reverse();
    const cards = withCar.map((b) => {
      const car = fleetCar(b.courtesy) || {}; const log = S.where('fleetLog', (l) => l.booking === b.id)[0];
      const state = log ? (log.status === 'out' ? ['out', `With you · due back ${A.fmtShort(log.due)}`] : ['returned', `Returned ${A.fmtShort(log.returned || log.due)}`]) : A.upcoming(b) ? ['scheduled', `Reserved · collect at drop-off ${A.fmtShort(b.date)}`] : ['returned', 'Completed'];
      return `<article class="pc cour">
        <div style="background:#f3f3f1;border-radius:18px;overflow:hidden;aspect-ratio:16/10"><img src="${esc(car.img)}" alt="${esc(car.name)}" style="width:100%;height:100%;object-fit:cover"></div>
        <div><span class="plabel">${esc(b.ref)} · ${esc(A.vname(b.vehicle))}</span><h3 class="h3" style="margin:8px 0 10px">${esc(car.name)}</h3>${A.pill(state[0], state[1])}
          <dl class="kvs mt-3"><dt>Transmission</dt><dd>${esc(car.trans)}</dd><dt>Seats</dt><dd>${car.seats}</dd><dt>Rate</dt><dd>${AG.fmt(car.rate)}/day · no deposit</dd>${log ? `<dt>Out</dt><dd>${A.fmtShort(log.out)} · ${Number(log.km).toLocaleString('en-ZA')} km · ${esc(log.fuel)}</dd>` : ''}</dl>
          <div class="notice mt-2">${ic('pin')}<span><b>Return details:</b> bring it back to ${esc(AG.BIZ.addressShort)} when you collect your car, with the same fuel level${log ? ` (${esc(log.fuel)})` : ''}.</span></div></div></article>`;
    }).join('');
    const offer = d.upcoming.filter((b) => !b.courtesy);
    const offerHTML = offer.length ? `<div class="pc mt-3"><div class="pc__hd"><h3>Need wheels while we work? <small>Courtesy car, no deposit</small></h3></div>${offer.map((b) => `<p class="pmuted" style="margin:0 0 10px">For <b class="head">${esc(A.vname(b.vehicle))}</b> · ${A.fmtShort(b.date)} – ${A.fmtShort(A.handBack(b))}</p><div class="pg pg--auto">${AG.FLEET.filter((f) => S.fleetAvailable(f.id, b.date, b.days || 1)).slice(0, 4).map((f) => `<div class="pc pc--panel" style="padding:14px"><div style="background:#fff;border-radius:10px;padding:10px;aspect-ratio:16/9;display:grid;place-items:center"><img src="${esc(f.img)}" alt="${esc(f.name)}" style="max-height:100%;object-fit:contain" loading="lazy"></div><div class="frow mt-2"><b class="head" style="font-size:14px">${esc(f.name)}</b><span class="num">${AG.fmt(f.rate)}<span class="pmuted">/day</span></span></div><button class="btn btn--xs btn--block mt-2" data-act="addcar" data-id="${b.id}" data-car="${f.id}">Add to ${esc(b.ref)}</button></div>`).join('')}</div>`).join('<hr class="divider">')}</div>` : '';
    return head('—', 'Courtesy Car', 'Keep <span class="serif-o">moving.</span>', 'Courtesy cars while your vehicle is in the workshop — no deposit required.')
      + (cards ? `<div class="pg">${cards}</div>` : empty('No courtesy car booked', 'Add one to an upcoming reservation below.')) + offerHTML;
  }

  /* ======================= GALLERY ======================= */
  function gallery() {
    const d = data();
    const groups = d.bookings.map((b) => ({ b, photos: updatesOf(b.id).filter((u) => u.photo) })).filter((g) => g.photos.length).reverse();
    const vids = Array.from(new Set(groups.map((g) => g.b.vehicle)));
    const shown = groups.filter((g) => st.gal === 'all' || g.b.vehicle === st.gal);
    const chips = vids.length > 1 ? `<div class="chips mb-3"><button class="chip" aria-pressed="${st.gal === 'all'}" data-act="gal" data-id="all">All cars</button>${vids.map((v) => `<button class="chip" aria-pressed="${st.gal === v}" data-act="gal" data-id="${v}">${esc(A.vname(v))}</button>`).join('')}</div>` : '';
    const body = shown.map((g) => {
      const fst = g.photos[0], lst = g.photos[g.photos.length - 1];
      return `<section class="mb-5"><div class="pc__hd"><h3>${esc(A.vname(g.b.vehicle))} <small>${esc(A.pkgName(g.b.pkg))} · ${A.fmtD(g.b.date, { month: 'long', year: 'numeric' })}</small></h3><span class="pmuted">${g.photos.length} photo${g.photos.length > 1 ? 's' : ''}</span></div>
        ${g.photos.length > 1 ? `<div class="ba mb-3" style="aspect-ratio:16/9;max-height:62svh"><img src="${esc(fst.photo)}" alt="${esc(STAGES[fst.stage])}"><div class="ba__after"><img src="${esc(lst.photo)}" alt="${esc(STAGES[lst.stage])}"></div><span class="ba__lab ba__lab--l">In the bay · ${esc(STAGES[fst.stage])}</span><span class="ba__lab ba__lab--r">Latest · ${esc(STAGES[lst.stage])}</span></div>` : ''}
        <div class="gal">${g.photos.map((u, i) => `<figure><img src="${esc(u.photo)}" alt="${esc(A.vname(g.b.vehicle))} — ${esc(STAGES[u.stage])}" loading="lazy"><button class="open" type="button" data-act="photo" data-src="${esc(u.photo)}" data-cap="${esc(STAGES[u.stage] + ' · ' + A.fmtDT(u.at))}" aria-label="Open photo: ${esc(STAGES[u.stage])}"></button><figcaption><span><b>${esc(STAGES[u.stage])}</b>${A.fmtD(S.utils.iso(new Date(u.at)))}</span><a href="${esc(u.photo)}" download="argentum-${esc(g.b.ref)}-${i + 1}.jpg" aria-label="Download photo">${ic('download', 16)}</a></figcaption></figure>`).join('')}</div></section>`;
    }).join('');
    return head('—', 'Before & After', 'Every photo, <span class="serif-o">every visit.</span>', 'Real photos of your car taken by the team in the bay. Download any of them.') + chips + (body || empty('No photos yet', 'Photos posted by the team during your build will collect here.'));
  }

  /* ======================= QUOTES & INVOICES ======================= */
  function quotes() {
    const d = data();
    const qHTML = d.quotes.length ? `<div class="pg pg--auto">${d.quotes.map((q) => `<article class="pc" style="display:flex;flex-direction:column;gap:14px"><div class="frow"><span class="plabel"><span class="n">${esc(q.no)}</span></span>${A.pill(q.status)}</div>
        <div><b class="head" style="font-family:var(--font-display);font-size:20px;letter-spacing:-.02em">${esc(A.vname(q.vehicle))}</b><div class="pmuted">Valid until ${A.fmtD(q.valid)}</div></div>
        <div class="rows">${q.items.map(([n, p]) => `<div class="frow" style="padding:8px 0;border-bottom:1px solid var(--line)"><span class="head" style="font-size:14px">${esc(n)}</span><span class="num">${AG.fmt(p)}</span></div>`).join('')}</div>
        <div class="frow"><span class="pmuted">Total</span><b class="num" style="font-size:24px">${AG.fmt(S.quoteTotalOf(q))}</b></div>
        <div class="row" style="margin-top:auto"><button class="btn btn--xs" data-act="quote" data-id="${q.id}">${ic('file', 14)} View</button>${q.status === 'sent' || q.status === 'draft' ? `<button class="btn btn--xs btn--primary" data-act="accept" data-id="${q.id}">${ic('check', 14)} Accept quote</button>` : ''}${q.status === 'accepted' ? `<a class="btn btn--xs btn--primary" href="/reserve/">Choose a date</a>` : ''}</div></article>`).join('')}</div>` : empty('No quotes', 'Ask for a tailored quote and it will appear here.', '<button class="btn btn--sm" data-chat>Ask the Concierge</button>');
    return head('04', 'Quotes', 'Your <span class="serif-o">quotes.</span>', 'Accept a quote in one tap, or download it as a PDF.') + qHTML;
  }
  function invoiceTable(d) {
    return d.invoices.length ? `<div class="ptbl-wrap"><table class="ptbl"><thead><tr><th>Invoice</th><th>Date</th><th>For</th><th class="r">Amount</th><th>Status</th><th class="r"><span class="sr-only">Actions</span></th></tr></thead><tbody>${d.invoices.map((i) => { const b = S.find('bookings', i.booking) || {}; return `<tr><td><b>${esc(i.no)}</b></td><td class="mono">${A.fmtD(i.date)}</td><td>${esc(A.pkgName(b.pkg))}<br><span class="pmuted">${esc(A.vname(b.vehicle))}</span></td><td class="r"><b class="num">${AG.fmt(i.amount)}</b></td><td>${A.pill(i.status, i.status === 'paid' ? 'Paid' : (b.status === 'collected' ? 'Unpaid' : 'Due at collection'))}</td><td class="r"><div class="row" style="justify-content:flex-end;flex-wrap:nowrap"><button class="btn btn--xs" data-act="inv" data-id="${i.id}">View</button><button class="btn btn--xs" data-act="invpdf" data-id="${i.id}">${ic('download', 14)} PDF</button></div></td></tr>`; }).join('')}</tbody></table></div>` : empty('No invoices yet', 'Invoices appear after each visit.');
  }
  function invoices() {
    const d = data();
    const owed = d.invoices.filter((i) => i.status !== 'paid').reduce((s, i) => s + i.amount, 0);
    const iHTML = invoiceTable(d);
    return head('05', 'Invoices', 'Your <span class="serif-o">invoices.</span>', 'View or download any invoice as a PDF.')
      + `<div class="pg pg--2 mb-4"><div class="pc kpi ${owed ? 'kpi--hi' : ''}"><div class="kpi__k">Outstanding ${ic('clock', 18)}</div><div class="kpi__v">${AG.fmt(owed)}</div><div class="kpi__d">Payable by card or EFT at collection</div></div><div class="pc kpi"><div class="kpi__k">Paid to date ${ic('check', 18)}</div><div class="kpi__v">${AG.fmt(d.invoices.filter((i) => i.status === 'paid').reduce((s, i) => s + i.amount, 0))}</div><div class="kpi__d">${d.invoices.filter((i) => i.status === 'paid').length} invoices</div></div></div>`
      + iHTML;
  }
  function docModal(kind, id) {
    const doc = kind === 'inv' ? S.find('invoices', id) : S.find('quotes', id); if (!doc) return;
    const html = kind === 'inv' ? A.invoiceDoc(doc) : A.quoteDoc(doc);
    A.modal({ title: `${kind === 'inv' ? 'Invoice' : 'Quote'} ${esc(doc.no)}`, label: kind === 'inv' ? 'Invoice' : 'Quotation', wide: true, html,
      actions: `<button class="btn btn--sm" data-print>${ic('print', 16)} Download PDF</button>${kind === 'quote' && (doc.status === 'sent' || doc.status === 'draft') ? `<button class="btn btn--sm btn--primary" data-acc>${ic('check', 16)} Accept quote</button>` : ''}`,
      onMount(el, close) {
        $('[data-print]', el).addEventListener('click', () => A.printHTML(html));
        const a = $('[data-acc]', el); a && a.addEventListener('click', () => { close(); acceptQuote(id); });
      } });
  }
  async function acceptQuote(id) {
    const q = S.find('quotes', id); if (!q) return;
    if (!(await A.confirm(`Accept ${q.no}?`, `${esc(A.vname(q.vehicle))} · ${AG.fmt(S.quoteTotalOf(q))}. The workshop will confirm a date with you on WhatsApp — or choose one yourself on the reserve page.`, 'Accept quote'))) return;
    S.acceptQuote(id); A.toast('Quote accepted', `${q.no} — the workshop has been notified.`);
  }

  /* ======================= WARRANTY ======================= */
  const GUIDES = [
    ['Paint protection film', ['Leave the car unwashed for 7 days so the film can fully cure — small haze or water pockets clear on their own in the sun.', 'Hand wash with a pH-neutral shampoo and the two-bucket method. Keep a pressure washer at least 30 cm from film edges.', 'Light swirls self-heal with warmth — park in the sun or pour over warm water.', 'Remove bird droppings, tar and insects promptly with a soft microfibre and quick detailer.']],
    ['Ceramic coating', ['Avoid washing for 7 days and keep the car dry for the first 24 hours while the coating hardens.', 'Wash every one to two weeks with a pH-neutral shampoo; dry with a plush towel to avoid water spots.', 'Skip automatic brush washes — they inflict swirls the coating cannot stop.', 'A maintenance wash every three months keeps the hydrophobic layer performing like day one.']],
    ['Vinyl wrap', ['Hand wash only; never use wax with carnauba on satin or matte film.', 'Wipe fuel spills straight away and keep the pressure washer away from seams.', 'Park in shade where you can — UV is the main enemy of colour over the years.']],
    ['Glass, lights & interior', ['Glass coating: replace worn wiper blades so they glide over the coated screen.', 'Smoked lights: clean with water and a soft cloth only — no solvents.', 'Leather & plastics: use a damp microfibre; avoid silicone dressings that sit on top of the coating.']],
  ];
  function warranty() {
    const d = data(); const t = A.todayISO();
    const certs = d.warranties.map((w) => {
      const tot = Math.max(1, A.daysBetween(w.start, w.end)); const left = A.daysBetween(t, w.end); const stt = left < 0 ? 'expired' : left < 60 ? 'expiring' : 'active';
      return `<article class="pc" style="display:flex;flex-direction:column;gap:14px"><div class="frow"><span class="ic" style="color:var(--orange-ink)">${ic('shield', 26)}</span>${stt === 'active' ? A.pill('confirmed', 'Active') : stt === 'expiring' ? A.pill('pending', 'Ends soon') : A.pill('cancelled', 'Expired')}</div>
        <div><b class="head" style="font-family:var(--font-display);font-size:20px;letter-spacing:-.02em">${esc(w.service)}</b><div class="pmuted">${esc(A.vname(w.vehicle))}</div></div>
        <div><div class="bar"><i style="--v:${Math.max(0, Math.min(1, left / tot)).toFixed(3)}"></i></div><div class="frow mt-1 pmuted" style="font-size:12px"><span>${A.fmtD(w.start)}</span><span>${left >= 0 ? `${left} days left` : 'Ended'} · ${A.fmtD(w.end)}</span></div></div>
        <div class="row" style="margin-top:auto"><button class="btn btn--xs" data-act="cert" data-id="${w.id}">${ic('file', 14)} Certificate</button>${stt !== 'active' ? `<a class="btn btn--xs btn--primary" href="/reserve/?service=detailing&pkg=det-decon&size=${esc(A.veh(w.vehicle).size || '')}">Book a check-up</a>` : ''}</div></article>`;
    }).join('');
    const rem = [];
    d.warranties.filter((w) => w.end >= t).forEach((w) => {
      let n = S.utils.parse(w.start); while (S.utils.iso(n) <= t) n = new Date(n.getFullYear(), n.getMonth() + 3, n.getDate());
      rem.push({ at: S.utils.iso(n), what: 'Maintenance wash', why: `Keeps your ${w.service.toLowerCase()} performing`, w });
      rem.push({ at: S.utils.iso(S.utils.addDays(S.utils.parse(w.end), -30)), what: 'Warranty check-up', why: `Before your ${w.service} warranty ends`, w });
    });
    rem.sort((a, b) => (a.at < b.at ? -1 : 1));
    return head('—', 'Warranty & Aftercare', 'Protected, <span class="serif-o">properly.</span>', `${esc(AG.BIZ.warranty)}. Your certificates, reminders and aftercare in one place.`, `<a class="btn btn--primary" href="/reserve/?service=detailing&pkg=det-decon">Book maintenance ${AGUI.I.arrow}</a>`)
      + (certs ? `<div class="pg pg--auto">${certs}</div>` : empty('No certificates yet', 'Your 1-year warranty certificate is issued at hand-back.'))
      + `<div class="pg pg--side mt-4"><div class="pc"><div class="pc__hd"><h3>Aftercare guides</h3><a href="/warranty-aftercare/">Full guide ${ic('ext', 14)}</a></div><div class="acc">${GUIDES.map(([h, items], i) => `<div class="acc__item ${i === 0 ? 'is-open' : ''}"><button class="acc__q" type="button">${esc(h)}<i></i></button><div class="acc__a"><div><ul class="list-check" style="padding-bottom:18px">${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></div></div>`).join('')}</div></div>
        <div class="pc"><div class="pc__hd"><h3>Maintenance reminders</h3></div>${rem.length ? `<div class="rows">${rem.slice(0, 5).map((r) => `<div class="rowi"><div class="thumb thumb--av">${S.utils.parse(r.at).getDate()}</div><div class="rowi__m"><b>${esc(r.what)}</b><span>${A.fmtD(r.at, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} · ${esc(A.vname(r.w.vehicle))}</span></div><div class="rowi__r"><a class="btn btn--xs" href="/reserve/?service=detailing&pkg=det-decon&size=${esc(A.veh(r.w.vehicle).size || '')}">Book</a></div></div>`).join('')}</div>` : empty('No reminders', 'Reminders appear once you have an active warranty.')}</div></div>`;
  }
  function certModal(id) {
    const w = S.find('warranties', id); if (!w) return; const html = A.certDoc(w);
    A.modal({ title: 'Warranty certificate', label: esc(w.service), wide: true, html, actions: `<button class="btn btn--sm btn--primary" data-print>${ic('print', 16)} Download PDF</button>`, onMount(el) { $('[data-print]', el).addEventListener('click', () => A.printHTML(html)); } });
  }

  /* ======================= MESSAGES ======================= */
  function threadList(d) {
    return d.threads.map((t) => { const l = t.msgs[t.msgs.length - 1]; const unread = isUnread(t) && t.id !== st.thread;
      return `<button type="button" class="thr__it ${unread ? 'is-unread' : ''}" data-act="thr" data-id="${t.id}" aria-current="${t.id === st.thread}"><span class="pt-av" style="width:40px;height:40px;background:var(--card);color:var(--head);border:1px solid var(--line)">${t.channel === 'WhatsApp' ? A.waIcon(16) : ic('msg', 16)}</span><span style="min-width:0"><b><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(t.subject)}</span><small>${l ? A.ago(l.at) : ''}</small></b><span>${l ? (l.from === 'client' ? 'You: ' : '') + esc(l.text) : 'No messages yet'}</span></span></button>`; }).join('');
  }
  function threadBody(t) {
    let lastDay = '';
    return t.msgs.map((m) => { const day = new Date(m.at).toDateString(); const sep = day !== lastDay ? `<span class="thr__day">${new Date(m.at).toLocaleDateString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short' })}</span>` : ''; lastDay = day;
      return `${sep}<div class="bub ${m.from === 'client' ? 'bub--me' : m.from === 'concierge' ? 'bub--ai' : 'bub--them'}">${esc(m.text)}<small>${m.from === 'client' ? 'You' : m.from === 'concierge' ? 'Concierge' : 'Argentum'} · ${A.fmtTime(m.at)}</small></div>`; }).join('');
  }
  function messages() {
    const d = data();
    if (!st.thread || !d.threads.find((t) => t.id === st.thread)) st.thread = d.threads[0] && d.threads[0].id;
    const t = d.threads.find((x) => x.id === st.thread);
    return head('06', 'Messages', 'Talk to the <span class="serif-o">workshop.</span>', 'Messages reach the workshop team instantly. Prefer WhatsApp? We’re there too.', `<button class="btn" data-act="newthr">${ic('plus', 16)} New conversation</button><a class="btn btn--wa" href="${S.waLink('Hi Argentum, a question about my car.')}" target="_blank" rel="noopener">${A.waIcon(16)} WhatsApp</a>`)
      + `<div class="thr ${st.openMobile ? 'is-open' : ''}" id="thr"><div class="thr__list" id="thrList">${threadList(d) || `<div class="pc__pad pmuted">No conversations yet.</div>`}</div>
        <div class="thr__main">${t ? `<div class="thr__hd"><button class="picon picon--sm thr__back" data-act="thrback" aria-label="Back to conversations">${ic('back', 16)}</button><span class="pt-av">AG</span><div><b>${esc(t.subject)}</b><small>Argentum workshop · ${esc(t.channel)}</small></div></div>
          <div class="thr__body" id="thrBody" aria-live="polite">${threadBody(t)}</div>
          <form class="thr__ft" id="thrForm"><label class="sr-only" for="thrIn">Message</label><textarea id="thrIn" rows="1" placeholder="Write a message…" maxlength="1000"></textarea><button class="thr__send" aria-label="Send message">${ic('send', 20)}</button></form>` : `<div class="pc__pad" style="margin:auto">${empty('Start a conversation', 'Ask anything about your car, a quote or your booking.', `<button class="btn btn--sm btn--primary" data-act="newthr">New conversation</button>`)}</div>`}</div></div>`;
  }
  function markSeen() { const t = S.find('threads', st.thread); if (t && isUnread(t)) { seen[t.id] = lastAt(t); try { localStorage.setItem('ag.g.seen', JSON.stringify(seen)); } catch (e) {} badges(); } }
  function refreshThread() {
    const d = data(); const t = d.threads.find((x) => x.id === st.thread);
    const list = $('#thrList'); if (list) list.innerHTML = threadList(d);
    const body = $('#thrBody'); if (body && t) { body.innerHTML = threadBody(t); body.scrollTop = body.scrollHeight; }
    markSeen();
  }
  function newThreadModal(prefill) {
    A.modal({ title: 'New conversation', label: 'Messages',
      html: `<div class="pf"><label class="field"><span>Subject</span><input class="input" id="ntS" value="${esc(prefill || '')}" placeholder="e.g. Glass coating on my Golf"></label><label class="field"><span>Message</span><textarea class="textarea" id="ntM" placeholder="How can we help?"></textarea></label><p class="ferr"></p></div>`,
      actions: `<button class="btn btn--sm" data-close>Cancel</button><button class="btn btn--sm btn--primary" data-ok>Send</button>`,
      onMount(el, close) { $('[data-ok]', el).addEventListener('click', () => { const s = $('#ntS', el).value.trim(), m = $('#ntM', el).value.trim(); if (!m) { $('.ferr', el).textContent = 'Write a message first.'; return; } const t = S.newThread(me.id, s || 'New message', m, 'client', 'Website'); st.thread = t.id; st.openMobile = true; close(); app.go('messages'); A.toast('Message sent', 'The workshop usually replies within the hour during workshop hours.'); }); } });
  }

  /* ======================= PROFILE ======================= */
  function profile() {
    const p = me.prefs || {}; const addr = me.addresses || [];
    return head('07', 'Profile & Preferences', 'Your <span class="serif-o">details.</span>', 'How we reach you, where we collect from, and how you sign in.')
      + `<div class="pg pg--side"><form class="pc pf" id="profForm" novalidate><div class="pc__hd"><h3>Contact details</h3></div>
          <div class="pf pf--2"><label class="field"><span>Full name</span><input class="input" name="name" value="${esc(me.name)}" autocomplete="name"></label><label class="field"><span>Mobile</span><input class="input" name="mobile" value="${esc(me.mobile)}" type="tel" autocomplete="tel"></label></div>
          <label class="field"><span>Email</span><input class="input" name="email" type="email" value="${esc(me.email)}" autocomplete="email"></label>
          <div class="pc__hd mt-2" style="margin-bottom:0"><h3>Notifications <small>for every stage change and reminder</small></h3></div>
          <div>${[['whatsapp', 'WhatsApp', 'Stage updates with photos, reminders 24 h and 2 h before drop-off'], ['email', 'Email', 'Confirmations, invoices and certificates'], ['push', 'Push on this device', 'Instant alerts when the team posts an update']].map(([k, l, s]) => `<label class="trow" style="cursor:pointer"><span><b>${l}</b><span>${s}</span></span><span class="toggle"><input type="checkbox" name="pref_${k}" ${p[k] ? 'checked' : ''} aria-label="${l} notifications"><i></i></span></label>`).join('')}</div>
          <div class="pc__hd mt-2" style="margin-bottom:0"><h3>Change password</h3></div>
          <label class="field"><span>New password</span><input class="input" name="password" type="password" autocomplete="new-password" placeholder="Leave blank to keep your current password"></label>
          <p class="ferr"></p><div class="row"><button class="btn btn--primary" type="submit">Save changes</button></div></form>
        <div class="pg" style="align-content:start"><div class="pc"><div class="pc__hd"><h3>Saved addresses <small>for collection &amp; delivery</small></h3></div>
          <div class="rows" id="addrList">${addr.length ? addr.map((a, i) => `<div class="rowi"><span class="thumb thumb--av" style="width:40px;height:40px">${ic('pin', 18)}</span><div class="rowi__m"><b>${esc(a.label)}</b><span>${esc(a.line)}</span></div><div class="rowi__r"><button class="picon picon--sm" data-act="deladdr" data-id="${i}" aria-label="Remove ${esc(a.label)}">${ic('trash', 16)}</button></div></div>`).join('') : '<p class="pmuted">No saved addresses yet.</p>'}</div>
          <form class="pf mt-2" id="addrForm"><div class="pf pf--2"><label class="field"><span>Label</span><input class="input" name="label" placeholder="Home"></label><label class="field"><span>Address</span><input class="input" name="line" placeholder="12 Ridge Rd, Umhlanga"></label></div><button class="btn btn--sm" type="submit">${ic('plus', 14)} Add address</button></form></div>
          <div class="pc"><div class="pc__hd"><h3>Account</h3></div><dl class="kvs"><dt>Member since</dt><dd>${A.fmtD(me.created)}</dd><dt>Privacy consent</dt><dd>${me.popia ? A.fmtD(S.utils.iso(new Date(me.popia))) : 'On file'}</dd><dt>Tags</dt><dd>${(me.tags || []).map((t) => `<span class="tagc tagc--o">${esc(t)}</span>`).join(' ') || '—'}</dd></dl>
            <div class="row mt-3"><button class="btn btn--sm" data-signout type="button">${ic('logout', 14)} Sign out</button><a class="btn btn--sm btn--ghost" href="/privacy-policy/">Privacy policy</a></div></div></div></div>`;
  }

  /* ======================= REFER ======================= */
  function refer() {
    const code = me.referral || (first(me.name).toUpperCase() + '-AG');
    const link = location.origin + '/reserve/?referral=' + encodeURIComponent(code);
    const msg = `I trust Argentum Bespoke Motorworks in Durban with my car — PPF, ceramic and wraps done properly. Book with my link: ${link}`;
    const count = S.where('users', (u) => u.referredBy === code).length;
    return head('—', 'Refer a Friend', 'Share the <span class="serif-o">shine.</span>', 'Know someone who loves their car as much as you do? Send them your personal link.')
      + `<div class="pg pg--side"><div class="car-hero" style="min-height:420px"><img src="/wp-content/uploads/argentum/assets/photo/hero-1.jpg" alt="A dark supercar in drifting smoke"><div class="car-hero__in" style="display:block;width:100%"><span class="plabel">Your personal link</span><h2 class="h2" style="margin:12px 0 22px;max-width:14ch">Good cars deserve good <span class="serif">company.</span></h2>
          <div class="ref-code ref-code--hero"><code id="refLink">${esc(link)}</code><button class="btn btn--xs btn--primary" data-act="copy" data-id="${esc(link)}">${ic('copy', 14)} Copy</button></div>
          <div class="row mt-2"><a class="btn btn--sm" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">${A.waIcon(16)} Share on WhatsApp</a><a class="btn btn--sm" href="mailto:?subject=${encodeURIComponent('Argentum Bespoke Motorworks')}&body=${encodeURIComponent(msg)}">${ic('mail', 16)} Email</a></div></div></div>
        <div class="pg" style="align-content:start"><div class="pc kpi"><div class="kpi__k">Your code ${ic('gift', 18)}</div><div class="kpi__v" style="font-size:30px">${esc(code)}</div><div class="kpi__d">${count} friend${count === 1 ? '' : 's'} referred so far</div></div>
          <div class="pc"><div class="pc__hd"><h3>Rewards</h3></div><p class="pmuted" style="margin:0">Share your code with friends. Ask the workshop about the current referral reward for you and your friend.</p></div></div></div>
        <div class="steps3 mt-4"><div><b>01</b><h4>Share your link</h4><p>Send it on WhatsApp, email or wherever your car friends are.</p></div><div><b>02</b><h4>They reserve</h4><p>Your code is attached automatically when they book.</p></div><div><b>03</b><h4>You’re both rewarded</h4><p>Applied at hand-back — we’ll let you know in Messages.</p></div></div>`;
  }

  /* ======================= actions (delegated) ======================= */
  view.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act]'); if (!t) return;
    const id = t.dataset.id; const act = t.dataset.act;
    if (act === 'photo') return A.lightbox(t.dataset.src, t.dataset.cap);
    if (act === 'trk') { st.trk = id; return app.go('tracker'); }
    if (act === 'veh') return vehicleModal(id);
    if (act === 'btab') { st.btab = id; return render('bookings'); }
    if (act === 'resched') return reschedModal(id);
    if (act === 'addons') return addonsModal(id);
    if (act === 'cancel') return (async () => { const b = S.find('bookings', id); if (await A.confirm(`Cancel ${b.ref}?`, `${esc(A.pkgName(b.pkg))} on ${A.fmtShort(b.date)}. ${esc(S.settings().cancellation || '')}`, 'Cancel reservation', true)) { S.cancelBooking(id, me.name); A.toast('Reservation cancelled', 'We’ve let the workshop know. Reply on WhatsApp any time to rebook.'); } })();
    if (act === 'inv' || act === 'quote') return docModal(act, id);
    if (act === 'invpdf') { const i = S.find('invoices', id); return i && A.printHTML(A.invoiceDoc(i)); }
    if (act === 'accept') return acceptQuote(id);
    if (act === 'cert') return certModal(id);
    if (act === 'gal') { st.gal = id; return render('gallery'); }
    if (act === 'thr') { st.thread = id; st.openMobile = true; return render('messages'); }
    if (act === 'thrback') { st.openMobile = false; return render('messages'); }
    if (act === 'newthr') return newThreadModal();
    if (act === 'msgcar') { const b = S.find('bookings', id); const th = (b.thread && S.find('threads', b.thread)) || data().threads.find((x) => x.subject.includes(A.veh(b.vehicle).model)); if (th) { st.thread = th.id; st.openMobile = true; return app.go('messages'); } return newThreadModal(`${A.vname(b.vehicle)} — ${b.ref}`); }
    if (act === 'addcar') { const f = fleetCar(t.dataset.car); S.setBooking(id, { courtesy: t.dataset.car }, `${me.name} added courtesy ${f.name} to ${S.find('bookings', id).ref}`); return A.toast('Courtesy car added', `${f.name} will be ready at drop-off. No deposit.`); }
    if (act === 'copy') { (navigator.clipboard ? navigator.clipboard.writeText(id) : Promise.reject()).then(() => A.toast('Link copied', 'Paste it anywhere to share.')).catch(() => { const r = document.createRange(); r.selectNode($('#refLink')); getSelection().removeAllRanges(); getSelection().addRange(r); A.toast('Select and copy', 'Your link is highlighted.'); }); return; }
    if (act === 'deladdr') { const a = (me.addresses || []).slice(); a.splice(+id, 1); S.updateUser(me.id, { addresses: a }); return A.toast('Address removed'); }
  });
  view.addEventListener('submit', (e) => {
    const f = e.target;
    if (f.id === 'thrForm') { e.preventDefault(); const i = $('#thrIn'); const v = i.value.trim(); if (!v || !st.thread) return; S.sendMessage(st.thread, 'client', v); i.value = ''; i.style.height = ''; refreshThread(); i.focus(); return; }
    if (f.id === 'profForm') {
      e.preventDefault(); const o = Object.fromEntries(new FormData(f).entries());
      if (!o.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o.email)) { $('.ferr', f).textContent = 'Please check your name and email.'; return; }
      if (o.password && o.password.length < 8) { $('.ferr', f).textContent = 'Passwords need at least 8 characters.'; return; }
      const patch = { name: o.name.trim(), mobile: o.mobile.trim(), email: o.email.trim(), prefs: { whatsapp: !!o.pref_whatsapp, email: !!o.pref_email, push: !!o.pref_push, set: true } };
      if (o.password) patch.password = o.password;
      if (patch.prefs.push && 'Notification' in window && Notification.permission === 'default') { try { Notification.requestPermission(); } catch (er) {} }
      S.updateUser(me.id, patch, `${patch.name} updated their profile`); me = S.session();
      $('.pt-user__n b') && ($('.pt-user__n b').textContent = me.name);
      A.toast('Saved', 'Your details and notification preferences are up to date.'); return;
    }
    if (f.id === 'addrForm') { e.preventDefault(); const o = Object.fromEntries(new FormData(f).entries()); if (!o.line.trim()) return; S.updateUser(me.id, { addresses: [...(me.addresses || []), { label: o.label.trim() || 'Address', line: o.line.trim() }] }); A.toast('Address saved'); }
  });
  view.addEventListener('keydown', (e) => { if (e.target.id === 'thrIn' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#thrForm').requestSubmit(); } });
  view.addEventListener('input', (e) => { if (e.target.id === 'thrIn') { e.target.style.height = 'auto'; e.target.style.height = Math.min(160, e.target.scrollHeight) + 'px'; } });

  /* ======================= live ======================= */
  const rerender = A.live(() => { me = S.session() || me; render(app.current, ''); });
  S.on('*', (evt) => {
    if (evt && evt.type === 'auth') return;
    if (!S.session()) { location.href = '/login/?signedout=1'; return; }
    const ping = $('.pt-live'); if (ping) { ping.classList.remove('is-ping'); void ping.offsetWidth; ping.classList.add('is-ping'); }
    if (evt && evt.type === 'stage') {
      const b = S.find('bookings', evt.id);
      if (b && b.user === me.id) { st.fresh = b.id + ':' + evt.stage; st.trk = st.trk || b.id; const v = A.veh(b.vehicle); A.toast(`Your ${v.model || 'car'} is now at ${STAGES[evt.stage]}`, evt.stage === LAST ? 'Ready for collection — see you soon.' : 'New update in your Live Build Tracker.', 6000); }
    }
    if (evt && evt.type === 'updates') { const b = S.find('bookings', evt.id); if (b && b.user === me.id) A.toast('New update from the bay', `${A.vname(b.vehicle)} · ${STAGES[b.stage || 0]}`); }
    if (evt && evt.type === 'message') {
      const t = S.find('threads', evt.id);
      if (t && t.user === me.id) {
        const l = t.msgs[t.msgs.length - 1];
        if (l && l.from === 'studio' && app.current !== 'messages') A.toast('New message from the workshop', esc(l.text.slice(0, 90)));
        if (app.current === 'messages') { refreshThread(); badges(); return; }
      }
    }
    if (evt && evt.type === 'booking:update') { const b = S.find('bookings', evt.id); if (b && b.user === me.id && b.status === 'collected' && app.current !== 'warranty') A.toast('Warranty issued', `Your ${A.pkgName(b.pkg)} certificate is in Warranty & Aftercare.`); }
    rerender(evt); badges();
  });
  app.route();

  /* ======================= guest tracker ======================= */
  function guest() {
    const main = $('#main');
    main.innerHTML = `<div class="pt-guest"><header class="pt-top" style="position:sticky"><a href="/home/" class="pt-logo" aria-label="${esc(AG.BIZ.name)}"><img class="logo--d" src="/wp-content/uploads/argentum/assets/brand/logo-on-dark.png" alt="${esc(AG.BIZ.name)}"><img class="logo--l" src="/wp-content/uploads/argentum/assets/brand/logo-on-light.png" alt=""></a>
      <div class="pt-top__r"><span class="pt-live"><span class="dot-live"></span><span class="t">Live</span></span>${A.themeBtn()}<a class="btn btn--sm btn--primary" href="/login/?next=${encodeURIComponent('/my-garage/')}">Sign in</a></div></header><div id="view" class="pt-view trk-guest" tabindex="-1"></div></div>`;
    A.bindTheme(main);
    const v = $('#view');
    const draw = (evt) => {
      const b = S.bookingByRef(refQ);
      if (!b || b.status === 'cancelled') {
        v.innerHTML = `<div class="refbox"><span class="plabel"><span class="n">—</span> Track your car</span><h1 class="h2" style="margin:14px 0">We couldn’t find <span class="serif-o">that reference.</span></h1><p class="pmuted">Check the reference in your WhatsApp or email (it looks like ARG-7KX2Q) and try again.</p><form class="row mt-3" id="refF"><label class="sr-only" for="refIn">Booking reference</label><input class="input" id="refIn" style="max-width:240px;text-transform:uppercase" placeholder="ARG-XXXXX" value="${esc(refQ)}"><button class="btn btn--primary">Track</button></form><p class="mt-3"><a class="link-u" href="/login/">Sign in to My Garage</a></p></div>`;
        $('#refF').addEventListener('submit', (e) => { e.preventDefault(); location.search = '?ref=' + encodeURIComponent($('#refIn').value.trim().toUpperCase()); });
        return;
      }
      const owner = A.user(b.user);
      v.innerHTML = `<div class="ph"><div><span class="plabel"><span class="n">${esc(b.ref)}</span> / Live build tracker</span><h1>Hi ${esc(first(owner.name))}, here’s your <span class="serif-o">${esc(A.veh(b.vehicle).model || 'car')}.</span></h1><p>Every WhatsApp update from the workshop includes a fresh link to this page with the latest stage. Sign in to see quotes, invoices and your warranty.</p></div><div class="ph__r"><a class="btn" href="${S.waLink(`Hi Argentum, a question about ${b.ref}.`)}" target="_blank" rel="noopener">${A.waIcon(16)} WhatsApp the workshop</a></div></div>` + trackerCore(b, { guest: true });
      A.armGauges(v); tick();
    };
    if (S.bookingByRef(refQ) || !S.track) draw(); else v.innerHTML = '<p class="muted" style="padding:48px 0">Loading your booking…</p>';
    // the booking lives in WordPress: fetch it, then keep it fresh while the page is open
    if (S.track && refQ) {
      let lastStage = null;
      const pull = () => S.track(refQ).then((b) => {
        if (b && lastStage !== null && b.stage !== lastStage) { st.fresh = b.id + ':' + b.stage; A.toast(`Your ${A.veh(b.vehicle).model || 'car'} is now at ${STAGES[b.stage]}`, 'Live update from the workshop.'); }
        if (b) lastStage = b.stage; draw();
      });
      pull(); setInterval(() => { if (document.visibilityState === 'visible') pull(); }, 30000);
    }
    S.on('*', (evt) => {
      const b = S.bookingByRef(refQ);
      if (evt && evt.type === 'stage' && b && evt.id === b.id) { st.fresh = b.id + ':' + evt.stage; A.toast(`Your ${A.veh(b.vehicle).model || 'car'} is now at ${STAGES[evt.stage]}`, 'Live update from the workshop.', 6000); }
      draw(evt);
    });
    v.addEventListener('click', (e) => { const t = e.target.closest('[data-act="photo"]'); if (t) A.lightbox(t.dataset.src, t.dataset.cap); });
  }
})();
