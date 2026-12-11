/* Detailing page: quote-only packages, the six detailing stages, and Erase the Swirls (canvas) */
(function () {
  'use strict';
  const { $, $$, RM } = window.AGUI;
  const { esc, ARROW, daysTxt } = window.AGSVC;
  const rnd = (a, b) => a + Math.random() * (b - a);

  /* ---------- packages (quote-only) ---------- */
  const S = AG.service('detailing');
  const pk = $('#detPk');
  if (pk) {
    pk.innerHTML = S.packages.map((p, i) => `<article class="pkg">
        <span class="mono k">0${i + 1} · ${daysTxt(p.days)}</span>
        <h3>${esc(p.name)}</h3>
        <p class="price"><small>Price</small>On inspection</p>
        <ul>${p.covers.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
        <a class="btn ${i === 1 ? 'btn--solid' : ''}" href="/reserve/?service=detailing&pkg=${p.id}"><span>Request this</span>${ARROW}</a>
      </article>`).join('') + `<article class="pkg">
        <span class="mono k">How quoting works</span>
        <h3>No guesswork.</h3>
        <ol class="qsteps"><li><span><b>Inspection</b>Your car under studio light, panel by panel.</span></li><li><span><b>Paint depth readings</b>So we know how much clear coat there is.</span></li><li><span><b>Your quote</b>Only the stages your paint needs, agreed before work starts.</span></li></ol>
        <button class="btn" type="button" data-chat>Ask for a quote</button>
      </article>`;
  }

  /* ---------- the six stages ---------- */
  const CH = [
    ['Dirty', 'Every car arrives with a story.', 'Road film, brake dust and coastal grime baked onto the paint. This is where every detail starts.', 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/photo/matte-led.jpg', 'Close-up of a matte grey bonnet and LED headlight', 'is-dirty'],
    ['Foam', 'Snow foam, never a sponge.', 'Thick foam dwells and softens the grit so it slides off the panel instead of being dragged across it.', 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/photo/foam-x6.jpg', 'A grey SUV covered in thick snow foam during a pre-wash', ''],
    ['Rinse', 'Rinsed from the top down.', 'Water sheets away the foam and loosened dirt, roof to sills, without anything touching the paint.', 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/photo/step-decon.jpg', 'A black sports car being rinsed with a pressure washer', ''],
    ['Decon', 'Iron fallout bleeds purple.', 'Chemical decon dissolves embedded brake dust, tar remover follows, and clay lifts what is left.', 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/img/bonnet-products.jpg', 'Detailing products set out on a car bonnet in the Argentum workshop', ''],
    ['Correct', 'Swirls polished out.', 'Machine correction under inspection lights brings back the depth that wash marks stole.', 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/photo/fin-964-paint.jpg', 'Clean reflections across corrected dark paint', ''],
    ['Protect', 'Locked in for good.', 'Ceramic or film seals the finish, so the mirror you collect is the mirror you keep.', 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/photo/step-protect.jpg', 'Water beading on a protected dark bonnet', ''],
  ];
  const chips = $('#stChips'), txt = $('#stText'), img = $('#stImg'), cap = $('#stCap');
  if (chips && txt && img) {
    chips.innerHTML = CH.map((c, i) => `<button type="button" class="chip" data-i="${i}" aria-pressed="${i === 0}">0${i + 1} ${c[0]}</button>`).join('');
    CH.forEach((c) => { const im = new Image(); im.src = c[3]; });
    let cur = -1;
    const show = (i) => {
      if (i === cur) return; cur = i; const c = CH[i];
      $$('[data-i]', chips).forEach((b) => b.setAttribute('aria-pressed', +b.dataset.i === i));
      txt.innerHTML = `<h3>${esc(c[1])}</h3><p>${esc(c[2])}</p>`;
      img.style.opacity = 0;
      setTimeout(() => { img.src = c[3]; img.alt = c[4]; img.className = c[5]; img.style.opacity = ''; }, RM ? 0 : 250);
      cap.textContent = `0${i + 1} / 0${CH.length} · ${c[0]}`;
    };
    chips.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) show(+b.dataset.i); });
    show(0);
  }

  /* ---------- erase the swirls ---------- */
  const box = $('#sw'); if (!box) return;
  const cv = $('canvas', box), ctx = cv.getContext('2d'), pad = $('.sw__pad', box), pctEl = $('#swPct'), bar = $('.sw__bar', box);
  const GX = 48, GY = 30;
  let W = 0, H = 0, dpr = 1, weights, clean, total = 0, light = [0.6, 0.56], down = false, lastPt = null, autoRun = null, done = false;
  function gen() {
    const b = box.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = b.width; H = b.height; if (!W || !H) return;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, W, H);
    weights = new Float32Array(GX * GY); clean = new Float32Array(GX * GY); total = 0; done = false;
    box.classList.remove('is-done'); cv.style.opacity = 1;
    const cx = W * light[0], cy = H * light[1], maxR = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy));
    const n = Math.round(Math.min(3200, W * H / 170));
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const r = maxR * .8 * Math.pow(Math.random(), .9) + 6; const th = Math.random() * Math.PI * 2;
      const span = rnd(.04, .22) * Math.min(1, 140 / r + .15);
      const fall = Math.exp(-r / (Math.min(W, H) * .42));
      const a = .04 + .5 * fall * rnd(.4, 1);
      ctx.strokeStyle = `rgba(255,255,255,${a.toFixed(3)})`; ctx.lineWidth = rnd(.35, .9);
      ctx.beginPath(); ctx.arc(cx, cy, r, th, th + span); ctx.stroke();
      const mx = cx + Math.cos(th + span / 2) * r, my = cy + Math.sin(th + span / 2) * r;
      if (mx >= 0 && mx < W && my >= 0 && my < H) { const k = (my / H * GY | 0) * GX + (mx / W * GX | 0); weights[k] += a * span * r; }
    }
    for (let i = 0; i < 14; i++) { const x = rnd(0, W), y = rnd(0, H), l = rnd(20, 90), an = rnd(0, Math.PI); ctx.strokeStyle = `rgba(255,255,255,${rnd(.08, .2)})`; ctx.lineWidth = rnd(.4, .8); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l); ctx.stroke(); const k = (y / H * GY | 0) * GX + (x / W * GX | 0); if (k >= 0 && k < weights.length) weights[k] += 6; }
    for (let i = 0; i < weights.length; i++) total += weights[i];
    box.style.setProperty('--lx', light[0] * 100 + '%'); box.style.setProperty('--ly', light[1] * 100 + '%');
    update();
  }
  const brushR = () => Math.max(34, Math.min(W, H) * .1);
  function stamp(x, y) {
    const R = brushR();
    ctx.globalCompositeOperation = 'destination-out';
    const g = ctx.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(.6, 'rgba(0,0,0,.3)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    const cw = W / GX, ch = H / GY;
    const x0 = Math.max(0, (x - R) / cw | 0), x1 = Math.min(GX - 1, (x + R) / cw | 0), y0 = Math.max(0, (y - R) / ch | 0), y1 = Math.min(GY - 1, (y + R) / ch | 0);
    for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) { const d = Math.hypot((gx + .5) * cw - x, (gy + .5) * ch - y) / R; if (d < 1) { const k = gy * GX + gx; clean[k] = Math.min(1, clean[k] + (1 - d) * .42); } }
  }
  function stroke(a, b) { const dist = Math.hypot(b[0] - a[0], b[1] - a[1]); const steps = Math.max(1, Math.ceil(dist / (brushR() * .3))); for (let i = 1; i <= steps; i++) stamp(a[0] + (b[0] - a[0]) * i / steps, a[1] + (b[1] - a[1]) * i / steps); }
  function pct() { let s = 0; for (let i = 0; i < weights.length; i++) s += weights[i] * clean[i]; return total ? s / total : 0; }
  function update() {
    if (!weights) return;
    const p = Math.round(pct() * 100); const shown = Math.min(100, p >= 96 ? 100 : p);
    pctEl.textContent = shown; bar.style.setProperty('--p', shown);
    if (shown >= 100 && !done) { done = true; cv.style.opacity = 0; box.classList.add('is-done'); }
  }
  const pt = (e) => { const b = box.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  function movePad(p) { pad.style.transform = `translate(${p[0]}px, ${p[1]}px)`; }
  box.addEventListener('pointerdown', (e) => { if (autoRun || !weights) return; down = true; box.setPointerCapture(e.pointerId); lastPt = pt(e); stamp(...lastPt); box.classList.add('is-active'); update(); movePad(lastPt); });
  box.addEventListener('pointermove', (e) => { const p = pt(e); movePad(p); if (!down) return; stroke(lastPt, p); lastPt = p; update(); });
  const end = () => { down = false; box.classList.remove('is-active'); };
  box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
  box.addEventListener('pointerenter', () => box.classList.add('is-hover'));
  box.addEventListener('pointerleave', () => box.classList.remove('is-hover'));
  $('#swAuto').addEventListener('click', () => {
    if (autoRun || !weights) return;
    if (RM) { for (let k = 0; k < clean.length; k++) clean[k] = 1; ctx.clearRect(0, 0, W, H); update(); return; }
    const R = brushR(), rows = Math.ceil(H / (R * 1.1)) + 1, path = [];
    for (let r = 0; r < rows; r++) { const y = r * R * 1.1; path.push(r % 2 ? [W + R, y] : [-R, y], r % 2 ? [-R, y] : [W + R, y]); }
    const dur = 3400, t0 = performance.now(); let prev = path[0]; box.classList.add('is-active');
    const segLen = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1])); const L = segLen.reduce((a, b) => a + b, 0);
    const at = (d) => { for (let i = 0; i < segLen.length; i++) { if (d <= segLen[i]) { const t = d / segLen[i]; return [path[i][0] + (path[i + 1][0] - path[i][0]) * t, path[i][1] + (path[i + 1][1] - path[i][1]) * t]; } d -= segLen[i]; } return path[path.length - 1]; };
    const tick = (t) => { const k = Math.min(1, (t - t0) / dur); const p = at(L * k); stroke(prev, p); prev = p; movePad(p); update(); if (k < 1) autoRun = requestAnimationFrame(tick); else { autoRun = null; box.classList.remove('is-active'); for (let i = 0; i < clean.length; i++) clean[i] = 1; update(); } };
    autoRun = requestAnimationFrame(tick);
  });
  $('#swReset').addEventListener('click', () => { if (autoRun) { cancelAnimationFrame(autoRun); autoRun = null; } gen(); });
  let rt, lastW = 0; new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { const w = box.getBoundingClientRect().width; if (!autoRun && Math.abs(w - lastW) > 2) { lastW = w; gen(); } }, 150); }).observe(box);
  gen();
})();
