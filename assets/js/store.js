/* ==========================================================================
   AGStore: data layer.
   Browser-local database (localStorage) with live sync between tabs via
   BroadcastChannel, so the Command Centre and My Garage update each other in
   real time on the same device. When the site moves to WordPress this file is
   the one seam to swap for the real API (same method names).
   There are no built-in accounts: the workshop owner creates the admin
   account on first visit to the sign-in page; clients register themselves.
   ========================================================================== */
(function () {
  const KEY = 'ag.db.v2';   // v2: starts empty (no sample records)
  const SKEY = 'ag.session';
  const chan = 'BroadcastChannel' in window ? new BroadcastChannel('argentum-live') : null;
  const listeners = {};
  const DAY = 864e5;

  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const addDays = (d, n) => new Date(d.getTime() + n * DAY);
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

  /* ---------------- core ---------------- */
  let db;
  function load() {
    try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
    if (!db || !db.version) { db = seed(); save(true); }
  }
  function save(silent, evt) {
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* storage full or blocked */ }
    if (!silent) { const msg = evt || { type: 'change' }; emit(msg.type, msg); if (chan) chan.postMessage(msg); }
  }
  function emit(type, payload) { (listeners[type] || []).concat(listeners['*'] || []).forEach((cb) => { try { cb(payload); } catch (e) { console.error(e); } }); }
  if (chan) chan.onmessage = (e) => { load(); emit(e.data.type, e.data); };
  window.addEventListener('storage', (e) => { if (e.key === KEY) { load(); emit('change', { type: 'change' }); } });
  load();

  const S = {
    on(type, cb) { (listeners[type] = listeners[type] || []).push(cb); return () => { listeners[type] = listeners[type].filter((f) => f !== cb); }; },
    all(col) { return db[col] || []; },
    find(col, id) { return (db[col] || []).find((x) => x.id === id); },
    where(col, fn) { return (db[col] || []).filter(fn); },
    insert(col, obj, evt) { const o = { id: obj.id || uid(col.slice(0, 2)), ...obj }; (db[col] = db[col] || []).push(o); save(false, evt || { type: col }); return o; },
    update(col, id, patch, evt) { const o = S.find(col, id); if (!o) return null; Object.assign(o, patch); save(false, evt || { type: col, id }); return o; },
    remove(col, id) { db[col] = (db[col] || []).filter((x) => x.id !== id); save(false, { type: col }); },
    settings() { return db.settings; },
    setSettings(patch) { Object.assign(db.settings, patch); S.log('Updated workshop settings'); save(false, { type: 'settings' }); },
    reset() { localStorage.removeItem(KEY); load(); save(false, { type: 'reset' }); },
    utils: { iso, parse, today, addDays, uid, ref, pad },

    /* ---------- auth ---------- */
    session() { try { const s = JSON.parse(localStorage.getItem(SKEY)); return s ? S.find('users', s.id) : null; } catch (e) { return null; } },
    login(idf, pw) {
      const k = String(idf || '').trim().toLowerCase().replace(/\s/g, '');
      const u = db.users.find((x) => x.email.toLowerCase() === k || x.mobile.replace(/\s/g, '') === k);
      if (!u || u.pw !== hash(pw)) return null;
      localStorage.setItem(SKEY, JSON.stringify({ id: u.id, at: Date.now() })); emit('auth', u); return u;
    },
    loginWithCode(idf) {
      const k = String(idf || '').trim().toLowerCase().replace(/\s/g, '');
      const u = db.users.find((x) => x.email.toLowerCase() === k || x.mobile.replace(/\s/g, '') === k);
      if (!u) return null; localStorage.setItem(SKEY, JSON.stringify({ id: u.id, at: Date.now() })); emit('auth', u); return u;
    },
    logout() { localStorage.removeItem(SKEY); emit('auth', null); },
    hasAdmin() { return db.users.some((u) => u.role === 'admin'); },
    createOwner({ name, email, mobile, password }) {
      if (S.hasAdmin()) return { error: 'The owner account already exists. Sign in instead.' };
      const u = S.insert('users', { role: 'admin', name, email, mobile, pw: hash(password), created: iso(today()), tags: [] }, { type: 'users' });
      S.log(`${name} created the owner account`);
      localStorage.setItem(SKEY, JSON.stringify({ id: u.id, at: Date.now() })); emit('auth', u); return { user: u };
    },
    register({ name, email, mobile, password }) {
      if (db.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) return { error: 'An account with this email already exists.' };
      const u = S.insert('users', { role: 'client', name, email, mobile, pw: hash(password || Math.random()), prefs: { whatsapp: true, email: true, push: false }, created: iso(today()), tags: [], referral: (name.split(' ')[0] || 'AG').toUpperCase() + '-AG', popia: Date.now() }, { type: 'users' });
      localStorage.setItem(SKEY, JSON.stringify({ id: u.id, at: Date.now() })); S.log(`New client account: ${name}`); return { user: u };
    },
    userByContact(mobileOrEmail) {
      const k = String(mobileOrEmail || '').trim().toLowerCase().replace(/\s/g, '');
      return db.users.find((x) => x.email.toLowerCase() === k || x.mobile.replace(/\s/g, '') === k);
    },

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
      let user = (actingStaff ? null : me) || (p.contact.email && S.userByContact(p.contact.email)) || S.userByContact(p.contact.mobile);
      if (!user) {
        user = S.insert('users', { role: 'client', name: p.contact.name, email: p.contact.email || '', mobile: p.contact.mobile, pw: hash(p.password || Math.random()), prefs: { whatsapp: p.contact.pref !== 'email', email: p.contact.pref !== 'whatsapp', push: false }, created: iso(today()), tags: [], guest: !p.account }, { type: 'users' });
      }
      if (p.account && !S.session()) localStorage.setItem(SKEY, JSON.stringify({ id: user.id, at: Date.now() }));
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
      const thread = S.insert('threads', { user: user.id, channel: p.source === 'Concierge' ? 'Concierge' : 'Website', subject: `${S.vehicleName(vid)} — ${P ? P.name : ''}`, msgs: [{ from: 'studio', at: Date.now(), text: `Reservation ${b.ref} confirmed. Reply here to change anything.` }] }, { type: 'threads' });
      b.thread = thread.id;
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
      const who = (S.session() || {}).name || by || 'Studio';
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
    trackLink(b) { const base = location.origin + location.pathname.replace(/[^/]*$/, ''); return `${base}my-garage.html?ref=${b.ref}`; },
    waText(b, kind) {
      const u = S.find('users', b.user) || {}; const v = S.find('vehicles', b.vehicle) || {}; const P = AG.pkg(b.pkg) || {};
      const adds = (b.addons || []).map((a) => (AG.addon(a) || {}).name).filter(Boolean);
      const first = (u.name || '').split(' ')[0] || 'there';
      if (kind && AG.STAGES.includes(kind)) {
        return `Hi ${first}, live update on your ${v.make} ${v.model} at Argentum: ${kind} ✅\nRef: ${b.ref}\nTrack your car live: ${S.trackLink(b)}`;
      }
      if (kind === 'cancellation') return `Hi ${first}, your Argentum reservation ${b.ref} has been cancelled. Reply here if you would like a new date.`;
      if (kind === 'reschedule') return `Hi ${first}, your Argentum reservation ${b.ref} has moved to ${S.fmtDate(b.date)} at ${S.slotTime(b.slot)}.`;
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
Reply here to change anything.`;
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
      if (patch.password) { u.pw = hash(patch.password); delete patch.password; }
      Object.assign(u, patch); if (label) S.log(label); save(false, { type: 'users', id }); return u;
    },
    setPassword(idf, pw) {
      const u = S.userByContact(idf); if (!u) return false;
      u.pw = hash(pw); S.log(`Password reset for ${u.name}`); save(false, { type: 'users', id: u.id }); return true;
    },
    inviteMember({ name, email, mobile, role }) {
      if (db.users.some((u) => u.email.toLowerCase() === String(email).toLowerCase())) return { error: 'That email already has an account.' };
      const u = { id: uid('u'), role: role || 'staff', name, email, mobile: mobile || '', pw: hash(Math.random()), invited: Date.now() };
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
      const who = (S.session() || {}).name || 'Studio';
      db.updates.push({ id: uid('up'), booking: b.id, stage: b.stage || 0, at: Date.now(), by: who, note: note || '', photo: photo || null, video: video || null });
      S.log(`${who} posted a photo update on ${b.ref}`);
      save(false, { type: 'updates', id: b.id });
    },
    checkIn(bookingId, data) {
      const b = S.find('bookings', bookingId); if (!b) return;
      const who = (S.session() || {}).name || 'Studio';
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
      S.log(`${(S.session() || {}).name || 'Studio'} handed back ${b.ref} · warranty issued`);
      save(false, { type: 'booking:update', id: b.id });
    },
    requestReview(bookingId) {
      const b = S.find('bookings', bookingId); if (!b) return;
      if (db.reviewRequests.some((r) => r.booking === bookingId)) return;
      const u = S.find('users', b.user) || {};
      db.reviewRequests.unshift({ id: uid('rr'), booking: bookingId, sent: iso(today()), status: 'sent' });
      db.outbox.unshift({ id: uid('ob'), channel: 'whatsapp', kind: 'review', booking: b.id, ref: b.ref, to: u.mobile, name: u.name, at: Date.now(), status: 'sent', text: `Hi ${(u.name || '').split(' ')[0]}, thank you for trusting Argentum with your ${S.vehicleName(b.vehicle)}. Would you share a quick Google review? It helps other Durban drivers find us: https://www.google.com/search?q=Argentum+Bespoke+Motorworks+Durban+reviews` });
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
