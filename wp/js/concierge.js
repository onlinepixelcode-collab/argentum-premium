/* ==========================================================================
   ARGENTUM CONCIERGE — on-page assistant that can recommend, quote, book,
   track, reschedule and cancel against live services, prices & availability.

   Runs fully in the browser on a deterministic intent engine so it
   works offline. To connect a hosted LLM, set window.AG_CONCIERGE_ENDPOINT
   to an endpoint that accepts {messages, context} and returns {reply}; the
   booking actions below stay the source of truth for anything transactional.
   ========================================================================== */
(function () {
  const { $, I, gaugeSVG, setGauge } = window.AGUI;
  const S = window.AGStore; const B = AG.BIZ;
  let root, body, input, opened = false;
  let flow = null; // { type, step, data }
  const transcript = [];

  const MAKES = { bmw: 'BMW', mercedes: 'Mercedes-Benz', merc: 'Mercedes-Benz', benz: 'Mercedes-Benz', amg: 'Mercedes-AMG', audi: 'Audi', vw: 'Volkswagen', volkswagen: 'Volkswagen', golf: 'Volkswagen', polo: 'Volkswagen', toyota: 'Toyota', lexus: 'Lexus', porsche: 'Porsche', 'land rover': 'Land Rover', 'range rover': 'Land Rover', defender: 'Land Rover', ford: 'Ford', ranger: 'Ford', hilux: 'Toyota', fortuner: 'Toyota', volvo: 'Volvo', jeep: 'Jeep', mazda: 'Mazda', hyundai: 'Hyundai', kia: 'Kia', tesla: 'Tesla', gwm: 'GWM', haval: 'Haval', chery: 'Chery', mini: 'MINI', nissan: 'Nissan', suzuki: 'Suzuki', honda: 'Honda', bentley: 'Bentley', ferrari: 'Ferrari', lamborghini: 'Lamborghini', mclaren: 'McLaren', maserati: 'Maserati', jaguar: 'Jaguar' };
  const LSUV = /(x7|gls|g ?wagon|g63|range rover|defender|land cruiser|lc300|cayenne|q8|q7|urus|bentayga|escalade|hilux|ranger|bakkie|amarok|fortuner|everest|lx|navara|p-?series)/i;
  const SUV = /(x[1-6]\b|ix|gl[abce]\b|gle|q[2-6]\b|rx|nx|ux|tiguan|t-roc|touareg|rav4|cx-?\d|macan|xc\d0|evoque|velar|discovery|haval|h6|jolion|tucson|sportage|cruiser|kodiaq|suv|compass|wrangler)/i;
  const HATCH = /(golf|polo|1 ?series|a ?class|a\d\b|mini|swift|baleno|i20|i10|fiesta|yaris|starlet|hatch|up!|clio)/i;

  /* ---------- UI ---------- */
  function build() {
    root = document.createElement('section');
    root.className = 'chat chat--full'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Argentum Concierge'); root.setAttribute('aria-modal', 'false');
    root.innerHTML = `
      <div class="chat__hd">
        <div class="chat__avatar"><img src="https://onlinepixelcode-collab.github.io/argentum-premium/assets/brand/mark.png" alt=""></div>
        <div><b>Argentum Concierge</b></div>
        <button class="icon-btn chat__x" aria-label="Close concierge"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      </div>
      <div class="chat__body" id="chatBody" aria-live="polite"></div>
      <div class="chat__book"><button type="button" class="chat__bookbtn" id="chatBook"><span class="chat__bookic"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M9 15l2 2 4-4"/></svg></span><span><b>Book a slot</b><small>Live availability · confirmed on WhatsApp</small></span><svg class="chat__bookarr" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></div>
      <form class="chat__ft" autocomplete="off"><label class="sr-only" for="chatIn">Message the concierge</label><input id="chatIn" placeholder="Ask about PPF, ceramic, a quote…" maxlength="400"><button type="button" class="chat__mic" id="chatMic" aria-label="Speak your message" aria-pressed="false" title="Speak"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg><span class="chat__wave" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button><button class="chat__send" aria-label="Send"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12h15M13 6l6 6-6 6"/></svg></button></form>`;
    document.body.appendChild(root);
    body = root.querySelector('#chatBody'); input = root.querySelector('#chatIn');
    root.querySelector('.chat__x').addEventListener('click', close);
    root.querySelector('#chatBook').addEventListener('click', () => { user('Book a slot'); flow = null; startBooking(null); });
    // voice input (Web Speech API) — South African English
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition; const mic = root.querySelector('#chatMic');
    if (!SR) { mic.title = 'Voice input is not supported in this browser'; mic.classList.add('is-off'); mic.addEventListener('click', () => bot('Voice input isn\'t supported in this browser — try Chrome or Safari, or type your message.')); }
    else {
      let rec = null;
      mic.addEventListener('click', () => {
        if (rec) { rec.stop(); return; }
        rec = new SR(); rec.lang = 'en-ZA'; rec.interimResults = true; rec.maxAlternatives = 1;
        mic.classList.add('is-on'); mic.setAttribute('aria-pressed', 'true'); input.placeholder = 'Listening…';
        rec.onresult = (e) => { const r = Array.from(e.results).map((x) => x[0].transcript).join(''); input.value = r; if (e.results[e.results.length - 1].isFinal) { rec.stop(); setTimeout(() => root.querySelector('form').requestSubmit(), 250); } };
        rec.onerror = () => { rec && rec.stop(); };
        rec.onend = () => { mic.classList.remove('is-on'); mic.setAttribute('aria-pressed', 'false'); input.placeholder = 'Ask about PPF, ceramic, a quote…'; rec = null; };
        rec.start();
      });
    }
    root.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); const v = input.value.trim(); if (!v) return; input.value = ''; user(v); handle(v); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && opened) close(); });
    root.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
    body.setAttribute('data-lenis-prevent', '');
  }
  function open(intent) {
    if (!root) build();
    root.classList.add('is-open'); opened = true;
    if (!body.children.length) welcome();
    if (intent) { const map = { reserve: 'Reserve a slot', quote: 'Get a quote', track: 'Track my car', recommend: 'Which protection is right for me?' }; if (map[intent]) { user(map[intent]); handle(map[intent]); } }
    setTimeout(() => input.focus(), 300);
  }
  function close() { root.classList.remove('is-open'); opened = false; saveLeadIfAbandoned(); }

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function scroll() { requestAnimationFrame(() => body.scrollTo({ top: body.scrollHeight, behavior: 'smooth' })); }
  function user(t) { transcript.push({ from: 'client', text: t, at: Date.now() }); const m = document.createElement('div'); m.className = 'msg msg--me'; m.textContent = t; body.appendChild(m); scroll(); clearOpts(); }
  function clearOpts() { body.querySelectorAll('.chat__chips, .chat__opts').forEach((c) => c.remove()); }
  function bot(html, delay = 520) {
    return new Promise((res) => {
      const ty = document.createElement('div'); ty.className = 'msg msg--bot msg--typing'; ty.innerHTML = '<i></i><i></i><i></i>'; body.appendChild(ty); scroll();
      setTimeout(() => { ty.remove(); const m = document.createElement('div'); m.className = 'msg msg--bot'; m.innerHTML = html; body.appendChild(m); transcript.push({ from: 'concierge', text: m.textContent, at: Date.now() }); scroll(); res(m); }, Math.min(delay + html.length * 2, 1300));
    });
  }
  function chips(list) { const w = document.createElement('div'); w.className = 'chat__chips'; list.forEach((l) => { const b = document.createElement('button'); b.className = 'chip'; b.type = 'button'; b.textContent = l; b.onclick = () => { user(l); handle(l); }; w.appendChild(b); }); body.appendChild(w); scroll(); }
  function options(list, onPick) {
    const w = document.createElement('div'); w.className = 'chat__opts';
    list.forEach((o) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'chat__opt'; b.innerHTML = `<b style="font-weight:500">${esc(o.label)}</b>${o.meta ? `<span>${esc(o.meta)}</span>` : ''}`; b.onclick = () => { user(o.label); onPick(o); }; w.appendChild(b); });
    body.appendChild(w); scroll();
  }
  function card(html) { const c = document.createElement('div'); c.className = 'chat__card'; c.innerHTML = html; body.appendChild(c); scroll(); return c; }

  /* ---------- knowledge ---------- */
  const H = AG.fmt;
  const priceLine = (p, size = 'sedan') => { const v = AG.priceOf(p, size); return p.quote ? 'Quote after inspection' : (AG.isFrom(p, size) ? 'from ' : '') + H(v); };
  function guessCar(t) {
    const low = t.toLowerCase(); let make = null;
    Object.keys(MAKES).forEach((k) => { if (low.includes(k)) make = MAKES[k]; });
    const size = LSUV.test(t) ? 'lsuv' : SUV.test(t) ? 'suv' : HATCH.test(t) ? 'hatch' : /sedan|series|class|c\d{3}|a4|a6|corolla|camry|m3|m5|e-?class|s-?class/i.test(t) ? 'sedan' : null;
    const yr = (t.match(/\b(19[89]\d|20[0-3]\d)\b/) || [])[1];
    let model = t.replace(/\b(19[89]\d|20[0-3]\d)\b/, '').replace(new RegExp(Object.keys(MAKES).filter((k) => !['golf', 'polo', 'night-motion', 'ranger', 'defender', 'range rover'].includes(k)).join('|'), 'ig'), '').replace(/\b(i have an?|my|it'?s an?|a|an|the|car is)\b/ig, '').trim();
    if (!make && !size) return null;
    return { make: make || '', model: model.replace(/\s+/g, ' ').slice(0, 40) || '', year: yr ? +yr : '', size: size || 'sedan' };
  }
  function nextDays(days = 1, n = 6) {
    const out = []; let d = S.utils.addDays(S.utils.today(), 1);
    for (let i = 0; i < 45 && out.length < n; i++) { const k = S.utils.iso(d); if (!S.isClosed(k) && S.canFit(k, days) && S.slotsFor(k).length) out.push(k); d = S.utils.addDays(d, 1); }
    return out;
  }
  function parseDate(t) {
    const low = t.toLowerCase().trim(); const now = S.utils.today();
    if (/tomorrow/.test(low)) return S.utils.iso(S.utils.addDays(now, 1));
    const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const di = days.findIndex((d) => low.includes(d) || low.includes(d.slice(0, 3) + ' '));
    if (di >= 0) { let d = S.utils.addDays(now, 1); while (d.getDay() !== di) d = S.utils.addDays(d, 1); return S.utils.iso(d); }
    const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    const m1 = low.match(/(\d{1,2})\s*(?:st|nd|rd|th)?\s*([a-z]{3})/); const m2 = low.match(/([a-z]{3})[a-z]*\s*(\d{1,2})/); const m3 = low.match(/(\d{4})-(\d{2})-(\d{2})/); const m4 = low.match(/(\d{1,2})\/(\d{1,2})/);
    let day, mon;
    if (m3) return `${m3[1]}-${m3[2]}-${m3[3]}`;
    if (m1 && months.includes(m1[2])) { day = +m1[1]; mon = months.indexOf(m1[2]); }
    else if (m2 && months.includes(m2[1])) { day = +m2[2]; mon = months.indexOf(m2[1]); }
    else if (m4) { day = +m4[1]; mon = +m4[2] - 1; }
    if (day == null) return null;
    let y = now.getFullYear(); const cand = new Date(y, mon, day); if (cand < now) y++;
    return S.utils.iso(new Date(y, mon, day));
  }
  const fmtD = (k) => S.fmtDate(k, { weekday: 'short', day: 'numeric', month: 'short' });

  /* ---------- welcome ---------- */
  async function welcome() {
    const u = S.session();
    await bot(`Welcome to Argentum${u && u.role === 'client' ? ', ' + esc(u.name.split(' ')[0]) : ''}. What are we protecting today?`, 200);
    chips(['Reserve a slot', 'Which protection is right for me?', 'PPF vs Ceramic', 'Get a quote', 'Track my car', 'Workshop hours & directions']);
  }

  /* ---------- router ---------- */
  async function handle(t) {
    const low = t.toLowerCase();
    if (flow && !/^(cancel that|stop|start over|menu|restart)$/i.test(low)) return step(t);
    if (/start over|restart|menu/.test(low)) { flow = null; return welcome(); }
    if (/reschedul|move my|change (my )?(booking|date)/.test(low)) return startManage('reschedule');
    if (/cancel/.test(low)) return startManage('cancel');
    if (/track|status|where.*(my )?car|update on my/.test(low)) return startTrack();
    if (/reserve|book|appointment|slot/.test(low)) return startBooking(guessCar(t));
    if (/vs|versus|difference|compare/.test(low) && /ppf|film|ceramic|wrap/.test(low)) return compare();
    if (/right for me|recommend|which (one|protection|package)|advise|suggest/.test(low)) return startRecommend(guessCar(t));
    if (/quote|price|cost|how much|pricing/.test(low)) return startQuote(guessCar(t), low);
    if (/hour|open|close|direction|where are you|address|location|map/.test(low)) return hours();
    if (/warranty|guarantee/.test(low)) { await bot(`Every Argentum service carries a <b>1-year warranty</b>. Your certificate sits in My Garage with its expiry date, alongside aftercare guides and maintenance reminders.`); return chips(['Aftercare advice', 'Reserve a slot']); }
    if (/courtesy|hire|loan|rental|car while/.test(low)) { await bot(`While your car is with us you can drive one of ours — <b>courtesy car hire with no deposit required</b>. Options range from a Hyundai Atos to a Mercedes CLA 220d. I can add one when we book.`); return chips(['Reserve a slot', 'See the courtesy fleet']); }
    if (/see the courtesy fleet/.test(low)) { location.href = '/courtesy-cars/'; return; }
    if (/aftercare|wash|maintain|look after/.test(low)) return aftercare();
    if (/human|person|team|call|speak|whatsapp|agent/.test(low)) return handover();
    const named = AG.allPackages().find((p) => low.includes(p.name.toLowerCase().split('—')[0].trim().toLowerCase()) || low.includes(p.id.replace(/-/g, ' ')));
    if (named) { await bot(`<b>${esc(named.name)}</b> is ${priceLine(named)}. It includes ${named.covers.slice(0, 3).join(', ').toLowerCase()}. Typical workshop time: ${named.days} day${named.days > 1 ? 's' : ''}.`); return chips(['Reserve a slot', 'Get a quote']); }
    if (/ppf|film|chip/.test(low)) { await bot(`Paint protection film is a clear, self-healing layer that takes stone chips and scratches for your paint. Quarter Frontal ${H(10695)}, Full Frontal ${H(21160)}, Full Body from ${H(48875)} (sedan/hatch) or ${H(56925)} (SUV).`); return chips(['Which protection is right for me?', 'Reserve a slot']); }
    if (/ceramic|coat/.test(low)) { await bot(`Our ceramic range: Deluxe ${H(5175)}, Premier ${H(10350)}, Diamond Base ${H(13225)} and Platinum Base ${H(16100)}. Want me to match one to your car?`); return chips(['Which protection is right for me?', 'Get a quote']); }
    if (/wrap|vinyl|colour|color/.test(low)) { await bot(`Premium vinyl wraps start from ${H(41975)} for a full colour change, in gloss, satin or matte. Try finishes on a real car in the <a class="link-u" href="/wrap-workshop/">Wrap Workshop</a>.`); return chips(['Get a quote', 'Reserve a slot']); }
    if (/hi|hello|hey|howzit|sawubona|morning|afternoon/.test(low)) { await bot('Hello! How can I help with your vehicle today?'); return chips(['Reserve a slot', 'Get a quote', 'Track my car']); }
    if (/thank/.test(low)) { await bot('A pleasure. Anything else I can do for you?'); return chips(['Reserve a slot', 'Workshop hours & directions']); }
    // FAQ fallback
    const words = low.split(/\W+/).filter((w) => w.length > 3);
    const best = AG.FAQS.map((f) => ({ f, s: words.filter((w) => (f.q + ' ' + f.a).toLowerCase().includes(w)).length })).sort((a, b) => b.s - a.s)[0];
    if (best && best.s >= 1) { await bot(esc(best.f.a)); return chips(['Reserve a slot', 'Speak to the team']); }
    if (window.AG_CONCIERGE_ENDPOINT) return llm(t);
    await bot(`I want to get this right for you. I can recommend protection, build a quote, reserve a slot, or put you through to the team on WhatsApp.`);
    chips(['Which protection is right for me?', 'Get a quote', 'Reserve a slot', 'Speak to the team']);
  }

  async function llm(t) {
    try {
      const r = await fetch(window.AG_CONCIERGE_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: transcript.slice(-12), context: { services: AG.SERVICES, addons: AG.ADDONS, biz: B } }) });
      const j = await r.json(); await bot(esc(j.reply || '')); chips(['Reserve a slot', 'Get a quote']);
    } catch (e) { await bot('I could not reach the workshop right now — please try WhatsApp.'); handover(); }
  }

  async function compare() {
    await bot(`<b>PPF</b> is a physical, self-healing film — it stops stone chips and scratches. <b>Ceramic</b> is a hard glass layer — deeper gloss, water-beading and chemical resistance, but it won't stop a chip.\n\nThe Argentum way: film on the impact zones (or full body), ceramic over everything else — or film ceramic coating over the PPF for both.`);
    card(`<div class="label label--plain" style="font-size:11px">At a glance</div><dl><dt>PPF</dt><dd>Chips & scratches · ${H(10695)} – ${H(56925)}</dd><dt>Ceramic</dt><dd>Gloss & easy washing · ${H(5175)} – ${H(16100)}</dd><dt>Wrap</dt><dd>Colour change + protection · from ${H(41975)}</dd></dl>`);
    chips(['Which protection is right for me?', 'Get a quote', 'Reserve a slot']);
  }
  async function hours() {
    await bot(`We're at <b>${esc(B.address)}</b>.\n\n${B.hours.map((h) => `${h[0]}: ${h[1]}`).join('\n')}\n<span class="muted" style="font-size:13px">${B.hoursNote}</span>`);
    card(`<div class="row"><a class="btn btn--sm btn--primary" href="${B.maps}" target="_blank" rel="noopener">Directions</a><a class="btn btn--sm" href="tel:${B.phoneIntl}">Call ${B.phone}</a></div>`);
    chips(['Reserve a slot', 'Speak to the team']);
  }
  async function aftercare() {
    await bot(`A few golden rules:\n• Wait 7 days before the first wash after ceramic or PPF.\n• Hand wash with a pH-neutral shampoo and two buckets — no brush car washes.\n• Dry with a soft microfibre; never dry-wipe dust.\n• Bird droppings off within 24 hours.\n\nFull guides per service live on <a class="link-u" href="/warranty-aftercare/">Warranty & Aftercare</a>, and we offer maintenance washes.`);
    chips(['Book a maintenance wash', 'Reserve a slot']);
  }
  async function handover() {
    const summary = transcript.slice(-8).map((m) => `${m.from === 'client' ? 'Me' : 'Concierge'}: ${m.text}`).join('\n');
    const text = `Hi Argentum, I was chatting to the Concierge on your website.\n\n${summary}`.slice(0, 1500);
    await bot(`Of course. The team is on WhatsApp — I'll pass along a summary of our chat so you don't have to repeat yourself.`);
    card(`<div class="row"><a class="btn btn--sm btn--primary" href="${S.waLink(text, B.bookings[0])}" target="_blank" rel="noopener">WhatsApp ${B.bookings[0]}</a><a class="btn btn--sm" href="${S.waLink(text, B.bookings[1])}" target="_blank" rel="noopener">${B.bookings[1]}</a></div>`);
    S.insert('threads', { user: (S.session() || {}).id || null, guest: (S.session() ? null : { name: 'Website visitor' }), channel: 'Concierge', subject: 'Concierge handover to team', msgs: transcript.map((m) => ({ from: m.from === 'client' ? 'client' : 'concierge', at: m.at, text: m.text })), unread: true }, { type: 'message' });
  }

  /* ---------- recommend ---------- */
  function startRecommend(car) { flow = { type: 'rec', step: car ? 'use' : 'car', data: { car } }; askRec(); }
  async function askRec() {
    const f = flow;
    if (f.step === 'car') { await bot('Lovely. What do you drive? Make, model and year is perfect — e.g. "2024 BMW X3".'); return; }
    if (f.step === 'use') { await bot(`${f.data.car.make ? esc(f.data.car.make + ' ' + f.data.car.model) + ' — great choice. ' : ''}How is it mostly driven?`); return chips(['Daily commuting', 'Lots of highway & N2/N3 trips', 'Weekend & special occasions', 'Brand new — protect from day one']); }
    if (f.step === 'goal') { await bot('And what matters most to you?'); return chips(['Stop stone chips & scratches', 'Maximum gloss & easy washing', 'A new colour or finish', 'Everything — complete protection']); }
    if (f.step === 'budget') { await bot('Roughly what budget feels right?'); return chips(['Under R10,000', 'R10,000 – R25,000', 'R25,000 – R60,000', 'Whatever it takes']); }
  }
  async function recommend() {
    const { car, use, goal, budget } = flow.data; const size = car.size || 'sedan';
    let picks = [];
    const b = /under/i.test(budget) ? 1 : /10,000 –/.test(budget) ? 2 : /25,000/.test(budget) ? 3 : 4;
    if (/colour|finish/i.test(goal)) picks = ['wrap-premium'];
    else if (/chips/i.test(goal) || /highway|brand new/i.test(use)) picks = b <= 1 ? ['ppf-quarter'] : b === 2 ? ['ppf-full-front'] : ['ppf-full-body'];
    else if (/gloss/i.test(goal)) picks = b <= 1 ? ['cer-deluxe'] : b === 2 ? ['cer-premier'] : size === 'lsuv' ? ['cer-platinum'] : ['cer-diamond'];
    else picks = b <= 2 ? ['ppf-quarter', 'cer-deluxe'] : b === 3 ? ['ppf-full-front', 'cer-premier'] : ['ppf-full-body'];
    const adds = /everything|complete/i.test(goal) || b >= 3 ? (picks.some((p) => p.startsWith('ppf')) ? ['add-filmceramic', 'add-glass'] : ['add-glass', 'add-leather']) : [];
    const P = picks.map(AG.pkg);
    const total = P.reduce((s, p) => s + AG.priceOf(p, size), 0) + adds.reduce((s, a) => s + AG.addon(a).price, 0);
    await bot(`Here's what I'd do for your ${esc((car.make + ' ' + car.model).trim() || 'car')}:`);
    card(`<div class="label label--plain" style="font-size:11px;color:var(--orange-ink)">Recommended for your car</div>
      <dl>${P.map((p) => `<dt>Package</dt><dd>${esc(p.name)} · ${priceLine(p, size)}</dd>`).join('')}${adds.map((a) => `<dt>Add-on</dt><dd>${esc(AG.addon(a).name)}${AG.addon(a).quote ? ' · quoted' : ' · ' + H(AG.addon(a).price)}</dd>`).join('')}</dl>
      <div class="tot"><span>Estimated</span><span>${adds.some((a) => AG.addon(a).quote) || P.some((p) => AG.isFrom(p, size)) ? 'from ' : ''}${H(total)}</span></div>
      <p class="tiny muted mt-2 mb-0">${/highway|chips|brand new/i.test(use + goal) ? 'Durban highways mean stone chips — film on the nose is the single best investment. ' : ''}Final quote after a quick inspection. 1-year warranty included.</p>`);
    const car0 = car; const main = P[0];
    flow = null;
    chips(['Book this', 'Compare PPF vs Ceramic', 'Speak to the team']);
    lastRec = { car: car0, pkg: main.id, service: main.service, addons: adds };
  }
  let lastRec = null;

  /* ---------- quote ---------- */
  function startQuote(car, low) { flow = { type: 'quote', step: car ? 'service' : 'size', data: { car: car || null, size: car && car.size } }; askQuote(); }
  async function askQuote() {
    const f = flow;
    if (f.step === 'size') { await bot('Happy to. What size is the vehicle?'); return options(AG.SIZES.map((s) => ({ label: s.label, meta: s.hint, id: s.id })), (o) => { f.data.size = o.id; f.step = 'service'; askQuote(); }); }
    if (f.step === 'service') { await bot('Which protection?'); return options(AG.SERVICES.map((s) => ({ label: s.name, meta: AG.minPrice(s) ? 'from ' + H(AG.minPrice(s)) : 'quoted', id: s.id })), (o) => { f.data.service = o.id; f.step = 'pkg'; askQuote(); }); }
    if (f.step === 'pkg') { const s = AG.service(f.data.service); await bot('Choose a package:'); return options(s.packages.map((p) => ({ label: p.name, meta: priceLine(p, f.data.size), id: p.id })), (o) => { f.data.pkg = o.id; f.step = 'addons'; f.data.addons = []; askQuote(); }); }
    if (f.step === 'addons') { await bot('Any add-ons? Tap to add, then "Done".'); return addonPicker(f, () => { f.step = 'show'; askQuote(); }); }
    if (f.step === 'show') {
      const q = S.quoteTotal(f.data.pkg, f.data.addons, f.data.size); const P = AG.pkg(f.data.pkg);
      card(`<div class="label label--plain" style="font-size:11px">Your quote</div><dl><dt>Vehicle</dt><dd>${AG.SIZES.find((s) => s.id === f.data.size).label}</dd><dt>Package</dt><dd>${esc(P.name)}</dd>${f.data.addons.map((a) => `<dt>Add-on</dt><dd>${esc(AG.addon(a).name)}</dd>`).join('')}<dt>Workshop time</dt><dd>~${P.days} working day${P.days > 1 ? 's' : ''}</dd></dl><div class="tot"><span>Total</span><span>${q.from ? 'from ' : ''}${H(q.total)}</span></div><p class="tiny muted mt-2 mb-0">${q.from ? 'Final quote after inspection. ' : ''}Includes 1-year warranty. Courtesy car available, no deposit.</p>`);
      lastRec = { car: f.data.car || { make: '', model: '', size: f.data.size }, pkg: f.data.pkg, service: P.service, addons: f.data.addons };
      flow = null; chips(['Book this', 'Speak to the team', 'Start over']);
    }
  }
  function addonPicker(f, done) {
    const w = document.createElement('div'); w.className = 'chat__chips';
    AG.ADDONS.filter((a) => !a.needs || a.needs === f.data.service).forEach((a) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.setAttribute('aria-pressed', 'false');
      b.textContent = `${a.name}${a.quote ? '' : ' · ' + H(a.price)}`;
      b.onclick = () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); f.data.addons = on ? [...f.data.addons, a.id] : f.data.addons.filter((x) => x !== a.id); };
      w.appendChild(b);
    });
    const d = document.createElement('button'); d.type = 'button'; d.className = 'chip is-on'; d.textContent = 'Done →';
    d.onclick = () => { user(f.data.addons.length ? f.data.addons.map((a) => AG.addon(a).name).join(', ') : 'No add-ons'); done(); };
    w.appendChild(d); body.appendChild(w); scroll();
  }

  /* ---------- booking ---------- */
  function startBooking(car, preset) {
    const u = S.session();
    const saved = u ? S.where('vehicles', (v) => v.owner === u.id) : [];
    flow = { type: 'book', step: 'car', data: { car: car || null, addons: [], ...(preset || {}) } };
    if (preset && preset.pkg) flow.step = car && car.make ? 'date' : 'car';
    if (car && car.make && !(preset && preset.pkg)) flow.step = 'service';
    if (!car && saved.length) flow.step = 'saved';
    askBook(saved);
  }
  async function askBook(saved) {
    const f = flow; const d = f.data;
    if (f.step === 'saved') { await bot('Which car are we booking in?'); return options([...saved.map((v) => ({ label: `${v.make} ${v.model}`, meta: v.reg || v.year, id: v.id })), { label: 'A different car', id: 'new' }], (o) => { if (o.id === 'new') { f.step = 'car'; return askBook(); } const v = S.find('vehicles', o.id); d.vehicleId = v.id; d.car = { make: v.make, model: v.model, year: v.year, size: v.size }; f.step = d.pkg ? 'date' : 'service'; askBook(); }); }
    if (f.step === 'car') { await bot(d.pkg ? `Great — ${esc(AG.pkg(d.pkg).name)}. What car are we booking in? (make, model, year)` : 'Let\'s get you booked. What car are we protecting? Make, model and year — e.g. "2023 Mercedes GLC".'); return; }
    if (f.step === 'size') { await bot('And its size class?'); return options(AG.SIZES.map((s) => ({ label: s.label, meta: s.hint, id: s.id })), (o) => { d.car.size = o.id; f.step = d.pkg ? 'date' : 'service'; askBook(); }); }
    if (f.step === 'service') { await bot('Which protection would you like?'); return options(AG.SERVICES.map((s) => ({ label: s.name, meta: AG.minPrice(s) ? 'from ' + H(AG.minPrice(s)) : 'quoted', id: s.id })), (o) => { d.service = o.id; f.step = 'pkg'; askBook(); }); }
    if (f.step === 'pkg') {
      const s = AG.service(d.service); const size = d.car.size;
      await bot(`Packages for your ${AG.SIZES.find((x) => x.id === size).label.toLowerCase()}:`);
      return options(s.packages.map((p) => ({ label: p.name + ((p.recommended || []).includes(size) ? ' ★' : ''), meta: priceLine(p, size), id: p.id })), (o) => { d.pkg = o.id; f.step = 'addons'; askBook(); });
    }
    if (f.step === 'addons') { await bot('Any add-ons? Tap to add, then "Done".'); return addonPicker({ data: d }, () => { f.step = 'date'; askBook(); }); }
    if (f.step === 'date') {
      const P = AG.pkg(d.pkg); const days = nextDays(P.days);
      await bot(`Here's live availability for a ${P.days}-day job. Pick a drop-off day — or type a date like "15 Dec".`);
      return options(days.map((k) => ({ label: fmtD(k), meta: `hand-back ${fmtD(S.handBack(k, P.days))}`, id: k })), (o) => { d.date = o.id; f.step = 'slot'; askBook(); });
    }
    if (f.step === 'slot') { const sl = S.slotsFor(d.date); await bot('Morning or afternoon drop-off?'); return options(sl.map((s) => ({ label: s.label, meta: s.time, id: s.id })), (o) => { d.slot = o.id; f.step = 'courtesy'; askBook(); }); }
    if (f.step === 'courtesy') { await bot('Would you like a courtesy car while yours is with us? No deposit required.'); return chips(['Yes, courtesy car please', 'No thanks']); }
    const u = S.session();
    if (f.step === 'name') { if (u && u.role === 'client') { d.contact = { name: u.name, mobile: u.mobile, email: u.email, pref: 'whatsapp' }; f.step = 'via'; return askBook(); } await bot('Nearly done. Your full name?'); return; }
    if (f.step === 'mobile') { await bot(`Thanks ${esc(d.contact.name.split(' ')[0])}. Your mobile number?`); return; }
    if (f.step === 'email') { await bot('And your email? (or type "skip")'); return; }
    if (f.step === 'via') { await bot('How would you like your confirmation?'); return chips(['WhatsApp', 'Email', 'Both']); }
    if (f.step === 'confirm') {
      const P = AG.pkg(d.pkg); const q = S.quoteTotal(d.pkg, d.addons, d.car.size);
      d.total = q;
      card(`<div class="label label--plain" style="font-size:11px">Reservation summary</div>
        <dl><dt>Vehicle</dt><dd>${esc(`${d.car.year || ''} ${d.car.make} ${d.car.model}`.trim())}</dd><dt>Service</dt><dd>${esc(P.name)}</dd>${d.addons.length ? `<dt>Add-ons</dt><dd>${d.addons.map((a) => esc(AG.addon(a).name)).join(', ')}</dd>` : ''}
        <dt>Drop-off</dt><dd>${S.fmtDate(d.date)} · ${S.slotTime(d.slot)}</dd><dt>Hand-back</dt><dd>${S.fmtDate(S.handBack(d.date, P.days))}</dd>${d.courtesy ? `<dt>Courtesy</dt><dd>${esc(AG.FLEET.find((c) => c.id === d.courtesy).name)}</dd>` : ''}<dt>Name</dt><dd>${esc(d.contact.name)}</dd><dt>Mobile</dt><dd>${esc(d.contact.mobile)}</dd></dl>
        <div class="tot"><span>Total</span><span>${q.from ? 'from ' : ''}${H(q.total)}</span></div><p class="tiny muted mt-2 mb-0">${q.from ? 'Final quote after inspection. ' : ''}1-year warranty on all services.</p>`);
      return chips(['Confirm reservation', 'Change something']);
    }
  }
  async function step(t) {
    const f = flow; const d = f.data; const low = t.toLowerCase();
    if (f.type === 'rec') {
      if (f.step === 'car') { const c = guessCar(t) || { make: '', model: t.slice(0, 40), size: 'sedan' }; d.car = c; f.step = 'use'; return askRec(); }
      if (f.step === 'use') { d.use = t; f.step = 'goal'; return askRec(); }
      if (f.step === 'goal') { d.goal = t; f.step = 'budget'; return askRec(); }
      if (f.step === 'budget') { d.budget = t; return recommend(); }
    }
    if (f.type === 'quote') { flow = null; return handle(t); }
    if (f.type === 'track') return doTrack(t);
    if (f.type === 'manage') return doManage(t);
    if (f.type === 'book') {
      if (f.step === 'car') { const c = guessCar(t); d.car = c || { make: t.split(' ')[0] || '', model: t.split(' ').slice(1).join(' '), size: null }; if (!c || !c.size || (!LSUV.test(t) && !SUV.test(t) && !HATCH.test(t) && !/sedan|series|class|corolla|m3|m5/i.test(t))) { f.step = 'size'; return askBook(); } f.step = d.pkg ? 'date' : 'service'; return askBook(); }
      if (f.step === 'date') { const k = parseDate(t); const P = AG.pkg(d.pkg); if (!k) { await bot('I didn\'t catch that date — try "Friday" or "12 Jan".'); return; } if (S.isClosed(k)) { await bot(`The workshop is closed on ${fmtD(k)}. Here are the nearest open days:`); return askBook(); } if (!S.canFit(k, P.days) || !S.slotsFor(k).length) { await bot(`${fmtD(k)} is fully booked for a ${P.days}-day job, I'm afraid.`); return askBook(); } d.date = k; f.step = 'slot'; return askBook(); }
      if (f.step === 'courtesy') {
        if (/yes/.test(low)) { const P = AG.pkg(d.pkg); const car = AG.FLEET.slice().reverse().find((c) => S.fleetAvailable(c.id, d.date, P.days)); if (car) { d.courtesy = car.id; await bot(`Done — a <b>${esc(car.name)}</b> is reserved for you (from ${H(car.rate)}/day excl. VAT, no deposit). You can upgrade at the counter.`, 300); } else await bot('The courtesy fleet is fully out on those dates — I\'ve noted your request and the team will call you.'); d.courtesyRequested = true; }
        f.step = 'name'; return askBook();
      }
      if (f.step === 'name') { if (t.length < 2) return bot('Your full name, please?'); d.contact = { name: t.replace(/(^\w|\s\w)/g, (m) => m.toUpperCase()), pref: 'whatsapp' }; f.step = 'mobile'; return askBook(); }
      if (f.step === 'mobile') { const n = t.replace(/[^\d+]/g, ''); if (n.length < 9) return bot('That number looks short — could you check it? e.g. 073 810 4496'); d.contact.mobile = t.trim(); f.step = 'email'; return askBook(); }
      if (f.step === 'email') { if (!/skip/i.test(t) && !/^\S+@\S+\.\S+$/.test(t.trim())) return bot('That email doesn\'t look right — try again or type "skip".'); d.contact.email = /skip/i.test(t) ? '' : t.trim(); f.step = 'via'; return askBook(); }
      if (f.step === 'via') { d.via = /both/i.test(t) ? ['whatsapp', 'email'] : /email/i.test(t) ? ['email'] : ['whatsapp']; if (d.via.includes('email') && !d.contact.email) { f.step = 'email'; await bot('I\'ll need an email for that.'); return; } f.step = 'confirm'; return askBook(); }
      if (f.step === 'confirm') {
        if (/change/i.test(t)) { f.step = 'service'; d.addons = []; return askBook(); }
        if (/confirm|yes/i.test(t)) return finalise();
      }
    }
    flow = null; return handle(t);
  }
  async function finalise() {
    const d = flow.data; const P = AG.pkg(d.pkg);
    const b = S.createBooking({ vehicle: { make: d.car.make, model: d.car.model, year: d.car.year, size: d.car.size, colour: '', reg: '' }, vehicleId: d.vehicleId, service: P.service, pkg: d.pkg, addons: d.addons, date: d.date, slot: d.slot, courtesy: d.courtesy, contact: d.contact, account: false, confirmVia: d.via || ['whatsapp'], source: 'Concierge' });
    const th = S.find('threads', b.thread); if (th) { th.msgs = transcript.map((m) => ({ from: m.from === 'client' ? 'client' : 'concierge', at: m.at, text: m.text })).concat(th.msgs); S.update('threads', th.id, { msgs: th.msgs }); }
    flow = null;
    const g = document.createElement('div'); g.className = 'gauge'; g.style.cssText = '--size:72px;margin:6px auto'; g.innerHTML = gaugeSVG(); body.appendChild(g); scroll(); setTimeout(() => setGauge(g, 1), 60);
    await bot(`You're booked ✅ Reference <b>${b.ref}</b>. It's already on the workshop's job board${S.session() ? ' and your My Garage' : ''}.`, 900);
    const wa = S.waText(b);
    const links = S.calLinks(b);
    card(`<div class="label label--plain" style="font-size:11px">Send my confirmation</div><div class="row mt-2">
      ${(d.via || ['whatsapp']).includes('whatsapp') ? `<a class="btn btn--sm btn--primary" href="${S.waLink(wa, d.contact.mobile)}" target="_blank" rel="noopener">WhatsApp to me</a>` : ''}
      ${(d.via || []).includes('email') ? `<a class="btn btn--sm ${(d.via || []).includes('whatsapp') ? '' : 'btn--primary'}" href="/email/?ref=${b.ref}" target="_blank" rel="noopener">View premium email</a>` : ''}
      <a class="btn btn--sm" href="/my-garage/?ref=${b.ref}">Track live</a></div>
      <div class="row mt-2 tiny"><span class="muted">Add to calendar:</span><a class="link-u" href="${links.google}" target="_blank" rel="noopener">Google</a><a class="link-u" href="${links.ics}" download="argentum-${b.ref}.ics">Apple</a><a class="link-u" href="${links.outlook}" target="_blank" rel="noopener">Outlook</a></div>`);
    chips(['Workshop hours & directions', 'Aftercare advice']);
  }

  /* ---------- track ---------- */
  function startTrack() {
    const u = S.session();
    if (u && u.role === 'client') { const live = S.where('bookings', (b) => b.user === u.id && ['in-studio', 'ready'].includes(b.status)); if (live.length) return showStatus(live[0]); }
    flow = { type: 'track', data: {} }; bot('Sure — what\'s your booking reference (it starts with ARG-) or the mobile number you booked with?');
  }
  async function doTrack(t) {
    const b = S.bookingByRef(t.match(/ARG-?\w{5}/i) ? t.match(/ARG-?\w{5}/i)[0].replace(/ARG-?/i, 'ARG-') : '') || (() => { const u = S.userByContact(t); return u && S.where('bookings', (x) => x.user === u.id && x.status !== 'cancelled').sort((a, b) => (a.status === 'in-studio' ? -1 : 1))[0]; })();
    flow = null;
    if (!b) { await bot('I couldn\'t find a booking with that. Double-check the reference, or I can connect you to the team.'); return chips(['Track my car', 'Speak to the team']); }
    showStatus(b);
  }
  async function showStatus(b) {
    const v = S.find('vehicles', b.vehicle) || {}; const st = b.stage || 0; const last = S.where('updates', (u) => u.booking === b.id).sort((a, c) => c.at - a.at)[0];
    await bot(b.status === 'confirmed' ? `Your ${esc(v.make + ' ' + v.model)} is booked for ${S.fmtDate(b.date)} at ${S.slotTime(b.slot)}.` : `Live from the workshop — your ${esc(v.make + ' ' + v.model)} is at <b>${AG.STAGES[st]}</b> (${st + 1} of ${AG.STAGES.length}).`);
    card(`<div class="row between"><span class="label label--plain" style="font-size:11px">${b.ref}</span><span class="row" style="gap:6px"><i class="dot-live"></i><span class="tiny">Live</span></span></div>
      <div style="display:flex;gap:4px;margin:14px 0">${AG.STAGES.map((s, i) => `<i style="flex:1;height:4px;border-radius:2px;background:${i <= st ? 'var(--orange)' : 'var(--line)'}"></i>`).join('')}</div>
      ${last && last.note ? `<p class="tiny mb-0">“${esc(last.note)}”</p>` : ''}${last && last.photo ? `<img src="${last.photo}" alt="Latest workshop photo of your car" style="border-radius:12px;margin-top:10px;aspect-ratio:4/3;object-fit:cover;width:100%">` : ''}
      <p class="tiny muted mt-2 mb-0">Est. hand-back ${S.fmtDate(S.handBack(b.date, b.days))}</p><a class="btn btn--sm btn--primary mt-2" href="/my-garage/?ref=${b.ref}">Open live tracker</a>`);
  }

  /* ---------- manage: reschedule / cancel (verify first) ---------- */
  function startManage(kind) { flow = { type: 'manage', step: 'verify', data: { kind } }; bot(`I can ${kind} that for you. First, to verify it's you — the mobile number or email you booked with?`); }
  async function doManage(t) {
    const f = flow; const d = f.data;
    if (f.step === 'verify') {
      const u = S.userByContact(t);
      const list = u ? S.where('bookings', (b) => b.user === u.id && ['confirmed', 'pending'].includes(b.status)) : [];
      if (!u || !list.length) { flow = null; await bot('I couldn\'t find an upcoming booking for that contact. The team can help on WhatsApp.'); return chips(['Speak to the team']); }
      d.user = u; await bot(`Verified, thank you ${esc(u.name.split(' ')[0])}. Which booking?`);
      f.step = 'pick';
      return options(list.map((b) => ({ label: `${b.ref} · ${S.vehicleName(b.vehicle)}`, meta: fmtD(b.date), id: b.id })), (o) => { d.booking = S.find('bookings', o.id); if (d.kind === 'cancel') { f.step = 'confirmCancel'; bot(`Cancel <b>${d.booking.ref}</b> on ${S.fmtDate(d.booking.date)}? Free changes up to 48 hours before drop-off.`).then(() => chips(['Yes, cancel it', 'Keep my booking'])); } else { f.step = 'newdate'; const P = AG.pkg(d.booking.pkg); bot('Pick a new drop-off day:').then(() => options(nextDays(P.days).map((k) => ({ label: fmtD(k), meta: S.slotsFor(k).map((s) => s.id).join(' / '), id: k })), (o2) => { S.reschedule(d.booking.id, o2.id, S.slotsFor(o2.id)[0].id, 'Concierge'); flow = null; bot(`Done — <b>${d.booking.ref}</b> is now ${S.fmtDate(o2.id)} at ${S.slotTime(S.slotsFor(o2.id)[0] ? S.slotsFor(o2.id)[0].id : 'morning')}. The workshop has been updated and a WhatsApp confirmation is on its way.`).then(() => card(`<a class="btn btn--sm btn--primary" href="${S.waLink(S.waText(S.find('bookings', d.booking.id), 'reschedule'), d.user.mobile)}" target="_blank" rel="noopener">Send to my WhatsApp</a>`)); })); } });
    }
    if (f.step === 'confirmCancel') { flow = null; if (/yes/i.test(t)) { S.cancelBooking(d.booking.id, 'Concierge'); await bot(`Cancelled. ${d.booking.ref} has been removed from the workshop calendar. We'd love to see you another time.`); return chips(['Reserve a slot']); } await bot('No problem — your booking stays as it is.'); }
  }

  /* chips that route into flows */
  const _handle = handle;
  handle = async function (t) {
    if (/^book this$/i.test(t) && lastRec) { const r = lastRec; return startBooking(r.car && r.car.make ? r.car : null, { pkg: r.pkg, service: r.service, addons: r.addons || [] }); }
    if (/^book a maintenance wash$/i.test(t)) { await bot('Maintenance washes keep your coating at its best. I\'ll book a Full Decontamination Detail — we tailor it to your protection on the day.'); return startBooking(null, { pkg: 'det-decon', service: 'detailing', addons: [] }); }
    if (/^speak to the team$/i.test(t)) return handover();
    if (/^aftercare advice$/i.test(t)) return aftercare();
    return _handle(t);
  };

  function saveLeadIfAbandoned() {
    if (flow && flow.type === 'book' && flow.data.contact && flow.data.contact.mobile) {
      const d = flow.data; const P = d.pkg && AG.pkg(d.pkg);
      if (!S.all('leads').some((l) => l.mobile === d.contact.mobile && l.status === 'new')) S.insert('leads', { name: d.contact.name, mobile: d.contact.mobile, email: d.contact.email || '', interest: `${P ? P.name : 'Booking'} · ${(d.car.make + ' ' + d.car.model).trim()}`, source: 'Concierge (abandoned)', at: Date.now(), status: 'new' }, { type: 'leads' });
    }
  }

  window.AGConcierge = { open, close, startBooking };
})();
