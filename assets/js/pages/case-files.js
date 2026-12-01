/* Portfolio (case-files.html): project index, service/brand filters, case files
   with real workshop photographs, reel-only projects, lightbox and #deep links. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const { esc, pad, days, svcName, svcFull, ICON, ORDER } = AGP;

  const all = AG.PROJECTS.slice();
  const shot = all.filter((p) => AGP.photos(p).length).sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
  const reelOnly = all.filter((p) => !AGP.photos(p).length);
  const ordered = shot.concat(reelOnly);
  const no = (p) => pad(ordered.indexOf(p) + 1);
  const state = { svc: 'all', brand: 'all' };
  const title = (car) => { const w = car.split(' '); const last = w.pop(); return `${esc(w.join(' '))} <em>${esc(last)}</em>`; };

  $('#heroN').textContent = `${all.length} projects`;

  /* ---------- filters ---------- */
  const svcs = ['all', ...Array.from(new Set(all.flatMap((p) => p.services))).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))];
  const brands = ['all', ...Array.from(new Set(all.map((p) => p.brand)))];
  const chip = (grp, v, label) => `<button class="chip" type="button" data-grp="${grp}" data-v="${esc(v)}" aria-pressed="${state[grp] === v}">${esc(label)}</button>`;
  $('#fSvc').innerHTML = svcs.map((s) => chip('svc', s, s === 'all' ? 'All' : svcName(s))).join('');
  $('#fBrand').innerHTML = brands.map((b) => chip('brand', b, b === 'all' ? 'All' : b)).join('');

  /* ---------- index ---------- */
  $('#cfIndex').innerHTML = ordered.map((p) => `<a href="#${p.id}" data-id="${p.id}">
      <span class="no">${no(p)}</span>
      <span class="car">${esc(p.car)}${p.pending ? '<span class="ct-tag">Reel</span>' : ''}${p.partner ? `<span class="ct-tag">${esc(p.partner)}</span>` : ''}</span>
      <span class="sv">${p.services.map(svcName).join(' · ')}</span>
      <span class="dy">${days(p.days)}</span>
      ${ICON.arrowUR}</a>`).join('');

  /* ---------- case files with real photographs ---------- */
  $('#cfStories').innerHTML = shot.map((p) => {
    const ph = AGP.photos(p), c = ph[0];
    const thumbs = ph.length > 1 ? `<div class="ct-thumbs">${ph.slice(1, 5).map((x, i) => `<button type="button" data-lb="${p.id}" data-i="${i + 1}" aria-label="View photo ${i + 2} of ${ph.length}: ${esc(x.alt)}"><img src="${x.src}" alt="" loading="lazy"></button>`).join('')}</div>` : '';
    return `<article class="ct-story" id="${p.id}" data-svc="${p.services.join(' ')}" data-brand="${esc(p.brand)}" aria-labelledby="t-${p.id}">
      <div class="ct-story__head">
        <div>
          <p class="ct-story__no" data-reveal><span class="n">${no(p)}</span> · Case file${p.partner ? ` · For ${esc(p.partner)}` : ''}</p>
          <h2 id="t-${p.id}" data-reveal style="--d:60ms">${title(p.car)}</h2>
        </div>
        <ul class="facts" data-reveal style="--d:120ms">
          <li><span>Time in the workshop</span><span>${days(p.days)}</span></li>
          <li><span>Marque</span><span>${esc(p.brand)}</span></li>
          <li><span>Services</span><span>${p.services.map(svcFull).join(', ')}</span></li>
        </ul>
      </div>
      <div class="ct-story__body">
        <div class="ct-story__media">
          <button class="media${c.land ? '' : ' media--tall'}" type="button" data-lb="${p.id}" data-i="0" data-wipe aria-label="View photos of the ${esc(p.car)}"><img src="${c.src}" alt="${esc(c.alt)}" loading="lazy"></button>
          ${thumbs}
        </div>
        <div class="ct-story__text" data-reveal style="--d:80ms">
          <span class="ct-label">The brief</span>
          <p class="lede">${esc(p.problem)}</p>
          <span class="ct-label"><span class="n">${pad(p.steps.length)}</span> steps</span>
          <ol class="ct-list">${p.steps.map((s, i) => `<li data-n="${pad(i + 1)}">${esc(s)}</li>`).join('')}</ol>
          <div class="btn-row">
            <a class="btn btn--solid btn--sm" href="reserve.html?service=${p.services[0]}"><span>Book this treatment</span>${ICON.arrow}</a>
            ${p.reel ? `<a class="btn btn--sm" href="${p.reel}" target="_blank" rel="noopener"><span>Watch the reel</span>${ICON.arrowUR}</a>` : ''}
          </div>
        </div>
      </div>
    </article>`;
  }).join('');

  /* ---------- reel-only projects (no stills yet) ---------- */
  $('#cfPending').innerHTML = reelOnly.map((p) => `<article class="ct-reel" id="${p.id}" data-svc="${p.services.join(' ')}" data-brand="${esc(p.brand)}">
      <p class="ct-story__no"><span class="n">${no(p)}</span> · Case file${p.partner ? ` · For ${esc(p.partner)}` : ''}</p>
      <h3>${esc(p.car)}</h3>
      <p>${esc(p.problem)}</p>
      <ol class="ct-list">${p.steps.map((s, i) => `<li data-n="${pad(i + 1)}">${esc(s)}</li>`).join('')}</ol>
      <div class="ct-reel__ft">
        ${p.reel ? `<a class="btn btn--sm" href="${p.reel}" target="_blank" rel="noopener"><span>Watch the reel</span>${ICON.arrowUR}</a>` : '<small>Stills and reel coming soon</small>'}
        <small>${days(p.days)} · ${p.services.map(svcName).join(' · ')}</small>
      </div>
    </article>`).join('');

  /* ---------- lightbox ---------- */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-lb]'); if (!b) return;
    const p = all.find((x) => x.id === b.dataset.lb); if (!p) return;
    AGP.lightbox(AGP.photos(p).map((x) => ({ src: x.src, alt: x.alt, cap: `<b>${esc(p.car)}</b> · ${esc(x.alt)}` })), +b.dataset.i || 0);
  });

  /* ---------- filtering ---------- */
  const match = (el) => (state.svc === 'all' || el.dataset.svc.split(' ').includes(state.svc)) && (state.brand === 'all' || el.dataset.brand === state.brand);
  function apply() {
    $$('.chip[data-grp]').forEach((c) => c.setAttribute('aria-pressed', String(state[c.dataset.grp] === c.dataset.v)));
    let n = 0;
    $$('.ct-story, .ct-reel').forEach((el) => { const ok = match(el); el.classList.toggle('is-hidden', !ok); if (ok) n++; });
    $$('#cfIndex a').forEach((a) => a.classList.toggle('is-hidden', document.getElementById(a.dataset.id).classList.contains('is-hidden')));
    $('#cfCount').innerHTML = `<b>${pad(n)}</b> of ${pad(all.length)} projects`;
    $('#cfEmpty').classList.toggle('is-on', n === 0);
    $('#cfIndex').hidden = n === 0;
    $('#stories').hidden = !$$('.ct-story:not(.is-hidden)').length;
    $('#reels').hidden = !$$('.ct-reel:not(.is-hidden)').length;
    // first visible story drops its top rule
    $$('.ct-story').forEach((el) => { el.style.borderTop = ''; el.style.paddingTop = ''; });
    const first = $('.ct-story:not(.is-hidden)'); if (first) { first.style.borderTop = '0'; first.style.paddingTop = '0'; }
    AGP.reveal();
  }
  $('#cfFilters').addEventListener('click', (e) => { const c = e.target.closest('.chip[data-grp]'); if (!c) return; state[c.dataset.grp] = c.dataset.v; apply(); });
  $('#cfReset').addEventListener('click', () => { state.svc = 'all'; state.brand = 'all'; apply(); });
  apply();

  /* ---------- deep links: case-files.html#x5-ppf ---------- */
  function openHash(smooth) {
    const id = decodeURIComponent(location.hash.slice(1)); if (!id) return;
    const el = document.getElementById(id); if (!el || !(el.classList.contains('ct-story') || el.classList.contains('ct-reel'))) return;
    if (el.classList.contains('is-hidden')) { state.svc = 'all'; state.brand = 'all'; apply(); }
    $$('.is-target').forEach((x) => x.classList.remove('is-target'));
    el.classList.add('is-target');
    $$('[data-reveal], [data-wipe]', el).forEach((r) => r.classList.add('is-in'));
    const sec = el.closest('[data-reveal]'); if (sec) sec.classList.add('is-in');
    setTimeout(() => AGP.scrollToEl(el, -90), smooth ? 0 : 150);
  }
  $('#cfIndex').addEventListener('click', (e) => { const a = e.target.closest('a'); if (!a) return; e.preventDefault(); history.replaceState(null, '', '#' + a.dataset.id); openHash(true); });
  addEventListener('hashchange', () => openHash(true));

  AGP.jsonld({ '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Portfolio | Argentum Bespoke Motorworks', hasPart: all.map((p) => ({ '@type': 'CreativeWork', name: p.car, description: p.problem, url: `case-files.html#${p.id}` })) });

  AGP.boot(() => { AGP.reveal(); openHash(false); });
})();
