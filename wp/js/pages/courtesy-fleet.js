/* ==========================================================================
   ARGENTUM PREMIUM: courtesy fleet
   Fleet grid from AG.FLEET (highest rate first), transmission filter,
   hero carousel (one car at a time, pauses on hover / hidden tab / reduced
   motion) and Service JSON-LD. Ported from the first site's courtesy-fleet.js.
   ========================================================================== */
(function () {
  'use strict';
  const { $, $$ } = AGUI;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const F = AG.FLEET.slice().sort((a, b) => b.rate - a.rate);
  const nm = (c) => c.name.replace(/\s+(Automatic|Auto|Manual)$/i, '');

  /* ---------- grid ---------- */
  $('#flGrid').innerHTML = F.map((c, i) => `<li class="vi-car" data-t="${c.trans}" data-reveal style="--d:${(i % 4) * 70}ms">
      <figure class="media"><img src="${c.img}" alt="${esc(c.name)} courtesy car" loading="lazy" width="1600" height="1000"></figure>
      <div class="vi-car__b">
        <h3>${esc(nm(c))}</h3>
        <span class="spec"><span>${c.trans}</span><span>${c.seats} seats</span></span>
        <div class="vi-car__rate"><span class="num">${AG.fmt(c.rate)}<small>/ day</small></span><span class="mono">From · excl. VAT</span></div>
      </div>
    </li>`).join('');

  $('#flSeg').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    $$('#flSeg button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    $$('.vi-car').forEach((c) => { c.hidden = b.dataset.t !== 'all' && c.dataset.t !== b.dataset.t; });
    AGUI.refreshScroll();
  });

  /* ---------- hero carousel: one photo per car body ---------- */
  const H = F.filter((c, k) => F.findIndex((x) => x.img === c.img) === k);
  const car = $('#flCar');
  car.innerHTML = H.map((c, i) => `<img src="${c.img}" alt="${i === 0 ? esc(c.name) : ''}" class="${i === 0 ? 'is-on' : ''}" width="1600" height="1000"${i ? ' loading="lazy"' : ' fetchpriority="high"'}>`).join('');
  $('#flDots').innerHTML = H.map((c, i) => `<button type="button" aria-label="Show ${esc(nm(c))}" aria-current="${i === 0}"></button>`).join('');
  const imgs = $$('img', car), dots = $$('#flDots button');
  let i = 0;
  const meta = () => { const c = H[i]; $('#flName').textContent = nm(c); $('#flSpec').textContent = `${c.trans} · ${c.seats} seats`; $('#flRate').textContent = AG.fmt(c.rate); };
  const go = (n) => {
    imgs[i].classList.remove('is-on'); imgs[i].alt = '';
    i = (n + H.length) % H.length;
    imgs[i].classList.add('is-on'); imgs[i].alt = H[i].name;
    dots.forEach((d, k) => d.setAttribute('aria-current', String(k === i))); meta();
  };
  meta();
  let timer = null;
  const start = () => { if (!AGUI.RM && !timer) timer = setInterval(() => go(i + 1), 3600); };
  const stop = () => { clearInterval(timer); timer = null; };
  dots.forEach((d, k) => d.addEventListener('click', () => { stop(); go(k); }));
  const show = $('.vi-show');
  show.addEventListener('mouseenter', stop); show.addEventListener('mouseleave', start);
  show.addEventListener('focusin', stop);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  start();

  /* ---------- structured data ---------- */
  const B = AG.BIZ;
  const ld = document.createElement('script'); ld.type = 'application/ld+json';
  ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Service', name: 'Courtesy car hire', serviceType: 'Courtesy car while your vehicle is in the workshop', areaServed: 'Durban',
    provider: { '@type': 'AutoRepair', name: B.name, telephone: B.phoneIntl, email: B.email, address: { '@type': 'PostalAddress', streetAddress: '83 Intersite Avenue, Unit 11, Flamingo Business Park', addressLocality: 'Durban', postalCode: '4001', addressCountry: 'ZA' } },
    offers: F.map((c) => ({ '@type': 'Offer', name: c.name, price: c.rate, priceCurrency: 'ZAR', priceSpecification: { '@type': 'UnitPriceSpecification', price: c.rate, priceCurrency: 'ZAR', unitText: 'DAY', valueAddedTaxIncluded: false } })) });
  document.head.appendChild(ld);

  AGUI.refreshScroll();
})();
