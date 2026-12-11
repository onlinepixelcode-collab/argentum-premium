/* ==========================================================================
   ARGENTUM PREMIUM: shared portal kit (client and studio-team My Garage)
   Ported from the first site. Shell (sidebar, hash router), modal, icons,
   formatting, documents (invoice, quote, certificate) and live re-render.
   The site header, menu, bottom bar and concierge come from core.js; the
   portal adds its own section nav under the header (body.pt-page).
   ========================================================================== */
(function () {
  const S = window.AGStore;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const RM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- icons ---------- */
  const P = {
    dash: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
    board: '<rect x="3" y="4" width="5" height="16" rx="1.2"/><rect x="10" y="4" width="5" height="11" rx="1.2"/><rect x="17" y="4" width="4" height="7" rx="1.2"/>',
    clip: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
    building: '<path d="M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16M15 9h4a1 1 0 0 1 1 1v11M2 21h20M8 8h3M8 12h3M8 16h3"/>',
    file: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
    tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    car: '<path d="M5 17h14M3 13l2-5a2 2 0 0 1 2-1h10a2 2 0 0 1 2 1l2 5v4a1 1 0 0 1-1 1h-1M4 18H3v-5"/><circle cx="7.5" cy="17" r="1.8"/><circle cx="16.5" cy="17" r="1.8"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/>',
    team: '<circle cx="12" cy="7.5" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/><path d="M3 11.5a2.5 2.5 0 0 1 3-3.5M21 11.5a2.5 2.5 0 0 0-3-3.5"/>',
    inbox: '<path d="M3 13l3-8h12l3 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M3 13h5l1 3h6l1-3h5"/>',
    spark: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    star: '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    cog: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
    activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
    send: '<path d="M21 3L10 14M21 3l-7 18-4-7-7-4z"/>',
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
    msg: '<path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    gift: '<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v8h14v-8M12 8v13M12 8c-1-3-3-4.5-4.5-3.8S6.6 8 12 8zm0 0c1-3 3-4.5 4.5-3.8S17.4 8 12 8z"/>',
    track: '<path d="M4 17a8 8 0 1 1 16 0"/><path d="M12 17l4-5"/><circle cx="12" cy="17" r="1.2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M5 12l5 5L20 7"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
    logout: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 8l-4 4 4 4M6 12h11"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    print: '<path d="M7 9V3h10v6M7 17H4v-7a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v7h-3"/><rect x="7" y="14" width="10" height="7"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    side: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    ext: '<path d="M7 17L17 7M8 7h9v9"/>',
    arrow: '<path d="M4 12h16M14 6l6 6-6 6"/>',
    back: '<path d="M20 12H4M10 6l-6 6 6 6"/>',
    copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V4a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h4"/>',
    pin: '<path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    fuel: '<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M14 9h2a2 2 0 0 1 2 2v6a1.5 1.5 0 0 0 3 0V8l-3-3"/><path d="M7 7h4"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  };
  const ic = (n, s = 20) => `<svg class="ic ic--${n}" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;
  const grip = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.5"/><circle cx="15" cy="6" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="18" r="1.5"/><circle cx="15" cy="18" r="1.5"/></svg>';
  const waIcon = (s = 18) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="currentColor" aria-hidden="true"><path d="M17.5 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1-.2.3-.8.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3 2.4.9 2.9.8 3.4.7.5-.1 1.7-.7 2-1.4.2-.7.2-1.2.2-1.4-.1-.1-.3-.2-.6-.3zM12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.6 0-3.2-.4-4.5-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2z"/></svg>`;
  const themeSVG = '<svg class="i-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/></svg><svg class="i-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  /* smooth scroll (Lenis from core.js) must not fight modals or jump the router */
  const lenisStop = (on) => { const l = window.__lenis; if (l) on ? l.stop() : l.start(); };
  const toTop = () => { if (window.__lenis) window.__lenis.scrollTo(0, { immediate: true, force: true }); else window.scrollTo(0, 0); };

  /* ---------- formatting ---------- */
  const U = S.utils;
  const todayISO = () => U.iso(U.today());
  const fmtD = (d, o) => (d ? S.fmtDate(d, o || { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
  const fmtShort = (d) => fmtD(d, { weekday: 'short', day: 'numeric', month: 'short' });
  const fmtTime = (t) => new Date(t).toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' });
  const fmtDT = (t) => new Date(t).toLocaleString('en-ZA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  function ago(t) {
    const s = Math.round((Date.now() - t) / 1000);
    if (s < 45) return 'just now'; if (s < 3600) return Math.round(s / 60) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' h ago'; if (s < 86400 * 7) return Math.round(s / 86400) + ' d ago';
    return new Date(t).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' });
  }
  const daysBetween = (a, b) => Math.round((U.parse(b) - U.parse(a)) / 864e5);
  const initials = (n) => String(n || '?').replace(/\(.*?\)/g, '').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  const money = (n, from) => (n ? (from ? 'From ' : '') + AG.fmt(n) : 'On quote');
  const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

  const STATUS = {
    pending: ['Awaiting approval', 'pending'], confirmed: ['Confirmed', 'confirmed'], 'in-studio': ['In the workshop', 'studio'],
    ready: ['Ready for collection', 'ready'], collected: ['Collected', 'done'], cancelled: ['Cancelled', 'cancelled'],
    draft: ['Draft', 'pending'], sent: ['Sent', 'confirmed'], accepted: ['Accepted', 'ready'], declined: ['Declined', 'cancelled'],
    paid: ['Paid', 'done'], unpaid: ['Unpaid', 'pending'], new: ['New', 'ready'], contacted: ['Contacted', 'confirmed'], converted: ['Converted', 'done'], lost: ['Lost', 'cancelled'],
    out: ['On hire', 'studio'], returned: ['Returned', 'done'], scheduled: ['Scheduled', 'pending'], reviewed: ['Reviewed', 'done'], logged: ['Logged', 'confirmed'],
  };
  const pill = (st, label) => { const m = STATUS[st] || [st, 'confirmed']; return `<span class="st st--${m[1]}"><i></i>${esc(label || m[0])}</span>`; };

  /* ---------- domain helpers ---------- */
  const veh = (id) => S.find('vehicles', id) || {};
  const vname = (id) => { const v = veh(id); return v.make ? `${v.make} ${v.model}` : 'Vehicle'; };
  const vphoto = (v) => (v && v.photo) || 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/photo/m4-matte.jpg';
  const pkgName = (id) => (AG.pkg(id) || {}).name || '—';
  const user = (id) => S.find('users', id) || {};
  const handBack = (b) => S.handBack(b.date, b.days || 1);
  const stageP = (b) => Math.max(0, Math.min(1, (b.stage || 0) / (AG.STAGES.length - 1)));
  const active = (b) => ['in-studio', 'ready'].includes(b.status);
  const upcoming = (b) => ['confirmed', 'pending'].includes(b.status) && b.date >= todayISO();
  const ASSETS = ['m4-matte', 'headlight-black', 'ppf-film', 'wash-gtr', 'supercar-white', 'porsche-rain', 'matte-side', 'ppf-film', 'matte-headlight', 'headlight-gray', 'porsche-tail', 'hero-1', 'matte-led', 'm4-matte', 'brake-rs6', 'porsche-tail', 'hero-3', 'silhouette', 'foam-x6', 'brake-system', 'matte-mirror', 'tunnel', 'coupe-street', 'night-motion', 'garage-porsche', 'coupe-street', 'beading-black', 'ppf-film', 'leather'].map((n) => `https://onlinepixelcode-collab.github.io/argentum-premium/assets/photo/${n}.jpg`);

  /* ---------- files ---------- */
  function imgFile(file, max = 1100, q = 0.78) {
    return new Promise((res, rej) => {
      if (!file || !/^image\//.test(file.type)) { rej(new Error('Not an image')); return; }
      const url = URL.createObjectURL(file); const im = new Image();
      im.onload = () => {
        const k = Math.min(1, max / Math.max(im.width, im.height));
        const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        res({ preview: url, data: c.toDataURL('image/jpeg', q) });
      };
      im.onerror = () => rej(new Error('Could not read image')); im.src = url;
    });
  }
  function download(name, text, type = 'text/csv') {
    const blob = new Blob([text], { type }); const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function csv(rows) { return rows.map((r) => r.map((c) => { const s = String(c == null ? '' : c); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\n'); }

  /* ---------- print ---------- */
  function printHTML(html) {
    let a = $('#printArea'); if (!a) { a = document.createElement('div'); a.id = 'printArea'; document.body.appendChild(a); }
    a.innerHTML = html; document.body.classList.add('is-printing');
    const done = () => { document.body.classList.remove('is-printing'); removeEventListener('afterprint', done); };
    addEventListener('afterprint', done);
    setTimeout(() => { window.print(); setTimeout(done, 800); }, 60);
  }

  /* ---------- documents ---------- */
  const B = AG.BIZ;
  function docHead(kind, no, rows) {
    return `<header class="doc__hd"><div><img src="https://onlinepixelcode-collab.github.io/argentum-premium/assets/brand/logo-on-light.png" alt="${esc(B.name)}" class="doc__logo"><p class="doc__addr">${esc(B.address)}<br>${esc(B.phone)} · ${esc(B.email)}</p></div>
      <div class="doc__meta"><b class="doc__kind">${esc(kind)}</b><span class="doc__no">${esc(no)}</span><dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl></div></header>`;
  }
  function docTo(u, v) {
    return `<div class="doc__to"><div><span class="doc__lab">Billed to</span><b>${esc(u.name || '—')}</b><br>${esc(u.mobile || '')}<br>${esc(u.email || '')}</div>${v && v.make ? `<div><span class="doc__lab">Vehicle</span><b>${esc(v.make)} ${esc(v.model)}</b><br>${esc(v.year || '')} · ${esc(v.colour || '')}<br>${esc(v.reg || '')}</div>` : ''}</div>`;
  }
  function docLines(items, total, note) {
    return `<table class="doc__tbl"><thead><tr><th>Description</th><th class="r">Amount</th></tr></thead><tbody>${items.map(([n, p]) => `<tr><td>${esc(n)}</td><td class="r">${p ? AG.fmt(p) : 'On quote'}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td>Total (ZAR)</td><td class="r">${AG.fmt(total)}</td></tr></tfoot></table>${note ? `<p class="doc__note">${esc(note)}</p>` : ''}`;
  }
  function bookingLines(b) {
    const v = veh(b.vehicle); const P = AG.pkg(b.pkg);
    const lines = []; if (P) lines.push([P.name, AG.priceOf(P, v.size || 'sedan')]);
    (b.addons || []).forEach((a) => { const A = AG.addon(a); if (A) lines.push([A.name, A.price]); });
    const sum = lines.reduce((s, l) => s + (l[1] || 0), 0);
    return { lines, sum };
  }
  function invoiceDoc(inv) {
    const b = S.find('bookings', inv.booking) || {}; const u = user(inv.user); const v = veh(b.vehicle);
    let { lines, sum } = bookingLines(b);
    if (!lines.length || sum !== inv.amount) lines = [[`${pkgName(b.pkg)}${b.ref ? ' · ' + b.ref : ''}`, inv.amount]];
    return `<article class="doc">${docHead('Invoice', inv.no, [['Date', fmtD(inv.date)], ['Booking', esc(b.ref || '—')], ['Status', inv.status === 'paid' ? 'Paid' : 'Payment due on collection']])}
      ${docTo(u, v)}${docLines(lines, inv.amount, 'Payment by card or EFT at collection. Banking details are supplied by the workshop on request.')}
      <footer class="doc__ft"><span>${esc(B.warranty)}</span><span>${esc(B.name)}</span></footer></article>`;
  }
  function quoteDoc(q) {
    const u = user(q.user); const v = veh(q.vehicle);
    return `<article class="doc">${docHead('Quotation', q.no, [['Issued', fmtD(q.created)], ['Valid until', fmtD(q.valid)], ['Status', esc((STATUS[q.status] || [q.status])[0])]])}
      ${docTo(u, v)}${docLines(q.items, S.quoteTotalOf(q), q.note || 'Final price confirmed after inspection in the workshop. Courtesy car available, no deposit.')}
      <footer class="doc__ft"><span>${esc(B.warranty)}</span><span>${esc(B.name)}</span></footer></article>`;
  }
  function certDoc(w) {
    const u = user(w.user); const v = veh(w.vehicle);
    return `<article class="doc doc--cert"><div class="cert__ring">${window.AGUI ? AGUI.gaugeSVG({ ticks: true }) : ''}</div>
      <img src="https://onlinepixelcode-collab.github.io/argentum-premium/assets/brand/logo-on-light.png" alt="${esc(B.name)}" class="doc__logo doc__logo--c">
      <p class="cert__k">Certificate of protection</p>
      <h2 class="cert__h">${esc(w.service)}</h2>
      <p class="cert__v">${esc(v.make || '')} ${esc(v.model || '')}${v.reg ? ' · ' + esc(v.reg) : ''}</p>
      <dl class="cert__dl"><div><dt>Issued to</dt><dd>${esc(u.name || '')}</dd></div><div><dt>Valid from</dt><dd>${fmtD(w.start)}</dd></div><div><dt>Valid until</dt><dd>${fmtD(w.end)}</dd></div></dl>
      <p class="cert__t">This vehicle was protected by ${esc(B.name)}. The work is covered by a 1-year workmanship warranty from the date of hand-back, subject to the aftercare guide.</p>
      <p class="cert__sig">${esc(B.founder)}<small>Founder &amp; Managing Director</small></p></article>`;
  }

  /* ---------- modal ---------- */
  let modalStack = 0;
  function modal({ title, html, wide, label, onMount, actions }) {
    const prev = document.activeElement;
    const el = document.createElement('div'); el.className = 'modal pmodal'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('data-lenis-prevent', '');
    const tid = 'mt_' + Math.random().toString(36).slice(2, 7);
    el.setAttribute('aria-labelledby', tid);
    el.innerHTML = `<div class="modal__box pmodal__box ${wide ? 'pmodal__box--wide' : ''}">
      <div class="pmodal__hd"><div>${label ? `<span class="plabel">${esc(label)}</span>` : ''}<h2 class="pmodal__t" id="${tid}">${title || ''}</h2></div><button class="picon" data-close aria-label="Close">${ic('x')}</button></div>
      <div class="pmodal__bd">${html || ''}</div>${actions ? `<div class="pmodal__ft">${actions}</div>` : ''}</div>`;
    document.body.appendChild(el); modalStack++;
    document.documentElement.classList.add('has-modal'); lenisStop(true);
    const close = () => { el.classList.remove('is-open'); el.removeEventListener('keydown', key); setTimeout(() => el.remove(), 300); modalStack = Math.max(0, modalStack - 1); if (!modalStack) { document.documentElement.classList.remove('has-modal'); lenisStop(false); } prev && prev.focus && prev.focus({ preventScroll: true }); };
    const key = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      if (e.key === 'Tab') { const f = $$('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])', el).filter((x) => !x.disabled && x.offsetParent !== null); if (!f.length) return; const first = f[0], last = f[f.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }
    };
    el.addEventListener('keydown', key);
    el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('[data-close]')) close(); });
    requestAnimationFrame(() => { el.classList.add('is-open'); const f = el.querySelector('[autofocus]') || el.querySelector('.pmodal__bd input,.pmodal__bd select,.pmodal__bd textarea,.pmodal__bd button') || el.querySelector('[data-close]'); f && f.focus({ preventScroll: true }); });
    if (onMount) onMount(el, close);
    return { el, close };
  }
  function confirmBox(title, text, ok = 'Confirm', danger) {
    return new Promise((resolve) => {
      let done = false;
      const m = modal({ title, html: `<p class="pmuted">${text}</p>`, actions: `<button class="btn btn--sm" data-close>Keep it</button><button class="btn btn--sm ${danger ? 'btn--danger' : 'btn--primary'}" data-ok>${esc(ok)}</button>`,
        onMount: (el, close) => { el.querySelector('[data-ok]').addEventListener('click', () => { done = true; resolve(true); close(); }); } });
      const obs = new MutationObserver(() => { if (!document.body.contains(m.el)) { obs.disconnect(); if (!done) resolve(false); } });
      obs.observe(document.body, { childList: true });
    });
  }
  function lightbox(src, caption) {
    modal({ title: esc(caption || 'Photo'), wide: true, html: `<figure class="lb"><img src="${esc(src)}" alt="${esc(caption || '')}"></figure>`, actions: `<a class="btn btn--sm" href="${esc(src)}" download>${ic('download', 16)} Download</a>` });
  }
  const toast = (t, s, ms) => window.AGUI && AGUI.toast(t, s, ms);

  /* ---------- theme ---------- */
  function themeBtn() { return `<button class="icon-btn theme-btn pt-theme" type="button" aria-label="Switch light or dark theme">${themeSVG}</button>`; }
  function bindTheme(root) {
    $$('.pt-theme', root).forEach((b) => b.addEventListener('click', (e) => {
      const next = AGUI.currentTheme() === 'dark' ? 'light' : 'dark';
      if (document.startViewTransition && !RM) {
        const r = e.currentTarget.getBoundingClientRect();
        document.documentElement.style.setProperty('--vt-x', r.left + r.width / 2 + 'px');
        document.documentElement.style.setProperty('--vt-y', r.top + r.height / 2 + 'px');
        document.startViewTransition(() => AGUI.applyTheme(next));
      } else AGUI.applyTheme(next);
    }));
  }

  /* ---------- shell ---------- */
  function shell(cfg) {
    const main = $('#main');
    const groups = []; cfg.nav.filter((n) => !n.hidden).forEach((n) => { let g = groups.find((x) => x.name === n.group); if (!g) { g = { name: n.group, items: [] }; groups.push(g); } g.items.push(n); });
    const navHTML = groups.map((g) => `<div class="pt-nav__g">${g.name ? `<span class="pt-nav__gl">${esc(g.name)}</span>` : ''}${g.items.map((n) => `<a href="#${n.id}" class="pt-nav__a" data-route="${n.id}" title="${esc(n.label)}">${ic(n.icon)}<span class="t">${esc(n.label)}</span><span class="pt-badge" data-badge="${n.id}" hidden></span></a>`).join('')}</div>`).join('');
    const tabs = cfg.tabs.map((id) => { const n = cfg.nav.find((x) => x.id === id); return `<a href="#${id}" class="pt-tab" data-route="${id}">${ic(n.icon, 22)}<span>${esc(n.short || n.label)}</span><span class="pt-badge" data-badge="${id}" hidden></span></a>`; }).join('');
    const u = cfg.user;
    main.innerHTML = `
    <div class="pt" id="pt">
      <aside class="pt-side" id="ptSide" aria-label="${esc(cfg.title)} navigation">
        <div class="pt-side__brand" hidden><button class="picon pt-close" type="button" aria-label="Close navigation">${ic('x')}</button></div>
        <div class="pt-side__id"><span class="pt-side__k">${esc(cfg.kicker)}</span><b>${cfg.title}</b></div>
        <nav class="pt-nav" data-lenis-prevent>${navHTML}</nav>
        <div class="pt-side__foot">
          ${cfg.sideFoot || ''}
          <button class="pt-collapse" type="button" aria-label="Collapse sidebar" aria-pressed="false">${ic('side', 18)}<span class="t">Collapse</span></button>
        </div>
      </aside>
      <div class="pt-scrim" id="ptScrim" hidden></div>
      <div class="pt-body">
        <header class="pt-top">
          <button class="picon pt-menu" type="button" aria-label="Open navigation" aria-controls="ptSide" aria-expanded="false">${ic('menu')}</button>
          <div class="pt-top__t"><span class="pt-top__k" id="ptKicker">${esc(cfg.kicker)}</span><span class="pt-top__crumb" id="ptCrumb"></span></div>
          <div class="pt-top__r">
            ${cfg.topExtra || ''}
            ${u ? `<div class="pt-user"><button class="pt-user__btn" type="button" aria-haspopup="true" aria-expanded="false"><span class="pt-av">${esc(initials(u.name))}</span><span class="pt-user__n"><b>${esc(u.name)}</b><small>${esc(cfg.roleLabel || u.role)}</small></span></button>
              <div class="pt-user__menu" hidden><div class="pt-user__hd"><b>${esc(u.name)}</b><small>${esc(u.email)}</small></div>${cfg.userMenu || ''}<a href="/home/">${ic('home', 18)} Back to the website</a><button type="button" data-signout>${ic('logout', 18)} Sign out</button></div></div>` : (cfg.guestTop || '')}
          </div>
        </header>
        <div id="view" class="pt-view" tabindex="-1" role="region" aria-live="off"></div>
      </div>
      ${tabs ? `<nav class="pt-tabs" aria-label="Quick navigation">${tabs}<button class="pt-tab pt-tab--more" type="button" aria-controls="ptSide">${ic('menu', 22)}<span>More</span></button></nav>` : ''}
    </div>`;
    const side = $('#ptSide'), scrim = $('#ptScrim'), menuBtn = $('.pt-menu');
    const setDrawer = (open) => {
      document.documentElement.classList.toggle('pt-drawer', open); scrim.hidden = !open; menuBtn.setAttribute('aria-expanded', open);
      if (open) setTimeout(() => { const a = side.querySelector('.pt-nav__a.is-on') || side.querySelector('a'); a && a.focus({ preventScroll: true }); }, 250);
    };
    menuBtn.addEventListener('click', () => setDrawer(true));
    $('.pt-tab--more') && $('.pt-tab--more').addEventListener('click', () => setDrawer(true));
    $('.pt-close').addEventListener('click', () => setDrawer(false));
    scrim.addEventListener('click', () => setDrawer(false));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.documentElement.classList.contains('pt-drawer')) { setDrawer(false); menuBtn.focus(); } });
    const col = $('.pt-collapse');
    const setCol = (c) => { document.documentElement.classList.toggle('pt-collapsed', c); col.setAttribute('aria-pressed', c); col.setAttribute('aria-label', c ? 'Expand sidebar' : 'Collapse sidebar'); try { localStorage.setItem('ag.pt.col', c ? '1' : ''); } catch (e) {} };
    let saved = ''; try { saved = localStorage.getItem('ag.pt.col'); } catch (e) {}
    setCol(!!saved); col.addEventListener('click', () => setCol(!document.documentElement.classList.contains('pt-collapsed')));
    bindTheme(document);
    const ub = $('.pt-user__btn');
    if (ub) {
      const menu = $('.pt-user__menu');
      const setU = (o) => { menu.hidden = !o; ub.setAttribute('aria-expanded', o); };
      ub.addEventListener('click', (e) => { e.stopPropagation(); setU(menu.hidden); });
      document.addEventListener('click', (e) => { if (!e.target.closest('.pt-user')) setU(false); });
      menu.addEventListener('keydown', (e) => { if (e.key === 'Escape') { setU(false); ub.focus(); } });
    }
    document.addEventListener('click', (e) => { if (e.target.closest('[data-signout]')) { S.logout(); location.href = '/login/?signedout=1'; } });

    /* router */
    const view = $('#view');
    let current = null, userNav = false;
    const route = () => {
      const h = decodeURIComponent(location.hash.slice(1)); const [id, ...rest] = h.split('/');
      const n = cfg.nav.find((x) => x.id === id) || cfg.nav.find((x) => x.id === cfg.defaultRoute);
      const changed = current !== n.id; current = n.id;
      $$('[data-route]').forEach((a) => { const on = a.dataset.route === n.id; a.classList.toggle('is-on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      $('#ptCrumb').textContent = n.label;
      document.title = `${n.label} | ${cfg.docTitle}`;
      setDrawer(false);
      cfg.render(n.id, rest.join('/'), { changed });
      if (changed) { toTop(); if (userNav) view.focus({ preventScroll: true }); view.classList.remove('is-enter'); void view.offsetWidth; view.classList.add('is-enter'); clearTimeout(view._et); view._et = setTimeout(() => view.classList.remove('is-enter'), 900); }
      userNav = true;
    };
    addEventListener('hashchange', route);
    return { route, view, get current() { return current; }, go: (id) => { if (location.hash === '#' + id) route(); else location.hash = id; }, setDrawer };
  }
  function badge(id, n) { $$(`[data-badge="${id}"]`).forEach((b) => { b.hidden = !n; b.textContent = n > 99 ? '99+' : n; }); }

  /* live re-render with focus guard: never re-render while someone is typing */
  function live(fn, opts = {}) {
    let t = null, pending = false;
    const busy = () => { const a = document.activeElement; const v = $('#view'); return a && v && v.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'checkbox' && a.type !== 'radio' && a.type !== 'button'; };
    const run = (evt) => { clearTimeout(t); t = setTimeout(() => { if (document.querySelector('.pmodal.is-open') && !opts.throughModal) { pending = true; return; } if (busy()) { pending = true; return; } pending = false; fn(evt); }, 80); };
    document.addEventListener('focusout', () => setTimeout(() => { if (pending && !busy() && !document.querySelector('.pmodal.is-open')) { pending = false; fn({ type: 'deferred' }); } }, 250));
    new MutationObserver(() => { if (pending && !document.querySelector('.pmodal') && !busy()) { pending = false; fn({ type: 'deferred' }); } }).observe(document.body, { childList: true });
    return run;
  }

  /* gauge helper */
  function gauge(p, size = 120, label = '') {
    return `<div class="gauge pgauge" style="--size:${size}px" data-p="${p}">${AGUI.gaugeSVG({ ticks: true })}${label ? `<div class="gauge__label">${label}</div>` : ''}</div>`;
  }
  function armGauges(root = document) {
    $$('.pgauge', root).forEach((g) => { const p = +g.dataset.p || 0; if (RM) AGUI.setGauge(g, p); else requestAnimationFrame(() => setTimeout(() => AGUI.setGauge(g, p), 60)); });
  }

  /* Pin this tab to the signed-in identity it opened with. The session lives in shared
     localStorage, so without this a client signing in to My Garage in tab B would also change
     who is acting in the studio-team view in tab A. Store methods (log, setStage...) call
     S.session(), so they attribute actions to this tab's user. */
  function pin(u) {
    if (!u || S.__pinned) return; const id = u.id; S.__pinned = id;
    S.session = () => S.find('users', id) || null;
  }
  function safeNext(n) { return n && /^\/[a-z0-9-]+\/([?#][\w\-=&%#.]*)?$/i.test(n) ? n : null; }
  function homeFor(u) { return u && u.role === 'client' ? '/my-garage/' : '/command-centre/'; }

  window.AGP = { $, $$, esc, ic, grip, waIcon, P, RM, fmtD, fmtShort, fmtTime, fmtDT, ago, daysBetween, initials, money, greeting, todayISO, pill, STATUS, veh, vname, vphoto, pkgName, user, handBack, stageP, active, upcoming, ASSETS, imgFile, download, csv, printHTML, invoiceDoc, quoteDoc, certDoc, bookingLines, modal, confirm: confirmBox, lightbox, toast, themeBtn, bindTheme, shell, badge, live, gauge, armGauges, safeNext, homeFor, pin };
})();
