/* Services overview: index rows, PPF vs ceramic vs wrap table, and a one-question helper */
(function () {
  'use strict';
  const { $, $$ } = window.AGUI;
  const { esc, ARROW, dayRange, refresh } = window.AGSVC;
  const S = AG.SERVICES;
  const fromTxt = (s) => { const v = AG.minPrice(s); return v ? ['From', AG.fmt(v)] : ['Quoted', 'On inspection']; };
  const THUMB = { ppf: 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/img/x5-black.jpg', ceramic: 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/img/m3-front.jpg', wrap: 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/photo/fin-huracan.jpg', detailing: 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/img/range-rover.jpg', aesthetics: 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/photo/interior-tan.jpg' };
  const LINE = { ppf: 'Paint protection film', ceramic: 'Ceramic coatings', wrap: 'Vinyl wraps', detailing: 'Detailing & correction', aesthetics: 'Glass, lights & interior' };

  /* ---------- index ---------- */
  const list = $('#svList');
  if (list) {
    list.innerHTML = S.map((s, i) => { const [k, v] = fromTxt(s); return `<li><a class="srow" href="${s.slug}" data-reveal style="--d:${i * 60}ms">
      <span class="mono">0${i + 1}</span>
      <h3>${esc(LINE[s.id] || s.name)}</h3>
      <p>${esc(s.blurb)}</p>
      <span class="price"><span class="mono">${k}</span><b>${v}</b></span>
      <span class="thumb"><img src="${THUMB[s.id] || s.img}" alt="" loading="lazy"></span>
    </a></li>`; }).join('');
  }

  /* ---------- comparison ---------- */
  const cmp = $('#cmp');
  if (cmp) {
    const range = (s) => {
      const vals = []; let from = false;
      s.packages.forEach((p) => AG.SIZES.forEach((z) => { const v = AG.priceOf(p, z.id); if (v > 0) vals.push(v); if (AG.isFrom(p, z.id)) from = true; }));
      if (!vals.length) return 'Quoted after inspection';
      const lo = Math.min(...vals), hi = Math.max(...vals);
      return lo === hi ? `From ${AG.fmt(lo)}` : `${AG.fmt(lo)} – ${AG.fmt(hi)}${from ? '*' : ''}`;
    };
    const m = (n) => `<span class="meter" role="img" aria-label="${n} out of 5">${[1, 2, 3, 4, 5].map((k) => `<i class="${k <= n ? 'on' : ''}"></i>`).join('')}</span><br>`;
    const ppf = AG.service('ppf'), cer = AG.service('ceramic'), wr = AG.service('wrap');
    const ROWS = [
      ['Stone-chip protection', [m(5) + 'A urethane barrier, the only true chip stopper', m(1) + 'Adds hardness, but will not stop a stone', m(3) + 'Shields against light chips and scuffs']],
      ['Look', ['Invisible, keeps the factory colour and gloss', 'Deeper gloss and a glassy, slick finish', 'A new colour in gloss, satin or matte']],
      ['Water and dirt', [m(3) + 'Good; best with film ceramic on top', m(5) + 'Excellent beading and easy washing', m(3) + 'Good with the right care products']],
      ['Self-healing', ['Yes, light swirls heal with warmth', 'No', 'No']],
      ['Lifespan', ['Many years with proper care', 'Years, longer at higher levels', 'Several years; fully removable']],
      ['Time in workshop', [dayRange(ppf), dayRange(cer), 'About 5 days']],
    ];
    cmp.innerHTML = `<caption class="sr-only">Paint protection film, ceramic coating and vinyl wrap compared</caption>
      <thead><tr><th scope="col"><span class="sr-only">Feature</span></th>${[['PPF', ppf], ['Ceramic', cer], ['Vinyl wrap', wr]].map(([n, s]) => `<th scope="col">${n}<small>${esc(s.tag)}</small></th>`).join('')}</tr></thead>
      <tbody>${ROWS.map(([k, v]) => `<tr><th scope="row">${k}</th>${v.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}
        <tr><th scope="row">Price</th>${[ppf, cer, wr].map((s) => `<td><b>${range(s)}</b></td>`).join('')}</tr>
        <tr><th scope="row"><span class="sr-only">More</span></th>${[ppf, cer, wr].map((s) => `<td><a class="link-u" href="${s.slug}">Explore ${esc(s.short)}</a></td>`).join('')}</tr></tbody>`;
    const n = cmp.closest('.wrap').querySelector('.note-s');
    if (n) n.textContent += ' *Full-body PPF on a large SUV is a from price.';
  }

  /* ---------- helper ---------- */
  const chips = $('#helpChips'), res = $('#helpRes');
  if (chips && res) {
    const OPTS = [
      { k: 'Stone chips', svc: 'ppf', why: 'Only film physically stops a stone. A full front covers the panels that take the hits.', pkg: 'ppf-full-front' },
      { k: 'Gloss and easy washing', svc: 'ceramic', why: 'A ceramic layer adds depth and makes water and dirt slide off. Premier adds a proper correction first.', pkg: 'cer-premier' },
      { k: 'A new colour', svc: 'wrap', why: 'A cast vinyl wrap changes the colour completely and keeps the original paint safe underneath.', pkg: 'wrap-premium' },
      { k: 'Swirls and dull paint', svc: 'detailing', why: 'Machine correction removes swirls and haze. We inspect and take paint readings before we quote.', pkg: 'det-correction' },
      { k: 'Glass, lights and interior', svc: 'aesthetics', why: 'Smoked lights, glass coating and leather protection, each usually done in a day.', pkg: 'aes-leather' },
    ];
    chips.innerHTML = OPTS.map((o, i) => `<button type="button" class="chip" data-i="${i}" aria-pressed="${i === 0}">${esc(o.k)}</button>`).join('');
    const show = (i) => {
      const o = OPTS[i], s = AG.service(o.svc), p = AG.pkg(o.pkg);
      $$('[data-i]', chips).forEach((b) => b.setAttribute('aria-pressed', +b.dataset.i === i));
      const v = AG.priceOf(p, 'sedan');
      const [k, from] = fromTxt(s);
      const name = (LINE[s.id] || s.name).split(' ');
      const last = name.pop();
      res.innerHTML = `<span class="mono">Our suggestion</span>
        <h3>${esc(name.join(' '))} <em>${esc(last)}</em></h3>
        <p>${esc(o.why)}</p>
        <ul class="facts">
          <li><span>${esc(p.name.replace(/^PPF — /, 'PPF, '))}</span><span>${p.quote || !v ? 'On inspection' : (AG.isFrom(p, 'sedan') ? 'From ' : '') + AG.fmt(v)}</span></li>
          <li><span>Service ${k.toLowerCase()}</span><span>${from}</span></li>
          <li><span>Time in workshop</span><span>${dayRange(s)}</span></li>
        </ul>
        <div class="btn-row"><a class="btn btn--solid" href="${s.slug}"><span>Explore ${esc(s.short)}</span>${ARROW}</a><button class="btn" type="button" data-chat>Ask the Concierge</button></div>`;
    };
    chips.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) show(+b.dataset.i); });
    show(0);
  }
  refresh();
})();
