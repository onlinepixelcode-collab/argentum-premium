/* ==========================================================================
   ARGENTUM PREMIUM: shared chrome and motion
   Injects header, menu, footer, mobile bar, concierge and cookie notice,
   then runs theme, smooth scroll, reveals and the once-per-session intro.
   ========================================================================== */
(function () {
  'use strict';
  const d = document, root = d.documentElement;
  root.classList.remove('no-js');
  // ?shot: screenshot mode for automated checks, shows everything without scroll animations
  if (/[?&]shot\b/.test(location.search)) { root.classList.add('shot', 'intro-seen'); try { sessionStorage.setItem('agp.consent', '1'); localStorage.setItem('agp.consent', 'essential'); } catch (e) {} }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const page = (window.AG_PAGE || '/home/');

  const BIZ = {
    phone: '+27 (31) 263-0001', phoneIntl: '+27312630001', whatsapp: '27738104496',
    email: 'info@argentumbespoke.co.za',
    address: '83 Intersite Avenue, Unit 11, Flamingo Business Park, Durban',
    maps: 'https://www.google.com/maps/search/?api=1&query=83+Intersite+Avenue+Flamingo+Business+Park+Durban',
    instagram: 'https://www.instagram.com/argentum_za/', tiktok: 'https://www.tiktok.com/@argentum_za',
    // [day index 0=Sun..6=Sat] -> [open, close] or null. Hours still to be confirmed with the workshop.
    hours: { 0: null, 1: ['08:00', '17:00'], 2: ['08:00', '17:00'], 3: ['08:00', '17:00'], 4: ['08:00', '17:00'], 5: ['08:00', '17:00'], 6: ['08:00', '13:00'] },
  };
  // data.js (when loaded first) owns AG.BIZ; core only adds what is missing and exposes the weekly hours map.
  window.AG = window.AG || {};
  if (!window.AG.BIZ) window.AG.BIZ = BIZ;
  window.AG.HOURS = BIZ.hours;

  const I = {
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>',
    moon: '<svg class="i-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/></svg>',
    sun: '<svg class="i-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    garage: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 4l9 6.5V20H3z"/><path d="M7 20v-7h10v7M7 15.5h10M7 18h10"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" aria-hidden="true"><path d="M4 10.5 12 4l8 6.5V20h-5v-5h-6v5H4z"/></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><rect x="4" y="4" width="6.5" height="6.5"/><rect x="13.5" y="4" width="6.5" height="6.5"/><rect x="4" y="13.5" width="6.5" height="6.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5"/></svg>',
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><rect x="4" y="5.5" width="16" height="14.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4M9 14.5l2 2 4-4"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5 13.8 10 20.5 12l-6.7 2L12 20.5 10.2 14 3.5 12l6.7-2z"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg>',
    ig: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r=".8" fill="currentColor"/></svg>',
    tt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M14 4v10.5a3.5 3.5 0 1 1-3.5-3.5M14 4c.6 2.6 2.4 4.2 5 4.5"/></svg>',
    wa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M4.5 19.5 5.6 16A8 8 0 1 1 8.4 18.6z"/><path d="M9.2 8.6c0 3.2 2.6 6 6 6.2l1-1.4-1.8-1-1 .8a4 4 0 0 1-2.3-2.3l.8-1-1-1.8z"/></svg>',
  };

  const NAV = [
    ['/services/', 'Services'], ['/workshop/', 'Workshop'], ['/portfolio/', 'Portfolio'],
    ['/about/', 'About'], ['/pricing/', 'Pricing'], ['/contact/', 'Contact'],
  ];
  const MENU = [
    ['/home/', 'Home', '/wp-content/uploads/argentum/assets/photo/matte-side.jpg'],
    ['/services/', 'Services', '/wp-content/uploads/argentum/assets/photo/ppf-film.jpg'],
    ['/workshop/', 'The Workshop', '/wp-content/uploads/argentum/assets/studio/argentum-orange.jpg'],
    ['/portfolio/', 'Portfolio', '/wp-content/uploads/argentum/assets/img/x5-black.jpg'],
    ['/about/', 'About Argentum', '/wp-content/uploads/argentum/assets/photo/about-hero.jpg'],
    ['/pricing/', 'Pricing', '/wp-content/uploads/argentum/assets/photo/beading-black.jpg'],
    ['/courtesy-cars/', 'Courtesy cars', '/wp-content/uploads/argentum/assets/photo/garage-porsche.jpg'],
    ['/care-maintenance/', 'Care & maintenance', '/wp-content/uploads/argentum/assets/photo/beading-black.jpg'],
    ['/gallery/', 'Gallery', '/wp-content/uploads/argentum/assets/img/x5-black.jpg'],
    ['/faqs/', 'FAQs', '/wp-content/uploads/argentum/assets/photo/ppf-film.jpg'],
    ['/contact/', 'Contact', '/wp-content/uploads/argentum/assets/photo/matte-headlight.jpg'],
  ];
  const cur = (href) => href === page ? ' aria-current="page"' : '';

  /* ---------- theme ---------- */
  const THEME_KEY = 'agp.theme';
  const setTheme = (t) => { root.dataset.theme = t; try { localStorage.setItem(THEME_KEY, t); } catch (e) {} d.dispatchEvent(new CustomEvent('ag:theme', { detail: t })); };

  /* ---------- header + menu ---------- */
  const hdr = d.createElement('header');
  hdr.className = 'hdr'; hdr.id = 'hdr';
  hdr.innerHTML = `
    <button class="burger" type="button" aria-expanded="false" aria-controls="fsm"><i></i><span>Menu</span><span class="sr-only"> open</span></button>
    <a class="hdr__logo" href="/home/" aria-label="Argentum Bespoke Motorworks, home">
      <img class="lg-dark" src="/wp-content/uploads/argentum/assets/brand/logo-on-dark.png" alt="Argentum Bespoke Motorworks" width="680" height="240">
      <img class="lg-light" src="/wp-content/uploads/argentum/assets/brand/logo-on-light.png" alt="" width="680" height="240">
    </a>
    <nav class="hdr__nav" aria-label="Primary">${NAV.map(([h, l]) => `<a href="${h}"${cur(h)}>${l}</a>`).join('')}</nav>
    <div class="hdr__right">
      <button class="icon-btn theme-btn" type="button" aria-label="Switch light or dark theme">${I.moon}${I.sun}</button>
      <a class="icon-btn hide-m" href="/my-garage/" aria-label="My Garage">${I.garage}</a>
      <a class="btn" href="/reserve/"><span>Reserve a slot</span></a>
    </div>`;
  const fsm = d.createElement('div');
  fsm.className = 'fsm'; fsm.id = 'fsm'; fsm.setAttribute('role', 'dialog'); fsm.setAttribute('aria-modal', 'true'); fsm.setAttribute('aria-label', 'Menu');
  fsm.innerHTML = `
    <div class="fsm__list">
      <ol>${MENU.map(([h, l], i) => `<li><a class="fl" href="${h}" data-i="${i}" style="--i:${i}"${cur(h)}>${l}</a></li>`).join('')}</ol>
      <div class="fsm__foot">
        <div><span class="mono">Workshop</span>${BIZ.address.replace(', Durban', '')}<br>Durban</div>
        <div><span class="mono">Call</span><a href="tel:${BIZ.phoneIntl}">${BIZ.phone}</a><br><a href="https://wa.me/${BIZ.whatsapp}" target="_blank" rel="noopener">WhatsApp</a></div>
        <div><span class="mono">Account</span><a href="/my-garage/">My Garage</a><br><a href="/reserve/">Reserve a slot</a></div>
      </div>
    </div>
    <div class="fsm__media" aria-hidden="true">${MENU.map(([, , img], i) => `<img src="${img}" alt="" loading="lazy" data-i="${i}"${i === 0 ? ' class="is-on"' : ''}>`).join('')}</div>`;
  d.body.prepend(fsm);
  d.body.prepend(hdr);
  const skip = d.createElement('a'); skip.className = 'skip'; skip.href = '#main'; skip.textContent = 'Skip to content'; d.body.prepend(skip);

  hdr.querySelector('.theme-btn').addEventListener('click', () => setTheme(root.dataset.theme === 'light' ? 'dark' : 'light'));

  const burger = hdr.querySelector('.burger');
  let lastFocus = null;
  const openMenu = (open) => {
    root.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.querySelector('.sr-only').textContent = open ? ' close' : ' open';
    if (window.__lenis) open ? window.__lenis.stop() : window.__lenis.start();
    d.body.style.overflow = open ? 'hidden' : '';
    if (open) { lastFocus = d.activeElement; setTimeout(() => fsm.querySelector('a.fl').focus({ preventScroll: true }), 350); }
    else if (lastFocus) lastFocus.focus({ preventScroll: true });
  };
  burger.addEventListener('click', () => openMenu(!root.classList.contains('menu-open')));
  d.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && root.classList.contains('menu-open')) openMenu(false);
    if (e.key === 'Tab' && root.classList.contains('menu-open')) {
      const f = [burger, ...fsm.querySelectorAll('a')];
      const i = f.indexOf(d.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  });
  const imgs = fsm.querySelectorAll('.fsm__media img');
  fsm.querySelectorAll('a.fl').forEach((a) => {
    const on = () => imgs.forEach((im) => im.classList.toggle('is-on', im.dataset.i === a.dataset.i));
    a.addEventListener('mouseenter', on); a.addEventListener('focus', on);
  });

  /* header state: solid after scrolling, dark text treatment over dark sections, hide on scroll down */
  let lastY = 0;
  let navH = 0;
  const darkProbe = () => {
    if (!navH) navH = parseInt(getComputedStyle(root).getPropertyValue('--nav-h')) || 80;
    const el = d.elementFromPoint(innerWidth / 2, navH + 4);
    const sec = el && el.closest('[data-tone]');
    return sec ? sec.dataset.tone === 'dark' : false;
  };
  let ticking = false;
  const onScroll = () => { if (ticking) return; ticking = true; requestAnimationFrame(() => { ticking = false; update(); }); };
  const update = () => {
    const y = scrollY;
    hdr.classList.toggle('is-solid', y > 40);
    hdr.classList.toggle('on-dark', darkProbe());
    if (!root.classList.contains('menu-open')) hdr.classList.toggle('is-hidden', y > 700 && y > lastY + 2);
    if (y < lastY - 2) hdr.classList.remove('is-hidden');
    d.body.classList.toggle('at-footer', ftr.getBoundingClientRect().top < innerHeight * .8);
    lastY = y;
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', () => { navH = 0; onScroll(); });

  /* ---------- footer ---------- */
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const dayIdx = [1, 2, 3, 4, 5, 6, 0];
  const today = new Date().getDay();
  const daysHTML = dayIdx.map((di, k) => {
    const h = BIZ.hours[di];
    return `<li class="${h ? '' : 'is-off'}${di === today ? ' is-today' : ''}"><b>${DAYS[k]}${di === today ? ' · Today' : ''}</b><span>${h ? h[0] + ' – ' + h[1] : 'Closed'}</span></li>`;
  }).join('');
  const ftrImg = d.body.dataset.footerImg || '/wp-content/uploads/argentum/assets/photo/garage-porsche.jpg';
  const ftr = d.createElement('footer');
  ftr.className = 'ftr'; ftr.dataset.tone = 'dark';
  ftr.innerHTML = `
    <div class="ftr__cta">
      <img src="${ftrImg}" alt="" loading="lazy">
      <div class="ftr__cta-in">
        <div>
          <p class="eyebrow"><span class="rule"></span>Flamingo Business Park, Durban</p>
          <h2 class="d-l" data-reveal><span class="mask"><span class="ln">Come and see</span></span><span class="mask"><span class="ln" style="--d:90ms"><em>the workshop.</em></span></span></h2>
        </div>
        <div class="btn-row" data-reveal style="--d:150ms">
          <a class="btn btn--light" href="/reserve/"><span>Reserve a slot</span>${I.arrow}</a>
          <a class="btn btn--ghost-light" href="${BIZ.maps}" target="_blank" rel="noopener"><span>Directions</span></a>
        </div>
      </div>
    </div>
    <div class="ftr__grid">
      <div class="ftr__brand">
        <img src="/wp-content/uploads/argentum/assets/brand/logo-on-dark.png" alt="Argentum Bespoke Motorworks" width="680" height="240" loading="lazy">
        <p>Paint protection film, ceramic coatings and colour-change wraps, fitted by hand in Durban.</p>
        <a class="ftr__cert" href="/about/#certified" aria-label="CARPRO Certified Detailing Center"><img src="/wp-content/uploads/argentum/assets/brand/carpro-certified.png" alt="CARPRO Certified Detailing Center" width="847" height="362" loading="lazy" onerror="this.parentNode.remove()"></a>
        <div class="ftr__social">
          <a href="${BIZ.instagram}" target="_blank" rel="noopener" aria-label="Instagram">${I.ig}</a>
          <a href="${BIZ.tiktok}" target="_blank" rel="noopener" aria-label="TikTok">${I.tt}</a>
          <a href="https://wa.me/${BIZ.whatsapp}" target="_blank" rel="noopener" aria-label="WhatsApp">${I.wa}</a>
        </div>
      </div>
      <div><h4>Services</h4><ul>
        <li><a href="/paint-protection-film/">Paint protection film</a></li>
        <li><a href="/ceramic-coatings/">Ceramic coatings</a></li>
        <li><a href="/vinyl-wraps/">Vinyl wraps</a></li>
        <li><a href="/detailing-paint-correction/">Detailing &amp; correction</a></li>
        <li><a href="/glass-interior/">Glass &amp; interior</a></li>
      </ul></div>
      <div><h4>Argentum</h4><ul>
        <li><a href="/workshop/">The Workshop</a></li>
        <li><a href="/portfolio/">Portfolio</a></li>
        <li><a href="/about/">About Argentum</a></li>
        <li><a href="/pricing/">Pricing</a></li>
        <li><a href="/gallery/">Gallery</a></li>
        <li><a href="/reviews/">Reviews</a></li>
        <li><a href="/faqs/">FAQs</a></li>
        <li><a href="/care-maintenance/">Care &amp; maintenance</a></li>
        <li><a href="/my-garage/">My Garage</a></li>
      </ul></div>
      <div><h4>Talk to us</h4>
        <a class="ftr__phone" href="tel:${BIZ.phoneIntl}">${BIZ.phone}</a>
        <ul><li><a href="mailto:${BIZ.email}">${BIZ.email}</a></li><li><a href="${BIZ.maps}" target="_blank" rel="noopener">${BIZ.address}</a></li></ul>
      </div>
    </div>
    <div class="ftr__hours">
      <div class="ftr__hours-head"><h4>Workshop hours</h4><span class="status" id="ftrStatus"><i></i><span></span></span></div>
      <ul class="days">${daysHTML}</ul>
    </div>
    <div class="ftr__mq" aria-hidden="true"><div class="ftr__mq-track">${('<span>Argentum <i></i> <em>Bespoke Motorworks</em> <i></i></span>').repeat(4)}</div></div>
    <div class="ftr__bottom">
      <span>© ${new Date().getFullYear()} Argentum Bespoke Motorworks</span>
      <a class="ftr__made-in" href="https://pixelcode.co.za/" target="_blank" rel="noopener" aria-label="Made with love by Pixel Code (opens in a new tab)"><span>Made with</span><svg class="ftr__heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3.1 4.5 6.7 4.5c2.1 0 3.6 1.2 5.3 3.1 1.7-1.9 3.2-3.1 5.3-3.1 3.6 0 5.8 3.7 4.3 7.2C19.5 16.4 12 21 12 21z"/></svg><span>by</span><b class="ftr__px"><span>Pixel</span> Code</b><svg class="ftr__arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg></a>
      <nav aria-label="Legal"><a href="/privacy-policy/">Privacy</a><a href="/terms/">Terms</a></nav>
    </div>`;
  d.body.appendChild(ftr);

  const status = () => {
    const now = new Date(), h = BIZ.hours[now.getDay()];
    const mins = now.getHours() * 60 + now.getMinutes();
    const toM = (s) => +s.slice(0, 2) * 60 + +s.slice(3);
    const el = d.getElementById('ftrStatus');
    if (!el) return;
    const open = h && mins >= toM(h[0]) && mins < toM(h[1]);
    el.classList.toggle('is-closed', !open);
    el.querySelector('span').textContent = open ? `Open now · closes ${h[1]}` : 'Closed now · see hours below';
  };
  status();

  /* ---------- mobile bottom bar ---------- */
  const bnav = d.createElement('nav');
  bnav.className = 'bnav'; bnav.setAttribute('aria-label', 'Quick');
  bnav.innerHTML = `
    <a href="/home/"${cur('/home/')}>${I.home}Home</a>
    <a href="/services/"${cur('/services/')}>${I.grid}Services</a>
    <button class="bnav__ai" type="button" data-chat><span class="bnav__orb"><img src="/wp-content/uploads/argentum/assets/brand/mark.png" alt="" width="26" height="26"></span>Ask Argentum</button>
    <a href="/reserve/"${cur('/reserve/')}>${I.cal}Reserve</a>
    <a href="/my-garage/"${cur('/my-garage/')}>${I.garage}My Garage</a>`;
  d.body.appendChild(bnav);

  /* ---------- concierge ---------- */
  const fab = d.createElement('button');
  fab.className = 'chat-fab'; fab.type = 'button'; fab.dataset.chat = '';
  fab.setAttribute('aria-label', 'Ask Argentum');
  fab.innerHTML = '<span class="chat-fab__icon"><img src="/wp-content/uploads/argentum/assets/brand/mark.png" alt="" width="30" height="30"></span><span class="chat-fab__tip" aria-hidden="true">Ask Argentum</span>';
  d.body.appendChild(fab);
  const chat = d.createElement('div');
  chat.className = 'chat chat--simple'; chat.id = 'chatSimple'; chat.setAttribute('role', 'dialog'); chat.setAttribute('aria-label', 'Ask Argentum');
  const SUGG = [
    ['What does PPF cost for my car?', 'Paint protection film starts at R10,695 for a quarter front and R21,160 for a full front. A full body starts at R48,875. <a href="/pricing/">See every package</a>.'],
    ['PPF or ceramic coating?', 'PPF is a physical film that stops stone chips and scratches. Ceramic is a hard glass layer that adds gloss and makes washing easier. Many clients pair film on the front with ceramic everywhere else.'],
    ['How long will my car be with you?', 'A ceramic coating takes one to three days. A full front of PPF takes about two days, and a full body or wrap about five. We offer courtesy cars with no deposit.'],
    ['Talk to the workshop', `Call <a href="tel:${BIZ.phoneIntl}">${BIZ.phone}</a> or <a href="https://wa.me/${BIZ.whatsapp}" target="_blank" rel="noopener">WhatsApp us</a>. You can also <a href="/reserve/">reserve a slot online</a>.`],
  ];
  chat.innerHTML = `
    <div class="chat__head"><div><b>Ask Argentum</b><small>Replies instantly · the team follows up</small></div><button class="chat__close" type="button" aria-label="Close Ask Argentum">${I.close}</button></div>
    <div class="chat__body" id="chatBodyS" aria-live="polite">
      <p class="chat__hello">Good day.<br><em>How can we help?</em></p>
      ${SUGG.map(([q], i) => `<button class="chat__sugg" type="button" data-q="${i}">${q}${I.arrow}</button>`).join('')}
    </div>
    <form class="chat__form" autocomplete="off"><label class="sr-only" for="chatInS">Ask a question</label><input id="chatInS" placeholder="Ask about your car…"><button type="submit" aria-label="Send">${I.send}</button></form>`;
  d.body.appendChild(chat);
  const body = chat.querySelector('#chatBodyS');
  const say = (txt, who) => { const m = d.createElement('div'); m.className = 'chat__msg chat__msg--' + who; m.innerHTML = txt; body.appendChild(m); body.scrollTop = body.scrollHeight; };
  const answer = (q) => {
    const s = q.toLowerCase();
    const pick = /price|cost|how much|r\d/.test(s) ? 0 : /ceramic|coat|ppf|film|differ/.test(s) ? 1 : /long|days|time|courtesy/.test(s) ? 2 : 3;
    setTimeout(() => say(SUGG[pick][1], 'bot'), 420);
  };
  const openChat = (o) => { chat.classList.toggle('is-open', o); if (o) setTimeout(() => chat.querySelector('input').focus(), 300); };
  // The full Concierge (books, quotes and tracks against the booking data) loads on first open, with its
  // dependencies if this page didn't include them. If anything fails, the simple panel above is used.
  const loadScript = (src) => new Promise((res, rej) => { const s = d.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; d.head.appendChild(s); });
  let full = null;
  const ensureConcierge = () => full || (full = (async () => {
    if (window.AGConcierge) return true;
    try {
      if (!window.AG || !window.AG.SERVICES) { await loadScript('/wp-content/uploads/argentum/assets/js/data.js'); }
      Object.assign(window.AG, { HOURS: BIZ.hours, scanReveals: scan });   // data.js replaces window.AG
      if (!window.AGStore) await loadScript('/wp-content/uploads/argentum/assets/js/store.js');
      if (!window.AGUI) await loadScript('/wp-content/uploads/argentum/assets/js/compat.js');
      await loadScript('/wp-content/uploads/argentum/assets/js/concierge.js');
      return !!window.AGConcierge;
    } catch (e) { return false; }
  })());
  d.addEventListener('click', (e) => {
    const t = e.target.closest('[data-chat], [data-open-concierge]');
    if (!t) return;
    e.preventDefault();
    const intent = t.dataset.chat || t.dataset.openConcierge || '';
    ensureConcierge().then((ok) => { if (ok) window.AGConcierge.open(intent || undefined); else openChat(true); });
  });
  chat.querySelector('.chat__close').addEventListener('click', () => openChat(false));
  d.addEventListener('keydown', (e) => { if (e.key === 'Escape' && chat.classList.contains('is-open')) openChat(false); });
  chat.querySelectorAll('.chat__sugg').forEach((b) => b.addEventListener('click', () => { say(b.textContent, 'me'); setTimeout(() => say(SUGG[+b.dataset.q][1], 'bot'), 420); }));
  chat.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); const v = e.target.querySelector('input'); if (!v.value.trim()) return; say(v.value.replace(/</g, '&lt;'), 'me'); answer(v.value); v.value = ''; });

  /* ---------- cookie notice ---------- */
  const CK = 'agp.consent';
  let consent = null; try { consent = localStorage.getItem(CK); } catch (e) {}
  if (!consent) {
    const ck = d.createElement('div');
    ck.className = 'cookie'; ck.setAttribute('role', 'region'); ck.setAttribute('aria-label', 'Cookie notice');
    ck.innerHTML = `<h5>Your privacy, respected.</h5><p>We use essential cookies to run this site and, only with your consent, analytics to improve it. Read our <a href="/privacy-policy/">privacy policy</a> (POPIA).</p>
      <div class="btn-row"><button class="btn" type="button" data-ck="essential">Essential only</button><button class="btn btn--solid" type="button" data-ck="all">Accept all</button></div>`;
    d.body.appendChild(ck);
    const show = () => ck.classList.add('is-on');
    setTimeout(show, 6000);
    addEventListener('scroll', function f() { if (scrollY > innerHeight * .8) { show(); removeEventListener('scroll', f); } }, { passive: true });
    ck.addEventListener('click', (e) => { const b = e.target.closest('[data-ck]'); if (!b) return; try { localStorage.setItem(CK, b.dataset.ck); } catch (er) {} ck.classList.remove('is-on'); setTimeout(() => ck.remove(), 900); });
  }

  /* ---------- reveals ---------- */
  const io = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } }), { rootMargin: '0px 0px -7% 0px', threshold: 0.01 });
  const scan = () => d.querySelectorAll('[data-reveal]:not(.is-in), [data-wipe]:not(.is-in)').forEach((el) => io.observe(el));
  window.AG.scanReveals = scan;

  /* ---------- smooth scroll ---------- */
  const startLenis = () => {
    return;   // native scrolling everywhere: smoothed wheel input made trackpads feel slow and laggy
    if (reduce || !window.Lenis || matchMedia('(hover: none)').matches || root.classList.contains('shot')) return;
    const lenis = new window.Lenis({ duration: 1.15, easing: (t) => 1 - Math.pow(1 - t, 4), smoothWheel: true, wheelMultiplier: .95 });
    window.__lenis = lenis;
    const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
    d.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
      const id = a.getAttribute('href'); const t = id === '#main' && a.hasAttribute('data-top') ? 0 : d.querySelector(id);
      if (t === null) return; e.preventDefault(); lenis.scrollTo(t, { offset: 0 });
    }));
  };

  /* ---------- intro (first visit per session) ---------- */
  const runIntro = (done) => {
    const intro = d.querySelector('.intro');
    if (!intro || root.classList.contains('intro-seen') || reduce) { if (intro) intro.remove(); return done(); }
    try { sessionStorage.setItem('agp.intro', '1'); } catch (e) {}
    const bar = intro.querySelector('.intro__line i'), pct = intro.querySelector('.intro__pct');
    const t0 = performance.now(), min = 1300, max = 2600;
    let loaded = d.readyState === 'complete';
    addEventListener('load', () => { loaded = true; }, { once: true });
    const tick = (t) => {
      const e = t - t0;
      const p = Math.min(1, loaded ? Math.max(e / min, 0) : Math.min(e / max, .92));
      bar.style.width = (p * 100).toFixed(1) + '%';
      pct.textContent = String(Math.round(p * 100)).padStart(3, '0');
      if ((p >= 1 && e >= min) || e >= max) { intro.classList.add('is-out'); setTimeout(() => intro.remove(), 1150); done(); }
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  /* keeps --ag-hdr-h equal to the menu bar's height (used to start some header photos below it) */
  const hdrH = () => { const h = d.querySelector('.hdr'); if (h) root.style.setProperty('--ag-hdr-h', Math.round(h.getBoundingClientRect().height) + 'px'); };
  hdrH(); addEventListener('resize', hdrH, { passive: true });
  /* 2026-12-29: the AI assistant is called "Ask Argentum" (page text in Elementor still says Concierge, renamed here) */
  const renameAI = () => {
    if (/\/command-centre\//.test(location.pathname)) return;
    const w = d.createTreeWalker(d.body, NodeFilter.SHOW_TEXT); const hits = [];
    while (w.nextNode()) if (/Concierge/.test(w.currentNode.nodeValue) && !w.currentNode.parentElement.closest('script,style,textarea,input')) hits.push(w.currentNode);
    hits.forEach(t => { t.nodeValue = t.nodeValue.replace(/Tell the Concierge and/g, 'Ask Argentum, and').replace(/Ask the Concierge/g, 'Ask Argentum').replace(/[Tt]he Concierge/g, 'Ask Argentum').replace(/Concierge/g, 'Ask Argentum'); });
  };
  renameAI();
  const boot = () => { update(); scan(); startLenis(); d.dispatchEvent(new CustomEvent('ag:ready')); };
  runIntro(() => { root.classList.add('is-loaded'); boot(); });
})();
