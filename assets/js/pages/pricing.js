/* Packages & pricing: sticky size switch, service groups, tier comparison,
   live package builder and pricing FAQ. Every price comes from AG (data.js + store overrides). */
(function () {
  'use strict';
  const { $, $$, RM } = window.AGUI;
  const { esc, ARROW, sizeChips, sizeLabel, daysTxt, scrollToEl, refresh } = window.AGSVC;
  const q = new URLSearchParams(location.search);
  let size = AG.SIZES.some((s) => s.id === q.get('size')) ? q.get('size') : 'sedan';
  const varies = (p) => new Set(AG.SIZES.map((z) => AG.priceOf(p, z.id))).size > 1;
  const short = (p) => p.name.replace(/^PPF — /, '').replace(/ Ceramic (Coating|Protection)$/, '').replace(/ Base$/, '').replace(/ — Full Front$/, ' (full front)');
  const YES = '<span class="y">Included</span>';
  const NO = '<span class="no" aria-label="Not included">—</span>';
  const T = (s) => esc(s);
  const ACCENT = { ppf: 'Invisible armour.', ceramic: 'Liquid glass.', detailing: 'Mud to mirror.', wrap: 'Change everything.', aesthetics: 'The finishing touches.' };
  const REC_FALLBACK = { detailing: 'det-correction' };
  const recOf = (s) => (s.packages.find((p) => p.recommended && p.recommended.includes(size)) || {}).id || REC_FALLBACK[s.id] || null;

  /* animated number */
  const tweens = new WeakMap();
  function countTo(el, to) {
    const from = +(el.dataset.v || 0); el.dataset.v = to;
    if (RM || !from || from === to) { el.textContent = AG.fmt(to); return; }
    cancelAnimationFrame(tweens.get(el)); const t0 = performance.now(), dur = 700;
    const step = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = AG.fmt(from + (to - from) * e); if (k < 1) tweens.set(el, requestAnimationFrame(step)); };
    tweens.set(el, requestAnimationFrame(step));
    clearTimeout(el._t); el._t = setTimeout(() => { if (+el.dataset.v === to) el.textContent = AG.fmt(to); }, dur + 60);
  }

  /* hero aside */
  const entry = Math.min(...AG.allPackages().map((p) => AG.priceOf(p, 'hatch')).filter((v) => v > 0));
  const stats = $('#pvStats');
  if (stats) stats.innerHTML = `<span class="mono">Entry package</span><span class="spec"><span>${AG.fmt(entry)}</span><span>${AG.allPackages().length} packages</span><span>1-yr warranty</span></span>`;

  /* size switches */
  $('#prSize').innerHTML = sizeChips(size); $('#bSize').innerHTML = sizeChips(size);

  /* groups */
  $('#prJump').innerHTML = AG.SERVICES.map((s) => `<a href="#grp-${s.id}" data-jump>${esc(s.short)}</a>`).join('') + '<a href="#builder" data-jump>Builder</a>';
  const groups = $('#prGroups');
  groups.innerHTML = AG.SERVICES.map((s, i) => `<div class="pgrp" id="grp-${s.id}">
      <div class="pgrp__head" data-reveal>
        <div><span class="mono">0${i + 1} / 0${AG.SERVICES.length}</span><h3>${esc(s.name)}<br><em>${esc(ACCENT[s.id] || s.tag)}</em></h3></div>
        <div><p>${esc(s.blurb)}</p><a class="link-u" href="${s.slug}">About ${esc(s.short)} ${ARROW}</a></div>
      </div>
      <div class="pkgs" data-svc="${s.id}" data-n="${s.packages.length + (s.id === 'detailing' ? 1 : 0)}" data-reveal></div>
    </div>`).join('');

  function card(p, s, k, rec) {
    const price = AG.priceOf(p, size), quote = p.quote || !price, isRec = rec === p.id;
    const fromP = AG.isFrom(p, size) && !quote;
    return `<article class="pkg${isRec ? ' is-rec' : ''}" data-pkg="${p.id}">
      <div class="pkg__meta"><span class="mono k">Tier ${String(k + 1).padStart(2, '0')}</span>${isRec ? `<span class="tagc tagc--o">Recommended${p.recommended ? ' · ' + esc(sizeLabel(size)) : ''}</span>` : ''}</div>
      <h3>${esc(short(p))}</h3>
      <p class="price">${quote ? '<small>Price</small>On inspection' : `${fromP ? '<small>From</small>' : ''}<b data-v="${price}" style="font-weight:300">${AG.fmt(price)}</b>${varies(p) ? `<small class="after">${esc(sizeLabel(size))}</small>` : ''}`}</p>
      <ul>${p.covers.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
      <p class="pkg__meta"><span>${daysTxt(p.days)} in workshop</span></p>
      <a class="btn ${isRec || s.packages.length === 1 ? 'btn--solid' : ''}" href="reserve.html?service=${s.id}&amp;pkg=${p.id}&amp;size=${size}" aria-label="Reserve ${esc(p.name)}"><span>Reserve</span>${ARROW}</a>
    </article>`;
  }
  const FINISHES = `<div><div class="fin3" aria-label="Finishes available">
      <div><i class="orb orb--gloss" aria-hidden="true"></i><b>Gloss</b><span>Deep, wet shine</span></div>
      <div><i class="orb orb--satin" aria-hidden="true"></i><b>Satin</b><span>Soft sheen</span></div>
      <div><i class="orb orb--matte" aria-hidden="true"></i><b>Matte</b><span>Flat, no glare</span></div></div>
      <p class="note-s">Swatches are illustrative. Your colour is chosen from physical samples in the workshop.</p></div>`;
  const EXTRA = `<article class="pkg"><span class="mono k">How quoting works</span>
      <h3>Seen first, then priced.</h3>
      <ol class="qsteps"><li><span><b>Inspection</b>Your car under studio light, panel by panel.</span></li><li><span><b>Paint depth readings</b>So we know how much clear coat there is to work with.</span></li><li><span><b>Your quote</b>Only the stages your paint needs, confirmed before work starts.</span></li></ol>
      <button class="btn" type="button" data-chat>Get a quote</button></article>`;
  let first = true;
  function renderCards() {
    AG.SERVICES.forEach((s) => {
      const box = $(`.pkgs[data-svc="${s.id}"]`, groups); const rec = recOf(s);
      if (first) {
        box.innerHTML = s.packages.map((p, k) => card(p, s, k, rec)).join('') + (s.id === 'detailing' ? EXTRA : '');
        if (s.packages.length === 1) {
          const c = $('.pkg', box); const main = document.createElement('div');
          while (c.firstChild) main.appendChild(c.firstChild);
          c.appendChild(main); c.classList.add('pkg--wide'); c.insertAdjacentHTML('beforeend', FINISHES);
        }
        return;
      }
      s.packages.forEach((p, k) => {
        const el = $(`.pkg[data-pkg="${p.id}"]`, box); const tmp = document.createElement('div'); tmp.innerHTML = card(p, s, k, rec); const nu = tmp.firstElementChild;
        el.classList.toggle('is-rec', nu.classList.contains('is-rec'));
        $('.pkg__meta', el).innerHTML = $('.pkg__meta', nu).innerHTML;
        const a = $('a.btn', el), na = $('a.btn', nu); a.href = na.getAttribute('href').replace(/&amp;/g, '&'); a.className = na.className;
        const b = $('.price b[data-v]', el), nb = $('.price b[data-v]', nu);
        const sm = $('.price small:not(.after)', el), nsm = $('.price small:not(.after)', nu);
        if (b && nb && !!sm === !!nsm) { countTo(b, +nb.dataset.v); const af = $('.price .after', el), naf = $('.price .after', nu); if (af && naf) af.textContent = naf.textContent; }
        else $('.price', el).innerHTML = $('.price', nu).innerHTML;
      });
    });
    first = false;
  }

  /* compare tables */
  function tables() {
    const cer = AG.service('ceramic').packages, recC = recOf(AG.service('ceramic'));
    const cRows = [
      ['Decontamination', [T('Wash and decon'), T('Full'), T('Full'), T('Full')]],
      ['Paint correction', [T('Enhancement polish'), T('Two-stage'), T('Multi-stage'), T('Multi-stage')]],
      ['Ceramic on paint', [T('Single layer'), YES, T('Layered'), T('Flagship layered')]],
      ['Wheel faces', [NO, YES, NO, YES]],
      ['Glass and trim', [NO, NO, YES, YES]],
      ['Interior', [NO, NO, NO, YES]],
      ['Workshop time', cer.map((p) => T(daysTxt(p.days)))],
    ];
    $('#ctCeramic').innerHTML = `<table class="ctable"><caption class="sr-only">Ceramic coating tiers compared, ${esc(sizeLabel(size))}</caption>
      <thead><tr><th scope="col"><span class="sr-only">Feature</span></th>${cer.map((p) => `<th scope="col" class="${p.id === recC ? 'is-rec' : ''}">${esc(short(p))}</th>`).join('')}</tr></thead>
      <tbody>${cRows.map(([k, v]) => `<tr><th scope="row">${k}</th>${v.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>
      <tfoot><tr><th scope="row">Price · ${esc(sizeLabel(size))}</th>${cer.map((p) => `<td>${AG.priceOf(p, size) ? AG.fmt(AG.priceOf(p, size)) : 'Quote'}</td>`).join('')}</tr></tfoot></table>`;
    const ppf = AG.service('ppf').packages, recP = recOf(AG.service('ppf'));
    const pRows = [
      ['Front bumper', [YES, YES, YES]],
      ['Bonnet', [T('Leading edge'), YES, YES]],
      ['Front wings', [NO, YES, YES]],
      ['Mirrors', [T('Caps'), YES, YES]],
      ['Headlights', [YES, YES, YES]],
      ['Every other panel', [NO, NO, YES]],
      ['Door cups and sills', [NO, NO, YES]],
      ['Workshop time', ppf.map((p) => T(daysTxt(p.days)))],
    ];
    $('#ctPpf').innerHTML = `<table class="ctable"><caption class="sr-only">Paint protection film coverage compared, ${esc(sizeLabel(size))}</caption>
      <thead><tr><th scope="col"><span class="sr-only">Panel</span></th>${ppf.map((p) => `<th scope="col" class="${p.id === recP ? 'is-rec' : ''}">${esc(short(p).replace(' Application', ''))}</th>`).join('')}</tr></thead>
      <tbody>${pRows.map(([k, v]) => `<tr><th scope="row">${k}</th>${v.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>
      <tfoot><tr><th scope="row">Price · ${esc(sizeLabel(size))}</th>${ppf.map((p) => `<td>${AG.isFrom(p, size) ? 'From ' : ''}${AG.fmt(AG.priceOf(p, size))}</td>`).join('')}</tr></tfoot></table>`;
  }
  $$('[data-ct]').forEach((b) => b.addEventListener('click', () => {
    $$('[data-ct]').forEach((x) => x.setAttribute('aria-selected', x === b));
    $$('[data-ct-panel]').forEach((p) => { p.hidden = p.dataset.ctPanel !== b.dataset.ct; if (!p.hidden) p.classList.add('is-in'); });
  }));

  /* builder */
  const DUP = { 'aes-glass': 'add-glass', 'aes-smoked': 'add-smoked', 'aes-leather': 'add-leather', 'det-decon': 'add-decon', 'det-correction': 'add-correction' };
  let pkgId = AG.pkg(q.get('pkg')) ? q.get('pkg') : 'ppf-full-front';
  const svcOfPkg = (id) => (AG.allPackages().find((x) => x.id === id) || {}).service;
  let svcSel = svcOfPkg(pkgId);
  const chosen = new Set((q.get('addons') || '').split(',').filter((id) => AG.addon(id)));
  $('#bSvc').innerHTML = AG.SERVICES.map((s) => `<button type="button" class="chip" data-svc="${s.id}" aria-pressed="false">${esc(s.short)}</button>`).join('');
  $('#bAdd').innerHTML = AG.ADDONS.map((a) => `<button type="button" class="chip" data-add="${a.id}" aria-pressed="false">${esc(a.name)} <em>${a.quote ? 'Quote' : '+' + AG.fmt(a.price)}</em></button>`).join('');

  function drawPkgs() {
    $$('#bSvc .chip').forEach((c) => c.setAttribute('aria-pressed', c.dataset.svc === svcSel));
    const s = AG.service(svcSel);
    $('#bPkg').innerHTML = s.packages.map((p) => { const v = AG.priceOf(p, size); return `<button type="button" class="bx__opt" data-pkg="${p.id}" aria-pressed="${p.id === pkgId}"><b>${esc(short(p))}</b><span>${p.quote || !v ? 'On quote' : (AG.isFrom(p, size) ? 'From ' : '') + AG.fmt(v)}</span></button>`; }).join('');
  }
  let lastTotal = 0;
  function build() {
    const p = AG.pkg(pkgId), sid = svcOfPkg(pkgId);
    const lines = []; let total = 0, fromF = false; const quoted = [];
    const base = AG.priceOf(p, size);
    if (p.quote || !base) quoted.push(p.name); else { total += base; if (AG.isFrom(p, size)) fromF = true; }
    lines.push([p.name + (varies(p) ? ` · ${sizeLabel(size)}` : ''), p.quote || !base ? 'Quote' : AG.fmt(base)]);
    $$('#bAdd [data-add]').forEach((b) => {
      const a = AG.addon(b.dataset.add);
      const off = (a.needs && a.needs !== sid) || DUP[p.id] === a.id;
      b.disabled = off; if (off) chosen.delete(a.id);
      b.title = off ? (a.needs ? 'Only available with paint protection film' : 'Already part of this package') : '';
      b.setAttribute('aria-pressed', chosen.has(a.id));
      if (chosen.has(a.id)) { if (a.quote) { quoted.push(a.name); lines.push([a.name, 'Quote']); } else { total += a.price; lines.push([a.name, '+' + AG.fmt(a.price)]); } }
    });
    lines.push(['Courtesy car', 'No deposit']);
    $('#bLines').innerHTML = lines.map(([k, v]) => `<div><span>${esc(k)}</span><span>${esc(v)}</span></div>`).join('');
    const tEl = $('#bTotal'), label = total && (fromF || quoted.length) ? 'From' : 'Total';
    if (total) { if (!lastTotal) { tEl.dataset.v = 0; tEl.textContent = AG.fmt(total); } countTo(tEl, total); } else { tEl.textContent = 'On quote'; tEl.dataset.v = 0; }
    lastTotal = total;
    $('#bFrom').textContent = label;
    $('#bNote').textContent = quoted.length ? `Plus ${quoted.join(', ').toLowerCase()}, quoted after inspection.` : (fromF ? 'Final price confirmed after inspection.' : 'Package prices as published. Final price confirmed on booking.');
    const d = p.days + ([...chosen].includes('add-correction') && sid !== 'detailing' ? 1 : 0);
    $('#bDays').innerHTML = `About <b>${daysTxt(d)}</b> in workshop · 1-year warranty`;
    const u = new URLSearchParams({ service: sid, pkg: p.id, size }); if (chosen.size) u.set('addons', [...chosen].join(','));
    $('#bGo').href = 'reserve.html?' + u.toString();
  }
  $('#bSvc').addEventListener('click', (e) => { const c = e.target.closest('[data-svc]'); if (!c || c.dataset.svc === svcSel) return; svcSel = c.dataset.svc; const s = AG.service(svcSel); pkgId = recOf(s) || s.packages[0].id; drawPkgs(); build(); });
  $('#bPkg').addEventListener('click', (e) => { const b = e.target.closest('[data-pkg]'); if (!b) return; pkgId = b.dataset.pkg; drawPkgs(); build(); });
  $('#bAdd').addEventListener('click', (e) => { const b = e.target.closest('[data-add]'); if (!b || b.disabled) return; const id = b.dataset.add; chosen.has(id) ? chosen.delete(id) : chosen.add(id); build(); });

  function setSize(s) {
    size = s;
    $$('#prSize [data-size], #bSize [data-size]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.size === size));
    renderCards(); tables(); drawPkgs(); build();
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('#prSize [data-size], #bSize [data-size]'); if (b && b.dataset.size !== size) setSize(b.dataset.size); });
  setSize(size);

  /* sticky switch follows the header */
  const pz = $('#pz'), hdr = document.querySelector('.hdr');
  if (pz && hdr) new MutationObserver(() => pz.classList.toggle('is-up', hdr.classList.contains('is-hidden'))).observe(hdr, { attributes: true, attributeFilter: ['class'] });

  /* jump link highlight */
  const links = $$('#prJump a');
  const io = new IntersectionObserver((en) => en.forEach((x) => { if (x.isIntersecting) links.forEach((l) => l.classList.toggle('is-on', l.getAttribute('href') === '#' + x.target.id)); }), { rootMargin: '-40% 0px -55% 0px' });
  $$('.pgrp, #builder').forEach((s) => io.observe(s));
  if (location.hash && document.querySelector(location.hash)) setTimeout(() => scrollToEl(document.querySelector(location.hash), -100), 300);

  /* FAQ */
  const fullBody = AG.pkg('ppf-full-body');
  const FAQ = [
    { q: 'Why do some prices say "from"?', a: 'A "from" price is the published starting point. Larger vehicles or extra work found at inspection can move it, and we confirm the final figure with you before any work starts.' },
    { q: 'Why are detailing and paint correction quoted?', a: 'The work depends on the condition of your paint. We take paint depth readings and inspect under studio light first, then quote the stages your car needs.' },
    { q: 'Does my vehicle size change the price?', a: `Only where a package says so. Full-body PPF, for example, is ${AG.fmt(AG.priceOf(fullBody, 'hatch'))} on a hatch or sedan and ${AG.fmt(AG.priceOf(fullBody, 'suv'))} on an SUV. Use the size switch and every card updates.` },
    { q: 'Is the warranty included?', a: 'Yes. Every service carries a 1-year warranty at no extra cost, and your certificate lives in My Garage with its expiry date.' },
    { q: 'Do I pay a deposit for the courtesy car?', a: 'No. Courtesy car hire is available while your vehicle is with us, with no deposit required. Add it when you reserve.' },
  ];
  $('#prFaq').innerHTML = `<div class="acc">${FAQ.map((f, i) => `<div class="acc__item${i === 0 ? ' is-open' : ''}"><button class="acc__q" type="button">${esc(f.q)}</button><div class="acc__a"><div><p>${esc(f.a)}</p></div></div></div>`).join('')}</div>`;
  window.AGUI.accordions($('#prFaq'));

  /* JSON-LD */
  const add = (o) => { const s = document.createElement('script'); s.type = 'application/ld+json'; s.textContent = JSON.stringify(o); document.head.appendChild(s); };
  add({ '@context': 'https://schema.org', '@type': 'OfferCatalog', name: 'Argentum Bespoke Motorworks packages and pricing', itemListElement: AG.SERVICES.map((s) => ({ '@type': 'OfferCatalog', name: s.name, itemListElement: s.packages.filter((p) => AG.priceOf(p, 'hatch') > 0).map((p) => ({ '@type': 'Offer', name: p.name, priceCurrency: 'ZAR', price: AG.priceOf(p, 'hatch'), seller: { '@type': 'AutoRepair', name: AG.BIZ.name } })) })) });
  add({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
  refresh();
})();
