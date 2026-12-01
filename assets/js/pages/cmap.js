/* ==========================================================================
   ARGENTUM PREMIUM: coverage map (paint protection film, finishes & extras)
   Markup hook: <div class="cmap-root" data-map="ppf|finishes"></div>
   Images: assets/coverage/*.jpg rendered from the 3D Studio (white Ferrari,
   zones lit in Argentum orange); some extras use real close-up photos.
   ========================================================================== */
(function () {
  'use strict';
  const roots = document.querySelectorAll('.cmap-root');
  if (!roots.length) return;
  const AGD = window.AG || {};
  const fmt = (n) => (AGD.fmt ? AGD.fmt(n) : 'R' + Number(n).toLocaleString('en-ZA'));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = 'assets/coverage/', P = 'assets/photo/', IMG = 'assets/img/';
  const arrow = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';

  /* pt = hotspot on the front-view render (% x, % y); pt2 = hotspot on the zone's own image when it uses another view */
  const MAPS = {
    ppf: {
      base: C + 'ppf-base.jpg', label: 'Rendered in the Studio',
      zones: [
        { id: 'edge', n: 'Bonnet leading edge', t: 'The front 40 cm of the bonnet and wing tops, where most stone chips land.', img: C + 'ppf-edge.jpg', pt: [26, 52], side: 'l' },
        { id: 'bonnet', n: 'Full bonnet', t: 'Edge to windscreen in one piece, so there is no line across the bonnet.', img: C + 'ppf-bonnet.jpg', pt: [33, 45], side: 'l' },
        { id: 'bumper', n: 'Front bumper', t: 'The whole nose, from under the headlights to the front of each wheel arch.', img: C + 'ppf-bumper.jpg', pt: [31, 64], side: 'l' },
        { id: 'headlights', n: 'Headlights', t: 'Clear film over both lenses keeps them free of pitting and yellowing.', img: C + 'ppf-headlights.jpg', pt: [45, 52], side: 'l' },
        { id: 'pillars', n: 'A-pillars & screen frame', t: 'The pillars and frame around the windscreen, which take sandblasting at speed.', img: C + 'ppf-pillars.jpg', pt: [41, 41], side: 'l' },
        { id: 'mirrors', n: 'Mirrors', t: 'Mirror caps take the hits at highway speed.', img: C + 'ppf-mirrors.jpg', pt: [66, 44], side: 'r' },
        { id: 'wings', n: 'Front wings', t: 'Both front wings, from the headlights back to the doors, wheel arches included.', img: C + 'ppf-wings.jpg', pt: [55, 49], side: 'r' },
        { id: 'sills', n: 'Sills & lower doors', t: 'The low strip between the wheels, blasted by stones from your own tyres.', img: C + 'ppf-sills.jpg', pt: [69, 64], pt2: [54, 60], side: 'r' },
        { id: 'arches', n: 'Rear arches', t: 'A band around each rear wheel opening, where gravel strikes hardest.', img: C + 'ppf-arches.jpg', pt: [87, 47], pt2: [60, 58], side: 'r' },
        { id: 'full', n: 'Full body', t: 'Every painted panel wrapped edge to edge, plus both headlights.', img: C + 'ppf-full.jpg', pt: [80, 53], side: 'r' },
      ],
      packages: [
        { id: 'quarter', n: 'Quarter front', pkg: 'ppf-quarter', img: C + 'pkg-quarter.jpg', zones: ['edge', 'bumper', 'mirrors', 'headlights'] },
        { id: 'front', n: 'Full front', pkg: 'ppf-full-front', img: C + 'pkg-front.jpg', zones: ['bonnet', 'bumper', 'wings', 'mirrors', 'headlights'] },
        { id: 'track', n: 'Track pack', pkg: 'ppf-full-front', extra: true, img: C + 'pkg-track.jpg', zones: ['bonnet', 'bumper', 'wings', 'mirrors', 'headlights', 'pillars', 'sills', 'arches'] },
        { id: 'full', n: 'Full body', pkg: 'ppf-full-body', img: C + 'ppf-full.jpg', zones: ['full', 'headlights'] },
      ],
      start: 'front', sizes: true, service: 'ppf',
    },
    finishes: {
      base: C + 'vin-base.jpg', label: 'Rendered in the Studio',
      zones: [
        { id: 'colour', n: 'Full colour change', t: 'Premium cast vinyl over every painted panel. Your paint stays protected underneath.', img: C + 'vin-colour.jpg', pt: [62, 50], side: 'l', price: 'wrap-premium', link: 'vinyl-wraps.html' },
        { id: 'satin', n: 'Satin finish', t: 'A soft sheen that traces every line of the body.', img: C + 'vin-satin.jpg', pt: [36, 46], side: 'l', price: 'wrap-premium', link: 'vinyl-wraps.html' },
        { id: 'matte', n: 'Matte finish', t: 'Flat, glare-free and modern, in any colour on the chart.', img: C + 'vin-matte.jpg', pt: [30, 58], side: 'l', price: 'wrap-premium', link: 'vinyl-wraps.html' },
        { id: 'stealth', n: 'Stealth PPF', t: 'Clear satin film that turns gloss paint matte and protects it.', img: C + 'vin-stealth.jpg', pt: [80, 52], side: 'l', price: 'ppf-full-body', link: 'paint-protection-film.html' },
        { id: 'tint', n: 'Window tint', t: 'Heat and UV cut, from a barely-there 50% to privacy 5% at the rear.', img: C + 'vin-tint.jpg', pt: [52, 38], side: 'l', quote: true, link: 'configurator.html' },
        { id: 'smoked', n: 'Smoked lights', t: 'A medium smoke film across the front lights.', img: P + 'headlight-black.jpg', photo: true, pt: [45, 52], side: 'r', addon: 'add-smoked', link: 'cosmetic-aesthetics.html' },
        { id: 'calipers', n: 'Brake calipers', t: 'Calipers finished in a colour that ties the build together.', img: P + 'brake-rs6.jpg', photo: true, pt: [58, 64], side: 'r', quote: true, link: 'cosmetic-aesthetics.html' },
        { id: 'wheels', n: 'Wheel coating', t: 'Ceramic on the wheel faces so brake dust rinses off.', img: IMG + 'm3-wheel.jpg', photo: true, pt: [88, 56], side: 'r', addon: 'add-wheel', link: 'cosmetic-aesthetics.html' },
        { id: 'glass', n: 'Glass coating', t: 'Rain beads and runs off the screen at speed.', img: P + 'beading-black.jpg', photo: true, pt: [60, 40], side: 'r', addon: 'add-glass', link: 'cosmetic-aesthetics.html' },
        { id: 'leather', n: 'Leather & interior', t: 'Leather and trim coated against stains, wear and UV.', img: P + 'interior-tan.jpg', photo: true, pt: [70, 40], side: 'r', addon: 'add-leather', link: 'cosmetic-aesthetics.html' },
      ],
      packages: [], start: 'colour', sizes: false,
    },
  };

  const thumbPos = (pt, s = 3) => pt.map((p) => Math.max(0, Math.min(100, ((p / 100) * s - .5) / (s - 1) * 100)).toFixed(1) + '%').join(' ');

  roots.forEach((root) => {
    const M = MAPS[root.dataset.map]; if (!M) return;
    const byId = Object.fromEntries(M.zones.map((z) => [z.id, z]));
    let size = 'sedan', pkg = M.packages.length ? M.start : null, zone = M.packages.length ? null : M.start, hover = null;

    const item = (z, i) => `<button type="button" class="cmap__it" data-z="${z.id}" aria-pressed="false">
        <span class="cmap__thumb" style="background-image:url('${z.img}');${z.photo ? '' : `background-size:300%;background-position:${thumbPos(z.pt2 || z.pt)}`}"></span>
        <span><b>${esc(z.n)}</b><span class="mono">${String(i + 1).padStart(2, '0')}${z.photo ? ' · Workshop photo' : ''}</span></span></button>`;
    const imgs = [M.base, ...M.zones.map((z) => z.img), ...M.packages.map((p) => p.img)].filter((v, i, a) => a.indexOf(v) === i);
    const left = M.zones.filter((z) => z.side === 'l'), right = M.zones.filter((z) => z.side === 'r');
    root.innerHTML = `
      ${M.packages.length ? `<div class="cmap__bar">
        <div class="grp" role="group" aria-label="Packages"><span class="mono">Package</span>${M.packages.map((p) => `<button type="button" class="chip" data-pkg="${p.id}" aria-pressed="false">${esc(p.n)}<small data-pp="${p.id}"></small></button>`).join('')}</div>
        ${M.sizes ? `<div class="grp" role="group" aria-label="Vehicle size"><span class="mono">Vehicle</span>${(AGD.SIZES || []).map((s) => `<button type="button" class="chip" data-size="${s.id}" aria-pressed="${s.id === size}">${esc(s.label)}</button>`).join('')}</div>` : ''}
      </div>` : ''}
      <div class="cmap">
        <svg class="cmap__lines" aria-hidden="true"></svg>
        <div class="cmap__col cmap__col--l">${left.map((z) => item(z, M.zones.indexOf(z))).join('')}</div>
        <figure class="cmap__stage">
          ${imgs.map((src) => `<img src="${src}" alt="" loading="lazy" data-src="${src}"${src === M.base ? ' class="is-on"' : ''}${M.zones.some((z) => z.photo && z.img === src) ? ' data-photo' : ''}>`).join('')}
          ${M.zones.map((z) => `<button type="button" class="cmap__dot" data-z="${z.id}" style="left:${z.pt[0]}%;top:${z.pt[1]}%" aria-label="${esc(z.n)}"></button>`).join('')}
          <span class="cmap__label">${esc(M.label)}</span>
        </figure>
        <div class="cmap__col cmap__col--r">${right.map((z) => item(z, M.zones.indexOf(z))).join('')}</div>
      </div>
      <div class="cmap__info" aria-live="polite"><div><h3></h3><p></p><div class="tags"></div></div><div class="cmap__price"></div></div>`;
    root.querySelectorAll('img[data-photo]').forEach((im) => im.classList.add('is-photo'));

    const svg = root.querySelector('.cmap__lines'), map = root.querySelector('.cmap'), stage = root.querySelector('.cmap__stage');
    const its = [...root.querySelectorAll('.cmap__it')], dots = [...root.querySelectorAll('.cmap__dot')];
    const stageImgs = [...stage.querySelectorAll('img')];
    const label = stage.querySelector('.cmap__label');
    const info = root.querySelector('.cmap__info');

    const pkgPrice = (p) => {
      const P0 = AGD.pkg && AGD.pkg(p.pkg); if (!P0) return '';
      const v = AGD.priceOf(P0, size), from = AGD.isFrom(P0, size) || p.extra;
      return (from ? 'From ' : '') + fmt(v) + (p.extra ? ' + extras' : '');
    };
    const zonePrice = (z) => {
      if (z.addon && AGD.addon) { const a = AGD.addon(z.addon); if (a && a.price) return { v: fmt(a.price), s: 'Add-on price' }; return { v: 'Quoted', s: 'After a quick look at the car' }; }
      if (z.price && AGD.pkg) { const P0 = AGD.pkg(z.price); if (P0) return { v: 'From ' + fmt(AGD.priceOf(P0, size)), s: P0.name.replace(/^PPF — /, 'PPF · ') }; }
      if (z.quote) return { v: 'Quoted', s: 'After a quick look at the car' };
      const ps = M.packages.filter((p) => p.zones.includes(z.id));
      if (ps.length) { const p = ps[0]; return { v: pkgPrice(p), s: `In the ${p.n} package` }; }
      return { v: '', s: '' };
    };

    function lines() {
      if (innerWidth <= 900) { svg.innerHTML = ''; return; }
      const mr = map.getBoundingClientRect(), sr = stage.getBoundingClientRect();
      svg.setAttribute('viewBox', `0 0 ${mr.width} ${mr.height}`);
      const cv = hover || zone;
      const special = cv && (byId[cv].photo || byId[cv].pt2);
      let out = '';
      its.forEach((el) => {
        const z = byId[el.dataset.z]; const r = el.getBoundingClientRect();
        const isL = z.side === 'l';
        const ax = (isL ? r.right : r.left) - mr.left, ay = r.top + r.height / 2 - mr.top;
        const pt = (cv === z.id && z.pt2) ? z.pt2 : z.pt;
        const tx = sr.left - mr.left + sr.width * pt[0] / 100, ty = sr.top - mr.top + sr.height * pt[1] / 100;
        const bx = ax + (isL ? 22 : -22);
        const on = el.classList.contains('is-on');
        // another camera angle or a photo is on stage: only its own line stays (and none for a photo)
        const off = special && (z.id !== cv || byId[cv].photo);
        out += `<path d="M${ax.toFixed(1)},${ay.toFixed(1)} H${bx.toFixed(1)} L${tx.toFixed(1)},${ty.toFixed(1)}" class="${on ? 'is-on' : ''}${off ? ' is-off' : ''}"/>`;
      });
      svg.innerHTML = out;
    }

    function render() {
      const z = hover || zone; const P0 = !z && pkg ? M.packages.find((p) => p.id === pkg) : null;
      const active = z ? [z] : P0 ? P0.zones : [];
      const src = z ? byId[z].img : P0 ? P0.img : M.base;
      stageImgs.forEach((im) => im.classList.toggle('is-on', im.dataset.src === src));
      const photo = z && byId[z].photo;
      label.textContent = photo ? 'Studio photo' : M.label; label.classList.toggle('on-photo', !!photo);
      its.forEach((el) => { const on = active.includes(el.dataset.z); el.classList.toggle('is-on', on); el.setAttribute('aria-pressed', String(on && !!zone && zone === el.dataset.z)); });
      dots.forEach((d) => {
        const zz = byId[d.dataset.z]; const on = active.includes(d.dataset.z);
        d.classList.toggle('is-on', on);
        // on a photo, or on another camera view, the front-view dots don't line up: hide them
        const otherView = z && (byId[z].photo || byId[z].pt2) && d.dataset.z !== z;
        d.classList.toggle('is-hidden', !!(photo || otherView));
        if (z === zz.id && zz.pt2) { d.style.left = zz.pt2[0] + '%'; d.style.top = zz.pt2[1] + '%'; } else { d.style.left = zz.pt[0] + '%'; d.style.top = zz.pt[1] + '%'; }
      });
      map.classList.toggle('has-pkg', !!P0);
      root.querySelectorAll('[data-pkg]').forEach((b) => b.setAttribute('aria-pressed', String(!z && b.dataset.pkg === pkg)));
      root.querySelectorAll('[data-size]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.size === size)));
      root.querySelectorAll('[data-pp]').forEach((s) => { const p = M.packages.find((x) => x.id === s.dataset.pp); s.textContent = pkgPrice(p); });
      // details
      const h = info.querySelector('h3'), p = info.querySelector('p'), tags = info.querySelector('.tags'), pr = info.querySelector('.cmap__price');
      if (P0) {
        const pk = AGD.pkg && AGD.pkg(P0.pkg);
        h.innerHTML = `${esc(P0.n)} <em>package.</em>`;
        p.textContent = P0.extra ? 'Full front plus the A-pillars, sills and rear arches: the panels a track day or a gravel road destroys first.' : (pk ? pk.covers.join(', ') + '.' : '');
        tags.innerHTML = P0.zones.map((id) => `<span class="tagc">${esc(byId[id].n)}</span>`).join('') + (pk ? `<span class="tagc tagc--o">${pk.days} day${pk.days > 1 ? 's' : ''} in workshop</span>` : '');
        pr.innerHTML = `<span class="mono">${P0.extra ? 'Quoted on inspection' : 'Package price'}</span><span class="num">${pkgPrice(P0)}</span><a class="btn btn--solid" href="reserve.html?service=ppf&pkg=${P0.pkg}&size=${size}"><span>Reserve this coverage</span>${arrow}</a>`;
      } else if (z) {
        const Z = byId[z]; const zp = zonePrice(Z);
        h.textContent = Z.n; p.textContent = Z.t;
        const inPk = M.packages.filter((x) => x.zones.includes(z));
        tags.innerHTML = inPk.length ? `<span class="mono" style="color:var(--muted);margin-right:4px">Included in</span>` + inPk.map((x) => `<button type="button" class="tagc" data-pkg="${x.id}">${esc(x.n)}</button>`).join('') : '';
        const href = M.service ? `reserve.html?service=${M.service}` : (Z.link || 'reserve.html');
        pr.innerHTML = `${zp.s ? `<span class="mono">${esc(zp.s)}</span>` : ''}${zp.v ? `<span class="num">${esc(zp.v)}</span>` : ''}<a class="btn btn--solid" href="${href}"><span>${M.service ? 'Reserve a slot' : 'Find out more'}</span>${arrow}</a>`;
      }
      requestAnimationFrame(lines);
    }

    root.addEventListener('click', (e) => {
      const pb = e.target.closest('[data-pkg]'); if (pb) { pkg = pb.dataset.pkg; zone = null; hover = null; render(); return; }
      const sb = e.target.closest('[data-size]'); if (sb) { size = sb.dataset.size; render(); return; }
      const zb = e.target.closest('[data-z]'); if (zb) { zone = zb.dataset.z; hover = null; render(); }
    });
    const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (fine) {
      [...its, ...dots].forEach((el) => {
        el.addEventListener('mouseenter', () => { hover = el.dataset.z; render(); });
        el.addEventListener('mouseleave', () => { hover = null; render(); });
      });
    }
    its.forEach((el) => el.addEventListener('focus', () => { hover = el.dataset.z; render(); }));
    its.forEach((el) => el.addEventListener('blur', () => { hover = null; render(); }));
    addEventListener('resize', () => requestAnimationFrame(lines));
    document.addEventListener('ag:ready', () => setTimeout(lines, 400));
    stage.querySelector('img').addEventListener('load', lines);
    render();
    setTimeout(lines, 800);
  });
})();
