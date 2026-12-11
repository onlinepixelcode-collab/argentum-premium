/* ==========================================================================
   ARGENTUM PREMIUM: RESERVE A SLOT, multi-step booking flow
   Ported from the first site (v3). Framed photographic stage with the live
   quote (left) and the step panel (right); the page scrolls normally.
   Logic kept from v2: autosave draft (ag.draft), query prefill (explicit pkg
   wins), real ZAR prices from AG, live availability from AGStore, courtesy
   car, abandoned-booking lead, AGStore.createBooking → BroadcastChannel so
   both My Garage views (client and workshop team) update live.
   ========================================================================== */
(function () {
  const { $, $$, toast, RM } = window.AGUI;
  const S = window.AGStore; const H = AG.fmt;
  const DRAFT = 'ag.draft';
  const MAKES = ['Audi', 'BMW', 'Mercedes-Benz', 'Mercedes-AMG', 'Porsche', 'Land Rover', 'Range Rover', 'Lexus', 'Toyota', 'Volkswagen', 'Volvo', 'Ford', 'Jaguar', 'Bentley', 'Ferrari', 'Lamborghini', 'McLaren', 'Maserati', 'Tesla', 'MINI', 'Mazda', 'Hyundai', 'Kia', 'Nissan', 'Honda', 'Suzuki', 'GWM', 'Haval', 'Chery', 'Jeep', 'Isuzu', 'BYD'];
  const STEPS = [
    { t: 'Vehicle', h: 'Your <em>vehicle.</em>', p: 'Tell us what we\'re protecting. Prices adjust to its size automatically.', img: 'tunnel' },
    { t: 'Protection', h: 'Choose your <em>protection.</em>', p: 'Real prices for your vehicle size. Every service carries a 1-year warranty.', img: 'matte-headlight' },
    { t: 'Add-ons', h: 'The finishing <em>touches.</em>', p: 'Optional extras, done in the same visit while the car is already with us.', img: 'interior-tan' },
    { t: 'Date & time', h: 'Reserve the <em>date.</em>', p: 'Live workshop availability. Pick a drop-off day and we\'ll hold your bay.', img: 'garage-porsche' },
    { t: 'Details', h: 'Your <em>details.</em>', p: 'We confirm on WhatsApp or email and update you at every stage of the build.', img: 'porsche-rain' },
    { t: 'Review', h: 'Review &amp; <em>confirm.</em>', p: 'Nothing to pay today. Free changes up to 48 hours before drop-off.', img: 'hero-1' },
  ];
  const SERVICE_IMG = { ppf: 'matte-headlight', ceramic: 'beading-black', detailing: 'wash-gtr', wrap: 'hero-2', aesthetics: 'headlight-halo' };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const check = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const mq = matchMedia('(max-width: 899px)');

  /* ---------- state ---------- */
  const fresh = () => ({ step: 1, vehicle: { make: '', model: '', year: new Date().getFullYear(), size: '', colour: '', reg: '' }, vehicleId: null, service: '', pkg: '', addons: [], date: '', slot: '', courtesy: false, courtesyCar: '', collect: false, collectAddr: '', contact: { name: '', mobile: '', email: '', pref: 'whatsapp', notes: '' }, account: false, via: 'both', wrap: null, startedAt: Date.now() });
  let st = fresh(); const photos = [];
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT));
    if (d && d.step && Date.now() - (d.savedAt || 0) < 7 * 864e5) {
      st = Object.assign(fresh(), d); st.vehicle = Object.assign(fresh().vehicle, d.vehicle); st.contact = Object.assign(fresh().contact, d.contact);
      if (st.step > 1) setTimeout(() => toast('Welcome back', 'We saved your booking. Carry on where you left off.'), 900);
    }
  } catch (e) {}
  const save = () => { try { localStorage.setItem(DRAFT, JSON.stringify({ ...st, savedAt: Date.now() })); } catch (e) {} };

  // prefill from query (?service=&pkg=&size=&finish=&colour=&coverage=&addons=) — an explicit pkg always wins
  const q = new URLSearchParams(location.search);
  if (q.toString()) {
    if (q.get('size') && AG.SIZES.some((s) => s.id === q.get('size'))) { st.vehicle.size = q.get('size'); st.sizeTouched = true; }
    if (q.get('pkg') && AG.pkg(q.get('pkg'))) { st.pkg = q.get('pkg'); st.service = AG.pkg(st.pkg).service; }
    else if (q.get('service') && AG.service(q.get('service'))) { if (st.service !== q.get('service')) st.pkg = ''; st.service = q.get('service'); }
    if (q.get('addons')) st.addons = q.get('addons').split(',').filter((a) => AG.addon(a));
    if (q.get('finish') || q.get('colour') || q.get('coverage')) { st.wrap = { finish: q.get('finish') || '', colour: q.get('colour') || '', coverage: q.get('coverage') || '' }; if (!st.pkg) { st.service = 'wrap'; st.pkg = 'wrap-premium'; } }
    st.addons = st.addons.filter((a) => !AG.addon(a).needs || AG.addon(a).needs === st.service);
    st.step = 1;
  }
  // configurator hand-off (?from=configurator): read the saved build from 'ag.build' (data only, always escaped)
  if (q.get('from') === 'configurator') {
    try {
      const b = JSON.parse(localStorage.getItem('ag.build') || 'null');
      if (b && typeof b === 'object') {
        const str = (v) => (v == null ? '' : String(v)).slice(0, 80);
        st.build = { model: str(b.model), colour: str(b.colour), finish: str(b.finish), coverage: str(b.coverage), wheels: str(b.wheels), tint: str(b.tint), extras: Array.isArray(b.extras) ? b.extras.slice(0, 8).map(str) : [] };
        if (typeof b.notes === 'string' && b.notes.trim() && !st.contact.notes.trim()) st.contact.notes = b.notes.replace(/[<>]/g, '').slice(0, 1000);
      }
    } catch (e) {}
  }
  // Wrap & PPF Workshop hand-off (?from=wrapstudio): the build, vehicle and contact details arrive in the link (text only, escaped on output)
  if (q.get('from') === 'wrapstudio') {
    const g = (k, n = 160) => (q.get(k) || '').replace(/[<>]/g, '').trim().slice(0, n);
    const safeUrl = (u) => (/^https:\/\//.test(u) || /^http:\/\/localhost(:\d+)?\//.test(u) ? u.slice(0, 2000) : '');
    st.build = { model: 'Wrap & PPF Workshop', colour: g('colour'), finish: g('finish'), coverage: g('coverage'), wheels: '', tint: g('tint'),
      extras: g('extras', 300) ? g('extras', 300).split('|').map((x) => x.trim()).filter(Boolean).slice(0, 8) : [], cfg: safeUrl(q.get('cfg') || ''), pdf: safeUrl(q.get('pdf') || '') };
    if (g('make')) st.vehicle.make = g('make', 40);
    if (g('model')) st.vehicle.model = g('model', 60);
    if (/^(19|20)\d{2}$/.test(g('year'))) st.vehicle.year = +g('year');
    if (g('name')) st.contact.name = g('name', 80);
    if (g('mobile')) st.contact.mobile = g('mobile', 30);
    if (g('email')) st.contact.email = g('email', 120);
    if (g('notes', 1000)) st.contact.notes = g('notes', 1000);
  }
  const buildLine = () => st.build ? [st.build.finish, st.build.colour, st.build.coverage && st.build.coverage.replace('-', ' '), st.build.wheels, st.build.tint].filter(Boolean).join(' · ') : '';
  const user = S.session();
  if (user && user.role === 'client') { st.contact.name = st.contact.name || user.name; st.contact.mobile = st.contact.mobile || user.mobile; st.contact.email = st.contact.email || user.email; }

  const size = () => st.vehicle.size || 'sedan';
  const sizeLabel = () => AG.SIZES.find((x) => x.id === size()).label;
  const P = () => st.pkg && AG.pkg(st.pkg);
  const quote = () => st.pkg ? S.quoteTotal(st.pkg, st.addons, size()) : { total: 0, from: false };
  const days = () => (P() ? P().days : 1);
  const shortName = (p) => p.name.replace(/^PPF — /, '');

  /* ---------- progress ---------- */
  $('#prog').innerHTML = STEPS.map((s, i) => `<li><button type="button" data-goto="${i + 1}" aria-label="Step ${i + 1}: ${s.t}"><i></i><span><b>0${i + 1}</b>${s.t}</span></button></li>`).join('');
  $('#prog').addEventListener('click', (e) => { const b = e.target.closest('[data-goto]'); if (b) go(+b.dataset.goto); });
  let maxReached = 1;
  function progress() {
    maxReached = Math.max(maxReached, st.step);
    $$('#prog li').forEach((li, i) => {
      const n = i + 1; li.classList.toggle('is-on', n === st.step); li.classList.toggle('is-done', n < st.step);
      const b = li.firstElementChild; if (n === st.step) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
  }

  /* ---------- stage (photo + heading) ---------- */
  let stageImg = '';
  function stageImage() {
    if (st.step === 2 && st.service) return SERVICE_IMG[st.service];
    return STEPS[st.step - 1].img;
  }
  function stage(stepChanged) {
    const s = STEPS[st.step - 1];
    const img = 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/photo/' + stageImage() + '.jpg';
    if (img !== stageImg) {
      stageImg = img;
      const [a, b] = $$('.bk-stage__img'); const on = a.classList.contains('is-on') ? a : b; const off = on === a ? b : a;
      const swap = () => { off.classList.add('is-on'); on.classList.remove('is-on'); };
      if (off.getAttribute('src') === img) swap(); else { off.onload = swap; off.src = img; if (off.complete) { off.onload = null; swap(); } }
    }
    if (!stepChanged) return;
    $('#stK').textContent = 'Step 0' + st.step + ' / 06';
    $('#stH').innerHTML = s.h; $('#stP').innerHTML = s.p;
    if (!RM) { const hd = $('.bk-stage__head'); hd.style.setProperty('--dir', dir); hd.classList.remove('is-enter'); void hd.offsetWidth; hd.classList.add('is-enter'); }
  }

  /* ---------- STEP 1 · vehicle ---------- */
  /* make: choose from the list or type any make that is not listed */
  (() => {
    const box = $('#makeCombo'), inp = $('#make'), list = $('#makeList'); let act = -1, items = [];
    const draw = (all) => {
      const t = all ? '' : inp.value.trim().toLowerCase();
      items = MAKES.filter((m) => !t || m.toLowerCase().includes(t)).sort((a, b) => (t && b.toLowerCase().startsWith(t)) - (t && a.toLowerCase().startsWith(t)));
      const typed = inp.value.trim(), exact = MAKES.some((m) => m.toLowerCase() === typed.toLowerCase());
      list.innerHTML = items.map((m, i) => `<li role="option" id="mk${i}" data-v="${esc(m)}" aria-selected="${i === act}">${esc(m)}</li>`).join('') + (typed && !exact ? `<li class="combo__own" role="option" data-v="${esc(typed)}">Use “${esc(typed)}”</li>` : '') + (!items.length && !typed ? '' : '');
      const open = !!list.children.length; list.hidden = !open; inp.setAttribute('aria-expanded', open);
    };
    const pick = (v) => { inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); list.hidden = true; inp.setAttribute('aria-expanded', 'false'); act = -1; };
    inp.addEventListener('focus', () => draw(!inp.value));
    inp.addEventListener('input', (e) => { if (e.isTrusted) { act = -1; draw(false); } });
    inp.addEventListener('keydown', (e) => {
      const n = list.children.length; if (list.hidden && e.key === 'ArrowDown') { draw(true); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); act = (act + (e.key === 'ArrowDown' ? 1 : -1) + n) % n; [...list.children].forEach((li, i) => li.setAttribute('aria-selected', i === act)); list.children[act]?.scrollIntoView({ block: 'nearest' }); }
      else if (e.key === 'Enter' && !list.hidden && act >= 0) { e.preventDefault(); pick(list.children[act].dataset.v); }
      else if (e.key === 'Escape') { list.hidden = true; inp.setAttribute('aria-expanded', 'false'); }
    });
    list.addEventListener('mousedown', (e) => { const li = e.target.closest('li[data-v]'); if (li) { e.preventDefault(); pick(li.dataset.v); } });
    box.querySelector('.combo__btn').addEventListener('mousedown', (e) => { e.preventDefault(); if (list.hidden) { inp.focus(); draw(true); } else list.hidden = true; });
    inp.addEventListener('blur', () => setTimeout(() => { list.hidden = true; inp.setAttribute('aria-expanded', 'false'); }, 120));
  })();
  const yNow = new Date().getFullYear() + 1;
  $('#year').innerHTML = Array.from({ length: 40 }, (_, i) => yNow - i).map((y) => `<option ${y === +st.vehicle.year ? 'selected' : ''}>${y}</option>`).join('');
  // build card from the Wrap & PPF Workshop
  if (st.build && st.build.model === 'Wrap & PPF Workshop') {
    const first = $('.bk-step[data-step="1"]');
    if (first && !$('#studioBuild')) first.insertAdjacentHTML('beforebegin', `<aside class="bk-studio" id="studioBuild" aria-label="Your Wrap and PPF build">
      <span class="bk-studio__eb">Your Wrap &amp; PPF build</span>
      <b>${esc([st.build.colour, st.build.finish].filter(Boolean).join(' · '))}</b>
      <p>${esc([st.build.coverage, st.build.tint].filter(Boolean).join(' · '))}${st.build.extras.length ? `<br>${esc(st.build.extras.join(' · '))}` : ''}</p>
      <div class="bk-studio__acts">${st.build.pdf ? `<a href="${esc(st.build.pdf)}" target="_blank" rel="noopener">Download your spec PDF</a>` : ''}${st.build.cfg ? `<a href="${esc(st.build.cfg)}">Edit in the Workshop</a>` : ''}</div>
      <small>Your details from the workshop are filled in below. Check them and choose a date.</small>
    </aside>`);
  }
  $('#make').value = st.vehicle.make; $('#model').value = st.vehicle.model; $('#reg').value = st.vehicle.reg;
  ['make', 'model', 'reg', 'year'].forEach((k) => $('#' + k).addEventListener('input', (e) => { st.vehicle[k] = e.target.value; if (k !== 'reg') { st.vehicleId = null; markSaved(); } guessSize(); render(); }));
  function guessSize() {
    if (st.sizeTouched) return;
    const t = `${st.vehicle.make} ${st.vehicle.model}`;
    const g = /(x7|gls|g ?wagon|g63|range rover|defender|land cruiser|cayenne|q8|q7|urus|bentayga|hilux|ranger|bakkie|amarok|fortuner|lx|p-?series)/i.test(t) ? 'lsuv' : /(x[1-6]\b|ix\d?|gl[abce]\b|gle|q[2-6]\b|rx|nx|ux|tiguan|t-roc|touareg|rav4|cx-?\d|macan|xc\d0|evoque|velar|discovery|jolion|h6|tucson|sportage|cruiser|kodiaq|suv)/i.test(t) ? 'suv' : /(golf|polo|1 ?series|a ?class|\ba[13]\b|mini|swift|baleno|i20|i10|fiesta|yaris|starlet|hatch|clio)/i.test(t) ? 'hatch' : /(series|class|sedan|corolla|camry|m3|m5|\ba[4-8]\b|c\d{3}|e-?class|s-?class|is\b|es\b|ls\b)/i.test(t) ? 'sedan' : '';
    if (g && g !== st.vehicle.size) { st.vehicle.size = g; drawSizes(); }
  }
  function drawSizes() {
    /* typographic size cards: index, big thin label, example models, and a "from" price for the chosen service */
    const svc = st.service && AG.service(st.service); const pk = st.pkg && AG.pkg(st.pkg);
    const fromFor = (sz) => {
      if (pk) return pk.quote ? '' : AG.priceOf(pk, sz);
      if (!svc) return '';
      const v = svc.packages.filter((p) => !p.quote).map((p) => AG.priceOf(p, sz)).filter((n) => n > 0);
      return v.length ? Math.min(...v) : '';
    };
    $('#sizes').innerHTML = AG.SIZES.map((s, i) => { const f = fromFor(s.id); return `<button type="button" class="bk-size" role="radio" aria-checked="${st.vehicle.size === s.id}" data-v="${s.id}"><span class="bk-size__n">${String(i + 1).padStart(2, '0')}</span><b>${s.label}</b><small>${s.hint}</small>${f ? `<span class="bk-size__p">from ${H(f)}</span>` : ''}<span class="bk-tick">${check}</span></button>`; }).join('');
  }
  $('#sizes').addEventListener('click', (e) => { const b = e.target.closest('.bk-size'); if (!b) return; st.vehicle.size = b.dataset.v; st.sizeTouched = true; drawSizes(); render(); });
  $('#photos').addEventListener('change', (e) => { Array.from(e.target.files).slice(0, 6).forEach((f) => { photos.push(f); const u = URL.createObjectURL(f); $('#thumbs').insertAdjacentHTML('beforeend', `<img src="${u}" alt="Uploaded photo of current condition">`); }); });
  // returning clients
  function drawSaved() {
    const u = S.session(); const cars = u ? S.where('vehicles', (v) => v.owner === u.id) : [];
    if (!cars.length) { $('#savedCars').innerHTML = ''; return; }
    $('#savedCars').innerHTML = `<div class="bk-lbl"><span>From My Garage</span></div><div class="bk-saved">${cars.map((v) => `<button type="button" class="bk-savedcar" aria-pressed="${st.vehicleId === v.id}" data-v="${v.id}"><img src="${esc(v.photo || 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/photo/supercar-white.jpg')}" alt=""><span><b>${esc(v.make)} ${esc(v.model)}</b><small>${esc(v.year || '')}${v.reg ? ' · ' + esc(v.reg) : ''}</small></span></button>`).join('')}</div>`;
  }
  function markSaved() { $$('#savedCars .bk-savedcar').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === st.vehicleId)); }
  $('#savedCars').addEventListener('click', (e) => {
    const b = e.target.closest('.bk-savedcar'); if (!b) return; const v = S.find('vehicles', b.dataset.v); if (!v) return;
    st.vehicleId = v.id; st.vehicle = { make: v.make, model: v.model, year: v.year, size: v.size, colour: v.colour || '', reg: v.reg || '' };
    $('#make').value = v.make; $('#model').value = v.model; $('#year').value = v.year; $('#reg').value = v.reg || '';
    st.sizeTouched = true; drawSizes(); markSaved(); render();
  });

  /* ---------- STEP 2 · protection ---------- */
  function drawCats() {
    $('#cats').innerHTML = AG.SERVICES.map((s) => { const m = AG.minPrice(s); return `<button type="button" class="bk-cat" role="radio" aria-checked="${st.service === s.id}" data-v="${s.id}"><img src="https://onlinepixelcode-collab.github.io/argentum-premium/assets/photo/${SERVICE_IMG[s.id]}.jpg" alt="" loading="lazy"><span class="bk-cat__in"><b>${s.short}</b><small>${m ? 'From ' + H(m) : 'Quoted'}</small></span></button>`; }).join('');
  }
  $('#cats').addEventListener('click', (e) => {
    const b = e.target.closest('.bk-cat'); if (!b) return;
    if (st.service !== b.dataset.v) { st.service = b.dataset.v; st.pkg = ''; st.addons = st.addons.filter((a) => !AG.addon(a).needs || AG.addon(a).needs === st.service); }
    drawCats(); drawPkgs(true); render();
  });
  function drawPkgs(animate) {
    const s = st.service && AG.service(st.service);
    $('#pkSub').textContent = st.wrap ? `From the Wrap Workshop: ${[st.wrap.finish, st.wrap.colour, st.wrap.coverage && st.wrap.coverage.replace('-', ' ')].filter(Boolean).join(' · ')}.` : `Pick a discipline, then a package. Prices shown for a ${sizeLabel().toLowerCase()}.`;
    if (!s) { $('#pks').innerHTML = `<div class="bk-empty"><b>Start with a discipline.</b><span>Film for chips, ceramic for gloss, correction for swirls, a wrap for a new colour.</span></div>`; return; }
    $('#pks').innerHTML = `<p class="bk-pks__blurb">${esc(s.blurb)}</p>` + s.packages.map((p) => {
      const rec = (p.recommended || []).includes(size()); const v = AG.priceOf(p, size());
      const price = p.quote ? '<small>Quoted</small><span class="bk-pk__q">after inspection</span>' : (AG.isFrom(p, size()) ? '<small>From</small>' : '') + H(v);
      return `<button type="button" class="bk-pk" role="radio" aria-checked="${st.pkg === p.id}" data-v="${p.id}">
        <span class="bk-radio" aria-hidden="true"></span>
        <span class="bk-pk__main"><b>${esc(shortName(p))}</b>${rec ? `<em class="bk-badge">Recommended for a ${sizeLabel().toLowerCase()}</em>` : ''}<small>${p.covers.slice(0, 4).map(esc).join(' · ')}</small></span>
        <span class="bk-pk__side"><span class="bk-pk__price">${price}</span><small>~${p.days} day${p.days > 1 ? 's' : ''} in workshop</small></span>
      </button>`;
    }).join('');
    if (animate && !RM) { const el = $('#pks'); el.classList.remove('is-enter'); void el.offsetWidth; el.classList.add('is-enter'); }
  }
  $('#pks').addEventListener('click', (e) => { const b = e.target.closest('.bk-pk'); if (!b) return; st.pkg = b.dataset.v; drawPkgs(); render(); });
  $('#pks').addEventListener('dblclick', (e) => { if (e.target.closest('.bk-pk')) go(3); });

  /* ---------- STEP 3 · add-ons ---------- */
  function drawAddons() {
    const list = AG.ADDONS.filter((a) => !a.needs || a.needs === st.service);
    const bundle = st.service === 'ppf' ? ['add-filmceramic', 'add-glass', 'add-wheel'] : st.service === 'ceramic' ? ['add-glass', 'add-leather', 'add-wheel'] : st.service === 'wrap' ? ['add-glass', 'add-smoked'] : st.service === 'detailing' ? ['add-glass', 'add-leather'] : ['add-glass', 'add-leather', 'add-smoked'];
    const have = bundle.every((b) => st.addons.includes(b));
    $('#bundle').innerHTML = `<div class="bk-bundle"><div><span class="bk-bundle__k">Complete protection</span><b>${bundle.map((b) => AG.addon(b).name).join(' + ')}</b></div><button type="button" class="btn btn--sm ${have ? '' : 'btn--primary'}" id="bundleBtn" aria-pressed="${have}">${have ? 'Added' : 'Add all'}</button></div>`;
    $('#bundleBtn').onclick = () => { st.addons = have ? st.addons.filter((a) => !bundle.includes(a)) : [...new Set([...st.addons, ...bundle])]; drawAddons(); render(); };
    $('#addons').innerHTML = list.map((a) => `<label class="bk-add ${st.addons.includes(a.id) ? 'is-on' : ''}"><span class="bk-add__t"><b>${esc(a.name)}</b><small>${a.quote ? 'Quoted after inspection' : '+' + H(a.price)}</small></span><span class="toggle"><input type="checkbox" data-v="${a.id}" ${st.addons.includes(a.id) ? 'checked' : ''} aria-label="Add ${esc(a.name)}"><i></i></span></label>`).join('');
  }
  $('#addons').addEventListener('change', (e) => { const i = e.target.closest('input'); if (!i) return; st.addons = i.checked ? [...new Set([...st.addons, i.dataset.v])] : st.addons.filter((a) => a !== i.dataset.v); drawAddons(); render(); const n = $(`#addons input[data-v="${i.dataset.v}"]`); n && n.focus(); });

  /* ---------- STEP 4 · date & time ---------- */
  let calMonth = null;
  function drawCal() {
    if (!calMonth) { const nx = st.date || S.nextAvailable(days()); const d = nx ? S.utils.parse(nx) : S.utils.today(); calMonth = new Date(d.getFullYear(), d.getMonth(), 1); }
    const y = calMonth.getFullYear(), m = calMonth.getMonth(); const today = S.utils.today();
    $('#calM').textContent = calMonth.toLocaleDateString('en-ZA', { month: 'long', year: 'numeric' });
    const first = (new Date(y, m, 1).getDay() + 6) % 7; const n = new Date(y, m + 1, 0).getDate();
    let html = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => `<span class="bk-cal__dow" aria-hidden="true" title="${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i]}">${d}</span>`).join('');
    for (let i = 0; i < first; i++) html += '<span class="bk-day is-blank"></span>';
    for (let d = 1; d <= n; d++) {
      const dt = new Date(y, m, d); const k = S.utils.iso(dt);
      let cls = 'bk-day'; let label = '';
      if (dt <= today) { cls += ' is-past'; label = 'unavailable'; }
      else { const L = S.dayLoad(k); if (L.status === 'closed') { cls += ' is-closed'; label = 'closed'; } else if (L.status === 'full' || !S.slotsFor(k).length) { cls += ' is-full'; label = 'fully booked'; } else if (!S.canFit(k, days())) { cls += ' is-nofit'; label = `not enough consecutive days for a ${days()}-day job`; } else if (L.status === 'limited') { cls += ' is-limited'; label = 'limited availability'; } else { cls += ' is-open'; label = 'available'; } }
      if (+dt === +today) cls += ' is-today';
      const dis = /is-past|is-closed|is-full|is-nofit/.test(cls);
      html += `<button type="button" class="${cls}" data-v="${k}" aria-pressed="${st.date === k}" aria-label="${dt.toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long' })}, ${label}" ${dis ? 'disabled' : ''}>${d}</button>`;
    }
    $('#calG').innerHTML = html;
    $('#calPrev').disabled = y === today.getFullYear() && m === today.getMonth();
    $('#dtSub').textContent = P() ? `Live availability for a ${days()}-day ${shortName(P()).toLowerCase()}. Days that can't fit the whole job are greyed out.` : 'Live workshop availability.';
  }
  $('#calPrev').onclick = () => { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1); drawCal(); };
  $('#calNext').onclick = () => { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1); drawCal(); };
  $('#calG').addEventListener('click', (e) => { const b = e.target.closest('.bk-day'); if (!b || b.disabled) return; st.date = b.dataset.v; st.slot = ''; drawCal(); drawSlots(); render(); const nb = $(`#calG [data-v="${st.date}"]`); nb && nb.focus(); });
  $('#calG').addEventListener('keydown', (e) => {
    const b = e.target.closest('.bk-day'); if (!b) return; const map = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }; if (!(e.key in map)) return;
    e.preventDefault(); const all = $$('#calG .bk-day:not(.is-blank)'); let i = all.indexOf(b) + map[e.key];
    while (all[i] && all[i].disabled) i += Math.sign(map[e.key]); if (all[i]) all[i].focus();
  });
  function drawSlots() {
    if (!st.date) { $('#slots').innerHTML = '<p class="bk-muted">Choose a day first. The calendar opens on the next month with space for your job.</p>'; $('#handback').hidden = true; return; }
    const sl = S.slotsFor(st.date);
    if (st.slot && !sl.some((s) => s.id === st.slot)) st.slot = '';
    if (!st.slot && sl.length === 1) st.slot = sl[0].id;
    $('#slots').innerHTML = `<p class="bk-slots__day">${S.fmtDate(st.date, { weekday: 'long', day: 'numeric', month: 'long' })}</p>` + sl.map((s) => `<button type="button" class="bk-slot" role="radio" aria-checked="${st.slot === s.id}" data-v="${s.id}"><span class="bk-radio" aria-hidden="true"></span><span><b>${s.label}</b><small>${s.time}</small></span></button>`).join('');
    const hb = S.handBack(st.date, days());
    $('#handback').hidden = false;
    $('#handback').innerHTML = `<span class="bk-hb__k">Estimated hand-back</span><b>${S.fmtDate(hb, { weekday: 'long', day: 'numeric', month: 'long' })}</b><small>${days()} working day${days() > 1 ? 's' : ''}. We message you the moment it's ready.</small>`;
  }
  $('#slots').addEventListener('click', (e) => { const b = e.target.closest('.bk-slot'); if (!b) return; st.slot = b.dataset.v; drawSlots(); render(); });

  /* ---------- STEP 5 · details + courtesy ---------- */
  function drawCourtesy() {
    $('#courtesy').checked = st.courtesy; $('#courtesySub').classList.toggle('is-on', st.courtesy);
    if (!st.courtesy) { $('#courtesySub').innerHTML = ''; return; }
    if (!st.date) { $('#courtesySub').innerHTML = '<p class="bk-muted">Pick a drop-off date first to check which cars are free.</p>'; return; }
    const cars = AG.FLEET.map((c) => ({ ...c, ok: S.fleetAvailable(c.id, st.date, days()) }));
    if (!st.courtesyCar || !cars.find((c) => c.id === st.courtesyCar && c.ok)) st.courtesyCar = (cars.find((c) => c.ok && c.id === 'corolla') || cars.find((c) => c.ok) || {}).id || '';
    $('#courtesySub').innerHTML = `<div class="bk-fleet" role="radiogroup" aria-label="Courtesy car">${cars.map((c) => `<button type="button" class="bk-car" role="radio" aria-checked="${st.courtesyCar === c.id}" data-v="${c.id}" ${c.ok ? '' : 'disabled'}><img src="${c.img}" alt=""><b>${esc(c.name)}</b><small>${c.ok ? `${H(c.rate)}/day excl. VAT · ${c.trans}` : 'Out on those dates'}</small></button>`).join('')}</div>`;
  }
  $('#courtesy').addEventListener('change', (e) => { st.courtesy = e.target.checked; drawCourtesy(); render(); });
  $('#courtesySub').addEventListener('click', (e) => { const b = e.target.closest('.bk-car'); if (!b || b.disabled) return; st.courtesyCar = b.dataset.v; drawCourtesy(); render(); });
  $('#collect').checked = st.collect; $('#collectSub').classList.toggle('is-on', st.collect); $('#collectAddr').value = st.collectAddr || '';
  $('#collect').addEventListener('change', (e) => { st.collect = e.target.checked; $('#collectSub').classList.toggle('is-on', st.collect); render(); });
  $('#collectAddr').addEventListener('input', (e) => { st.collectAddr = e.target.value; save(); });
  ['name', 'mobile', 'email', 'notes'].forEach((k) => { const el = $('#' + k); el.value = st.contact[k] || ''; el.addEventListener('input', () => { st.contact[k] = el.value; render(); }); });
  $('#pref').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; st.contact.pref = b.dataset.v; $$('#pref button').forEach((x) => x.setAttribute('aria-pressed', x === b)); save(); });
  $$('#pref button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.v === st.contact.pref));
  $('#acct').checked = st.account; $('#pwWrap').hidden = !st.account;
  $('#acct').addEventListener('change', (e) => { st.account = e.target.checked; $('#pwWrap').hidden = !st.account; save(); });
  if (user) { $('#acctBox').innerHTML = `<p class="bk-signed">Signed in as <b>${esc(user.name)}</b>. This booking appears in your <a class="link-u" href="/my-garage/">My Garage</a> the moment you confirm.</p>`; $('#detSub').textContent = 'Filled in from your account. Check they\'re right.'; }

  /* ---------- STEP 6 · review ---------- */
  function drawReview() {
    const p = P(); const v = st.vehicle; const qt = quote();
    const edit = (n, what) => `<button type="button" class="bk-edit" data-goto="${n}" aria-label="Edit ${what}">Edit</button>`;
    const car = (AG.FLEET.find((c) => c.id === st.courtesyCar) || { name: 'Requested' }).name;
    const items = [
      ['Vehicle', `${esc([v.year, v.make, v.model].filter(Boolean).join(' '))}<small>${sizeLabel()}${v.reg ? ' · ' + esc(v.reg) : ''}</small>`, 1],
      ['Package', `${p ? esc(p.name) : '—'}<small>${p ? (p.quote ? 'Quoted after inspection' : (AG.isFrom(p, size()) ? 'From ' : '') + H(AG.priceOf(p, size()))) : ''}${st.wrap && !st.build ? ' · ' + esc([st.wrap.finish, st.wrap.colour, st.wrap.coverage].filter(Boolean).join(' · ')) : ''}${st.build ? ' · Your build: ' + esc(buildLine()) : ''}</small>`, 2],
      ['Add-ons', st.addons.length ? `${st.addons.length} selected<small>${st.addons.map((a) => esc(AG.addon(a).name)).join(', ')}</small>` : 'None<small>Add any time before drop-off</small>', 3],
      ['Drop-off', st.date ? `${S.fmtDate(st.date, { weekday: 'short', day: 'numeric', month: 'short' })}<small>${S.slotTime(st.slot)} · hand-back ${S.fmtDate(S.handBack(st.date, days()), { weekday: 'short', day: 'numeric', month: 'short' })}</small>` : '—', 4],
      ['Contact', `${esc(st.contact.name)}<small>${esc(st.contact.mobile)}${st.contact.email ? ' · ' + esc(st.contact.email) : ''}</small>`, 5],
      ['Extras', `${st.courtesy ? esc(car) : 'No courtesy car'}<small>${st.collect ? 'Collection requested' + (st.collectAddr ? ' · ' + esc(st.collectAddr) : '') : 'Self drop-off'} · 1-year warranty</small>`, 5],
    ];
    $('#review').innerHTML = `<dl class="bk-rv__grid">${items.map(([k, val, n]) => `<div class="bk-rv__it"><dt>${k}${edit(n, k.toLowerCase())}</dt><dd>${val}</dd></div>`).join('')}</dl>
      <div class="bk-rv__tot"><div><span>${qt.from ? 'Estimated total' : 'Total'}</span><small>${qt.from ? 'Final quote after inspection. Quote-only items are confirmed at drop-off.' : 'Nothing to pay today · settle on collection'}</small></div><b>${qt.from ? '<i>From</i>' : ''}${H(qt.total)}</b></div>`;
    $$('#via button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.v === st.via));
    const dep = S.settings().deposit || {};
    $('#depositBox').innerHTML = dep.enabled ? `<label class="check"><input type="checkbox" id="payDep"><span>Pay a ${dep.percent}% deposit now (${H(qt.total * dep.percent / 100)}) to lock in your slot. Optional.</span></label>` : `<span class="bk-pill">No deposit</span><span>Nothing to pay today. Settle on collection once you're happy.</span>`;
  }
  $('#via').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; st.via = b.dataset.v; $$('#via button').forEach((x) => x.setAttribute('aria-pressed', x === b)); save(); });
  $('#review').addEventListener('click', (e) => { const a = e.target.closest('[data-goto]'); if (!a) return; e.preventDefault(); go(+a.dataset.goto); });

  /* ---------- live summary ---------- */
  let lastTotal = -1;
  function summary() {
    const v = st.vehicle; const p = P(); const qt = quote(); const s = AG.service(st.service);
    const addSum = st.addons.reduce((n, a) => n + (AG.addon(a).price || 0), 0);
    const rows = [
      ['Size', v.size ? sizeLabel() : null],
      ['Package', p ? `${esc(shortName(p))}<i>${p.quote ? 'Quoted' : (AG.isFrom(p, size()) ? 'from ' : '') + H(AG.priceOf(p, size()))}</i>` : (s ? esc(s.name) : null)],
      ['Add-ons', st.addons.length ? `${st.addons.length} selected<i>${addSum ? '+' + H(addSum) : 'Quoted'}</i>` : null],
      ['Drop-off', st.date ? S.fmtDate(st.date, { weekday: 'short', day: 'numeric', month: 'short' }) + (st.slot ? `<i>${S.slotTime(st.slot)}</i>` : '') : null],
      ...(st.build ? [['Your build', esc(buildLine() || st.build.model || 'Configured build') + (st.build.pdf ? `<i><a href="${esc(st.build.pdf)}" target="_blank" rel="noopener">Spec PDF</a></i>` : '')]] : []),
      ['Courtesy', st.courtesy ? esc((AG.FLEET.find((c) => c.id === st.courtesyCar) || {}).name || 'Requested') : null],
    ];
    const html = rows.map(([k, val]) => `<div class="${val ? '' : 'is-empty'}"><dt>${k}</dt><dd>${val || '—'}</dd></div>`).join('');
    $('#sumRows').innerHTML = html; $('#msRows').innerHTML = `<div><dt>Vehicle</dt><dd>${esc([v.make, v.model].filter(Boolean).join(' ')) || '—'}</dd></div>` + html;
    $('#sumCar').textContent = [v.year && (v.make || v.model) ? v.year : '', v.make, v.model].filter(Boolean).join(' ') || 'Your vehicle';
    const tot = H(qt.total);
    $('#sumTotal').innerHTML = (qt.from ? '<i>From</i>' : '') + tot; $('#msTotal').innerHTML = (qt.from ? '<i>From</i>' : '') + tot;
    $('#sumLbl').textContent = qt.from ? 'Estimated total' : 'Total';
    $('#sumNote').textContent = qt.from ? 'Final quote after inspection' : (p ? 'Nothing to pay today' : 'Choose a package to price it');
    $('#msNote').textContent = (qt.from ? 'Final quote after inspection. ' : '') + '1-year warranty · courtesy car, no deposit.';
    if (qt.total !== lastTotal && lastTotal !== -1) [$('#sumTotal'), $('#msTotal')].forEach((el) => { el.classList.remove('is-bump'); void el.offsetWidth; el.classList.add('is-bump'); });
    lastTotal = qt.total;
    $('#sumTime').textContent = p ? `~${days()} day${days() > 1 ? 's' : ''} in workshop` : '';
  }

  /* ---------- validation + navigation ---------- */
  function valid(n, show) {
    const fail = (msg, el) => { if (show) { toast('One more thing', msg); el && el.focus(); } return false; };
    if (n === 1) { if (!st.vehicle.make.trim()) return fail('Add the make of your vehicle.', $('#make')); if (!st.vehicle.model.trim()) return fail('Add the model.', $('#model')); if (!st.vehicle.size) return fail('Choose a size class so we can price it correctly.', $('#sizes button')); }
    if (n === 2) { if (!st.pkg) return fail(st.service ? 'Choose a package.' : 'Choose a discipline, then a package.', st.service ? $('#pks .bk-pk') : $('#cats button')); }
    if (n === 4) { if (!st.date) return fail('Pick a drop-off day.', $('#calG .bk-day:not([disabled]):not(.is-blank)')); if (!st.slot) return fail('Choose a drop-off slot.', $('#slots .bk-slot')); if (!S.canFit(st.date, days())) return fail('That day just filled up. Please pick another.'); }
    if (n === 5) {
      if (st.contact.name.trim().length < 2) return fail('Add your full name.', $('#name'));
      if (st.contact.mobile.replace(/\D/g, '').length < 9) return fail('Add a valid mobile number.', $('#mobile'));
      if (!st.contact.email) return fail('Add your email so we can send your booking confirmation.', $('#email'));
      if (!/^\S+@\S+\.\S+$/.test(st.contact.email)) return fail('Check your email address.', $('#email'));
      if (st.account && !S.session() && (($('#pw').value || '').length < 6)) return fail('Choose a password of at least 6 characters.', $('#pw'));
      if (st.account && !st.contact.email) return fail('Add an email to create your account.', $('#email'));
    }
    return true;
  }
  let dir = 1;
  function go(n, fromPop) {
    n = Math.max(1, Math.min(6, n));
    if (n === st.step) return;
    if (n > st.step) for (let i = st.step; i < n; i++) if (!valid(i, !fromPop || true)) { n = i; break; }
    if (n === st.step) return;
    dir = n >= st.step ? 1 : -1; st.step = n;
    if (!fromPop) history.pushState({ step: n }, '', '#step-' + n);
    render(true);
    scrollToPanel();
    const h = $(`.bk-step[data-step="${n}"] .bk-step__h`); h && setTimeout(() => h.focus({ preventScroll: true }), 60);
  }
  addEventListener('popstate', (e) => { const n = (e.state && e.state.step) || +((location.hash.match(/step-(\d)/) || [])[1] || 1); go(n, true); });
  const next = () => { if (st.step === 6) $('#bkPanel').requestSubmit(); else go(st.step + 1); };
  const back = () => { if (st.step > 1) { if (history.state && history.state.step === st.step && st.step > 1) history.back(); else go(st.step - 1); } };
  $('#next').onclick = next; $('#mNext').onclick = next;
  $('#back').onclick = back; $('#mBack').onclick = back;
  $('#bkPanel').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing && e.target.tagName !== 'TEXTAREA' && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'A' && e.target.type !== 'checkbox' && st.step < 6) { e.preventDefault(); go(st.step + 1); }
  });
  $('#msBar').addEventListener('click', () => { const o = $('#mbar').classList.toggle('is-open'); $('#msBar').setAttribute('aria-expanded', o); $('#msheet').setAttribute('aria-hidden', !o); });
  /* bring the top of the step panel into view after a step change (Lenis-aware) */
  function scrollToPanel() {
    const navH = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 80;
    const anchor = $('#bkPanel');
    const top = Math.max(0, anchor.getBoundingClientRect().top + scrollY - navH - 16);
    if (scrollY <= top + 4) return;
    if (window.__lenis) window.__lenis.scrollTo(top, { duration: RM ? 0 : .8 }); else window.scrollTo({ top, behavior: RM ? 'auto' : 'smooth' });
  }

  function render(stepChanged) {
    $$('.bk-step').forEach((s) => s.classList.toggle('is-on', +s.dataset.step === st.step));
    if (stepChanged) {
      if (st.step === 1) drawSizes();
      if (st.step === 2) { drawCats(); drawPkgs(); }
      if (st.step === 3) drawAddons();
      if (st.step === 4) { drawCal(); drawSlots(); }
      if (st.step === 5) drawCourtesy();
      if (st.step === 6) drawReview();
      const cur = $(`.bk-step[data-step="${st.step}"]`);
      if (cur && !RM) { cur.style.setProperty('--dir', dir); cur.classList.remove('is-enter'); void cur.offsetWidth; cur.classList.add('is-enter'); }
    }
    progress(); stage(stepChanged); summary(); save();
    $('#back').disabled = $('#mBack').disabled = st.step === 1;
    const label = st.step === 6 ? 'Confirm reservation' : st.step === 3 ? (st.addons.length ? 'Continue' : 'Skip add-ons') : 'Continue';
    $('#nextL').textContent = label; $('#mNext').textContent = st.step === 6 ? 'Confirm' : st.step === 3 && !st.addons.length ? 'Skip' : 'Continue';
    $('#hint').style.visibility = st.step === 6 ? 'hidden' : 'visible';
    document.body.dataset.step = st.step;
  }

  /* ---------- abandoned-booking lead (studio-team My Garage → Leads) ---------- */
  let leadSaved = false; let confirmed = false;
  function saveLead() {
    if (leadSaved || confirmed || st.contact.mobile.replace(/\D/g, '').length < 9) return;
    leadSaved = true; const p = P();
    S.insert('leads', { name: st.contact.name || 'Website visitor', mobile: st.contact.mobile, email: st.contact.email, interest: `${p ? p.name : 'Booking'} · ${[st.vehicle.make, st.vehicle.model].join(' ').trim()}`, source: `Abandoned booking (step ${st.step})`, at: Date.now(), status: 'new' }, { type: 'leads' });
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && st.step >= 5) saveLead(); });
  addEventListener('pagehide', () => { if (st.step >= 5) saveLead(); });

  /* ---------- submit ---------- */
  $('#bkPanel').addEventListener('submit', (e) => {
    e.preventDefault();
    if (confirmed) return;
    for (let i = 1; i <= 5; i++) if (!valid(i, false)) { go(i); valid(i, true); return; }
    if (!$('#terms').checked) { toast('Almost there', 'Please accept the terms to confirm.'); $('#terms').focus(); return; }
    if (!S.canFit(st.date, days())) { toast('That slot just went', 'Someone booked it a moment ago. Pick another day.'); go(4); return; }
    const via = st.via === 'both' ? ['whatsapp', 'email'] : [st.via];
    if (via.includes('email') && !st.contact.email) { toast('Email needed', 'Add an email for an email confirmation, or choose WhatsApp.'); go(5); return; }
    const notes = [st.contact.notes, st.build && `Configured build: ${[st.build.model, buildLine(), st.build.extras.join(', ')].filter(Boolean).join(' · ')}${st.build.pdf ? ` · Spec PDF: ${st.build.pdf}` : ''}`, st.wrap && !st.build && `Wrap Workshop: ${[st.wrap.finish, st.wrap.colour, st.wrap.coverage].filter(Boolean).join(' · ')}`, st.collect && `Collection requested: ${st.collectAddr || 'address to confirm'}`, photos.length && `${photos.length} condition photo(s) attached`].filter(Boolean).join(' | ');
    if (st.account && !S.session()) { const r = S.register({ name: st.contact.name, email: st.contact.email, mobile: st.contact.mobile, password: $('#pw').value }); if (r.error) { toast('Account exists', 'Sign in to attach this booking to it, or untick "create an account".'); return; } }
    const b = S.createBooking({ vehicle: { ...st.vehicle, photo: null }, vehicleId: st.vehicleId, service: st.service, pkg: st.pkg, addons: st.addons, date: st.date, slot: st.slot, courtesy: st.courtesy ? st.courtesyCar || null : null, collection: st.collect, contact: { ...st.contact, notes }, account: st.account, confirmVia: via, source: 'Website' });
    confirmed = true;
    try { localStorage.removeItem(DRAFT); } catch (er) {}
    success(b, via);
    S.emailBooking(b).then((r) => { const n = $('#okMail'); if (n) n.innerHTML = r.ok ? `Confirmation emailed to <b>${esc(st.contact.email)}</b>. The workshop has your booking.` : 'Your booking is saved. If the confirmation email doesn’t arrive, send it to the workshop on WhatsApp below.'; });
  });

  function success(b, via) {
    const wa = S.waText(b); const cal = S.calLinks(b); const p = P(); const v = st.vehicle;
    const qt = quote();
    const car = [v.year, v.make, v.model].filter(Boolean).join(' ');
    const rows = [
      ['Vehicle', esc(car) + (v.reg ? `<small>${esc(v.reg)}</small>` : '')],
      ['Package', esc(p ? p.name : '') + (st.addons.length ? `<small>+ ${st.addons.map((a) => esc(AG.addon(a).name)).join(', ')}</small>` : '')],
      ['Drop-off', `${S.fmtDate(b.date, { weekday: 'long', day: 'numeric', month: 'long' })}<small>${S.slotTime(b.slot)} · Flamingo Business Park, Durban</small>`],
      st.courtesy ? ['Courtesy car', esc(st.courtesyCar ? ((AG.FLEET.find((f) => f.id === st.courtesyCar) || {}).name || 'Reserved') : 'Reserved') + '<small>Ready when you arrive</small>'] : null,
      qt.total ? ['Estimate', `${qt.from ? 'From ' : ''}${H(qt.total)}<small>Final quote after inspection · nothing to pay today</small>`] : null,
    ].filter(Boolean);
    $('#okIn').innerHTML = `
      <div class="bk-ok2__media" aria-hidden="true">
        <img src="https://onlinepixelcode-collab.github.io/argentum-premium/assets/photo/step-deliver.jpg" alt="">
        <span class="bk-ok2__tag"><i></i>Slot held for you</span>
      </div>
      <div class="bk-ok2__panel">
        <div class="bk-ok2__check" aria-hidden="true"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-16"/></svg></div>
        <span class="bk-ok2__k">Reservation confirmed</span>
        <h2 class="bk-ok2__h" id="okH" tabindex="-1">See you <em>${S.fmtDate(b.date, { weekday: 'long' })}.</em></h2>
        <div class="bk-ok2__ref"><span>Booking reference</span><b>${b.ref}</b><button type="button" class="bk-ok2__copy" id="okCopy" aria-label="Copy booking reference">Copy</button></div>
        <dl class="bk-ok2__rows">${rows.map(([k, val]) => `<div><dt>${k}</dt><dd>${val}</dd></div>`).join('')}</dl>
        <div class="bk-ok2__btns">
          <a class="btn btn--primary btn--lg" href="${S.trackLink(b)}">Track it in My Garage</a>
          <a class="btn btn--lg bk-ok2__home" href="/home/"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>Back to home</a>
        </div>
        <p class="bk-ok2__mail" id="okMail" aria-live="polite">Sending your confirmation email…</p>
        <a class="btn btn--lg btn--wa bk-ok2__wa" href="${S.waLink(S.waToWorkshop(b))}" target="_blank" rel="noopener">Send my booking to Argentum on WhatsApp</a>
        <div class="bk-ok2__more">
          ${via.includes('whatsapp') ? `<a href="${S.waLink(wa, st.contact.mobile)}" target="_blank" rel="noopener">Send a copy to my WhatsApp</a>` : ''}
          <span class="bk-ok2__cal">Add to calendar: <a href="${cal.google}" target="_blank" rel="noopener">Google</a> · <a href="${cal.ics}" download="argentum-${b.ref}.ics">Apple</a> · <a href="${cal.outlook}" target="_blank" rel="noopener">Outlook</a></span>
        </div>
        <ol class="bk-ok2__next" aria-label="What happens next">
          <li><b>Confirmation</b><span>By email now, and the workshop confirms on WhatsApp</span></li>
          <li><b>Drop-off</b><span>Walk-around inspection with you</span></li>
          <li><b>Live updates</b><span>A WhatsApp with a tracker link at every stage</span></li>
        </ol>
      </div>`;
    const ok = $('#ok'); ok.hidden = false; document.body.classList.add('is-booked');
    ok.classList.add('bk-ok2');
    requestAnimationFrame(() => ok.classList.add('is-on'));
    if (!RM) $('#okIn').classList.add('is-enter');
    const cp = $('#okCopy'); if (cp) cp.addEventListener('click', () => { try { navigator.clipboard.writeText(b.ref); cp.textContent = 'Copied'; setTimeout(() => (cp.textContent = 'Copy'), 1600); } catch (e) {} });
    setTimeout(() => $('#okH').focus(), 120);
  }

  /* ---------- boot ---------- */
  drawSaved(); drawSizes(); guessSize();
  const hashStep = +((location.hash.match(/step-(\d)/) || [])[1] || 0);
  if (hashStep && !q.toString()) st.step = hashStep;
  for (let i = 1; i < st.step; i++) if (!valid(i, false)) { st.step = i; break; }
  // workshop bookings start on step 1 so the client confirms the vehicle and its size class
  if (q.get('from') !== 'wrapstudio' && q.get('pkg') && AG.pkg(q.get('pkg')) && st.step === 1 && st.vehicle.make && st.vehicle.model && st.vehicle.size) st.step = 3;
  history.replaceState({ step: st.step }, '', '#step-' + st.step);
  render(true);
  S.on('*', () => { if (confirmed) return; if (st.step === 4) { drawCal(); drawSlots(); } if (st.step === 5) drawCourtesy(); });
})();
