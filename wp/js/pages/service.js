/* ==========================================================================
   ARGENTUM PREMIUM: shared behaviour for the service pages, Services and Pricing
   Contracts (all optional, per page):
     body[data-service]      service id from AG.SERVICES
     [data-from]             "From R…" for the service (data-from="num" gives the number only; data-svc picks another service)
     [data-days]             time in workshop for the service ("1–5 days")
     [data-faq]              FAQ accordion + FAQPage JSON-LD (data-faq="ppf,general", data-general="3")
   Exposes window.AGSVC with small helpers for the page scripts.
   ========================================================================== */
window.AGSVC = (function () {
  'use strict';
  const { $, $$, RM } = window.AGUI;
  const svcId = document.body.dataset.service;
  const svc = svcId ? AG.service(svcId) : null;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
  const scrollToEl = (el, off = 0) => {
    if (!el) return;
    if (window.__lenis) window.__lenis.scrollTo(el, { offset: off });
    else window.scrollTo({ top: el.getBoundingClientRect().top + scrollY + off, behavior: RM ? 'auto' : 'smooth' });
  };
  const daysTxt = (n) => `${n} day${n > 1 ? 's' : ''}`;
  const dayRange = (s) => { const d = s.packages.map((p) => p.days); const lo = Math.min(...d), hi = Math.max(...d); return lo === hi ? daysTxt(lo) : `${lo}–${hi} days`; };

  /* size chips: returns the HTML; pages handle the clicks */
  const sizeChips = (cur) => AG.SIZES.map((s) => `<button type="button" class="chip" data-size="${s.id}" aria-pressed="${s.id === cur}" title="${esc(s.hint)}">${esc(s.label)}</button>`).join('');
  const sizeLabel = (id) => (AG.SIZES.find((s) => s.id === id) || {}).label || '';

  /* re-run reveals and resize smooth scroll after rendering */
  const refresh = () => { if (window.AGUI.refreshScroll) window.AGUI.refreshScroll(); };

  function prices() {
    $$('[data-from]').forEach((el) => {
      const s = AG.service(el.dataset.svc || svcId); if (!s) return;
      const v = AG.minPrice(s);
      if (!v) { el.textContent = el.dataset.from === 'num' ? 'On inspection' : 'Quoted after inspection'; return; }
      el.textContent = el.dataset.from === 'num' ? AG.fmt(v) : 'From ' + AG.fmt(v);
    });
    $$('[data-days]').forEach((el) => { const s = AG.service(el.dataset.svc || svcId); if (s) el.textContent = dayRange(s); });
  }

  function faqs() {
    $$('[data-faq]').forEach((box) => {
      const groups = (box.dataset.faq || svcId + ',general').split(',');
      const list = AG.FAQS.filter((f) => groups.includes(f.g));
      const gMax = +box.dataset.general || 3; let gc = 0;
      const items = list.filter((f) => f.g !== 'general' || gc++ < gMax);
      box.innerHTML = `<div class="acc">${items.map((f, i) => `<div class="acc__item${i === 0 ? ' is-open' : ''}"><button class="acc__q" type="button">${esc(f.q)}</button><div class="acc__a"><div><p>${esc(f.a)}</p></div></div></div>`).join('')}</div>`;
      window.AGUI.accordions(box);
      const ld = document.createElement('script'); ld.type = 'application/ld+json';
      ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: items.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
      document.head.appendChild(ld);
    });
  }

  function serviceLD() {
    if (!svc) return;
    const B = AG.BIZ;
    const offers = svc.packages.filter((p) => AG.priceOf(p, 'hatch') > 0).map((p) => ({ '@type': 'Offer', name: p.name, priceCurrency: 'ZAR', price: AG.priceOf(p, 'hatch') }));
    const ld = { '@context': 'https://schema.org', '@type': 'Service', name: svc.name, serviceType: svc.name, description: svc.blurb, areaServed: ['Durban', 'Umhlanga', 'Ballito', 'KwaZulu-Natal'],
      provider: { '@type': 'AutoRepair', name: B.name, telephone: B.phoneIntl, email: B.email, address: { '@type': 'PostalAddress', streetAddress: '83 Intersite Avenue, Unit 11, Flamingo Business Park', addressLocality: 'Durban', postalCode: '4001', addressCountry: 'ZA' } } };
    if (offers.length) ld.offers = offers;
    const s = document.createElement('script'); s.type = 'application/ld+json'; s.textContent = JSON.stringify(ld); document.head.appendChild(s);
  }

  /* in-page anchors created before or after core.js bound Lenis */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-jump]'); if (!a) return;
    const t = document.querySelector(a.getAttribute('href')); if (!t) return;
    e.preventDefault(); scrollToEl(t, -20);
  });

  prices(); faqs(); serviceLD();
  return { esc, ARROW, scrollToEl, sizeChips, sizeLabel, daysTxt, dayRange, refresh, svc, svcId };
})();
