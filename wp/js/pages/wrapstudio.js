/* ==========================================================================
   ARGENTUM PREMIUM: Wrap Workshop (finish visualiser on Argentum workshop photos; the body masks are drawn for these exact photos)
   Markup:  <div data-wrapstudio></div>            full workshop
            <div data-wrapstudio="compact"></div>  smaller embed (finish + colour)
   Optional attributes: data-view="side|front|rear", data-colour="Nardo Grey",
                        data-finish="gloss|satin|matte", data-coverage="full-body"
   The colour is applied per pixel inside hand-drawn body masks: the photo's own
   light and reflections drive the shading, so it stays a real photograph.
   Emits `ws:change` on the root with { finish, colour, coverage, view, href }.
   ========================================================================== */
(function () {
  const RM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = (n) => (window.AG ? AG.fmt(n) : 'R' + n);

  /* ---------- vinyl palette (curated, vinyl-style shades) ---------- */
  const COLOURS = [
    { name: 'Nardo Grey', hex: '#868b90' },
    { name: 'Jet Black', hex: '#0e0e10' },
    { name: 'Frozen Grey', hex: '#5b6064' },
    { name: 'Racing Green', hex: '#123d2e' },
    { name: 'Midnight Blue', hex: '#16234a' },
    { name: 'Argentum Orange', hex: '#ff4e00' },
    { name: 'Pearl White', hex: '#f1f0ea' },
    { name: 'Liquid Copper', hex: '#a3603a' },
    { name: 'Bordeaux Red', hex: '#5e1322' },
  ];
  const FINISHES = [
    { id: 'gloss', label: 'Gloss', hint: 'Wet, mirror reflections' },
    { id: 'satin', label: 'Satin', hint: 'Soft sheen, silk depth' },
    { id: 'matte', label: 'Matte', hint: 'Flat, velvet, no glare' },
  ];
  const COVERAGES = [
    { id: 'quarter-front', label: 'Quarter Front', hint: 'Bumper, bonnet edge, mirrors' },
    { id: 'full-front', label: 'Full Front', hint: 'Bonnet, bumper, wings, mirrors' },
    { id: 'full-body', label: 'Full Body', hint: 'Every painted panel' },
  ];

  /* ---------- views: real photos + hand-drawn masks ----------
     Points are drawn in crop pixels; `off` maps them back to the source photo.
     {e:[cx,cy,rx,ry]} = ellipse hole (wheels). */
  const VIEWS = {
    side: {
      label: 'Three-quarter', car: 'BMW M3 Competition', src: 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/img/m3-outside.jpg', W: 1800, H: 1351, off: [234, 540],
      focus: [20, 50, 1310, 590],
      body: [[[42, 470], [38, 400], [48, 330], [70, 270], [95, 235], [140, 212], [250, 195], [420, 172], [490, 158], [560, 98], [640, 78], [760, 66], [900, 68], [1000, 75], [1070, 88], [1160, 125], [1235, 190], [1275, 215], [1300, 250], [1312, 320], [1308, 420], [1298, 445], [1290, 500], [1250, 522], [1215, 505], [1200, 478], [900, 505], [884, 522], [650, 548], [600, 550], [420, 545], [250, 530], [110, 505], [50, 485]]],
      holes: [
        [[490, 160], [560, 100], [640, 80], [760, 68], [930, 75], [945, 180], [900, 186], [700, 178]],
        [[945, 190], [955, 88], [1060, 86], [1160, 122], [1225, 195], [1220, 212], [1100, 212]],
        [[88, 262], [165, 258], [175, 462], [112, 482], [80, 420]],
        [[188, 262], [295, 268], [305, 465], [245, 492], [195, 440]],
        [[280, 425], [455, 430], [452, 525], [292, 522]],
        [[350, 290], [430, 266], [690, 266], [640, 322], [470, 328], [360, 318]],
        [[572, 392], [602, 392], [606, 530], [584, 532]],
        { e: [767, 462, 117, 166] }, { e: [1258, 425, 50, 97] },
      ],
      zones: {
        'quarter-front': [[[0, 175], [330, 172], [345, 282], [700, 292], [722, 700], [0, 700]], [[930, 140], [1062, 145], [1066, 198], [935, 202]]],
        'full-front': [[[0, 0], [905, 0], [905, 700], [0, 700]], [[930, 140], [1062, 145], [1066, 198], [935, 202]]],
      },
    },
    front: {
      label: 'Front', car: 'VW Golf 6 GTI', src: 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/img/golf6-studio.jpg', W: 1350, H: 1800, off: [0, 470],
      focus: [160, 130, 1110, 770],
      body: [
        [[460, 165], [560, 150], [800, 148], [950, 160], [1030, 240], [1070, 300], [1100, 310], [1150, 360], [1185, 400], [1210, 470], [1240, 600], [1250, 700], [1255, 830], [1210, 860], [1010, 872], [800, 880], [560, 880], [400, 872], [240, 860], [185, 832], [175, 800], [180, 640], [195, 560], [205, 460], [240, 400], [265, 365], [345, 300], [370, 250], [440, 170]],
        [[243, 290], [325, 284], [322, 330], [290, 345], [250, 340]],
        [[1095, 280], [1140, 275], [1185, 300], [1185, 330], [1110, 330]],
      ],
      holes: [
        [[348, 302], [440, 172], [560, 158], [820, 156], [955, 165], [1030, 240], [1068, 302], [860, 312], [500, 312]],
        [[205, 430], [260, 420], [300, 425], [390, 495], [395, 560], [370, 575], [250, 560], [210, 530]],
        [[1020, 495], [1090, 430], [1150, 415], [1195, 430], [1205, 500], [1195, 555], [1050, 575], [1015, 550]],
        [[390, 495], [1020, 495], [1020, 578], [390, 578]],
        [[183, 650], [320, 655], [365, 825], [195, 815]],
        [[1030, 822], [1075, 665], [1238, 650], [1242, 820]],
        [[372, 708], [1042, 708], [1030, 832], [395, 836]],
      ],
      zones: {
        'quarter-front': [[[0, 420], [1340, 420], [1340, 1000], [0, 1000]], [[243, 290], [325, 284], [322, 330], [290, 345], [250, 340]], [[1095, 280], [1140, 275], [1185, 300], [1185, 330], [1110, 330]]],
        'full-front': [[[0, 270], [1340, 270], [1340, 1000], [0, 1000]]],
      },
    },
    rear: {
      label: 'Rear', car: 'VW Golf 6 GTI', src: 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/img/golf6-rear.jpg', W: 1349, H: 1800, off: [0, 470],
      focus: [0, 70, 1170, 830],
      body: [[[0, 330], [60, 280], [130, 185], [210, 150], [300, 128], [380, 110], [600, 88], [800, 84], [880, 92], [910, 112], [1000, 200], [1065, 262], [1100, 320], [1125, 420], [1145, 500], [1152, 600], [1135, 640], [1095, 700], [1000, 722], [700, 742], [560, 760], [500, 800], [455, 845], [400, 862], [332, 862], [328, 760], [320, 690], [300, 640], [265, 605], [220, 595], [190, 610], [170, 690], [110, 690], [60, 670], [20, 640], [0, 620]]],
      holes: [
        [[365, 160], [420, 140], [900, 140], [980, 200], [1040, 262], [800, 272], [370, 345]],
        [[45, 380], [85, 300], [150, 205], [235, 165], [290, 155], [270, 200], [245, 350], [120, 375]],
        [[290, 430], [310, 390], [470, 382], [580, 395], [612, 430], [600, 470], [490, 490], [290, 500]],
        [[995, 340], [1030, 305], [1070, 290], [1100, 350], [1102, 382], [1060, 396], [1000, 390]],
        [[598, 100], [775, 98], [770, 126], [605, 128]],
        { e: [25, 590, 42, 100] }, { e: [255, 780, 68, 165] }, { e: [822, 395, 32, 34] },
      ],
      zones: {
        'quarter-front': [],
        'full-front': [[[0, 0], [70, 0], [70, 1000], [0, 1000]]],
      },
      note: { 'quarter-front': 'Front coverage sits out of sight from this angle. Switch to the Front or Three-quarter view.', 'full-front': 'Only the tip of the front wing shows from behind. Switch view to see the full front.' },
    },
  };

  const imgCache = {};
  function loadImg(src) {
    if (!imgCache[src]) imgCache[src] = new Promise((res, rej) => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = rej; i.src = src; });
    return imgCache[src];
  }
  const hexRGB = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const SVG = {
    finish: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="8"/><path d="M7.5 9.5a5 5 0 0 1 4-3"/></svg>',
    colour: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2 0-1.5-1.5-1.8-1.5-3 0-1 .8-1.6 2-1.6H17a4 4 0 0 0 4-4C21 6 17 3 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/></svg>',
    coverage: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 15l2.2-5.2A2 2 0 0 1 7 8.6h10a2 2 0 0 1 1.8 1.2L21 15v3H3z"/><path d="M3 15h18" stroke-dasharray="2 2"/></svg>',
    view: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 4v5h-5"/></svg>',
    arrow: '<svg class="arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 12h16M14 6l6 6-6 6"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  };

  class WrapStudio {
    constructor(root) {
      this.root = root;
      this.compact = root.dataset.wrapstudio === 'compact';
      const q = new URLSearchParams(location.search);
      const pick = (list, v, key = 'id') => (list.find((x) => x[key].toLowerCase() === String(v || '').toLowerCase()) || null);
      this.state = {
        finish: (pick(FINISHES, root.dataset.finish || q.get('finish')) || FINISHES[1]).id,
        colour: (pick(COLOURS, root.dataset.colour || q.get('colour'), 'name') || COLOURS[0]).name,
        coverage: this.compact ? 'full-body' : (pick(COVERAGES, root.dataset.coverage || q.get('coverage')) || COVERAGES[2]).id,
        view: VIEWS[root.dataset.view || q.get('view')] ? (root.dataset.view || q.get('view')) : 'side',
      };
      this.cache = new Map();
      this.prev = null; this.cur = null; this.anim = null; this.showOriginal = false;
      this.build();
      this.bind();
      this.resizeObs = new ResizeObserver(() => { clearTimeout(this._rt); this._rt = setTimeout(() => this.layout(true), 120); });
      this.resizeObs.observe(this.stage);
      this.layout(false);
    }

    build() {
      const r = this.root; const c = this.compact;
      r.classList.add('ws'); if (c) r.classList.add('ws--compact');
      const cells = c ? ['finish', 'colour'] : ['finish', 'colour', 'coverage', 'view'];
      r.innerHTML = `
        <div class="ws__stage">
          <canvas class="ws__cv" role="img" aria-label="Visualisation of the selected wrap on a car photograph"></canvas>
          <div class="ws__load" aria-hidden="true"><i></i></div>
          <div class="ws__meta">
            <span class="ws__tag"><span class="dot-live"></span>Visualisation · workshop photo</span>
            <span class="ws__car"></span>
          </div>
          <button type="button" class="ws__orig" aria-pressed="false">${SVG.eye}<span>Hold for original</span></button>
          <div class="ws__note" role="status" aria-live="polite"></div>
          <div class="ws__readout" aria-live="polite"><b class="ws__rc"></b><span class="ws__rf"></span></div>
        </div>
        <div class="ws__dock">
          <div class="ws__tray" id="${this.uid('tray')}" role="group" aria-label="Options"></div>
          <div class="ws__bar" role="toolbar" aria-label="Wrap Workshop controls">
            ${cells.map((k) => `<button type="button" class="ws__cell" data-cell="${k}" aria-expanded="false" aria-controls="${this.uid('tray')}">
              <span class="ws__ico">${SVG[k]}</span><span class="ws__ct"><small>${k === 'colour' ? 'Colour' : k[0].toUpperCase() + k.slice(1)}</small><b data-val="${k}"></b></span></button>`).join('')}
            <a class="ws__quote btn btn--solid btn--sm" href="/reserve/"><span>Get quote</span>${SVG.arrow}</a>
          </div>
          <p class="ws__price"></p>
        </div>`;
      this.stage = r.querySelector('.ws__stage');
      this.cv = r.querySelector('.ws__cv'); this.ctx = this.cv.getContext('2d');
      this.tray = r.querySelector('.ws__tray');
      this.openCell = 'colour';
      this.renderTray(); this.syncBar();
    }
    uid(s) { if (!this._id) this._id = 'ws' + Math.random().toString(36).slice(2, 7); return this._id + '-' + s; }

    renderTray() {
      const k = this.openCell; const s = this.state; let html = '';
      if (k === 'colour') html = `<div class="ws__sw">${COLOURS.map((c) => `<button type="button" class="ws__swatch" data-set="colour" data-v="${esc(c.name)}" aria-pressed="${s.colour === c.name}" style="--c:${c.hex}"><i></i><span>${esc(c.name)}</span></button>`).join('')}</div>`;
      if (k === 'finish') html = `<div class="ws__opts">${FINISHES.map((f) => `<button type="button" class="ws__opt" data-set="finish" data-v="${f.id}" aria-pressed="${s.finish === f.id}"><i class="ws__fin ws__fin--${f.id}"></i><b>${f.label}</b><small>${f.hint}</small></button>`).join('')}</div>`;
      if (k === 'coverage') html = `<div class="ws__opts">${COVERAGES.map((f) => `<button type="button" class="ws__opt" data-set="coverage" data-v="${f.id}" aria-pressed="${s.coverage === f.id}"><i class="ws__cov ws__cov--${f.id}"></i><b>${f.label}</b><small>${f.hint}</small></button>`).join('')}</div>`;
      if (k === 'view') html = `<div class="ws__opts">${Object.entries(VIEWS).map(([id, v]) => `<button type="button" class="ws__opt ws__opt--view" data-set="view" data-v="${id}" aria-pressed="${s.view === id}"><img src="${v.src}" alt="" loading="lazy"><b>${v.label}</b><small>${v.car}</small></button>`).join('')}</div>`;
      this.tray.innerHTML = html;
      this.tray.setAttribute('aria-label', k === 'colour' ? 'Colour' : k[0].toUpperCase() + k.slice(1));
      this.root.querySelectorAll('.ws__cell').forEach((b) => { const on = b.dataset.cell === k; b.classList.toggle('is-on', on); b.setAttribute('aria-expanded', on); });
    }

    syncBar() {
      const s = this.state; const r = this.root;
      const set = (k, v) => { const el = r.querySelector(`[data-val="${k}"]`); if (el) el.textContent = v; };
      set('finish', FINISHES.find((f) => f.id === s.finish).label);
      set('colour', s.colour);
      set('coverage', COVERAGES.find((f) => f.id === s.coverage).label);
      set('view', VIEWS[s.view].label);
      const v = VIEWS[s.view];
      r.querySelector('.ws__car').textContent = `${v.car} · ${v.label}`;
      r.querySelector('.ws__rc').textContent = s.colour;
      r.querySelector('.ws__rf').textContent = `${FINISHES.find((f) => f.id === s.finish).label} · ${COVERAGES.find((f) => f.id === s.coverage).label}`;
      const note = (v.note && v.note[s.coverage]) || '';
      const n = r.querySelector('.ws__note'); n.textContent = note; n.classList.toggle('is-on', !!note);
      const href = this.href(); r.querySelector('.ws__quote').href = href;
      const p = window.AG && AG.pkg('wrap-premium');
      const priceEl = r.querySelector('.ws__price');
      if (p) priceEl.innerHTML = s.coverage === 'full-body'
        ? `Full colour change <b>from ${fmt(AG.priceOf(p, 'hatch'))}</b> · final price after inspection`
        : `${COVERAGES.find((f) => f.id === s.coverage).label} wraps are <b>quoted after inspection</b>`;
      const cEl = r.querySelector('.ws__swatch[aria-pressed="true"]');
      const col = COLOURS.find((c) => c.name === s.colour);
      r.style.setProperty('--ws-c', col.hex);
      this.root.dispatchEvent(new CustomEvent('ws:change', { detail: { ...s, href }, bubbles: true }));
      return cEl;
    }
    href() {
      const s = this.state;
      const u = new URLSearchParams({ service: 'wrap', pkg: 'wrap-premium', finish: s.finish, colour: s.colour, coverage: s.coverage });
      return '/reserve/?' + u.toString().replace(/\+/g, '%20');
    }

    bind() {
      const r = this.root;
      r.addEventListener('click', (e) => {
        const cell = e.target.closest('.ws__cell');
        if (cell) { this.openCell = cell.dataset.cell; this.renderTray(); return; }
        const opt = e.target.closest('[data-set]');
        if (opt) {
          const k = opt.dataset.set, v = opt.dataset.v;
          if (this.state[k] === v) return;
          this.state[k] = v;
          this.tray.querySelectorAll('[data-set]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === v));
          this.syncBar();
          if (k === 'view') this.layout(false, true); else this.update(true);
        }
      });
      r.addEventListener('keydown', (e) => {
        const btns = Array.from(this.tray.querySelectorAll('[data-set]'));
        const i = btns.indexOf(document.activeElement);
        if (i > -1 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); const n = btns[(i + (e.key === 'ArrowRight' ? 1 : -1) + btns.length) % btns.length]; n.focus(); }
      });
      const ob = r.querySelector('.ws__orig');
      const on = (v) => { this.showOriginal = v; ob.setAttribute('aria-pressed', v); this.draw(); };
      ob.addEventListener('pointerdown', (e) => { e.preventDefault(); on(true); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => ob.addEventListener(ev, () => this.showOriginal && on(false)));
      ob.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); on(true); } });
      ob.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') on(false); });
      // light follows the pointer across the stage (subtle specular hint)
      this.stage.addEventListener('pointermove', (e) => { const b = this.stage.getBoundingClientRect(); this.stage.style.setProperty('--mx', ((e.clientX - b.left) / b.width * 100).toFixed(1) + '%'); this.stage.style.setProperty('--my', ((e.clientY - b.top) / b.height * 100).toFixed(1) + '%'); });
    }

    /* crop the photo to the stage aspect around the car */
    cropFor(v, A) {
      let [fx, fy, fw, fh] = v.focus; fx += v.off[0]; fy += v.off[1];
      const pad = 0.06; fx -= fw * pad; fy -= fh * pad; fw *= 1 + pad * 2; fh *= 1 + pad * 2;
      let w, h; if (fw / fh > A) { w = fw; h = fw / A; } else { h = fh; w = fh * A; }
      if (w > v.W) { w = v.W; h = w / A; } if (h > v.H) { h = v.H; w = h * A; }
      let x = fx + fw / 2 - w / 2, y = fy + fh / 2 - h / 2;
      x = Math.max(0, Math.min(v.W - w, x)); y = Math.max(0, Math.min(v.H - h, y));
      return { x, y, w, h };
    }

    async layout(resized, animate) {
      const v = VIEWS[this.state.view];
      const token = (this._tok = (this._tok || 0) + 1);
      this.stage.classList.add('is-loading');
      let img; try { img = await loadImg(v.src); } catch (e) { return; }
      if (token !== this._tok) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const b = this.stage.getBoundingClientRect();
      const cw = Math.max(320, Math.min(1800, Math.round(b.width * dpr))); const ch = Math.round(cw * (b.height / b.width));
      if (resized) this.cache.clear();
      const prevBase = this.base;
      this.cv.width = cw; this.cv.height = ch;
      this.crop = this.cropFor(v, cw / ch);
      const base = document.createElement('canvas'); base.width = cw; base.height = ch;
      base.getContext('2d').drawImage(img, this.crop.x, this.crop.y, this.crop.w, this.crop.h, 0, 0, cw, ch);
      this.base = base; this.img = img;
      this.stage.classList.remove('is-loading');
      if (animate && prevBase && !RM) {
        // cross-fade the photo itself, then sweep the finish on
        this.prev = null; this.cur = null;
        const t0 = performance.now(); const old = prevBase;
        const fade = (t) => { const k = Math.min(1, (t - t0) / 520); this.ctx.globalAlpha = 1; this.ctx.drawImage(this.base, 0, 0); this.ctx.globalAlpha = 1 - k; this.ctx.drawImage(old, 0, 0, this.cv.width, this.cv.height); this.ctx.globalAlpha = 1; if (k < 1) requestAnimationFrame(fade); else this.update(true); };
        requestAnimationFrame(fade);
      } else { this.prev = null; this.cur = null; this.update(!resized && !RM); }
    }

    makeMask(v, cw, ch) {
      const sx = cw / this.crop.w, sy = ch / this.crop.h;
      const P = (pt) => [(pt[0] + v.off[0] - this.crop.x) * sx, (pt[1] + v.off[1] - this.crop.y) * sy];
      const poly = (ctx, pts) => { ctx.beginPath(); pts.forEach((p, i) => { const [x, y] = P(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath(); ctx.fill(); };
      const m = document.createElement('canvas'); m.width = cw; m.height = ch; const c = m.getContext('2d');
      c.fillStyle = '#fff';
      v.body.forEach((pts) => poly(c, pts));
      c.globalCompositeOperation = 'destination-out';
      v.holes.forEach((h) => {
        if (h.e) { const [x, y] = P([h.e[0], h.e[1]]); c.beginPath(); c.ellipse(x, y, h.e[2] * sx, h.e[3] * sy, 0, 0, Math.PI * 2); c.fill(); }
        else poly(c, h);
      });
      if (this.state.coverage !== 'full-body') {
        const z = document.createElement('canvas'); z.width = cw; z.height = ch; const zc = z.getContext('2d'); zc.fillStyle = '#fff';
        (v.zones[this.state.coverage] || []).forEach((pts) => poly(zc, pts));
        c.globalCompositeOperation = 'destination-in'; c.drawImage(z, 0, 0);
      }
      // feather the edge
      const f = document.createElement('canvas'); f.width = cw; f.height = ch; const fc = f.getContext('2d');
      fc.filter = `blur(${Math.max(1, cw / 900).toFixed(1)}px)`; fc.drawImage(m, 0, 0); fc.filter = 'none';
      return f;
    }

    paint() {
      const s = this.state, v = VIEWS[s.view];
      const key = [s.view, s.colour, s.finish, s.coverage, this.cv.width].join('|');
      if (this.cache.has(key)) return this.cache.get(key);
      const cw = this.cv.width, ch = this.cv.height;
      const mask = this.makeMask(v, cw, ch);
      const md = mask.getContext('2d').getImageData(0, 0, cw, ch).data;
      const pd = this.base.getContext('2d').getImageData(0, 0, cw, ch);
      const px = pd.data;
      // luminance range inside the mask → normalise any base paint to a full shading range
      const hist = new Uint32Array(256); let cnt = 0;
      for (let i = 0; i < px.length; i += 16) if (md[i + 3] > 200) { hist[(px[i] * .2126 + px[i + 1] * .7152 + px[i + 2] * .0722) | 0]++; cnt++; }
      let acc = 0, lo = 0, hi = 255;
      for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc > cnt * 0.02) { lo = i; break; } }
      acc = 0; for (let i = 255; i >= 0; i--) { acc += hist[i]; if (acc > cnt * 0.015) { hi = i; break; } }
      const rng = Math.max(30, hi - lo);
      const T = hexRGB(COLOURS.find((c) => c.name === s.colour).hex);
      const lum = T[0] * .2126 + T[1] * .7152 + T[2] * .0722;
      const out = new ImageData(cw, ch); const o = out.data;
      const F = s.finish;
      for (let i = 0; i < px.length; i += 4) {
        const a = md[i + 3]; if (!a) continue;
        const L = (px[i] * .2126 + px[i + 1] * .7152 + px[i + 2] * .0722);
        const n = Math.max(0, Math.min(1, (L - lo) / rng));
        let k, spec;
        if (F === 'gloss') { k = 0.08 + 1.1 * Math.pow(n, 1.35); spec = Math.pow(sstep(0.7, 1, n), 1.4) * 0.9; }
        else if (F === 'satin') { k = 0.2 + 0.86 * Math.pow(n, 1.05); spec = sstep(0.84, 1, n) * 0.32; }
        else { k = 0.34 + 0.6 * Math.pow(n, 0.8); spec = 0; }
        // dark colours need their reflections lifted to read as paint
        if (lum < 0.08) spec = Math.min(1, spec * (F === 'matte' ? 0 : 1.15) + (F === 'gloss' ? n * n * 0.18 : F === 'satin' ? n * 0.1 : n * 0.06));
        let r = T[0] * k, g = T[1] * k, b = T[2] * k;
        r = r + (1 - r) * spec; g = g + (1 - g) * spec; b = b + (1 - b) * spec;
        o[i] = Math.min(255, r * 255); o[i + 1] = Math.min(255, g * 255); o[i + 2] = Math.min(255, b * 255); o[i + 3] = a;
      }
      const c = document.createElement('canvas'); c.width = cw; c.height = ch; c.getContext('2d').putImageData(out, 0, 0);
      const res = { canvas: c, mask };
      this.cache.set(key, res);
      if (this.cache.size > 24) this.cache.delete(this.cache.keys().next().value);
      return res;
    }

    update(animate) {
      if (!this.base) return;
      const next = this.paint();
      if (this.anim) cancelAnimationFrame(this.anim);
      this.prev = this.cur; this.cur = next;
      if (!animate || RM) { this.sweep = null; this.draw(); return; }
      const t0 = performance.now(), dur = 1150;
      const tick = (t) => {
        const k = Math.min(1, (t - t0) / dur);
        this.sweep = 1 - Math.pow(1 - k, 3); this.draw();
        if (k < 1) this.anim = requestAnimationFrame(tick); else { this.sweep = null; this.prev = null; this.draw(); }
      };
      this.anim = requestAnimationFrame(tick);
    }

    draw() {
      const ctx = this.ctx, cw = this.cv.width, ch = this.cv.height;
      if (!this.base) return;
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.drawImage(this.base, 0, 0);
      if (this.showOriginal || !this.cur) return;
      if (this.sweep == null) { ctx.drawImage(this.cur.canvas, 0, 0); return; }
      if (this.prev) ctx.drawImage(this.prev.canvas, 0, 0);
      // masked diagonal sweep with a soft leading edge
      const edge = cw * 0.16, slant = ch * 0.35;
      const x = -edge - slant + (cw + edge * 2 + slant * 2) * this.sweep;
      if (!this._tmp || this._tmp.width !== cw || this._tmp.height !== ch) { this._tmp = document.createElement('canvas'); this._tmp.width = cw; this._tmp.height = ch; }
      const t = this._tmp.getContext('2d');
      t.globalCompositeOperation = 'source-over'; t.clearRect(0, 0, cw, ch); t.drawImage(this.cur.canvas, 0, 0);
      t.globalCompositeOperation = 'destination-in';
      const g = t.createLinearGradient(x - slant, 0, x + slant * 0.2, ch * 0.6);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.82, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      t.fillStyle = g; t.fillRect(0, 0, cw, ch);
      ctx.drawImage(this._tmp, 0, 0);
      // light strip riding the edge — only over the car body
      t.globalCompositeOperation = 'source-over'; t.clearRect(0, 0, cw, ch);
      const lg = t.createLinearGradient(x - slant - edge * 0.5, 0, x + slant * 0.2 + edge * 0.3, ch * 0.6);
      lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.72, 'rgba(255,255,255,0)'); lg.addColorStop(0.86, 'rgba(255,255,255,.55)'); lg.addColorStop(0.9, 'rgba(255,170,120,.35)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
      t.fillStyle = lg; t.fillRect(0, 0, cw, ch);
      t.globalCompositeOperation = 'destination-in'; t.drawImage(this.cur.mask, 0, 0);
      ctx.globalCompositeOperation = 'screen'; ctx.drawImage(this._tmp, 0, 0); ctx.globalCompositeOperation = 'source-over';
    }
  }

  function init(root = document) {
    root.querySelectorAll('[data-wrapstudio]').forEach((el) => { if (!el.__ws) el.__ws = new WrapStudio(el); });
  }
  window.AGWrapStudio = { init, COLOURS, FINISHES, COVERAGES, VIEWS };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => init()); else init();
})();
