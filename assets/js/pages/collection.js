/* The Collection: finished builds with real photographs, brand/service filters,
   a horizontal showroom (swipe, drag, arrows) with a counter, and a ledger. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const { esc, pad, days, svcName, svcFull, ICON, ORDER } = AGP;

  const builds = AG.PROJECTS.filter((p) => AGP.photos(p).length);
  const state = { brand: 'all', svc: 'all' };
  const brands = ['all', ...Array.from(new Set(builds.map((p) => p.brand)))];
  const svcs = ['all', ...Array.from(new Set(builds.flatMap((p) => p.services))).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))];
  const chip = (grp, v, l) => `<button class="chip" type="button" data-grp="${grp}" data-v="${esc(v)}" aria-pressed="${state[grp] === v}">${esc(l)}</button>`;
  $('#fBrand').innerHTML = brands.map((b) => chip('brand', b, b === 'all' ? 'All' : b)).join('');
  $('#fSvc').innerHTML = svcs.map((s) => chip('svc', s, s === 'all' ? 'All' : svcName(s))).join('');
  $('#heroN').textContent = `${builds.length} builds`;

  /* ledger: facts from the data, nothing invented */
  const total = builds.reduce((a, p) => a + p.days, 0);
  const L = [[builds.length, 'Finished builds in the collection'], [new Set(builds.map((p) => p.brand)).size, 'Marques on the floor'], [total, 'Workshop days of work shown here'], [builds.filter((p) => p.services.includes('ppf')).length, 'Wrapped in paint protection film']];
  $('#ledger').innerHTML = L.map(([n, t], i) => `<li data-reveal style="--d:${i * 80}ms"><span class="num">${n}</span><p>${t}</p></li>`).join('');

  const track = $('#showTrack');
  let count = 0;
  const hud = (p) => {
    if (!count) { $('#hudN').textContent = '00'; return; }
    $('#hudN').textContent = pad(Math.min(count, Math.max(1, Math.round(p * (count - 1)) + 1)));
  };
  const update = AGP.rail(track, { prev: $('#showPrev'), next: $('#showNext'), bar: $('#showBar'), onMove: hud });

  function render() {
    const list = builds.filter((p) => (state.brand === 'all' || p.brand === state.brand) && (state.svc === 'all' || p.services.includes(state.svc)));
    count = list.length;
    $$('#colFilters .chip').forEach((c) => c.setAttribute('aria-pressed', String(state[c.dataset.grp] === c.dataset.v)));
    $('#colCount').innerHTML = `<b>${pad(list.length)}</b> of ${pad(builds.length)} builds`;
    $('#hudT').textContent = pad(list.length);
    if (!list.length) {
      track.innerHTML = `<div class="ct-show__empty"><h3>No finished builds match yet.</h3><p>Some projects only have reels so far. You will find them in the portfolio.</p><div class="btn-row" style="margin-top:22px"><a class="btn btn--sm" href="case-files.html#reels"><span>Portfolio</span></a></div></div>`;
    } else {
      track.innerHTML = list.map((p, i) => {
        const c = AGP.cover(p);
        return `<a class="tile" href="case-files.html#${p.id}" aria-label="${esc(p.car)}: ${esc(p.services.map(svcFull).join(', '))}. Open the case file">
          <img src="${c.src}" alt="${esc(c.alt)}" loading="${i < 3 ? 'eager' : 'lazy'}" draggable="false">
          ${p.partner ? `<span class="ct-tag ct-tag--photo">${esc(p.partner)}</span>` : ''}
          <span class="tile__steps" aria-hidden="true"><ol>${p.steps.slice(0, 5).map((s) => `<li>${esc(s)}</li>`).join('')}</ol><span>Case file ${ICON.arrow}</span></span>
          <span class="tile__cap"><span class="mono"><span>${pad(i + 1)} · ${p.services.map(svcName).join(' · ')}</span><span>${days(p.days)}</span></span><h3>${esc(p.car)}</h3></span>
        </a>`;
      }).join('') + `<div class="ct-show__end"><span class="mono muted">Next in line</span><h3>Your car, <em>next.</em></h3><a class="btn btn--solid btn--sm" href="reserve.html" style="align-self:flex-start"><span>Reserve a slot</span>${ICON.arrow}</a></div>`;
    }
    track.scrollLeft = 0;
    if (update) update();
    AGP.reveal();
  }

  $('#colFilters').addEventListener('click', (e) => {
    const c = e.target.closest('.chip[data-grp]'); if (!c) return;
    state[c.dataset.grp] = c.dataset.v; render();
  });
  render();

  AGP.jsonld({ '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'The Collection | Previous builds', about: builds.map((p) => ({ '@type': 'CreativeWork', name: p.car, description: p.problem })) });
  AGP.boot(() => { AGP.reveal(); if (update) update(); });
})();
