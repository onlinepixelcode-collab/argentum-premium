/* ==========================================================================
   ARGENTUM PREMIUM: contact page
   Reach-us rows, workshop hours (7 day tiles + open/closed line), enquiry form
   with validation and submit (writes a thread + lead to AGStore), and
   the Leaflet map. Ported from the first site's pages/contact.js.
   ========================================================================== */
(function () {
  'use strict';
  const { $ } = AGUI; const B = AG.BIZ; const S = window.AGStore;
  const LAT = -29.8098, LNG = 30.9900; // Intersite Avenue, Durban (approx.)
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tel = (n) => 'tel:' + n.replace(/\s/g, '');
  const wa = (t) => (S ? S.waLink(t) : `https://wa.me/${B.whatsapp}?text=${encodeURIComponent(t)}`);
  const arrow = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
  const DIR = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent('83 Intersite Avenue, Flamingo Business Park, Durban')}`;

  [['#dirBtn', DIR], ['#dirBtn2', DIR], ['#mapsBtn', B.maps]].forEach(([q, h]) => { const a = $(q); if (a) a.href = h; });

  /* ---------- reach-us rows ---------- */
  const rows = [
    [`tel:${B.phoneIntl}`, 'Workshop', B.phone],
    [tel(B.bookings[0]), 'Bookings', B.bookings[0]],
    [tel(B.bookings[1]), 'Bookings', B.bookings[1]],
    [wa('Hi Argentum, I have a question about my vehicle.'), 'WhatsApp', 'Chat with the workshop', true],
    [`mailto:${B.email}`, 'Email', B.email],
    [B.maps, 'Google Maps', 'Open in Maps', true],
  ];
  $('#ctRows').innerHTML = rows.map(([h, k, v, ext]) => `<li><a href="${esc(h)}"${ext ? ' target="_blank" rel="noopener"' : ''}><span class="mono">${k}</span><span class="v">${esc(v)}</span>${arrow}</a></li>`).join('');
  $('#waAlt').href = wa('Hi Argentum, I have a question about my vehicle.');

  /* ---------- hours + open now (store settings, else AG.HOURS from core.js) ---------- */
  const KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function hoursMap() {
    const st = S && S.settings && S.settings().hours;
    if (st && Object.keys(st).length) return st;
    const h = AG.HOURS || {}; const out = {};
    KEYS.forEach((k, i) => { out[k] = h[i] ? h[i].join('-') : 'closed'; });
    return out;
  }
  function renderHours() {
    const h = hoursMap();
    const now = new Date(); const di = now.getDay();
    const mins = (s) => { const [a, b] = s.split(':').map(Number); return a * 60 + b; };
    const cur = now.getHours() * 60 + now.getMinutes();
    const isOpen = (v) => v && v !== 'closed';
    let open = false, sub = '';
    const t = h[KEYS[di]];
    if (isOpen(t)) {
      const [o, c] = t.split('-');
      if (cur >= mins(o) && cur < mins(c)) { open = true; sub = `Closes today at ${c}`; }
      else if (cur < mins(o)) sub = `Opens today at ${o}`;
    }
    if (!open && !sub) {
      for (let i = 1; i <= 7; i++) {
        const d = (di + i) % 7; const v = h[KEYS[d]];
        if (isOpen(v)) { sub = `Opens ${i === 1 ? 'tomorrow' : LONG[d]} at ${v.split('-')[0]}`; break; }
      }
    }
    const fmt = (v) => (isOpen(v) ? v.split('-').join(' – ') : 'Closed');
    const tiles = [1, 2, 3, 4, 5, 6, 0].map((d) => {
      const v = h[KEYS[d]], td = d === di;
      return `<li class="${td ? 'is-today' : ''}${isOpen(v) ? '' : ' is-off'}"${td ? ' aria-current="date"' : ''}><span class="hd"><span>${SHORT[d]}</span>${td ? '<span class="tag">Today</span>' : ''}</span><span class="ht">${fmt(v)}</span></li>`;
    }).join('');
    $('#hoursCard').innerHTML = `
      <div class="vi-hours__head">
        <h3 class="mono muted">This week</h3>
        <p class="vi-status ${open ? 'is-open' : 'is-closed'}"><b><i aria-hidden="true"></i>${open ? 'Open' : 'Closed'}</b><span>${esc(sub)}</span></p>
      </div>
      <ul class="vi-days">${tiles}</ul>
      <p class="vi-hours__foot">${esc(B.hoursNote || '')}${B.hoursNote ? ' · ' : ''}Closed on public holidays · Durban time</p>`;
  }
  if ($('#hoursCard')) { renderHours(); setInterval(renderHours, 60000); if (S && S.on) S.on('settings', renderHours); }

  /* ---------- form ---------- */
  const TOPICS = [['ppf', 'Paint protection film'], ['ceramic', 'Ceramic coating'], ['wrap', 'Vinyl wrap'], ['detailing', 'Detailing & correction'], ['fleet', 'Dealer / fleet'], ['other', 'Something else']];
  $('#topics').innerHTML = TOPICS.map(([v, l], i) => `<label><input type="radio" name="topic" value="${v}"${i === 0 ? ' checked' : ''}><span class="chip">${esc(l)}</span></label>`).join('');
  const f = $('#ctForm');
  const val = (n) => (f.elements[n].value || '').trim();
  const bad = (n, on) => { const el = f.elements[n]; el.closest('.field').classList.toggle('is-bad', on); el.setAttribute('aria-invalid', on ? 'true' : 'false'); };
  f.addEventListener('input', (e) => { const fl = e.target.closest('.field'); if (fl) fl.classList.remove('is-bad'); });
  f.addEventListener('change', (e) => { const fl = e.target.closest('.field'); if (fl) fl.classList.remove('is-bad'); });
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = val('name'), mobile = val('mobile'), email = val('email'), vehicle = val('vehicle'), msg = val('msg');
    const errs = { name: name.length < 2, mobile: mobile.replace(/\D/g, '').length < 9, email: !!email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email), msg: msg.length < 3, popia: !f.elements.popia.checked };
    Object.entries(errs).forEach(([k, v]) => bad(k, v));
    const first = Object.keys(errs).find((k) => errs[k]);
    if (first) { f.elements[first].focus(); return; }
    const topic = TOPICS.find(([v]) => v === f.elements.topic.value) || TOPICS[5];
    const subject = `${topic[1]}${vehicle ? ' · ' + vehicle : ''}`;
    const now = Date.now();
    if (S) {
      const user = S.session();
      S.log(`New contact message from ${name} (${topic[1]})`);
      S.insert('threads', { user: user ? user.id : null, guest: user ? undefined : { name, mobile, email }, channel: 'Website', subject, unread: true, msgs: [{ from: 'client', at: now, text: msg }] }, { type: 'message' });
      S.insert('leads', { name, mobile, email, interest: subject, source: 'Contact form', at: now, status: 'new', popia: now }, { type: 'leads' });
    }
    // the message itself is emailed by Contact Form 7 (workshop notice + client acknowledgement)
    const cf = window.AG_CF7 && window.AG_CF7.contact;
    if (cf) {
      const fd = new FormData();
      Object.entries({ _wpcf7: cf, _wpcf7_version: window.AG_CF7.v || '', _wpcf7_locale: 'en_US', _wpcf7_unit_tag: `wpcf7-f${cf}-o1`, _wpcf7_container_post: 0,
        'your-name': name, 'your-mobile': mobile, 'your-email': email, 'your-vehicle': vehicle, 'your-topic': topic[1], 'your-message': msg, 'popia': '1' }).forEach(([k, v]) => fd.append(k, v));
      fetch(`/wp-json/contact-form-7/v1/contact-forms/${cf}/feedback`, { method: 'POST', body: fd, credentials: 'same-origin' })
        .then((r) => r.json()).then((j) => { if (!j || j.status !== 'mail_sent') console.warn('[contact] form status', j && j.status, j && j.message); })
        .catch((er) => console.warn('[contact] could not send', er));
    }
    $('#doneText').textContent = `Thanks, ${name.split(' ')[0]}. Your message is with the workshop team and we'll reply on ${mobile} during workshop hours.`;
    $('#doneWa').href = wa(`Hi Argentum, it's ${name}. I just sent a message on your website about: ${subject}.`);
    f.classList.add('is-done');
    const g = $('#doneGauge'); g.innerHTML = AGUI.gaugeSVG({}); setTimeout(() => AGUI.setGauge(g, 1), 120);
    AGUI.toast('Message sent', 'The workshop will reply during workshop hours.');
    if (window.__lenis) window.__lenis.scrollTo(f, { offset: -140 }); else f.scrollIntoView({ block: 'start', behavior: AGUI.RM ? 'auto' : 'smooth' });
    AGUI.refreshScroll();
  });
  $('#again').addEventListener('click', () => { f.reset(); f.classList.remove('is-done'); f.elements.name.focus(); AGUI.refreshScroll(); });

  /* ---------- map ---------- */
  let mapDone = false;
  function map() {
    if (mapDone) return; mapDone = true;
    const el = $('#map');
    if (!window.L) { el.innerHTML = `<div class="vi-nomap"><a class="btn" href="${esc(B.maps)}" target="_blank" rel="noopener"><span>Open the map in Google Maps</span></a></div>`; return; }
    const touch = matchMedia('(pointer: coarse)').matches;
    const m = window.L.map(el, { zoomControl: false, scrollWheelZoom: false, dragging: !touch, tap: false, attributionControl: true, zoomSnap: 0.25 }).setView([LAT, LNG], innerWidth > 900 ? 15.25 : 15);
    window.L.control.zoom({ position: 'bottomright' }).addTo(m);
    window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(m);
    const icon = window.L.divIcon({ className: '', html: '<div class="vi-pin"><span class="vi-pin__ring"></span><span class="vi-pin__ring vi-pin__ring--2"></span><span class="vi-pin__dot"></span><span class="vi-pin__lab">Argentum · Unit 11</span></div>', iconSize: [0, 0] });
    window.L.marker([LAT, LNG], { icon, keyboard: true, title: B.name, alt: B.name }).addTo(m).on('click', () => window.open(DIR, '_blank', 'noopener'));
    // place the pin beside the headline: right of it on desktop, above it on phones
    const place = () => { m.invalidateSize(); m.setView([LAT, LNG], m.getZoom(), { animate: false }); const w = el.clientWidth, h = el.clientHeight; if (innerWidth > 900) m.panBy([-w * 0.24, h * 0.06], { animate: false }); else { const navH = 68, target = navH + innerHeight * 0.17; m.panBy([w * 0.2, h / 2 - target], { animate: false }); } };
    place();
    m.on('click', () => m.scrollWheelZoom.enable());
    let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(place, 200); });
    setTimeout(place, 600);
  }
  // build the map when it comes near the viewport
  if (window.L) map(); else addEventListener('load', map);

  /* ---------- structured data (hours left out until the workshop confirms them) ---------- */
  const ld = document.createElement('script'); ld.type = 'application/ld+json';
  ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'AutoRepair', name: B.name, telephone: B.phoneIntl, email: B.email, url: 'https://argentumbespoke.co.za/', hasMap: B.maps,
    address: { '@type': 'PostalAddress', streetAddress: '83 Intersite Avenue, Unit 11, Flamingo Business Park', addressLocality: 'Durban', postalCode: '4001', addressRegion: 'KwaZulu-Natal', addressCountry: 'ZA' },
    geo: { '@type': 'GeoCoordinates', latitude: LAT, longitude: LNG }, sameAs: [B.instagram, B.tiktok] });
  document.head.appendChild(ld);

  AGUI.refreshScroll();
})();
