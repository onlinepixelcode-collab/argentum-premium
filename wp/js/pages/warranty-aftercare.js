/* Warranty & aftercare: guide tabs (keyboard, #hash deep link), certificate seal,
   and the maintenance schedule line drawn on scroll. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const { pad } = AGP;
  const G = [
    { id: 'ppf', tab: 'PPF', k: 'Paint protection film', img: 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/photo/matte-headlight.jpg', alt: 'Thin lines of light tracing the bonnet and headlight of a dark sports car',
      week: [['48 h', 'Keep it dry. The film adhesive is still settling.'], ['7 days', 'No washing. Small haze or moisture spots clear as the film cures.'], ['30 days', 'Avoid pressure washing near film edges.']],
      dos: ['Hand wash with a pH-neutral shampoo and a soft mitt', 'Remove bird droppings, sap and insects promptly', 'Let sun or warm water heal light swirls in the top coat', 'Keep a pressure washer at least 30 cm from edges'],
      donts: ['Automatic brush car washes', 'Abrasive polishes or cutting compounds on the film', 'Picking at or lifting an edge: call us instead', 'Solvent-based tar removers straight on the film'] },
    { id: 'ceramic', tab: 'Ceramic', k: 'Ceramic coatings', img: 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/photo/beading-red.jpg', alt: 'Water droplets beaded across glossy red bodywork',
      week: [['24 h', 'Keep the car dry and out of rain if you can.'], ['7 days', 'No soaps or chemicals while the coating hardens.'], ['2 weeks', 'Full hardness. Normal washing from here.']],
      dos: ['Two-bucket hand wash with a pH-neutral shampoo', 'Rinse first to lift grit before the mitt touches paint', 'Dry with a clean, plush microfibre towel', 'Book a maintenance wash every three months'],
      donts: ['Automatic brush washes', 'Waxes or sealants over the coating', 'Washing in direct midday sun', 'Leaving water spots to dry on the paint'] },
    { id: 'wrap', tab: 'Wraps', k: 'Vinyl wraps', img: 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/photo/m4-matte.jpg', alt: 'Matte black performance coupé parked in front of a workshop',
      week: [['48 h', 'Let the vinyl settle. Avoid long drives on dirt roads.'], ['7 days', 'No washing while the adhesive reaches full bond.'], ['30 days', 'Keep pressure washers well away from seams and edges.']],
      dos: ['Hand wash with a wrap-safe, pH-neutral shampoo', 'Clean fuel spills off the vinyl straight away', 'Park in shade or under cover where possible', 'Use matte-specific products on matte and satin films'],
      donts: ['Polish or wax on matte or satin finishes', 'Pressure washing directly at edges or seams', 'Scrapers or ice scrapers on the film', 'Automatic brush washes'] },
    { id: 'interior', tab: 'Interior & glass', k: 'Glass, lights & interior', img: 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/photo/interior-tan.jpg', alt: 'Tan leather sports seats and dashboard of a performance car',
      week: [['24 h', 'Glass coating: keep glass dry and avoid the wipers.'], ['48 h', 'Leather coating: avoid spills and wet clothing on seats.'], ['7 days', 'Smoked light film: no pressure washing near the lights.']],
      dos: ['Wipe leather with a damp microfibre and a pH-neutral interior cleaner', 'Let rain bead off coated glass at speed', 'Replace worn wiper blades to protect the coating', 'Clean light film with shampoo and a soft cloth only'],
      donts: ['Harsh solvents, silicone dressings or magic erasers on leather', 'Running wipers on dry, dusty glass', 'Ammonia glass cleaners on tinted or coated glass', 'Abrasive pads on smoked light film'] },
  ];
  const li = (x) => `<li>${x}</li>`;
  $('#gTabs').innerHTML = G.map((g, i) => `<button class="chip" type="button" role="tab" id="t-${g.id}" aria-controls="p-${g.id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${g.tab}</button>`).join('');
  $('#gPanels').innerHTML = G.map((g, i) => `<div class="ct-guide" role="tabpanel" id="p-${g.id}" aria-labelledby="t-${g.id}" ${i ? 'hidden' : ''} tabindex="0">
      <figure class="media media--tall"><img src="${g.img}" alt="${g.alt}" loading="lazy"></figure>
      <div>
        <span class="ct-label"><span class="n">${pad(i + 1)}</span> · Aftercare guide</span>
        <h3 style="margin-top:14px">${g.k}</h3>
        <ul class="ct-week" aria-label="The first weeks">${g.week.map(([t, d]) => `<li><b>${t}</b><span>${d}</span></li>`).join('')}</ul>
        <div class="ct-dodont">
          <div><span class="ct-label">Do</span><ul class="ct-list" style="margin-top:12px">${g.dos.map(li).join('')}</ul></div>
          <div class="is-no"><span class="ct-label">Avoid</span><ul class="ct-list" style="margin-top:12px">${g.donts.map(li).join('')}</ul></div>
        </div>
        <div class="btn-row"><a class="btn btn--solid btn--sm" href="/reserve/?service=detailing&amp;pkg=det-decon"><span>Book a maintenance wash</span></a><button class="btn btn--sm" type="button" data-chat><span>Ask about ${g.tab.toLowerCase()}</span></button></div>
      </div>
    </div>`).join('');

  const tabs = $$('#gTabs [role=tab]');
  const select = (t, focus) => {
    tabs.forEach((x) => {
      const on = x === t; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1;
      const p = document.getElementById(x.getAttribute('aria-controls')); p.hidden = !on;
      if (on && !AGP.RM) { p.classList.remove('is-anim'); void p.offsetWidth; p.classList.add('is-anim'); }
    });
    if (focus) t.focus();
    AGP.resize();
  };
  tabs.forEach((t) => t.addEventListener('click', () => select(t)));
  $('#gTabs').addEventListener('keydown', (e) => {
    const i = tabs.indexOf(document.activeElement); if (i < 0) return;
    const m = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (e.key === 'Home') { e.preventDefault(); select(tabs[0], true); }
    else if (e.key === 'End') { e.preventDefault(); select(tabs[tabs.length - 1], true); }
    else if (m) { e.preventDefault(); select(tabs[(i + m + tabs.length) % tabs.length], true); }
  });
  const pre = tabs.find((t) => t.id === 't-' + location.hash.slice(1)); if (pre) { select(pre); setTimeout(() => AGP.scrollToEl($('#guides'), -40), 200); }

  /* certificate seal (gauge motif from the logo), fills when seen */
  const seal = $('#certSeal');
  if (seal && AGUI.gaugeSVG) {
    seal.innerHTML = AGUI.gaugeSVG({ ticks: true });
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { setTimeout(() => AGUI.setGauge(seal, 1), 400); io.disconnect(); } }, { threshold: .5 });
    io.observe(seal);
  }

  /* schedule: line fills as the section scrolls past, stops light up */
  const sched = $('#sched'), fill = $('#schedFill'), stops = $$('#sched li:not(.ct-sched__line)');
  const vertical = () => innerWidth <= 1000;
  const draw = () => {
    const r = sched.getBoundingClientRect(), vh = innerHeight;
    const p = AGP.RM ? 1 : Math.max(0, Math.min(1, (vh * .8 - r.top) / (r.height + vh * .3)));
    fill.style.transform = vertical() ? `scaleY(${p})` : `scaleX(${p})`;
    stops.forEach((s, i) => s.classList.toggle('is-on', p >= i / (stops.length - 1) - .02));
  };
  addEventListener('scroll', draw, { passive: true }); addEventListener('resize', draw); draw();

  AGP.jsonld({ '@context': 'https://schema.org', '@type': 'WebPage', name: 'Warranty & aftercare', about: AGP.business(), mainEntity: { '@type': 'WarrantyPromise', durationOfWarranty: { '@type': 'QuantitativeValue', value: 1, unitCode: 'ANN' }, warrantyScope: 'Workmanship and materials on all Argentum services' } });
})();
