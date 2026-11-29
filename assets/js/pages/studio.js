/* About Argentum (studio.html): project count, milestone rail, today's hours. */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);

  const cc = $('#caseCount'); if (cc && window.AG && AG.PROJECTS) cc.textContent = AG.PROJECTS.length;

  /* milestones: native swipe, arrows and mouse drag */
  /* milestones: the section pins and the timeline slides sideways as you scroll down (swipe rail if reduced motion) */
  const msSec = $('#milestones'), msTrack = $('#msTrack'), msBar = $('#msBar');
  const msReduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!msSec || msReduce) AGP.rail(msTrack, { prev: $('#msPrev'), next: $('#msNext'), bar: msBar });
  else {
    msSec.classList.add('is-pinned');
    let shift = 0, cur = 0;
    const size = () => {
      shift = Math.max(0, msTrack.scrollWidth - msTrack.clientWidth);
      msSec.style.height = (innerHeight + shift * 1.1) + 'px';
    };
    size(); addEventListener('resize', size); addEventListener('load', size); setTimeout(size, 800);
    const step = (dir) => { const r = msSec.getBoundingClientRect(); const run = msSec.offsetHeight - innerHeight; const per = run / Math.max(1, msTrack.children.length - 1); const y = scrollY + r.top + Math.max(0, Math.min(run, -r.top + dir * per)); window.__lenis ? window.__lenis.scrollTo(y) : scrollTo({ top: y, behavior: 'smooth' }); };
    const pv = $('#msPrev'), nx = $('#msNext'); if (pv) pv.addEventListener('click', () => step(-1)); if (nx) nx.addEventListener('click', () => step(1));
    const loop = () => {
      const r = msSec.getBoundingClientRect(); const run = msSec.offsetHeight - innerHeight;
      if (r.bottom > 0 && r.top < innerHeight && run > 0) {
        const p = Math.min(1, Math.max(0, -r.top / run));
        cur += (p - cur) * 0.14; if (Math.abs(p - cur) < 0.0005) cur = p;
        msTrack.style.transform = `translate3d(${(-shift * cur).toFixed(1)}px, 0, 0)`;
        if (msBar) msBar.style.transform = `scaleX(${Math.max(0.06, cur).toFixed(3)})`;
        [...msTrack.children].forEach((li, i, a) => li.classList.toggle('is-passed', cur >= i / Math.max(1, a.length - 1) - 0.02));
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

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
