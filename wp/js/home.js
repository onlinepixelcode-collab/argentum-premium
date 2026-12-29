/* ARGENTUM PREMIUM: home page interactions */
(function () {
  'use strict';
  const d = document;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };

  /* ---------- hero: frames push in and cross-fade with scroll (timer on phones) ---------- */
  const hero = d.getElementById('hero');
  /* Hero video (live 2026-12-29): the Mustang video replaces the photo slideshow. ?video=0 shows the old slideshow for this visit, ?video=1 brings the video back. To undo for everyone set HERO_VIDEO to false. */
    const HERO_VIDEO = false;
  (() => {
    if (!hero) return;
    let on = HERO_VIDEO;
    try {
      const q = new URLSearchParams(location.search).get('video');
      if (q === '1' || q === '0') sessionStorage.setItem('agp.heroVideo', q);
      const k = sessionStorage.getItem('agp.heroVideo'); if (k === '1') on = true; if (k === '0') on = false;
    } catch (e) {}
    if (!on) return;
    const stage = hero.querySelector('.hero__stage'); const old = [...hero.querySelectorAll('.hero__frame')];
    if (!stage || !old.length) return;
    const base = '/wp-content/uploads/argentum/wp/video/hero-mustang', v = window.AG_V ? '?v=' + window.AG_V : '';
    const fig = d.createElement('figure');
    fig.className = 'hero__frame hero__frame--solo hero__frame--video';
    fig.innerHTML = `<video muted autoplay loop playsinline preload="auto" poster="${base}.jpg${v}" aria-label="Yellow Ford Mustang GT in the Argentum workshop"><source src="${base}.mp4${v}" type="video/mp4"></video>`;
    old[0].before(fig); old.forEach(o => o.remove());
    const vid = fig.querySelector('video'); vid.muted = true; vid.defaultMuted = true;
    const go = () => { const p = vid.play(); if (p && p.catch) p.catch(() => {}); };
    go(); vid.addEventListener('canplay', go, { once: true });
    ['touchstart', 'pointerdown', 'scroll'].forEach(ev => addEventListener(ev, () => { if (vid.paused) go(); }, { once: true, passive: true }));
    d.addEventListener('visibilitychange', () => { if (!d.hidden && vid.paused) go(); });
  })();
  /* Home banner shows only the first photo (the Lamborghini), 2026-12-29. Delete this block to bring the slideshow back. */
  if (hero && !hero.querySelector('.hero__frame--video')) {
    [...hero.querySelectorAll('.hero__frame')].slice(1).forEach(f => f.remove());
    /* 2026-12-29 trial: orange Lamborghini Revuelto instead of the Huracán close-up. Set HERO_PHOTO to '' to go back. */
    const HERO_PHOTO = 'revuelto';
    const f0 = hero.querySelector('.hero__frame'), im = f0 && f0.querySelector('img');
    if (HERO_PHOTO && im) {
      im.src = '/wp-content/uploads/argentum/assets/photo/hero-' + HERO_PHOTO + '.jpg' + (window.AG_V ? '?v=' + window.AG_V : '');
      im.removeAttribute('srcset'); im.width = 2396; im.height = 1348;
      im.alt = 'Orange Lamborghini Revuelto under studio lights';
      f0.style.setProperty('--pos', '50% 62%'); f0.style.setProperty('--mpos', '30% 62%'); f0.classList.add('hero__frame--still');
    }
    const dash = hero.querySelector('.hero__dash'); if (dash) dash.style.display = 'none';
  }
  const frames = hero ? [...hero.querySelectorAll('.hero__frame')] : [];
  const dashes = hero ? [...hero.querySelectorAll('.hero__dash i')] : [];
  const scrubbed = () => !reduce;
  let heroP = 0;
  const sheen = hero ? hero.querySelector('.hero__sheen') : null;
  const solo = frames.length === 1;
  const paintSolo = (p) => {
    const f = frames[0]; const e = 1 - Math.pow(1 - p, 2);
    if (f.classList.contains('hero__frame--video') || f.classList.contains('hero__frame--still')) { f.style.transform = 'none'; dashes.forEach((x, i) => x.classList.toggle('is-on', i <= Math.min(dashes.length - 1, Math.floor(p * dashes.length)))); return; }
    f.style.transform = `scale(${(1.32 - .32 * e).toFixed(4)}) translate3d(${(-2 * e).toFixed(2)}%, ${(1.5 * e).toFixed(2)}%, 0)`;
    if (sheen) { sheen.style.setProperty('--sx', (-60 + p * 120).toFixed(1) + '%'); sheen.style.setProperty('--so', Math.min(1, p * 4, (1 - p) * 3).toFixed(2)); }
    const idx = Math.min(dashes.length - 1, Math.floor(p * dashes.length));
    dashes.forEach((x, i) => x.classList.toggle('is-on', i <= idx));
  };
  /* scroll film: each frame pushes in like a slow camera move, the next one dissolves over it */
  const DRIFT = [[-2, 1.5], [2, -1], [-1.5, -1.2], [1.5, 1], [0, -1.5]];
  const paintHero = (p) => {
    if (solo) return paintSolo(p);
    const n = frames.length, t = p * (n - 1) * 1.08;          // a little hold on the last frame
    frames.forEach((f, i) => {
      const a = t - i;                                        // <0 not yet, 0 = centre of its shot
      const op = i === 0 ? 1 : smooth(-0.62, -0.18, a);
      const k = clamp((a + 0.7) / 1.9);                       // progress through its whole time on screen
      const e = 1 - Math.pow(1 - k, 2);
      const [dx, dy] = DRIFT[i % DRIFT.length];
      f.style.opacity = op.toFixed(3);
      f.style.transform = `scale(${(1.24 - .24 * e).toFixed(4)}) translate3d(${(dx * e).toFixed(2)}%, ${(dy * e).toFixed(2)}%, 0)`;
    });
    if (sheen) { const lp = (t % 1); sheen.style.setProperty('--sx', (-60 + lp * 120).toFixed(1) + '%'); sheen.style.setProperty('--so', Math.min(1, lp * 4, (1 - lp) * 3).toFixed(2)); }
    const idx = clamp(Math.round(t), 0, n - 1);
    dashes.forEach((x, i) => x.classList.toggle('is-on', i <= idx));
  };
  const heroLoop = () => {
    if (!hero) return;
    if (scrubbed()) {
      const r = hero.getBoundingClientRect();
      const target = clamp(-r.top / (r.height - innerHeight));
      heroP += (target - heroP) * .12;
      if (Math.abs(target - heroP) < .0005) heroP = target;
      if (r.bottom > 0) paintHero(heroP);
      hero.classList.toggle('is-scrolled', target > .02);
    }
    requestAnimationFrame(heroLoop);
  };
  if (hero) {
    d.body.classList.add('has-hero');
    const pastHero = () => d.body.classList.toggle('past-hero', hero.getBoundingClientRect().bottom < innerHeight * .9);
    addEventListener('scroll', pastHero, { passive: true }); pastHero();
    requestAnimationFrame(heroLoop);
    if (!scrubbed() && !reduce && solo && !frames[0].classList.contains('hero__frame--video') && !frames[0].classList.contains('hero__frame--still')) {
      frames[0].style.transition = 'transform 12s cubic-bezier(.22,1,.36,1)'; frames[0].style.transform = 'scale(1.22)';
      requestAnimationFrame(() => requestAnimationFrame(() => { frames[0].style.transform = 'scale(1)'; }));
    }
    if (!scrubbed() && !reduce && !solo) {
      let k = 0;
      setInterval(() => { if (scrubbed()) return; k = (k + 1) % frames.length; frames.forEach((f, i) => { f.style.transition = 'opacity 1.6s cubic-bezier(.22,1,.36,1), transform 8s linear'; f.style.opacity = i === k ? 1 : 0; f.style.transform = i === k ? 'scale(1.08)' : 'scale(1)'; }); dashes.forEach((x, i) => x.classList.toggle('is-on', i <= k)); }, 6000);
    }
  }

  /* "We\u2019ve got you covered" ticker: retypes each service */
  const NOW = [
    ['Paint protection film', 'Self-healing'], ['Ceramic coatings', 'Deep gloss'], ['Vinyl wraps', 'Colour change'],
    ['Paint correction', 'Swirl-free'], ['Glass & interior', 'Tint + leather'],
  ];
  const carEl = d.getElementById('nowCar'), jobEl = d.getElementById('nowJob');
  if (carEl && !reduce) {
    let n = 0;
    const type = (el, txt, done) => { let i = 0; el.textContent = ''; const t = setInterval(() => { el.textContent = txt.slice(0, ++i); if (i >= txt.length) { clearInterval(t); done && done(); } }, 34); };
    setInterval(() => { n = (n + 1) % NOW.length; carEl.classList.add('cur'); type(carEl, NOW[n][0], () => { jobEl.textContent = NOW[n][1]; }); }, 4200);
  }

  /* ---------- services: sticky image follows the hovered row ---------- */
  const rows = [...d.querySelectorAll('.svc__row')];
  const svcImgs = [...d.querySelectorAll('.svc__media img')];
  const cap = d.getElementById('svcCap'), no = d.getElementById('svcNo');
  const setSvc = (row) => {
    rows.forEach((r) => r.classList.toggle('is-on', r === row));
    svcImgs.forEach((im) => im.classList.toggle('is-on', im.dataset.k === row.dataset.k));
    if (cap) cap.textContent = row.dataset.cap;
    if (no) no.textContent = `0${+row.dataset.k + 1} / 05`;
  };
  rows.forEach((r) => { r.addEventListener('mouseenter', () => setSvc(r)); r.addEventListener('focus', () => setSvc(r)); });

  /* ---------- workshop: colour chips swap the rendered car ---------- */
  const sw = [...d.querySelectorAll('.stu__sw button')];
  const stuImgs = [...d.querySelectorAll('.stu__view img')];
  const stuName = d.getElementById('stuName');
  const pick = (b, focus) => {
    sw.forEach((x) => { const on = x === b; x.setAttribute('aria-checked', String(on)); x.tabIndex = on ? 0 : -1; });
    stuImgs.forEach((im) => im.classList.toggle('is-on', im.dataset.k === b.dataset.img));
    if (stuName) stuName.textContent = b.dataset.name;
    const img = stuImgs.find((im) => im.dataset.k === b.dataset.img);
    if (img) img.alt = `Ferrari 458 Italia in ${b.dataset.name}, rendered in the 3D Workshop`;
    if (focus) b.focus();
  };
  sw.forEach((b, i) => {
    b.tabIndex = i === 0 ? 0 : -1;
    b.addEventListener('click', () => pick(b));
    b.addEventListener('keydown', (e) => {
      const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (k) { e.preventDefault(); pick(sw[(i + k + sw.length) % sw.length], true); }
    });
  });
  // warm the other renders once the section is near
  const stu = d.getElementById('studio');
  if (stu) new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { stuImgs.forEach((im) => { im.loading = 'eager'; }); o.disconnect(); } }, { rootMargin: '400px' }).observe(stu);

  /* ---------- portfolio accordion: hover on desktop, tap on touch ---------- */
  const items = [...d.querySelectorAll('.pf__item')];
  const openItem = (it) => items.forEach((x) => x.classList.toggle('is-on', x === it));
  items.forEach((it) => {
    if (fine) it.addEventListener('mouseenter', () => openItem(it));
    it.addEventListener('focus', () => openItem(it));
    it.addEventListener('click', (e) => { if (!it.classList.contains('is-on')) { e.preventDefault(); openItem(it); } });
  });


  /* ---------- 04 inside the film: layers separate, a stone chip lands, the top coat heals ---------- */
  const film = d.getElementById('film');
  if (film) {
    const stack = film.querySelector('.film__stack');
    const layers = [...film.querySelectorAll('.ly')];
    const items = [...film.querySelectorAll('.film__list li')];
    const bar = film.querySelector('.film__bar');
    let fp = reduce ? .6 : 0;
    const paintFilm = (p) => {
      const open = smooth(.08, .5, p) * (1 - smooth(.7, .86, p));       // spread, hold, settle back
      const gap = innerWidth < 900 ? 34 : 64;
      layers.forEach((ly, i) => {
        const lift = smooth(.08 + i * .03, .42 + i * .03, p) * (1 - smooth(.7, .86, p));
        ly.style.setProperty('--z', (i * 5 + lift * i * gap).toFixed(1) + 'px');
        ly.style.setProperty('--lab', (lift > .55 ? 1 : 0));
      });
      stack.style.setProperty('--rz', (-40 + p * 18).toFixed(2) + 'deg');
      layers[4].style.setProperty('--sweep', (-100 + smooth(.55, .7, p) * 220).toFixed(1) + '%');
      // the chip drops onto the settled stack, then a ring spreads as the top coat heals
      const fall = smooth(.84, .92, p), heal = smooth(.92, 1, p);
      layers[4].style.setProperty('--hitZ', ((1 - fall) * 240 + 2).toFixed(1) + 'px');
      layers[4].style.setProperty('--hitO', (fall > 0 && heal < .98 ? 1 - heal : 0).toFixed(2));
      layers[4].style.setProperty('--ring', (heal * 9).toFixed(2));
      items.forEach((li) => { const L = +li.dataset.l; li.classList.toggle('is-on', p >= .1 + (4 - L) * .075); });
      if (bar) bar.style.setProperty('--p', p.toFixed(3));
      void open;
    };
    const filmLoop = () => {
      const r = film.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) {
        const target = reduce ? .6 : clamp(-r.top / (r.height - innerHeight));
        fp += (target - fp) * .14; if (Math.abs(target - fp) < .0005) fp = target;
        paintFilm(fp);
      }
      requestAnimationFrame(filmLoop);
    };
    paintFilm(fp); requestAnimationFrame(filmLoop);
  }

  /* ---------- 06 finishes: vertical scroll drives the strip sideways ---------- */
  const hz = d.getElementById('finishes');
  if (hz) {
    const track = d.getElementById('hzTrack');
    const slides = [...hz.querySelectorAll('.hz__slide')];
    const count = d.getElementById('hzCount'), prog = hz.querySelector('.hz__prog');
    const pinned = () => !reduce;
    let dist = 0, hp = 0;
    const size = () => {
      if (!pinned()) { hz.style.height = ''; track.style.transform = ''; return; }
      dist = Math.max(0, track.scrollWidth - innerWidth);
      hz.style.height = (innerHeight + dist) + 'px';
    };
    const paintHz = (p) => {
      track.style.transform = `translate3d(${(-p * dist).toFixed(1)}px,0,0)`;
      const vw = innerWidth;
      slides.forEach((s) => { const r = s.getBoundingClientRect(); const c = (r.left + r.width / 2 - vw / 2) / vw; s.querySelector('img').style.setProperty('--px', (c * -40).toFixed(1) + 'px'); });
      const idx = Math.min(slides.length, Math.max(1, Math.round(p * (slides.length - 1)) + 1));
      if (count) count.textContent = `0${idx} / 0${slides.length}`;
      if (prog) prog.style.setProperty('--p', p.toFixed(3));
    };
    const hzLoop = () => {
      if (pinned()) {
        const r = hz.getBoundingClientRect();
        if (r.bottom > 0 && r.top < innerHeight) {
          const target = clamp(-r.top / Math.max(1, r.height - innerHeight));
          hp += (target - hp) * .14; if (Math.abs(target - hp) < .0005) hp = target;
          paintHz(hp);
        }
      }
      requestAnimationFrame(hzLoop);
    };
    // mobile: native swipe still updates the counter
    track.addEventListener('scroll', () => { if (pinned()) return; const p = track.scrollLeft / Math.max(1, track.scrollWidth - track.clientWidth); const idx = Math.min(slides.length, Math.round(p * (slides.length - 1)) + 1); if (count) count.textContent = `0${idx} / 0${slides.length}`; if (prog) prog.style.setProperty('--p', p.toFixed(3)); }, { passive: true });
    addEventListener('resize', () => { size(); if (window.__lenis) window.__lenis.resize(); });
    addEventListener('load', size);
    size(); requestAnimationFrame(hzLoop);
  }


  /* ---------- 07 the standard: split the manifesto into words that light up with scroll ---------- */
  /* founder quote: each word fills in as the quote travels up the screen */
  const quote = d.querySelector('[data-scrub-words]');
  if (quote) {
    const wrapQ = (node) => {
      [...node.childNodes].forEach((ch) => {
        if (ch.nodeType === 3) {
          const frag = d.createDocumentFragment();
          ch.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(d.createTextNode(part)); return; }
            const sp = d.createElement('span'); sp.className = 'qw'; sp.textContent = part; frag.appendChild(sp);
          });
          ch.replaceWith(frag);
        } else if (ch.nodeType === 1) wrapQ(ch);
      });
    };
    wrapQ(quote);
    const qw = [...quote.querySelectorAll('.qw')];
    if (reduce || d.documentElement.classList.contains('shot')) qw.forEach((w) => w.classList.add('is-on'));
    else {
      let lastQ = -1;
      const qLoop = () => {
        const r = quote.getBoundingClientRect();
        if (r.bottom > 0 && r.top < innerHeight) {
          // starts when the quote's top reaches 88% of the screen, complete when its bottom reaches 45%
          const start = innerHeight * .88, end = innerHeight * .45;
          const p = clamp((start - r.top) / ((start - end) + r.height));
          const n = Math.round(p * qw.length * 1.05);
          if (n !== lastQ) { lastQ = n; qw.forEach((w, i) => w.classList.toggle('is-on', i < n)); }
        }
        requestAnimationFrame(qLoop);
      };
      requestAnimationFrame(qLoop);
    }
  }

  const mani = d.getElementById('standard');
  if (mani) {
    const txt = mani.querySelector('[data-words]');
    const wrapWords = (node) => {
      [...node.childNodes].forEach((ch) => {
        if (ch.nodeType === 3) {
          const frag = d.createDocumentFragment();
          ch.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(d.createTextNode(part)); return; }
            const sp = d.createElement('span'); sp.className = 'w'; sp.textContent = part; frag.appendChild(sp);
          });
          ch.replaceWith(frag);
        } else if (ch.nodeType === 1) wrapWords(ch);
      });
    };
    wrapWords(txt);
    const words = [...txt.querySelectorAll('.w')];
    const bar = mani.querySelector('.mani__bar');
    let last = -1;
    const maniLoop = () => {
      const r = mani.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) {
        const p = reduce ? 1 : clamp(-r.top / Math.max(1, r.height - innerHeight));
        const n = Math.round(clamp(p * 1.18) * words.length);
        if (n !== last) { words.forEach((w, i) => w.classList.toggle('is-on', i < n)); last = n; }
        if (bar) bar.style.setProperty('--p', p.toFixed(3));
      }
      requestAnimationFrame(maniLoop);
    };
    requestAnimationFrame(maniLoop);
  }

  /* ---------- 10 book: giant lines slide in opposite directions as the band passes ---------- */
  const book = d.getElementById('book');
  if (book && !reduce) {
    const rows = [...book.querySelectorAll('.obook__row')];
    const bookLoop = () => {
      const r = book.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) {
        const t = clamp((innerHeight - r.top) / (innerHeight + r.height));
        rows.forEach((row) => { const dir = +row.dataset.dir; const w = row.scrollWidth - innerWidth; row.style.setProperty('--x', (dir < 0 ? -t * w * .55 : -w * .55 + t * w * .55).toFixed(1) + 'px'); });
      }
      requestAnimationFrame(bookLoop);
    };
    requestAnimationFrame(bookLoop);
  }

  /* ---------- count-ups ---------- */
  const counters = d.querySelectorAll('[data-count]');
  if (counters.length && !reduce) {
    const co = new IntersectionObserver((es) => es.forEach((en) => {
      if (!en.isIntersecting) return; co.unobserve(en.target);
      const el = en.target, end = +el.dataset.count, t0 = performance.now();
      const step = (t) => { const p = clamp((t - t0) / 1800); el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
      el.textContent = '0'; requestAnimationFrame(step);
    }), { threshold: .6 });
    counters.forEach((c) => co.observe(c));
  }
})();
