/* Ceramic page: four levels with size-aware recommendation, comparison table and the water-beading canvas */
(function () {
  'use strict';
  const { $, $$, RM } = window.AGUI;
  const { esc, ARROW, sizeChips, sizeLabel, daysTxt } = window.AGSVC;
  const S = AG.service('ceramic');

  /* ---------- levels ---------- */
  const TIER = { 'cer-deluxe': 'Deluxe', 'cer-premier': 'Premier', 'cer-diamond': 'Diamond', 'cer-platinum': 'Platinum' };
  const ROWS = [
    ['Wash and decontamination', ['Wash and decon', 'Full decon', 'Full decon', 'Full decon']],
    ['Paint enhancement', ['Single-stage polish', 'Two-stage correction', 'Multi-stage correction', 'Multi-stage correction']],
    ['Ceramic on paint', ['Single layer', 'Yes', 'Layered', 'Flagship layered']],
    ['Wheels', ['No', 'Wheel faces', 'No', 'Wheels']],
    ['Glass', ['No', 'No', 'Yes', 'Yes']],
    ['Trim', ['No', 'No', 'Yes', 'Yes']],
    ['Interior', ['No', 'No', 'No', 'Yes']],
  ];
  const cell = (x) => x === 'Yes' ? '<span class="y">Included</span>' : x === 'No' ? '<span class="no" aria-label="Not included">—</span>' : esc(x);
  let size = 'sedan';
  const seg = $('#cerSize'), cards = $('#cerCards'), mx = $('#cerMatrix');
  if (seg && cards) {
    seg.innerHTML = sizeChips(size);
    const render = () => {
      $$('[data-size]', seg).forEach((b) => b.setAttribute('aria-pressed', b.dataset.size === size));
      const rec = S.packages.map((p) => !!(p.recommended && p.recommended.includes(size)));
      cards.innerHTML = S.packages.map((p, i) => `<article class="pkg${rec[i] ? ' is-rec' : ''}">
          <div class="pkg__meta"><span class="mono k">0${i + 1} · ${TIER[p.id]}</span>${rec[i] ? `<span class="tagc tagc--o">Recommended</span>` : ''}</div>
          <h3>${esc(TIER[p.id])}</h3>
          <p class="price">${AG.fmt(AG.priceOf(p, size))}</p>
          <ul>${p.covers.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
          <p class="pkg__meta"><span>${daysTxt(p.days)} in workshop</span></p>
          <a class="btn ${rec[i] ? 'btn--solid' : ''}" href="reserve.html?service=ceramic&pkg=${p.id}&size=${size}"><span>Reserve ${TIER[p.id]}</span>${ARROW}</a>
        </article>`).join('');
      if (mx) mx.innerHTML = `<caption class="sr-only">Ceramic packages compared</caption>
        <thead><tr><th scope="col"><span class="sr-only">Included</span></th>${S.packages.map((p, i) => `<th scope="col" class="${rec[i] ? 'is-rec' : ''}">${TIER[p.id]}</th>`).join('')}</tr></thead>
        <tbody>${ROWS.map(([k, v]) => `<tr><th scope="row">${k}</th>${v.map((x, i) => `<td class="${rec[i] ? 'is-rec' : ''}">${cell(x)}</td>`).join('')}</tr>`).join('')}
        <tr><th scope="row">Time in workshop</th>${S.packages.map((p, i) => `<td class="${rec[i] ? 'is-rec' : ''}">${daysTxt(p.days)}</td>`).join('')}</tr></tbody>
        <tfoot><tr><th scope="row">Price</th>${S.packages.map((p) => `<td>${AG.fmt(AG.priceOf(p, size))}</td>`).join('')}</tr></tfoot>`;
    };
    seg.addEventListener('click', (e) => { const b = e.target.closest('[data-size]'); if (b && b.dataset.size !== size) { size = b.dataset.size; render(); } });
    render();
  }

  /* ---------- water beading ---------- */
  const box = $('#bead'); if (!box) return;
  const cv = $('canvas', box), ctx = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, beads = [], running = false, visible = false, px = -999, py = -999, pvx = 0, pvy = 0, last = 0;
  const sprites = new Map();
  function sprite(r) {
    const key = Math.round(r * 2) / 2; if (sprites.has(key)) return sprites.get(key);
    const s = Math.ceil((key * 2 + 6) * dpr), c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d');
    const R = key * dpr, cx = s / 2, cy = s / 2;
    // contact shadow
    let gr = g.createRadialGradient(cx + R * .25, cy + R * .35, R * .2, cx + R * .25, cy + R * .35, R * 1.25);
    gr.addColorStop(0, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(cx + R * .25, cy + R * .35, R * 1.25, 0, 7); g.fill();
    // lens body: dark core, brighter rim
    gr = g.createRadialGradient(cx - R * .2, cy - R * .25, R * .1, cx, cy, R);
    gr.addColorStop(0, 'rgba(10,12,14,.55)'); gr.addColorStop(.7, 'rgba(40,44,50,.35)'); gr.addColorStop(.93, 'rgba(200,210,220,.32)'); gr.addColorStop(1, 'rgba(255,255,255,.08)');
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
    // caustic crescent (light focused through the drop)
    g.save(); g.beginPath(); g.arc(cx, cy, R * .82, 0, 7); g.clip();
    gr = g.createRadialGradient(cx + R * .45, cy + R * .5, 0, cx + R * .45, cy + R * .5, R * .7);
    gr.addColorStop(0, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); g.restore();
    // specular highlight from the studio light strip
    g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.ellipse(cx - R * .35, cy - R * .42, Math.max(.6, R * .26), Math.max(.4, R * .16), -0.6, 0, 7); g.fill();
    sprites.set(key, c); return c;
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  function addBead(x, y, r) { beads.push({ x, y, r, vx: 0, vy: 0 }); }
  function mist(cx, cy, spread, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * spread;
      const t = Math.random(); const r = t < .7 ? rnd(1.2, 3.4) : t < .95 ? rnd(3.4, 6.5) : rnd(6.5, 10);
      addBead(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r);
    }
  }
  function seed() { beads = []; const n = Math.min(520, Math.round(W * H / 1500)); for (let i = 0; i < n; i++) { const t = Math.random(); addBead(rnd(0, W), rnd(0, H), t < .65 ? rnd(1.2, 3.6) : t < .93 ? rnd(3.6, 7) : rnd(7, 11)); } }
  function resize() {
    const b = box.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    W = b.width; H = b.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    sprites.clear(); seed(); draw();
  }
  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    for (const b of beads) { const s = sprite(b.r); ctx.drawImage(s, b.x * dpr - s.width / 2, b.y * dpr - s.height / 2); }
  }
  function step(t) {
    if (!running) return;
    const dt = Math.min(32, t - (last || t)) / 16.7; last = t;
    const R = Math.max(70, W * .07);
    for (const b of beads) {
      const dx = b.x - px, dy = b.y - py, d2 = dx * dx + dy * dy;
      if (d2 < R * R) { const d = Math.sqrt(d2) || 1, f = (1 - d / R); b.vx += (dx / d * 2.4 + pvx * .25) * f * dt; b.vy += (dy / d * 2.4 + pvy * .25) * f * dt; }
      if (b.r > 7.5) b.vy += .025 * (b.r - 7.5) * dt; // heavy drops creep downhill
      b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= .86; b.vy *= .86;
    }
    // merge touching beads (surface tension)
    for (let i = 0; i < beads.length; i++) {
      const a = beads[i]; if (!a || Math.abs(a.vx) + Math.abs(a.vy) < .05) continue;
      for (let j = 0; j < beads.length; j++) {
        if (i === j) continue; const b = beads[j]; if (!b) continue;
        const dx = a.x - b.x, dy = a.y - b.y, rr = a.r + b.r;
        if (dx * dx + dy * dy < rr * rr * .5) { const big = a.r >= b.r ? a : b, sm = big === a ? b : a; big.r = Math.min(16, Math.sqrt(big.r * big.r + sm.r * sm.r)); big.vx += sm.vx * .3; big.vy += sm.vy * .3; beads[beads.indexOf(sm)] = null; if (sm === a) break; }
      }
    }
    beads = beads.filter((b) => b && b.x > -30 && b.x < W + 30 && b.y > -30 && b.y < H + 30);
    pvx *= .8; pvy *= .8;
    draw();
    requestAnimationFrame(step);
  }
  const start = () => { if (running || RM || !visible) return; running = true; last = 0; requestAnimationFrame(step); };
  const stop = () => { running = false; };
  box.addEventListener('pointermove', (e) => { const b = box.getBoundingClientRect(); const x = e.clientX - b.left, y = e.clientY - b.top; if (px > -900) { pvx = x - px; pvy = y - py; } px = x; py = y; if (RM) { beads = beads.filter((d) => (d.x - x) ** 2 + (d.y - y) ** 2 > 3600); draw(); } });
  box.addEventListener('pointerleave', () => { px = py = -999; });
  box.addEventListener('click', (e) => { if (e.target.closest('button')) return; const b = box.getBoundingClientRect(); mist(e.clientX - b.left, e.clientY - b.top, Math.max(90, W * .1), 90); draw(); });
  $('#beadMist').addEventListener('click', () => { seed(); draw(); });
  new IntersectionObserver((en) => { visible = en[0].isIntersecting; visible ? start() : stop(); }, { threshold: .05 }).observe(box);
  let rt; new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(resize, 120); }).observe(box);
  resize();
})();
