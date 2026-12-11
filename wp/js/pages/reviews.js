/* Client reviews: the real Google review(s) from AG.REVIEWS and the Google links.
   Nothing here is written by us: only reviews present in data.js are shown. */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const { esc } = AGP;
  const B = AG.BIZ;
  const r = (AG.REVIEWS || [])[0];

  const q = encodeURIComponent(B.name + ' Durban');
  $('#gRead').href = `https://www.google.com/search?q=${q}+reviews`;
  ['#gWrite', '#gWrite2'].forEach((s) => { const a = $(s); if (a) a.href = `https://www.google.com/search?q=${q}`; });

  if (!r) { const s = $('#spot'); if (s) s.innerHTML = '<p class="ct-rvq">Reviews <em>coming soon.</em></p>'; return; }

  const star = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.5l2.8 6.3 6.9.6-5.2 4.6 1.6 6.8L12 17.2l-6.1 3.6 1.6-6.8-5.2-4.6 6.9-.6z"/></svg>';
  $('#rvStars').innerHTML = star.repeat(Math.max(0, Math.min(5, r.stars || 5)));
  $('#rvStars').setAttribute('aria-label', `Rated ${r.stars} out of 5 stars`);

  /* first sentence in roman, the rest in italic accent */
  const parts = r.text.split(/(?<=[.!?])\s+/);
  const first = parts.shift();
  $('#rvQuote').innerHTML = `<p>“${esc(first)}${parts.length ? ` <em>${esc(parts.join(' '))}</em>` : ''}”</p>`;
  $('#rvName').textContent = r.name;
  $('#rvAv').textContent = r.name.split(' ').map((x) => x[0]).join('').slice(0, 2);

  /* Review JSON-LD for the real review only (no aggregate rating from a single review) */
  AGP.jsonld({ '@context': 'https://schema.org', ...AGP.business(),
    review: AG.REVIEWS.map((x) => ({ '@type': 'Review', author: { '@type': 'Person', name: x.name }, reviewRating: { '@type': 'Rating', ratingValue: x.stars, bestRating: 5 }, reviewBody: x.text, publisher: { '@type': 'Organization', name: x.source || 'Google' } })) });
})();
