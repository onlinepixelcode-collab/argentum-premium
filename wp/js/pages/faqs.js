/* FAQs: every answer from the knowledge base, grouped by topic, as accordions + FAQPage JSON-LD. */
(function () {
  const KB = window.AGKB; const box = document.getElementById('fqGroups'); if (!KB || !box) return;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const groups = KB.GROUPS.map((g) => ({ ...g, items: KB.ITEMS.filter((f) => f.g === g.id) })).filter((g) => g.items.length);
  box.innerHTML = groups.map((g, gi) => `
    <div class="split split--top" id="faq-${g.id}" style="${gi ? 'margin-top:clamp(56px,7vw,96px)' : ''}">
      <div><p class="eyebrow" data-reveal><span class="n">${String(gi + 1).padStart(2, '0')}</span><span class="rule"></span>${esc(g.name)}</p></div>
      <div class="acc" data-reveal>${g.items.map((f, i) => `<div class="acc__item${gi === 0 && i === 0 ? ' is-open' : ''}"><h3 class="acc__h"><button class="acc__q" type="button">${esc(f.q)}</button></h3><div class="acc__a"><div><p>${esc(f.a)}</p></div></div></div>`).join('')}</div>
    </div>`).join('');
  if (window.AGUI && AGUI.accordions) AGUI.accordions(box);
  const jump = document.getElementById('fqJump');
  if (jump) jump.innerHTML = groups.map((g) => `<a class="chip" href="#faq-${g.id}">${esc(g.name)}</a>`).join('');
  const ld = document.createElement('script'); ld.type = 'application/ld+json';
  ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: KB.ITEMS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
  document.head.appendChild(ld);
  if (window.AGUI && AGUI.refreshScroll) AGUI.refreshScroll();
})();
