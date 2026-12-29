/* ==========================================================================
   AGStore: data layer, stored in WordPress by the Argentum Core plugin.
   Same method names as before; reads are instant from the boot data, writes
   are sent to the server in the background. Accounts are WordPress users:
   the owner is made in wp-admin, clients register on the site.
   ========================================================================== */
(function () {
    const chan = 'BroadcastChannel' in window ? new BroadcastChannel('argentum-live') : null;
  const listeners = {};
  const DAY = 864e5;

  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const addDays = (d, n) => new Date(d.getTime() + n * DAY);
  /* SA mobile in one form: digits only, +27/27 becomes 0 */
  const phone = (s) => { let d = String(s || '').replace(/\D/g, ''); if (d.length === 11 && d.startsWith('27')) d = '0' + d.slice(2); return d; };
  const uid = (p = 'id') => p + '_' + Math.random().toString(36).slice(2, 9);
  const ref = () => 'ARG-' + Array.from({ length: 5 }, () => '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 32)]).join('');
  const hash = (s) => { let h = 5381; for (const c of String(s)) h = ((h << 5) + h + c.charCodeAt(0)) | 0; return 'h' + (h >>> 0).toString(36); };

  // South African public holidays (fixed + 2026/2027 Easter/observed)
  const HOLIDAYS = ['2026-01-01','2026-03-21','2026-04-03','2026-04-06','2026-04-27','2026-05-01','2026-06-16','2026-08-10','2026-09-24','2026-12-16','2026-12-25','2026-12-26',
    '2027-01-01','2027-03-22','2027-03-26','2027-03-29','2027-04-27','2027-05-01','2027-06-16','2027-08-09','2027-09-24','2027-12-16','2027-12-25','2027-12-27'];

  /* ---------------- seed ---------------- */
  function seed() {
    const t = today();
    const D = (n) => iso(addDays(t, n));
    const settings = {
      bays: ['Bay 1', 'Bay 2', 'Bay 3', 'Bay 4'], capacity: 4, blocked: [],
      hours: { mon: '08:00-17:00', tue: '08:00-17:00', wed: '08:00-17:00', thu: '08:00-17:00', fri: '08:00-17:00', sat: '08:00-13:00', sun: 'closed' },
      deposit: { enabled: false, percent: 20 }, cancellation: 'Free changes up to 48 hours before drop-off.',
      templates: {
        whatsapp: 'Hi {Name}, your Argentum Bespoke Motorworks reservation is confirmed ✅',
        stage: 'Hi {Name}, update on your {Vehicle}: {Stage}. {Note}',
      },
    };
    return { users: [], vehicles: [], bookings: [], updates: [], quotes: [], invoices: [], warranties: [], threads: [], leads: [], fleetLog: [], settings, priceOverrides: {}, outbox: [], reviewRequests: [], activity: [], jobcards: [], version: 2 };
  }

  /* ---------------- core ----------------
     The database lives in WordPress (Argentum Core plugin). The page boots
     with window.AG_BOOT (fetched by the loader before this file runs); every
     change is diffed and sent to /wp-json/argentum/v1/sync. Other devices
     pick changes up by polling; other tabs on this device via BroadcastChannel. */
  const API = '/wp-json/argentum/v1';
  const COLS = ['users', 'vehicles', 'bookings', 'updates', 'quotes', 'invoices', 'warranties', 'threads', 'leads', 'fleetLog', 'outbox', 'reviewRequests', 'jobcards'];
  let db, me = null, nonce = '', shadow = {}, shadowMeta = '', actSeen = 0, pending = null, inflight = Promise.resolve();
  const isTeam = () => !!me && me.role !== 'client';
  const metaStr = () => JSON.stringify([db.settings, db.priceOverrides, db.content]);
  function snapshot() {
    shadow = {};
    COLS.forEach((c) => { shadow[c] = {}; (db[c] || []).forEach((o) => { if (!o.private) shadow[c][o.id] = JSON.stringify(o); }); });
    shadowMeta = metaStr(); actSeen = (db.activity || []).length;
  }
  let preview = null;
  function adopt(boot) {
    const d = (boot && boot.db) || {};
    db = seed();
    Object.keys(d).forEach((k) => { if (d[k] != null) db[k] = d[k]; });
    if (Array.isArray(db.priceOverrides)) db.priceOverrides = {};
    if (Array.isArray(db.content)) db.content = {};
    db.activity = db.activity || [];
    me = (boot && boot.me) || null; if (boot && 'nonce' in boot) nonce = boot.nonce || '';
    preview = (boot && boot.preview) || null;
    snapshot();
  }
  /* visitor key: lets the server link a guest's later saves (vehicle, booking) to the client record they created */
  const GK = (() => { try { let k = localStorage.getItem('ag.gk'); if (!k || k.length < 32) { const b = new Uint8Array(16); crypto.getRandomValues(b); k = [...b].map((x) => x.toString(16).padStart(2, '0')).join(''); localStorage.setItem('ag.gk', k); } return k; } catch (e) { return ''; } })();
  function headers() { const h = { 'Content-Type': 'application/json', Accept: 'application/json' }; if (nonce) h['X-WP-Nonce'] = nonce; return h; }
  async function api(path, body, method) {
    const payload = body ? JSON.stringify(body) : undefined;
    // keepalive lets a save finish if the tab closes, but browsers refuse keepalive bodies over 64 KB (e.g. a stage photo)
    const r = await fetch(API + path, { method: method || (body ? 'POST' : 'GET'), credentials: 'same-origin', headers: headers(), body: payload, cache: 'no-store', keepalive: path === '/sync' && !!payload && payload.length < 60000 });
    let j = null; try { j = await r.json(); } catch (e) { /* empty */ }
    if (!r.ok) { const err = new Error((j && j.message) || 'Request failed'); err.status = r.status; throw err; }
    return j;
  }
  function diff() {
    const ops = [];
    COLS.forEach((c) => {
      const seen = new Set();
      (db[c] || []).forEach((o) => {
        if (o.private) return; seen.add(o.id);
        const js = JSON.stringify(o);
        if ((shadow[c] || {})[o.id] !== js) ops.push({ col: c, id: o.id, data: o });
      });
      Object.keys(shadow[c] || {}).forEach((id) => { if (!seen.has(id)) ops.push({ col: c, id, data: null }); });
    });
    const body = { ops };
    if (isTeam() && metaStr() !== shadowMeta) { body.settings = db.settings; body.priceOverrides = db.priceOverrides; body.content = db.content; }
    const act = db.activity.length - actSeen; if (act > 0) body.activity = db.activity.slice(0, act);
    return (ops.length || body.settings || body.activity) ? body : null;
  }
  function remapIds(map) {
    Object.entries(map || {}).forEach(([from, to]) => {
      if (from === to) return;
      db.users = db.users.filter((u) => u.id !== from || !db.users.some((x) => x.id === to)).map((u) => (u.id === from ? { ...u, id: to } : u));
      ['vehicles', 'bookings', 'threads', 'quotes', 'invoices', 'warranties'].forEach((c) => (db[c] || []).forEach((o) => { if (o.user === from) o.user = to; if (o.owner === from) o.owner = to; }));
    });
  }
  async function renewNonce() {
    try { const n = await (await fetch('/wp-admin/admin-ajax.php?action=rest-nonce', { credentials: 'same-origin', cache: 'no-store' })).text(); if (n && n !== '0' && n.length < 40) nonce = n.trim(); } catch (e) { /* offline */ }
  }
  let failures = 0, retryTimer = null;
  function flush() {
    if (preview) { snapshot(); return inflight; }   // manager's read-only "view as client": never save
    const body = diff(); if (!body) return inflight;
    const prev = { shadow, shadowMeta, actSeen };
    snapshot();   // optimistic: what we sent is now the baseline
    inflight = inflight.then(() => api('/sync', Object.assign({ gk: GK }, body))).then((r) => {
      failures = 0;
      if (r && r.remap && Object.keys(r.remap).length) { remapIds(r.remap); snapshot(); emit('change', { type: 'change' }); }
      if (chan) chan.postMessage({ type: 'sync' });
      return r;
    }).catch(async (e) => {
      // never drop the change: put the old baseline back so it is sent again, renew the sign-in token and retry
      console.warn('[AGStore] could not save', e);
      shadow = prev.shadow; shadowMeta = prev.shadowMeta; actSeen = prev.actSeen;
      failures++;
      if (e.status === 401 || e.status === 403 || failures > 1) await renewNonce();
      if (failures === 2 && window.AGUI && AGUI.toast) AGUI.toast('Not saved yet', 'Retrying… keep this page open. If it keeps failing, reload the page.', 6000);
      emit('save:error', { error: e, failures });
      clearTimeout(retryTimer); retryTimer = setTimeout(flush, Math.min(30000, 1500 * failures));
      throw e;
    });
    inflight.catch(() => {});
    return inflight;
  }
  function load() { adopt(window.AG_BOOT); }
  let edits = 0;   // bumps on every local change, so a refresh that was already loading can't overwrite it
  function save(silent, evt) {
    edits++;
    clearTimeout(pending); pending = setTimeout(flush, 250);
    if (!silent) { const msg = evt || { type: 'change' }; emit(msg.type, msg); }
  }
  function emit(type, payload) { (listeners[type] || []).concat(listeners['*'] || []).forEach((cb) => { try { cb(payload); } catch (e) { console.error(e); } }); }
  if (chan) chan.onmessage = () => { S.refresh(); };
  window.addEventListener('pagehide', () => { const body = diff(); if (body && navigator.sendBeacon && !nonce && !preview) navigator.sendBeacon(API + '/sync', new Blob([JSON.stringify(Object.assign({ gk: GK }, body))], { type: 'application/json' })); else if (body) flush(); });
  load();
  // live view: other devices' changes arrive every 20s while the page is visible, and at once when you come back to it
  setInterval(() => { if (document.visibilityState === 'visible' && (isTeam() || me)) S.refresh(); }, 20000);
  window.addEventListener('focus', () => { if (me) S.refresh(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && me) S.refresh(); });

  const S = {
    preview() { return preview; },
    on(type, cb) { (listeners[type] = listeners[type] || []).push(cb); return () => { listeners[type] = listeners[type].filter((f) => f !== cb); }; },
    all(col) { return db[col] || []; },
    find(col, id) { return (db[col] || []).find((x) => x.id === id); },
    where(col, fn) { return (db[col] || []).filter(fn); },
    insert(col, obj, evt) { const o = { id: obj.id || uid(col.slice(0, 2)), ...obj }; (db[col] = db[col] || []).push(o); save(false, evt || { type: col }); return o; },
    update(col, id, patch, evt) { const o = S.find(col, id); if (!o) return null; Object.assign(o, patch); save(false, evt || { type: col, id }); return o; },
    remove(col, id) { db[col] = (db[col] || []).filter((x) => x.id !== id); save(false, { type: col }); },
    settings() { return db.settings; },
    setSettings(patch) { Object.assign(db.settings, patch); S.log('Updated workshop settings'); save(false, { type: 'settings' }); },
    reset() { S.refresh(); },
    /* pull the latest from WordPress; emits change when anything moved */
    async refresh() {
      await inflight.catch(() => {});
      if (diff()) return;   // unsaved local edits first
      const startEdits = edits;
      let b;
      try { b = await api('/boot'); } catch (e) {
        // a page left open for hours has an expired nonce: fetch a fresh one and try again
        if (e.status !== 403 && e.status !== 401) return;
        try { const n = await (await fetch('/wp-admin/admin-ajax.php?action=rest-nonce', { credentials: 'same-origin', cache: 'no-store' })).text(); if (n && n !== '0' && n.length < 40) nonce = n.trim(); b = await api('/boot'); } catch (e2) { return; }
      }
      // something changed here while the fetch was loading: keep it (it saves next), don't overwrite with older data
      if (edits !== startEdits || diff()) return;
      await inflight.catch(() => {});
      if (edits !== startEdits || diff()) return;
      const before = JSON.stringify([db, me && me.id]);
      const msgs = Object.fromEntries((db.threads || []).map((t) => [t.id, (t.msgs || []).length]));
      const stages = Object.fromEntries((db.bookings || []).map((x) => [x.id, x.stage + '|' + x.status]));
      const ups = new Set((db.updates || []).map((u) => u.id));
      adopt(b);
      if (JSON.stringify([db, me && me.id]) === before) return;
      // name what changed so open pages can update in place (and toast) instead of a blind redraw
      const evts = [];
      (db.threads || []).forEach((t) => { if ((t.msgs || []).length > (msgs[t.id] || 0)) evts.push({ type: 'message', id: t.id }); });
      (db.bookings || []).forEach((x) => { const k = x.stage + '|' + x.status; if (!(x.id in stages)) evts.push({ type: 'booking:new', id: x.id, ref: x.ref }); else if (stages[x.id] !== k) evts.push(String(stages[x.id]).split('|')[0] !== String(x.stage) ? { type: 'stage', id: x.id, stage: x.stage } : { type: 'booking:update', id: x.id }); });
      (db.updates || []).forEach((u) => { if (!ups.has(u.id) && !evts.some((v) => v.id === u.booking)) evts.push({ type: 'updates', id: u.booking }); });
      if (!evts.length) evts.push({ type: 'change' });
      evts.forEach((v) => emit(v.type, v));
    },
    ready() { return inflight.catch(() => {}); },
    /* read-only tracker for a reference (no sign-in): pulls one booking from WordPress */
    async track(ref) {
      try {
        const r = await api('/booking/' + encodeURIComponent(String(ref || '').toUpperCase()));
        const put = (col, o) => { if (!o || !o.id) return; db[col] = (db[col] || []).filter((x) => x.id !== o.id); db[col].push({ ...o, private: true }); };
        put('users', r.owner); put('vehicles', r.vehicle); put('bookings', r.booking); (r.updates || []).forEach((u) => put('updates', u));
        return r.booking;
      } catch (e) { return null; }
    },
    utils: { iso, parse, today, addDays, uid, ref, pad },

    /* ---------- auth ---------- */
    session() { return me ? (S.find('users', me.id) || me) : null; },
    /* sign-in uses WordPress accounts; these return promises */
    async login(idf, pw) {
      await S.ready();
      try { const b = await api('/login', { idf, pw }); adopt(b); emit('auth', me); emit('change', { type: 'change' }); return S.session(); } catch (e) { return null; }
    },
    async logout() { await S.ready(); try { adopt(await api('/logout', {})); } catch (e) { me = null; } emit('auth', null); emit('change', { type: 'change' }); },
    hasAdmin() { return true; },   // the owner account is a WordPress user, made in wp-admin
    async createOwner() { return { error: 'The owner account is set up in WordPress. Sign in with it.' }; },
    async register({ name, email, mobile, password, marketing }) {
      await S.ready();
      try { const b = await api('/register', { name, email, mobile, password, marketing: !!marketing, popia: Date.now() }); adopt(b); emit('auth', me); return { user: S.session() }; } catch (e) { return { error: e.message }; }
    },
    async lostPassword(idf) { try { await api('/lostpw', { idf }); return true; } catch (e) { return false; } },
    async changePassword(password, rid) { try { const b = await api('/password', { password, rid }); if (b && b.db) adopt(b); return { ok: true }; } catch (e) { return { error: e.message }; } },
    userByContact(mobileOrEmail) {
      const k = String(mobileOrEmail || '').trim().toLowerCase().replace(/\s/g, '');
      if (!k) return undefined;
      if (k.includes('@')) return db.users.find((x) => (x.email || '').trim().toLowerCase() === k);
      const m = phone(k); if (!m) return undefined;
      return db.users.find((x) => phone(x.mobile) === m);
    },
    mailsOn(u) { return !!(u && u.email && !(u.prefs && u.prefs.email === false && u.prefs.set)); },

    /* ---------- pricing (Services & Pricing Manager) ---------- */
    priceOverride(pkgId) { return db.priceOverrides && db.priceOverrides[pkgId]; },
    setPrice(pkgId, table) { db.priceOverrides[pkgId] = table; S.log(`Price updated: ${pkgId}`); save(false, { type: 'prices' }); },

    /* ---------- availability ---------- */
    isClosed(dateStr) {
      const d = parse(dateStr); const s = db.settings;
      return d.getDay() === 0 || HOLIDAYS.includes(dateStr) || (s.blocked || []).includes(dateStr);
    },
    workingDaysFrom(dateStr, n) {
      const out = []; let d = parse(dateStr);
      while (out.length < n) { const k = iso(d); if (!S.isClosed(k)) out.push(k); d = addDays(d, 1); if (out.length === 0 && d - parse(dateStr) > 30 * DAY) break; }
      return out;
    },
    handBack(dateStr, days) { const w = S.workingDaysFrom(dateStr, Math.max(1, days)); return w[w.length - 1]; },
    dayLoad(dateStr) {
      const cap = db.settings.capacity || 4;
      if (S.isClosed(dateStr)) return { booked: 0, capacity: cap, status: 'closed' };
      const active = db.bookings.filter((b) => !['cancelled'].includes(b.status) && S.workingDaysFrom(b.date, b.days || 1).includes(dateStr));
      const booked = active.length;
      const status = booked >= cap ? 'full' : booked >= cap - 1 ? 'limited' : 'open';
      return { booked, capacity: cap, status, bookings: active };
    },
    slotsFor(dateStr) {
      const d = parse(dateStr); const load = S.dayLoad(dateStr);
      if (load.status === 'closed' || load.status === 'full') return [];
      const sat = d.getDay() === 6;
      const taken = (slot) => db.bookings.filter((b) => b.date === dateStr && b.slot === slot && b.status !== 'cancelled').length;
      const slots = [{ id: 'morning', label: 'Morning drop-off', time: '08:00 – 10:00' }];
      if (!sat) slots.push({ id: 'afternoon', label: 'Afternoon drop-off', time: '13:00 – 15:00' });
      return slots.filter((s) => taken(s.id) < 2);
    },
    canFit(dateStr, days) { return S.workingDaysFrom(dateStr, days).every((k) => S.dayLoad(k).status !== 'full'); },
    nextAvailable(days = 1, from = today()) {
      let d = addDays(from, 1);
      for (let i = 0; i < 60; i++) { const k = iso(d); if (!S.isClosed(k) && S.canFit(k, days) && S.slotsFor(k).length) return k; d = addDays(d, 1); }
      return null;
    },
    fleetAvailable(carId, dateStr, days) {
      const range = S.workingDaysFrom(dateStr, days);
      return !db.bookings.some((b) => b.courtesy === carId && b.status !== 'cancelled' && b.status !== 'collected' && S.workingDaysFrom(b.date, b.days).some((k) => range.includes(k)));
    },

    /* ---------- bookings ---------- */
    createBooking(p) {
      // p: { vehicle:{make,model,year,size,colour,reg,photo}, vehicleId?, service, pkg, addons[], date, slot, courtesy, collection, contact:{name,mobile,email,pref,notes}, account:bool, password?, confirmVia[], source }
      const me = S.session(); const actingStaff = p.staff || (me && me.role !== 'client');   // the team books on behalf of a client
      // the mobile number identifies the client; an email only when no mobile was given (a shared or company email must never pull a booking onto someone else)
      let user = (actingStaff ? null : me) || (p.newClient ? null : (phone(p.contact.mobile) ? S.userByContact(p.contact.mobile) : (p.contact.email && S.userByContact(p.contact.email))));
      if (user && actingStaff && p.contact.email && !user.email) S.update('users', user.id, { email: p.contact.email }, { type: 'users' });
      if (!user) {
        user = S.insert('users', { role: 'client', name: p.contact.name, email: p.contact.email || '', mobile: p.contact.mobile, prefs: { whatsapp: true, email: !!p.contact.email, push: false }, created: iso(today()), tags: [], guest: !p.account }, { type: 'users' });
      }
      let vid = p.vehicleId;
      if (!vid) { const v = S.insert('vehicles', { owner: user.id, ...p.vehicle }, { type: 'vehicles' }); vid = v.id; }
      const P = AG.pkg(p.pkg); const size = (S.find('vehicles', vid) || {}).size || 'sedan';
      const days = Math.max(P ? P.days : 1, 1);
      const b = S.insert('bookings', {
        ref: ref(), user: user.id, vehicle: vid, service: p.service, pkg: p.pkg, addons: p.addons || [], date: p.date, slot: p.slot, days,
        total: S.quoteTotal(p.pkg, p.addons || [], size).total, from: S.quoteTotal(p.pkg, p.addons || [], size).from,
        courtesy: p.courtesy || null, collection: !!p.collection, notes: p.contact.notes || '', status: 'confirmed', stage: 0,
        created: iso(today()), createdAt: Date.now(), source: p.source || 'Website', confirmVia: p.confirmVia || ['whatsapp'],
      }, { type: 'booking:new' });
      S.insert('updates', { booking: b.id, stage: 0, at: Date.now(), by: 'system', note: 'Reservation confirmed.' }, { type: 'updates' });
      const thread = S.insert('threads', { user: user.id, channel: p.source === 'Concierge' ? 'Concierge' : 'Website', subject: `${S.vehicleName(vid)} — ${P ? P.name : ''}`, msgs: [{ from: 'studio', auto: true, at: Date.now(), text: `Reservation ${b.ref} confirmed. Reply here to change anything.` }] }, { type: 'threads' });
      b.thread = thread.id;
      { // plain-text summary for the emails WordPress sends (company notice + client confirmation)
        const v = S.find('vehicles', vid) || {}; const adds = (b.addons || []).map((x) => (AG.addon(x) || {}).name).filter(Boolean);
        b.summary = { name: p.contact.name, mobile: p.contact.mobile, email: p.contact.email || '', pref: p.contact.pref || '',
          vehicle: [v.year, v.make, v.model].filter(Boolean).join(' ') + (v.reg ? ` · ${v.reg}` : '') + (v.colour ? ` · ${v.colour}` : ''),
          size: (AG.SIZES.find((z) => z.id === v.size) || {}).label || '', service: P ? P.name : '', addons: adds.join(', '),
          dropoff: `${S.fmtDate(b.date)} at ${S.slotTime(b.slot)}`, handback: S.fmtDate(S.handBack(b.date, b.days)),
          estimate: b.total ? (b.from ? 'From ' : '') + AG.fmt(b.total) + (b.from ? ' (final quote after inspection)' : '') : 'Quoted after inspection',
          courtesy: b.courtesy ? ((AG.FLEET.find((f) => f.id === b.courtesy) || {}).name || 'Requested') : 'No', collection: b.collection ? 'Yes' : 'No', notes: b.notes || '' };
      }
      (p.confirmVia || ['whatsapp']).forEach((ch) => S.queue(ch, b, 'confirmation'));
      S.queue('reminder', b, '24h'); S.queue('reminder', b, '2h');
      db.leads.forEach((l) => { if (l.mobile && p.contact.mobile && l.mobile.replace(/\s/g, '') === p.contact.mobile.replace(/\s/g, '')) l.status = 'converted'; });
      S.log(`New booking ${b.ref} · ${p.contact.name} · ${P ? P.name : ''} (${p.source || 'Website'})`);
      save(false, { type: 'booking:new', id: b.id, ref: b.ref });
      return b;
    },
    quoteTotal(pkgId, addons, size) {
      const P = AG.pkg(pkgId); let total = P ? AG.priceOf(P, size) : 0; let from = P ? AG.isFrom(P, size) : false;
      (addons || []).forEach((a) => { const A = AG.addon(a); if (A) { total += A.price; if (A.quote) from = true; } });
      return { total, from };
    },
    vehicleName(vid) { const v = S.find('vehicles', vid); return v ? `${v.make} ${v.model}` : 'Vehicle'; },
    bookingByRef(r) { return db.bookings.find((b) => b.ref.toUpperCase() === String(r || '').toUpperCase().trim()); },
    setStage(bookingId, stage, note, photo, by) {
      const b = S.find('bookings', bookingId); if (!b) return;
      b.stage = stage; b.status = stage >= 8 ? 'ready' : stage >= 1 ? 'in-studio' : b.status;
      const who = (S.session() || {}).name || by || 'Workshop';
      db.updates.push({ id: uid('up'), booking: b.id, stage, at: Date.now(), by: who, note: note || '', photo: photo || null });
      S.queue('stage', b, AG.STAGES[stage]);
      S.log(`${who} moved ${b.ref} to ${AG.STAGES[stage]}`);
      save(false, { type: 'stage', id: b.id, ref: b.ref, stage });
    },
    setBooking(id, patch, label) {
      const b = S.update('bookings', id, patch, { type: 'booking:update', id });
      if (label) S.log(label);
      return b;
    },
    cancelBooking(id, by) { const b = S.find('bookings', id); if (!b) return; b.status = 'cancelled'; S.log(`${by || 'Client'} cancelled ${b.ref}`); S.queue('whatsapp', b, 'cancellation'); save(false, { type: 'booking:update', id }); },
    reschedule(id, date, slot, by) { const b = S.find('bookings', id); if (!b) return; b.date = date; if (slot) b.slot = slot; S.log(`${by || 'Client'} rescheduled ${b.ref} to ${date}`); S.queue('whatsapp', b, 'reschedule'); save(false, { type: 'booking:update', id }); },

    /* ---------- messages / notifications (outbox mirrors WhatsApp Business API + email sends) ---------- */
    queue(channel, b, kind) {
      const u = S.find('users', b.user) || {};
      db.outbox.unshift({ id: uid('ob'), channel, kind, booking: b.id, ref: b.ref, to: channel === 'email' ? u.email : u.mobile, name: u.name, at: Date.now(), status: kind === '24h' || kind === '2h' ? 'scheduled' : 'logged', text: channel === 'whatsapp' || channel === 'stage' ? S.waText(b, kind) : '' });
    },
    sendMessage(threadId, from, text) {
      const t = S.find('threads', threadId); if (!t) return;
      t.msgs.push({ from, at: Date.now(), text }); t.unread = from !== 'studio';
      save(false, { type: 'message', id: threadId });
    },
    log(what) { const who = (S.session() || {}).name || 'System'; db.activity.unshift({ at: Date.now(), who, what }); if (db.activity.length > 300) db.activity.length = 300; },

    /* ---------- templates ---------- */
    fmtDate(dateStr, opts) { if (!dateStr) return ''; return parse(dateStr).toLocaleDateString('en-ZA', opts || { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); },
    slotTime(slot) { return slot === 'afternoon' ? '13:00' : '08:00'; },
    /* A booking snapshot travels inside links (email, WhatsApp), so the workshop's
       dashboard and the client's tracker show it on any device. WordPress replaces this. */
    snap(b) {
      const u = S.find('users', b.user) || {}; const v = S.find('vehicles', b.vehicle) || {};
      const ups = db.updates.filter((x) => x.booking === b.id).sort((a, c) => a.at - c.at).slice(-12).map((x) => [x.stage, x.at, x.by || '', String(x.note || '').slice(0, 220)]);
      const o = { r: b.ref, s: b.stage || 0, st: b.status, d: b.date, sl: b.slot, dy: b.days, p: b.pkg, sv: b.service, a: b.addons || [], t: b.total || 0, f: !!b.from, n: String(b.notes || '').slice(0, 500), src: b.source || '', cr: b.created, cv: b.courtesy || null,
        u: { n: u.name || '', m: u.mobile || '', e: u.email || '' }, v: { mk: v.make || '', md: v.model || '', y: v.year || '', c: v.colour || '', g: v.reg || '', z: v.size || 'sedan' }, up: ups };
      return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    },
    importSnap(str) {
      let o; try { o = JSON.parse(decodeURIComponent(escape(atob(String(str).replace(/-/g, '+').replace(/_/g, '/'))))); } catch (e) { return null; }
      if (!o || !/^ARG-[A-Z0-9]{5}$/.test(o.r || '')) return null;
      let b = S.bookingByRef(o.r);
      if (b || !isTeam()) return b || null;   // the booking is already in WordPress
      let user = (b && S.find('users', b.user)) || (o.u.m && S.userByContact(o.u.m)) || (o.u.e && S.userByContact(o.u.e));
      if (!user) { user = { id: uid('us'), role: 'client', name: o.u.n || 'Client', email: o.u.e || '', mobile: o.u.m || '', prefs: { whatsapp: true, email: !!o.u.e, push: false }, created: iso(today()), tags: [], imported: true }; db.users.push(user); }
      let veh = b && S.find('vehicles', b.vehicle);
      if (!veh) { veh = { id: uid('ve'), owner: user.id, make: o.v.mk, model: o.v.md, year: o.v.y, colour: o.v.c, reg: o.v.g, size: o.v.z }; db.vehicles.push(veh); }
      const fresh = !b;
      if (!b) { b = { id: uid('bo'), ref: o.r, user: user.id, vehicle: veh.id, bay: null, tech: null, createdAt: Date.now() }; db.bookings.push(b); }
      const newer = fresh || (o.s || 0) >= (b.stage || 0);
      if (newer) Object.assign(b, { stage: o.s || 0, status: o.st || 'confirmed', date: o.d, slot: o.sl, days: o.dy || 1, pkg: o.p, service: o.sv, addons: o.a || [], total: o.t || 0, from: !!o.f, source: o.src || 'Website', created: o.cr || iso(today()), courtesy: o.cv || null });
      if (fresh || (!b.notes && o.n)) b.notes = o.n || '';
      (o.up || []).forEach(([stage, at, by, note]) => { if (!db.updates.some((x) => x.booking === b.id && x.stage === stage && Math.abs(x.at - at) < 1000)) db.updates.push({ id: uid('up'), booking: b.id, stage, at, by, note, photo: null }); });
      if (fresh) S.log(`Booking ${b.ref} added from a link (${user.name})`);
      save(false, { type: fresh ? 'booking:new' : 'stage', id: b.id, ref: b.ref, stage: b.stage });
      return b;
    },
    siteBase() { return location.origin.replace(/wrap-ppf-studio\/$/, ''); },
    trackLink(b) { return `${S.siteBase()}/my-garage/?ref=${b.ref}`; },
    dashLink(b) { return `${S.siteBase()}/command-centre/#bookings`; },
    /* Booking emails: the workshop gets every booking, the client gets a confirmation.
       Sent through FormSubmit (no account needed; the workshop inbox confirms once on the first booking). */
    /* booking emails are sent by WordPress (Contact Form 7 templates) when the booking is saved */
    emailBooking(b) { return flush().then(() => ({ ok: true }), () => ({ ok: false })); },
    /* the client's message to the workshop's business WhatsApp */
    waToWorkshop(b) {
      const u = S.find('users', b.user) || {}; const v = S.find('vehicles', b.vehicle) || {}; const P = AG.pkg(b.pkg) || {};
      const adds = (b.addons || []).map((a) => (AG.addon(a) || {}).name).filter(Boolean);
      return `Hi Argentum, I have just booked online.\nRef: ${b.ref}\nName: ${u.name || ''}\nVehicle: ${[v.year, v.make, v.model].filter(Boolean).join(' ')}${v.reg ? ' (' + v.reg + ')' : ''}\nService: ${P.name || ''}${adds.length ? ' + ' + adds.join(', ') : ''}\nDrop-off: ${S.fmtDate(b.date)} at ${S.slotTime(b.slot)}\n\nWorkshop dashboard link: ${S.dashLink(b)}`;
    },
    waText(b, kind) {
      const u = S.find('users', b.user) || {}; const v = S.find('vehicles', b.vehicle) || {}; const P = AG.pkg(b.pkg) || {};
      const adds = (b.addons || []).map((a) => (AG.addon(a) || {}).name).filter(Boolean);
      const first = (u.name || '').split(' ')[0] || 'there';
      if (kind && AG.STAGES.includes(kind)) {
        const note = (S.where('updates', (x) => x.booking === b.id).sort((x, y) => y.at - x.at)[0] || {}).note;
        return `Hi ${first},\n\nA quick update on your ${v.make} ${v.model} (ref ${b.ref}).\n\nStage: *${kind}*${note ? '\n' + note : ''}\n\nFollow every step live, with photos: ${S.trackLink(b)}\n\nKind regards,\nThe Argentum Bespoke Motorworks team`;
      }
      const sign = '\n\nKind regards,\nThe Argentum Bespoke Motorworks team';
      if (kind === 'cancellation') return `Hi ${first},\n\nYour reservation ${b.ref} for the ${v.make} ${v.model} has been cancelled. If you would like a new date, simply reply to this message and we will arrange it.${sign}`;
      if (kind === 'reschedule') return `Hi ${first},\n\nYour reservation ${b.ref} for the ${v.make} ${v.model} has moved to *${S.fmtDate(b.date)} at ${S.slotTime(b.slot)}*.\n\nWorkshop: ${AG.BIZ.addressShort}${sign}`;
      if (kind === 'collected') return `Hi ${first},\n\nThank you for trusting us with your ${v.make} ${v.model}. Your aftercare guide and warranty certificate are in My Garage: ${location.origin}/my-garage/#warranty\n\nIf you have a moment, a Google review means a great deal to a small workshop.${sign}`;
      if (b.status === 'in-studio' || b.status === 'ready') return S.waText(b, AG.STAGES[b.stage || 0]);
      const total = b.total ? (b.from ? 'From ' : '') + AG.fmt(b.total) + (b.from ? ' (final quote after inspection)' : '') : 'Quote after inspection';
      return `Hi ${first}, your Argentum Bespoke Motorworks reservation is confirmed ✅
Ref: ${b.ref}
Vehicle: ${v.make} ${v.model}
Service: ${P.name || ''}${adds.length ? ' + ' + adds.join(', ') : ''}
Drop-off: ${S.fmtDate(b.date)} at ${S.slotTime(b.slot)}
Est. hand-back: ${S.fmtDate(S.handBack(b.date, b.days))}
Total: ${total}
Workshop: ${AG.BIZ.addressShort}
Track your car live: ${S.trackLink(b)}

Reply here if you need to change anything.

Kind regards,
The Argentum Bespoke Motorworks team`;
    },
    // wa.me link: to the client's own number (sends the confirmation to themselves) or to the workshop
    waLink(text, to) { const n = (to || AG.BIZ.whatsapp).replace(/\D/g, '').replace(/^0/, '27'); return `https://wa.me/${n}?text=${encodeURIComponent(text)}`; },
    calLinks(b) {
      const v = S.find('vehicles', b.vehicle) || {}; const P = AG.pkg(b.pkg) || {};
      const d = parse(b.date); const [h] = S.slotTime(b.slot).split(':').map(Number); d.setHours(h, 0, 0, 0);
      const e = new Date(d.getTime() + 36e5);
      const z = (x) => x.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
      const title = `Argentum drop-off — ${v.make} ${v.model}`; const det = `${P.name} · Ref ${b.ref}`; const loc = AG.BIZ.address;
      const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Argentum//Booking//EN', 'BEGIN:VEVENT', `UID:${b.ref}@argentumbespoke.co.za`, `DTSTAMP:${z(new Date())}`, `DTSTART:${z(d)}`, `DTEND:${z(e)}`, `SUMMARY:${title}`, `DESCRIPTION:${det}`, `LOCATION:${loc.replace(/,/g, '\\,')}`, 'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:Reminder', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
      return {
        google: `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${z(d)}/${z(e)}&details=${encodeURIComponent(det)}&location=${encodeURIComponent(loc)}`,
        outlook: `https://outlook.live.com/calendar/0/deeplink/compose?subject=${encodeURIComponent(title)}&startdt=${d.toISOString()}&enddt=${e.toISOString()}&body=${encodeURIComponent(det)}&location=${encodeURIComponent(loc)}`,
        ics: 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics),
      };
    },

    /* ======================================================================
       Portal helpers (My Garage + Command Centre). Appended — existing API
       above is unchanged. Every write saves + broadcasts so other tabs
       re-render live.
       ====================================================================== */
    holidays() { return HOLIDAYS.slice(); },
    dayKind(dateStr) {
      if ((db.settings.blocked || []).includes(dateStr)) return 'blocked';
      if (HOLIDAYS.includes(dateStr)) return 'holiday';
      if (parse(dateStr).getDay() === 0) return 'sunday';
      return 'open';
    },
    toggleBlocked(dateStr, on) {
      const s = db.settings; s.blocked = s.blocked || [];
      const has = s.blocked.includes(dateStr); const want = on == null ? !has : !!on;
      if (want && !has) s.blocked.push(dateStr); if (!want && has) s.blocked = s.blocked.filter((x) => x !== dateStr);
      S.log(`${want ? 'Blocked out' : 'Re-opened'} ${S.fmtDate(dateStr, { weekday: 'short', day: 'numeric', month: 'short' })}`);
      save(false, { type: 'settings' }); return want;
    },
    staff() { return db.users.filter((u) => u.role === 'staff' || u.role === 'admin'); },
    clients() { return db.users.filter((u) => u.role === 'client'); },
    saveVehicle(v) {
      const ex = v.id && S.find('vehicles', v.id);
      if (ex) { Object.assign(ex, v); S.log(`Vehicle updated: ${ex.make} ${ex.model}`); save(false, { type: 'vehicles', id: ex.id }); return ex; }
      const o = { id: uid('v'), ...v }; db.vehicles.push(o); S.log(`Vehicle added: ${o.make} ${o.model}`); save(false, { type: 'vehicles', id: o.id }); return o;
    },
    updateUser(id, patch, label) {
      const u = S.find('users', id); if (!u) return null;
      if (patch.password) { S.changePassword(patch.password, u.id === (me && me.id) ? undefined : u.id); delete patch.password; }
      Object.assign(u, patch); if (label) S.log(label); save(false, { type: 'users', id }); return u;
    },
    setPassword(idf, pw) {
      const u = S.userByContact(idf); if (!u) return false;
      S.changePassword(pw, u.id); S.log(`Password reset for ${u.name}`); return true;
    },
    inviteMember({ name, email, mobile, role }) {
      if (db.users.some((u) => u.email.toLowerCase() === String(email).toLowerCase())) return { error: 'That email already has an account.' };
      const u = { id: uid('u'), role: role || 'staff', name, email, mobile: mobile || '', invited: Date.now() };
      db.users.push(u); S.log(`Invited ${name} as ${u.role}`); save(false, { type: 'users', id: u.id }); return { user: u };
    },
    /* quotes & invoices */
    nextNo(col, prefix, start) {
      const nums = (db[col] || []).map((x) => parseInt(String(x.no || '').replace(/\D/g, ''), 10)).filter((n) => !isNaN(n));
      return `${prefix}-${Math.max(start, ...nums) + 1}`;
    },
    createQuote({ user, vehicle, items, note, status }) {
      const q = { id: uid('q'), no: S.nextNo('quotes', 'Q', 1000), user, vehicle, items, note: note || '', status: status || 'draft', created: iso(today()), valid: iso(addDays(today(), 14)) };
      db.quotes.unshift(q); S.log(`Created quote ${q.no}`); save(false, { type: 'quotes', id: q.id }); return q;
    },
    quoteTotalOf(q) { return (q.items || []).reduce((s, it) => s + (+it[1] || 0), 0); },
    acceptQuote(id) {
      const q = S.find('quotes', id); if (!q) return;
      const u = S.find('users', q.user) || {};
      q.status = 'accepted'; q.accepted = Date.now();
      S.log(`${(S.session() || u).name || 'Client'} accepted quote ${q.no} (${AG.fmt(S.quoteTotalOf(q))})`);
      save(false, { type: 'quotes', id });
    },
    setQuoteStatus(id, status) { const q = S.find('quotes', id); if (!q) return; q.status = status; if (status === 'sent') q.sentAt = Date.now(); S.log(`Quote ${q.no} marked ${status}`); save(false, { type: 'quotes', id }); },
    createInvoice(bookingId) {
      const b = S.find('bookings', bookingId); if (!b) return null;
      const ex = db.invoices.find((i) => i.booking === bookingId); if (ex) return ex;
      const inv = { id: uid('i'), no: S.nextNo('invoices', 'INV', 2000), user: b.user, booking: b.id, amount: b.total || 0, status: 'unpaid', date: iso(today()) };
      db.invoices.unshift(inv); S.log(`Invoice ${inv.no} raised for ${b.ref}`); save(false, { type: 'invoices', id: inv.id }); return inv;
    },
    invoiceFromQuote(quoteId) {
      const q = S.find('quotes', quoteId); if (!q) return null;
      const ex = db.invoices.find((i) => i.quote === quoteId); if (ex) return ex;
      const items = (q.items || []).filter((it) => +it[1] > 0);
      const inv = { id: uid('i'), no: S.nextNo('invoices', 'INV', 2000), user: q.user, vehicle: q.vehicle, quote: q.id, booking: q.booking || null, items, amount: items.reduce((s, it) => s + (+it[1] || 0), 0), status: 'unpaid', date: iso(today()) };
      db.invoices.unshift(inv); S.log(`Invoice ${inv.no} raised from quote ${q.no}`); save(false, { type: 'invoices', id: inv.id }); return inv;
    },
    setInvoiceStatus(id, status) { const i = S.find('invoices', id); if (!i) return; i.status = status; if (status === 'paid') i.paidAt = Date.now(); S.log(`Invoice ${i.no} marked ${status}`); save(false, { type: 'invoices', id }); },
    /* bookings */
    addAddons(bookingId, ids) {
      const b = S.find('bookings', bookingId); if (!b) return;
      b.addons = Array.from(new Set([...(b.addons || []), ...ids]));
      const v = S.find('vehicles', b.vehicle) || {}; const q = S.quoteTotal(b.pkg, b.addons, v.size || 'sedan');
      b.total = q.total; b.from = q.from;
      S.log(`Add-ons added to ${b.ref}: ${ids.map((a) => (AG.addon(a) || {}).name).filter(Boolean).join(', ')}`);
      save(false, { type: 'booking:update', id: b.id });
    },
    postUpdate(bookingId, note, photo, video) {
      const b = S.find('bookings', bookingId); if (!b) return;
      const who = (S.session() || {}).name || 'Workshop';
      db.updates.push({ id: uid('up'), booking: b.id, stage: b.stage || 0, at: Date.now(), by: who, note: note || '', photo: photo || null, video: video || null });
      S.log(`${who} posted a photo update on ${b.ref}`);
      save(false, { type: 'updates', id: b.id });
    },
    checkIn(bookingId, data) {
      const b = S.find('bookings', bookingId); if (!b) return;
      const who = (S.session() || {}).name || 'Workshop';
      b.checkin = { ...data, at: Date.now(), by: who };
      if ((b.stage || 0) < 1 || b.status === 'confirmed' || b.status === 'pending') {
        S.setStage(b.id, 1, `Checked in. Mileage ${data.km ? Number(data.km).toLocaleString('en-ZA') + ' km' : 'recorded'} · fuel ${data.fuel || '—'}.${data.damage && data.damage.length ? ` ${data.damage.length} existing mark${data.damage.length > 1 ? 's' : ''} noted on the inspection sheet.` : ''}`, (data.photos || [])[0] || null);
      } else { S.log(`${who} saved the check-in sheet for ${b.ref}`); save(false, { type: 'booking:update', id: b.id }); }
    },
    notify(channel, userId, text, kind, b) {
      const u = S.find('users', userId) || {};
      db.outbox.unshift({ id: uid('ob'), channel, kind: kind || 'message', booking: b ? b.id : null, ref: b ? b.ref : '', to: channel === 'email' ? u.email : u.mobile, name: u.name, at: Date.now(), status: 'sent', text });
      save(false, { type: 'outbox' });
    },
    collect(bookingId) {
      const b = S.find('bookings', bookingId); if (!b) return;
      const P = AG.pkg(b.pkg) || {}; const u = S.find('users', b.user) || {};
      b.status = 'collected'; b.stage = 8; b.collectedAt = Date.now();
      if (!db.warranties.some((w) => w.booking === b.id)) db.warranties.push({ id: uid('w'), user: b.user, vehicle: b.vehicle, booking: b.id, service: P.name || 'Service', start: iso(today()), end: iso(addDays(today(), 365)) });
      if (!db.invoices.some((i) => i.booking === b.id)) db.invoices.unshift({ id: uid('i'), no: S.nextNo('invoices', 'INV', 2000), user: b.user, booking: b.id, amount: b.total || 0, status: 'unpaid', date: iso(today()) });
      db.fleetLog.forEach((l) => { if (l.booking === b.id && l.status === 'out') { l.status = 'returned'; l.returned = iso(today()); } });
      db.outbox.unshift({ id: uid('ob'), channel: 'whatsapp', kind: 'handback', booking: b.id, ref: b.ref, to: u.mobile, name: u.name, at: Date.now(), status: 'sent', text: `Hi ${(u.name || '').split(' ')[0]}, thank you for collecting your ${S.vehicleName(b.vehicle)}. Your 1-year warranty certificate and aftercare guide are in My Garage: ${S.trackLink(b)}` });
      S.log(`${(S.session() || {}).name || 'Workshop'} handed back ${b.ref} · warranty issued`);
      save(false, { type: 'booking:update', id: b.id });
    },
    requestReview(bookingId) {
      const b = S.find('bookings', bookingId); if (!b) return;
      if (db.reviewRequests.some((r) => r.booking === bookingId)) return;
      const u = S.find('users', b.user) || {};
      db.reviewRequests.unshift({ id: uid('rr'), booking: bookingId, sent: iso(today()), status: 'sent' });
      db.outbox.unshift({ id: uid('ob'), channel: 'whatsapp', kind: 'review', booking: b.id, ref: b.ref, to: u.mobile, name: u.name, at: Date.now(), status: 'sent', text: `Hi ${(u.name || '').split(' ')[0]}, thank you for trusting Argentum with your ${S.vehicleName(b.vehicle)}. Would you share a quick Google review? It helps other Durban drivers find us: https://search.google.com/local/reviews?placeid=ChIJeTzG240H9x4R8jDibD00iD8` });
      S.log(`Review requested for ${b.ref}`);
      save(false, { type: 'reviews' });
    },
    /* messages */
    newThread(userId, subject, text, from, channel) {
      const t = { id: uid('t'), user: userId, channel: channel || 'Website', subject: subject || 'New message', msgs: text ? [{ from: from || 'client', at: Date.now(), text }] : [], unread: (from || 'client') !== 'studio' };
      db.threads.unshift(t); save(false, { type: 'message', id: t.id }); return t;
    },
    markThreadRead(id) { const t = S.find('threads', id); if (!t || !t.unread) return; t.unread = false; save(false, { type: 'message', id }); },
    /* content overrides (Case Files, Gallery, Collection, FAQ) */
    content(kind) { return (db.content && db.content[kind]) || {}; },
    setContent(kind, id, patch) {
      db.content = db.content || {}; db.content[kind] = db.content[kind] || {};
      if (patch === null) delete db.content[kind][id]; else db.content[kind][id] = { ...(db.content[kind][id] || {}), ...patch, at: Date.now() };
      S.log(`Content updated: ${kind} · ${id}`); save(false, { type: 'content', kind, id });
    },
    /* courtesy fleet */
    fleetHandover(carId, bookingId, km, fuel) {
      const b = S.find('bookings', bookingId); if (!b) return;
      b.courtesy = carId;
      db.fleetLog.unshift({ id: uid('f'), car: carId, booking: b.id, out: iso(today()), due: S.handBack(b.date, b.days || 1), km: +km || 0, fuel: fuel || 'Full', status: 'out' });
      S.log(`Courtesy ${(AG.FLEET.find((f) => f.id === carId) || {}).name || carId} handed over for ${b.ref}`);
      save(false, { type: 'fleet' });
    },
    fleetReturn(logId, km, fuel) {
      const l = S.find('fleetLog', logId); if (!l) return;
      l.status = 'returned'; l.kmIn = +km || l.km; l.fuelIn = fuel || l.fuel; l.returned = iso(today());
      S.log(`Courtesy ${(AG.FLEET.find((f) => f.id === l.car) || {}).name || l.car} returned (${Math.max(0, l.kmIn - l.km)} km)`);
      save(false, { type: 'fleet' });
    },
  };

  window.AGStore = S;
})();
