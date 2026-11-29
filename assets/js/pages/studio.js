/* About Argentum (studio.html): project count, milestone rail, today's hours. */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);

  const cc = $('#caseCount'); if (cc && window.AG && AG.PROJECTS) cc.textContent = AG.PROJECTS.length;

  /* milestones: native swipe, arrows and mouse drag */
  AGP.rail($('#msTrack'), { prev: $('#msPrev'), next: $('#msNext'), bar: $('#msBar') });

  /* today's hours from the shared weekly map (core.js) */
  const th = $('#todayHours');
  if (th && AG.HOURS) {
    const h = AG.HOURS[new Date().getDay()];
    th.textContent = h ? `Open ${h[0]} – ${h[1]}` : 'Closed today';
  }

  /* Google links built from the business name */
  const name = encodeURIComponent(AG.BIZ.name + ' Durban');
  const gr = $('#gRead'), gw = $('#gWrite');
  if (gr) gr.href = `https://www.google.com/search?q=${name}+reviews`;
  if (gw) gw.href = `https://www.google.com/search?q=${name}+write+a+review`;

  AGP.jsonld({ '@context': 'https://schema.org', '@type': 'AboutPage', name: 'About Argentum', about: { ...AGP.business(), founder: { '@type': 'Person', name: AG.BIZ.founder, jobTitle: 'Founder & Managing Director' } } });
})();
