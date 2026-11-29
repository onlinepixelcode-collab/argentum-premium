/* Trusted by: one project per dealer partner (from AG.PROJECTS) and account links. */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const { esc, pad, days, ICON } = AGP;
  const work = AG.BIZ.partners.map((partner) => AG.PROJECTS.find((p) => p.partner === partner)).filter(Boolean);

  $('#work').innerHTML = work.map((p, i) => {
    const c = AGP.cover(p);
    const top = c
      ? `<a class="ct-work__top" href="case-files.html#${p.id}" aria-label="Open the ${esc(p.car)} case file"><img src="${c.src}" alt="${esc(c.alt)}" loading="lazy"></a>`
      : `<div class="ct-work__top ct-work__top--text"><span class="num" aria-hidden="true">${pad(i + 1)}</span><p>${p.reel ? 'Filmed for Instagram. Watch the reel below.' : 'Stills and reel coming soon.'}</p></div>`;
    return `<article>
      ${top}
      <div class="ct-work__b">
        <span class="ct-label"><span class="n">${pad(i + 1)}</span> · For ${esc(p.partner)}</span>
        <h3>${esc(p.car)}</h3>
        <p>${esc(p.problem)}</p>
        <ol class="ct-list">${p.steps.map((s, k) => `<li data-n="${pad(k + 1)}">${esc(s)}</li>`).join('')}</ol>
        <p class="ct-count">${days(p.days)}</p>
        <div class="btn-row">
          <a class="btn btn--sm" href="case-files.html#${p.id}"><span>Case file</span></a>
          ${p.reel ? `<a class="btn btn--sm btn--solid" href="${p.reel}" target="_blank" rel="noopener"><span>Watch the reel</span>${ICON.arrowUR}</a>` : ''}
        </div>
      </div>
    </article>`;
  }).join('');

  $('#acctMail').href = `mailto:${AG.BIZ.email}?subject=${encodeURIComponent('Dealer & fleet account enquiry')}`;
  if (window.AGStore && AGStore.waLink) $('#acctWa').href = AGStore.waLink('Hi Argentum, I would like to discuss a dealer / fleet account.');

  AGP.jsonld({ '@context': 'https://schema.org', ...AGP.business(), knowsAbout: ['Paint protection film', 'Ceramic coating', 'Paint correction'], description: 'Dealer partners: ' + AG.BIZ.partners.join(', ') });
  AGP.boot(() => AGP.reveal());
})();
