/* Gallery: finishes mood board (licensed photography), finish tabs with counts,
   #hash deep links, keyboard tab navigation and a full-screen viewer. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const { esc, pad } = AGP;
  const TAGS = ['All', 'PPF', 'Ceramic', 'Wraps', 'Detailing', 'Interior', 'Workshop'];
  const photos = AGP.PHOTOS.slice();
  let tag = 'All';
  try { const h = decodeURIComponent(location.hash.slice(1)).toLowerCase(); const f = TAGS.find((t) => t.toLowerCase() === h); if (f) tag = f; } catch (e) {}
  const count = (t) => (t === 'All' ? photos.length : photos.filter((p) => p.tags.includes(t)).length);

  $('#gN').textContent = `${photos.length} images`;
  $('#gTabs').innerHTML = TAGS.map((t) => `<button class="chip" type="button" role="tab" aria-selected="${t === tag}" aria-controls="wall" tabindex="${t === tag ? 0 : -1}" data-t="${t}">${t}<sup>${pad(count(t))}</sup></button>`).join('');
  $('#wall').innerHTML = photos.map((p, i) => `<button class="tile${p.land ? ' is-land' : ''}" type="button" data-tags="${p.tags.join(' ')}" data-i="${i}" aria-label="View: ${esc(p.alt)}">
      <img src="${p.src}" alt="${esc(p.alt)}" loading="${i < 6 ? 'eager' : 'lazy'}" width="${p.land ? 1800 : 1350}" height="${p.land ? 1350 : 1800}">
      <span class="tile__no">${pad(i + 1)}</span>
      <span class="tile__cap"><span class="mono">${p.tags[0]}</span><span class="tile__t">${esc(p.alt)}</span></span>
    </button>`).join('');
  $('#wall').setAttribute('role', 'tabpanel');

  const visible = () => $$('#wall .tile:not(.is-hidden)');
  function apply(t, push) {
    tag = t;
    $$('#gTabs [role=tab]').forEach((b) => { const on = b.dataset.t === t; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    $('#gTitle').textContent = t === 'All' ? 'All images' : `${t} images`;
    const tiles = $$('#wall .tile');
    tiles.forEach((el) => el.classList.add('is-off'));
    setTimeout(() => {
      tiles.forEach((el) => el.classList.toggle('is-hidden', !(t === 'All' || el.dataset.tags.split(' ').includes(t))));
      visible().forEach((el, i) => setTimeout(() => el.classList.remove('is-off'), AGP.RM ? 0 : 30 + Math.min(i * 40, 480)));
      $('#gEmpty').classList.toggle('is-on', visible().length === 0);
      AGP.resize();
    }, AGP.RM ? 0 : 260);
    if (push) history.replaceState(null, '', t === 'All' ? location.pathname : '#' + t.toLowerCase());
  }
  $('#gTabs').addEventListener('click', (e) => { const b = e.target.closest('[role=tab]'); if (b && b.dataset.t !== tag) apply(b.dataset.t, true); });
  $('#gTabs').addEventListener('keydown', (e) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
    const tabs = $$('#gTabs [role=tab]'); const i = tabs.indexOf(document.activeElement); if (i < 0) return;
    e.preventDefault();
    const n = e.key === 'Home' ? tabs[0] : e.key === 'End' ? tabs[tabs.length - 1] : tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
    n.focus(); n.click();
  });

  $('#wall').addEventListener('click', (e) => {
    const b = e.target.closest('.tile'); if (!b) return;
    const list = visible();
    AGP.lightbox(list.map((el) => { const p = photos[+el.dataset.i]; return { src: p.src, alt: p.alt, cap: `<b>${esc(p.tags[0])}</b> · ${esc(p.alt)} · Illustrative photography` }; }), list.indexOf(b));
  });

  AGP.jsonld({ '@context': 'https://schema.org', '@type': 'ImageGallery', name: 'Argentum finishes mood board (illustrative photography)', image: photos.map((p) => ({ '@type': 'ImageObject', contentUrl: p.src, description: p.alt })) });
  AGP.boot(() => { if (tag !== 'All') apply(tag, false); });
})();
