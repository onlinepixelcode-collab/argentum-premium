/* Glass, lights & interior page: treatment rows with live prices from AG */
(function () {
  'use strict';
  const { $ } = window.AGUI;
  const { esc, ARROW, refresh } = window.AGSVC;
  const box = $('#tx'); if (!box) return;
  const p = (id) => AG.pkg(id);
  const T = [
    { name: 'Smoked lights', pkg: p('aes-smoked'), img: 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/photo/headlight-black.jpg', alt: 'Projector headlight on a glossy black car', text: 'Medium smoked film across the headlights and fogs. A darker, sharper face that stays roadworthy.' },
    { name: 'Glass coating', pkg: p('aes-glass'), img: 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/photo/porsche-rain.jpg', alt: 'Rain beading across the grey paintwork of a sports coupé', text: 'A water-repellent layer on the windscreen and side glass. Rain beads up and blows off at speed.' },
    { name: 'Leather and plastics', pkg: p('aes-leather'), img: 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/photo/leather.jpg', alt: 'Close-up of black leather seat bolsters and stitching', text: 'A deep interior clean, then a coating on leather, plastics and trim against spills, dye transfer and UV fade.' },
    { name: 'Wheel coating', quote: true, img: 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/img/m3-wheel.jpg', alt: 'Forged wheel and red brake calliper on a BMW M3 in the Argentum workshop', text: 'Faces and barrels coated so brake dust rinses off instead of baking on. Priced per set after we see the wheels.' },
  ];
  box.innerHTML = T.map((t, i) => {
    const price = t.quote ? '<span class="price"><small>Price</small>On inspection</span>' : `<span class="price"><small>From</small>${AG.fmt(AG.priceOf(t.pkg, 'hatch'))}</span>`;
    const cta = t.quote
      ? '<button class="btn btn--sm" type="button" data-chat>Get a quote</button>'
      : `<a class="btn btn--sm" href="/reserve/?service=aesthetics&amp;pkg=${t.pkg.id}"><span>Reserve</span>${ARROW}</a>`;
    return `<li class="tx__row" data-reveal style="--d:${i * 60}ms">
      <span class="mono">0${i + 1}</span>
      <h3>${esc(t.name)}</h3>
      <div class="tx__thumb"><img src="${t.img}" alt="${esc(t.alt)}" loading="lazy"></div>
      <p>${esc(t.text)}</p>
      <div class="tx__end">${price}${cta}</div>
    </li>`;
  }).join('');
  refresh();
})();
