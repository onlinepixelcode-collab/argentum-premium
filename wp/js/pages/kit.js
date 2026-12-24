/* ==========================================================================
   ARGENTUM PREMIUM: shared helpers for the content pages
   (About, Portfolio, Collection, Gallery, Reviews, Knowledge base,
   Warranty). Ported from the first site's kit.js. Loaded after core.js.
   Exposes window.AGP.
   ========================================================================== */
(function () {
  'use strict';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SVC = { ppf: 'PPF', ceramic: 'Ceramic', detailing: 'Detailing', wrap: 'Wraps', aesthetics: 'Glass & interior' };
  const ORDER = ['ppf', 'ceramic', 'detailing', 'wrap', 'aesthetics'];
  const svcName = (id) => SVC[id] || id;
  const svcFull = (id) => (window.AG && AG.service && AG.service(id) ? AG.service(id).name : svcName(id));
  const pad = (n) => String(n).padStart(2, '0');
  const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;

  const ICON = {
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>',
    arrowUR: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M20 12H5M11 6l-6 6 6 6"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  };

  /* core.js fires ag:ready once; compat.js records it in window.__agReady.
     Page scripts load after core.js, so the event has usually fired already. */
  function boot(fn) {
    const go = () => { try { fn(); } catch (e) { console.error(e); } };
    if (window.__agReady) go();
    else document.addEventListener('ag:ready', go, { once: true });
  }
  /* markup rendered by a page script: hand new [data-reveal]/[data-wipe] to core's observer */
  const reveal = () => { if (window.AG && AG.scanReveals) AG.scanReveals(); if (window.__lenis) window.__lenis.resize(); };
  const resize = () => { if (window.__lenis) window.__lenis.resize(); };
  const scrollToEl = (el, offset = -100) => {
    if (!el) return;
    if (window.__lenis) window.__lenis.scrollTo(el, { offset });
    else window.scrollTo({ top: el.getBoundingClientRect().top + scrollY + offset, behavior: RM ? 'auto' : 'smooth' });
  };

  function jsonld(obj) { const s = document.createElement('script'); s.type = 'application/ld+json'; s.textContent = JSON.stringify(obj); document.head.appendChild(s); }
  const business = () => {
    const B = AG.BIZ;
    return { '@type': 'AutoRepair', name: B.name, telephone: B.phoneIntl, email: B.email,
      address: { '@type': 'PostalAddress', streetAddress: '83 Intersite Avenue, Unit 11, Flamingo Business Park', addressLocality: 'Durban', postalCode: '4001', addressRegion: 'KwaZulu-Natal', addressCountry: 'ZA' },
      sameAs: [B.instagram, B.tiktok] };
  };

  /* ---------- real Argentum workshop photographs, per project (/wp-content/uploads/argentum/assets/img) ---------- */
  const R = (n) => `/wp-content/uploads/argentum/assets/img/${n}.jpg`;
  const REAL = {
    'x5-ppf': [['x5-black', 'Black BMW X5 M Sport in the Argentum workshop after full-body PPF', 1], ['x5-exterior', 'The BMW X5 outside the workshop'], ['x5-rear-ppf', 'Film being fitted to the rear of the BMW X5'], ['x5-bumper-off', 'The BMW X5 with its bumper removed so the film can wrap the edges']],
    'x4-ppf': [['x4-rear-1', 'BMW X4 with the rear bumper removed for full-body PPF', 1], ['x4-rear-2', 'Rear of the BMW X4 during the film install'], ['x4-rear-3', 'The BMW X4 rear with film fitted']],
    m3: [['m3-front', 'Grey BMW M3 Competition after its ceramic coating'], ['m3-exterior', 'The BMW M3 Competition outside the workshop'], ['m3-outside', 'Side view of the coated BMW M3 Competition', 1], ['m3-wheel', 'Coated forged wheel on the BMW M3']],
    golf8r: [['golf-r', 'White Volkswagen Golf 8 R with front PPF'], ['golf-r-2', 'The Golf 8 R in the workshop'], ['golf-front-ppf', 'Front-end PPF on the Golf 8 R'], ['golf8-ppf', 'Film being fitted to the Golf 8 R'], ['golf-white', 'The finished Golf 8 R']],
    rangerover: [['range-rover', 'Black Range Rover Vogue after paint correction and ceramic coating']],
    x7: [['x7-stripped', 'BMW X7 with its front end stripped for PPF']],
    x3: [['x3-bonnet', 'BMW in the workshop with the bonnet open during preparation']],
    golf6: [['golf6-studio', 'Silver Volkswagen Golf 6 in the workshop after correction and ceramic'], ['golf6-rear', 'Rear of the corrected Golf 6']],
    cruiser: [['urban-cruiser', 'Toyota Urban Cruiser after its ceramic coating']],
    'night-motion': [['hilux', 'Blue Toyota Hilux outside the Argentum workshop after its ceramic coating']],
    gwm: [['bakkie-studio', 'Grey GWM P-Series outside the Argentum workshop'], ['bakkie-exterior', 'The GWM P-Series after ceramic and smoked lights']],
  };
  /* photos for a project: [{src, alt, land}] (empty for reel-only projects) */
  const photos = (p) => (REAL[p.id] || []).map(([n, alt, land]) => ({ src: R(n), alt, land: !!land }));
  const cover = (p) => photos(p)[0] || null;

  /* ---------- licensed mood photography (/wp-content/uploads/argentum/assets/photo), tagged by finish ----------
     Not photographs of Argentum jobs: alt text describes what each photo shows. */
  const P = (n, alt, tags, land) => ({ n, src: `/wp-content/uploads/argentum/assets/photo/${n}.jpg`, alt, tags, land: !!land });
  const PHOTOS = [
    P('ppf-film', 'Gloved hands smoothing protective film across a blue painted panel', ['PPF'], true),
    P('matte-headlight', 'Thin lines of light tracing the bonnet and headlight of a dark sports car', ['PPF'], true),
    P('beading-black', 'Water beading on dark grey paint beside a door handle', ['Ceramic'], true),
    P('matte-led', 'Close-up of a matte grey bonnet and LED headlight', ['Wraps']),
    P('foam-x6', 'A grey SUV covered in thick snow foam during a pre-wash', ['Detailing']),
    P('interior-tan', 'Tan leather sports seats and dashboard of a performance car', ['Interior'], true),
    P('headlight-black', 'Projector headlight on a glossy black car', ['PPF'], true),
    P('porsche-rain', 'Rain beading across the grey paintwork of a sports coupé', ['Ceramic'], true),
    P('m4-matte', 'Matte black performance coupé parked in front of a workshop', ['Wraps'], true),
    P('wash-gtr', 'A black sports car being pressure-washed', ['Detailing'], true),
    P('interior-s63', 'Quilted black leather seats and centre console', ['Interior']),
    P('tunnel', 'Headlights glowing at the end of a dark, strip-lit underground tunnel', ['Studio'], true),
    P('headlight-close', 'Projector headlight on dark grey paint under hard light', ['PPF'], true),
    P('beading-red', 'Water droplets beaded across glossy red bodywork', ['Ceramic'], true),
    P('matte-mirror', 'Wing mirror and door of a matte grey car in a workshop', ['Wraps'], true),
    P('wash-red', 'A red sports car being rinsed with a pressure washer', ['Detailing'], true),
    P('leather', 'Close-up of black leather seat bolsters and stitching', ['Interior'], true),
    P('garage-porsche', 'A sports car parked alone in a dim underground garage', ['Studio'], true),
    P('headlight-halo', 'Halo daytime running lights glowing on a dark car', ['PPF']),
    P('supercar-white', 'A white supercar photographed against a black background', ['Ceramic'], true),
    P('matte-side', 'A low supercar in near darkness, picked out by a strip of LED light', ['Wraps'], true),
    P('brake-rs6', 'Carbon-ceramic brake disc and calliper with the wheel removed', ['Detailing'], true),
    P('door-handle', 'Black quilted leather sports seats in a dark cabin', ['Interior'], true),
    P('hero-1', 'A dark supercar with orange brake callipers in drifting smoke', ['Studio'], true),
    P('drl-yellow', 'Yellow daytime running lights on a dark car at night', ['PPF']),
    P('porsche-tail', 'Full-width tail-light bar on a grey sports car', ['Ceramic'], true),
    P('coupe-street', 'Matte grey performance coupé parked on a city street', ['Wraps'], true),
    P('brake-system', 'Drilled brake disc and calliper on a car with its wheel off', ['Detailing'], true),
    P('hero-2', 'A red sports car lit by a single red light panel in a black workshop', ['Studio'], true),
    P('hero-3', 'The outline of a sports car emerging from deep blue darkness', ['Studio'], true),
    P('silhouette', 'A low sports car in silhouette against a black backdrop', ['Studio'], true),
    P('night-motion', 'A sports car in motion at night against blurred city lights', ['Studio'], true),
  ];

  /* ---------- lightbox: arrows, swipe, Esc, counter, focus trap (styles in content.css) ---------- */
  let lb, items = [], idx = 0, back = null;
  function build() {
    if (lb) return lb;
    lb = document.createElement('div');
    lb.className = 'lbx'; lb.hidden = true;
    lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Image viewer');
    lb.innerHTML = `<div class="lbx__top"><span class="lbx__count mono" aria-live="polite"></span><button class="lbx__btn lbx__x" type="button" aria-label="Close viewer">${ICON.close}</button></div>
      <div class="lbx__stage"><button class="lbx__btn lbx__nav lbx__prev" type="button" aria-label="Previous image">${ICON.prev}</button><img alt=""><video playsinline muted loop controls hidden></video><button class="lbx__btn lbx__nav lbx__next" type="button" aria-label="Next image">${ICON.arrow}</button></div>
      <p class="lbx__cap"></p>`;
    document.body.appendChild(lb);
    lb.querySelector('.lbx__x').addEventListener('click', close);
    lb.querySelector('.lbx__prev').addEventListener('click', () => go(-1));
    lb.querySelector('.lbx__next').addEventListener('click', () => go(1));
    lb.querySelector('.lbx__stage').addEventListener('click', (e) => { if (e.target.classList.contains('lbx__stage')) close(); });
    document.addEventListener('keydown', (e) => {
      if (!lb.classList.contains('is-open')) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'Tab') {
        const f = Array.from(lb.querySelectorAll('button')).filter((b) => b.offsetParent);
        const i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    });
    let sx = null, sy = 0;
    const st = lb.querySelector('.lbx__stage');
    st.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    st.addEventListener('touchend', (e) => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1); sx = null; });
    return lb;
  }
  function show() {
    const it = items[idx], img = lb.querySelector('img'), vid = lb.querySelector('.lbx__stage video');
    if (it.video) { img.hidden = true; vid.hidden = false; vid.poster = it.src; vid.src = it.video; const pr = vid.play(); if (pr) pr.catch(() => {}); }
    else { vid.pause(); vid.removeAttribute('src'); vid.hidden = true; img.hidden = false; }
    img.classList.add('is-out');
    setTimeout(() => { img.onload = () => img.classList.remove('is-out'); img.src = it.src; img.alt = it.alt || ''; if (img.complete) img.classList.remove('is-out'); }, RM ? 0 : 160);
    lb.querySelector('.lbx__count').textContent = `${pad(idx + 1)} / ${pad(items.length)}`;
    lb.querySelector('.lbx__cap').innerHTML = it.cap || esc(it.alt || '');
    lb.querySelectorAll('.lbx__nav').forEach((b) => { b.hidden = items.length < 2; });
    [1, -1].forEach((d) => { const n = items[(idx + d + items.length) % items.length]; if (n) { const p = new Image(); p.src = n.src; } });
  }
  function go(d) { idx = (idx + d + items.length) % items.length; show(); }
  function lightbox(list, i = 0) {
    build(); items = list; idx = i; back = document.activeElement;
    lb.hidden = false; requestAnimationFrame(() => lb.classList.add('is-open'));
    if (window.__lenis) window.__lenis.stop();
    document.documentElement.style.overflow = 'hidden';
    show(); setTimeout(() => lb.querySelector('.lbx__x').focus(), 60);
  }
  function close() {
    const v = lb.querySelector('.lbx__stage video'); if (v) v.pause();
    lb.classList.remove('is-open'); setTimeout(() => { lb.hidden = true; }, 400);
    if (window.__lenis) window.__lenis.start();
    document.documentElement.style.overflow = '';
    if (back && back.focus) back.focus({ preventScroll: true });
  }

  /* ---------- horizontal rail: prev/next buttons, mouse drag, progress ---------- */
  function rail(track, { prev, next, bar, onMove } = {}) {
    if (!track) return;
    const step = () => { const c = track.firstElementChild; return c ? c.getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap || 0) : 300; };
    const upd = () => {
      const max = track.scrollWidth - track.clientWidth, p = max > 0 ? track.scrollLeft / max : 1;
      if (bar) bar.style.transform = `scaleX(${Math.max(.04, p)})`;
      if (prev) prev.disabled = track.scrollLeft < 4;
      if (next) next.disabled = track.scrollLeft > max - 4;
      if (onMove) onMove(p);
    };
    if (prev) prev.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: RM ? 'auto' : 'smooth' }));
    if (next) next.addEventListener('click', () => track.scrollBy({ left: step(), behavior: RM ? 'auto' : 'smooth' }));
    let down = false, x0 = 0, sl = 0, moved = false;
    track.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.button) return; down = true; moved = false; x0 = e.clientX; sl = track.scrollLeft; });
    addEventListener('pointermove', (e) => { if (!down) return; const dx = e.clientX - x0; if (Math.abs(dx) > 5) { moved = true; track.classList.add('is-drag'); } track.scrollLeft = sl - dx; });
    addEventListener('pointerup', () => { if (!down) return; down = false; track.classList.remove('is-drag'); });
    track.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    track.addEventListener('dragstart', (e) => e.preventDefault());
    track.addEventListener('scroll', upd, { passive: true });
    addEventListener('resize', upd);
    upd();
    return upd;
  }

  window.AGP = { RM, esc, pad, days, ORDER, svcName, svcFull, ICON, boot, reveal, resize, scrollToEl, jsonld, business, photos, cover, PHOTOS, lightbox, rail };
})();
