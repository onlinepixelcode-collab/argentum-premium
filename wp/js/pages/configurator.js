/* ==========================================================================
   Argentum premium: The Workshop, 3D build configurator (ES module)
   One car (Ferrari 458 Italia, CC BY 4.0) in a detailing workshop that follows the
   site theme (dark charcoal room, or a porcelain room in the light theme).
   Steps: Colour → Finish → Protection → Glass → Extras → Notes → Summary.
   The UI, pricing, saving and sharing work without WebGL; three.js r160 is
   imported dynamically so a CDN or WebGL failure falls back gracefully.

   Storage
   - localStorage 'ag.cfg.current'  the build in progress (restored on return)
   - localStorage 'ag.cfg.saved'    saved builds [{ id, name, ts, build }]
   - localStorage + sessionStorage 'ag.build'  hand-off to /reserve/:
       { model, colour, finish, coverage, wheels:'', tint, extras:[], notes, total, ... }
   URL: /workshop/?colour=&finish=&coverage=&ceramic=&tint=&extras=a,b
        &chips=a,b&size=&car=&notes=&step=   (old model=/wheels=/calipers= are ignored)
   ========================================================================== */

const UI = window.AGUI || {};
const AG = window.AG;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const RM = UI.RM != null ? UI.RM : matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
let scene3d = null;
const fmt = (n) => (AG ? AG.fmt(n) : 'R' + Math.round(n).toLocaleString('en-ZA'));

/* =========================================================================
   OPTIONS
   ========================================================================= */
const CAR = {
  name: 'Ferrari 458 Italia', file: 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/models/ferrari.glb', rotY: Math.PI, length: 4.53,
  textured: false, // set true for a single baked-texture mesh (the paint is then recoloured by hue mask in the shader)
  credit: '<a href="https://sketchfab.com/vicent091036" target="_blank" rel="noopener">Ferrari 458 Italia by vicent091036</a>, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>, via the three.js examples',
  role(o) {
    const n = o.name, p = (o.parent && o.parent.name) || '';
    if (n === 'body') return 'paint';
    if (/^rim_/.test(n) || (/^wheel(_\d+)?$/.test(n) && /^wheel_(fl|fr|rl|rr)/.test(p))) return 'rim';
    if (n === 'glass') return 'glass';
    if (n === 'lights') return 'headlight';
    return null;
  },
};

const COLOURS = [
  { id: 'rosso-corsa', name: 'Rosso Corsa', hex: '#a8070d', g: 'solid' },
  { id: 'argentum-orange', name: 'Argentum Orange', hex: '#FF4E00', g: 'solid' },
  { id: 'giallo', name: 'Giallo Yellow', hex: '#f0b000', g: 'solid' },
  { id: 'lagoon-blue', name: 'Lagoon Blue', hex: '#1170c4', g: 'solid' },
  { id: 'chalk', name: 'Chalk', hex: '#d6d2c8', g: 'solid' },
  { id: 'nardo-grey', name: 'Nardo Grey', hex: '#7b7f84', g: 'solid' },
  { id: 'arctic-white', name: 'Arctic White', hex: '#f1f1ef', g: 'solid' },
  { id: 'jet-black', name: 'Jet Black', hex: '#070809', g: 'solid' },
  { id: 'liquid-silver', name: 'Liquid Silver', hex: '#c4c7cb', g: 'metallic', metal: 0.6, flake: 1 },
  { id: 'graphite', name: 'Graphite Metallic', hex: '#41464d', g: 'metallic', metal: 0.6, flake: 1 },
  { id: 'midnight-blue', name: 'Midnight Blue', hex: '#16245a', g: 'metallic', metal: 0.55, flake: 1 },
  { id: 'british-green', name: 'British Racing Green', hex: '#0f4230', g: 'metallic', metal: 0.5, flake: 1 },
  { id: 'liquid-copper', name: 'Liquid Copper', hex: '#a85b33', g: 'metallic', metal: 0.65, flake: 1 },
  { id: 'burgundy', name: 'Burgundy Metallic', hex: '#5e0d1c', g: 'metallic', metal: 0.5, flake: 1 },
  { id: 'pearl-white', name: 'Pearl White', hex: '#ebe8e0', g: 'special', metal: 0.25, flake: 0.6, irid: 0.45, premium: 1 },
  { id: 'ember', name: 'Argentum Ember', hex: '#b42a03', g: 'special', metal: 0.6, flake: 1.5, premium: 1 },
  { id: 'chameleon', name: 'Chameleon Shift', hex: '#2b1a4d', g: 'special', metal: 0.85, flake: 0.8, irid: 1, premium: 1 },
  { id: 'liquid-chrome', name: 'Liquid Chrome', hex: '#d4d7da', g: 'special', metal: 1, chrome: 1, premium: 1 },
];
const COLOUR_GROUPS = [['solid', 'Solid'], ['metallic', 'Metallic'], ['special', 'Signature']];

const FINISHES = [
  { id: 'gloss', name: 'Gloss', group: 'wrap', desc: 'Wet-look cast vinyl, mirror reflections', r: 0.12, cc: 1, ccr: 0.03, sh: 0 },
  { id: 'satin', name: 'Satin', group: 'wrap', desc: 'Soft sheen that traces every line', r: 0.42, cc: 0.35, ccr: 0.34, sh: 0.35 },
  { id: 'matte', name: 'Matte', group: 'wrap', desc: 'Flat, glare-free and modern', r: 0.72, cc: 0, ccr: 0.9, sh: 0.6 },
  { id: 'ppf-gloss', name: 'Gloss PPF', group: 'ppf', desc: 'Clear self-healing film, keeps your paint', r: 0.1, cc: 1, ccr: 0.015, sh: 0 },
  { id: 'ppf-stealth', name: 'Stealth PPF', group: 'ppf', desc: 'Satin-matte film over your paint', r: 0.55, cc: 0.12, ccr: 0.55, sh: 0.45 },
];
const PAINT = { r: 0.15, cc: 1, ccr: 0.04 };

/* PPF panels. idx = mask slot in the paint shader (single body mesh → region masks);
   the headlights are a separate mesh and get their own overlay. */
const PANELS = [
  { id: 'bonnet', name: 'Full bonnet', idx: 0, view: { az: 0.3, pol: 0.92, f: 0.82 } },
  { id: 'bonnet-edge', name: 'Bonnet leading edge', idx: 1, view: { az: 0.35, pol: 1.08, f: 0.75 } },
  { id: 'bumper', name: 'Front bumper', idx: 2, view: { az: 0.22, pol: 1.42, f: 0.78 } },
  { id: 'wings', name: 'Front wings', idx: 3, view: { az: 1.05, pol: 1.28, f: 0.8 } },
  { id: 'mirrors', name: 'Mirrors', idx: 4, view: { az: 0.85, pol: 1.12, f: 0.62, tz: 0.35, ty: 0.25 } },
  { id: 'headlights', name: 'Headlights', idx: -1, view: { az: 0.32, pol: 1.32, f: 0.7, tz: 0.6 } },
  { id: 'pillars', name: 'A-pillars & roof edge', idx: 5, view: { az: 0.75, pol: 0.95, f: 0.78, ty: 0.15 } },
  { id: 'sills', name: 'Sills & door edges', idx: 6, view: { az: Math.PI / 2, pol: 1.46, f: 0.9 } },
  { id: 'arches', name: 'Rear arches', idx: 7, view: { az: 2.25, pol: 1.36, f: 0.85 } },
  { id: 'full', name: 'Full body', idx: 8, view: { az: 0.62, pol: 1.3, f: 1 } },
];
const panel = (id) => PANELS.find((p) => p.id === id);
const COVERAGE = [
  { id: 'none', name: 'No PPF', sub: 'Colour change only', panels: [] },
  { id: 'quarter', name: 'Quarter front', pkg: 'ppf-quarter', panels: ['bonnet-edge', 'bumper', 'mirrors', 'headlights'] },
  { id: 'front', name: 'Full front', pkg: 'ppf-full-front', panels: ['bonnet', 'bumper', 'wings', 'mirrors', 'headlights'] },
  { id: 'full', name: 'Full body', pkg: 'ppf-full-body', panels: ['full', 'headlights'] },
];
COVERAGE.forEach((c) => { if (!c.sub) c.sub = c.id === 'full' ? 'Every painted panel, door cups and sills' : c.panels.map((p) => panel(p).name).join(', '); });
const CERAMIC = [
  { id: 'none', name: 'No ceramic', sub: 'Add it later any time' },
  { id: 'cer-deluxe', sub: 'Single-stage polish + ceramic on paint' },
  { id: 'cer-premier', sub: 'Two-stage correction, paint & wheel faces' },
  { id: 'cer-diamond', sub: 'Layered ceramic, glass & trim' },
  { id: 'cer-platinum', sub: 'Flagship: wheels, glass, trim & interior' },
];
const TINT = [
  { id: 'factory', name: 'Factory glass', sub: 'Untinted, as delivered', col: '#c4cfc8', op: 0.3 },
  { id: '50', name: '50% VLT', sub: 'Heat and UV cut, barely there', col: '#79847f', op: 0.48 },
  { id: '35', name: '35% VLT', sub: 'Legal front-side limit in SA', col: '#48524e', op: 0.62 },
  { id: '20', name: '20% VLT', sub: 'Privacy, still clear at night', col: '#283030', op: 0.76 },
  { id: '5', name: '5% VLT', sub: 'Limo black, rear only', col: '#0e1211', op: 0.9 },
];
const CHIPS = [
  { id: 'debadge', name: 'Debadge' },
  { id: 'chrome-delete', name: 'Chrome delete' },
  { id: 'calipers-match', name: 'Colour-matched calipers' },
  { id: 'door-shuts', name: 'Wrap door shuts' },
  { id: 'smoked-tails', name: 'Smoked tail-lights' },
  { id: 'collect', name: 'Collect & deliver' },
];
const SIZES = (AG && AG.SIZES) || [{ id: 'hatch', label: 'Hatch' }, { id: 'sedan', label: 'Sedan' }, { id: 'suv', label: 'SUV' }, { id: 'lsuv', label: 'Large SUV' }];
const ADDONS = (AG && AG.ADDONS) || [];

const STEPS = [
  { k: 'colour', t: 'Colour', lede: 'Every shade is a premium cast film. Adding clear film only? Pick the colour your car is painted today.' },
  { k: 'finish', t: 'Finish', lede: 'Change the colour with a vinyl wrap, or keep your paint under clear film in gloss or stealth matte.' },
  { k: 'protection', t: 'Protection', lede: 'Choose how much of the car gets self-healing film. Tap a panel and the camera moves to it.' },
  { k: 'glass', t: 'Glass', lede: 'Window film by visible light transmission (VLT). Lower is darker.' },
  { k: 'extras', t: 'Extras', lede: 'Finishing touches the workshop adds while your car is in.' },
  { k: 'notes', t: 'Notes', lede: 'Anything else we should know? Notes stay with the build and reach the workshop when you reserve.' },
  { k: 'summary', t: 'Summary', lede: 'Your build at a glance. Prices are estimates; the final quote follows a quick inspection.' },
];

const DEFAULTS = { colour: 'rosso-corsa', finish: 'gloss', coverage: 'none', ceramic: 'none', tint: 'factory', extras: [], chips: [], notes: '', size: 'sedan', car: '' };
const LISTS = { colour: COLOURS, finish: FINISHES, coverage: COVERAGE, ceramic: CERAMIC, tint: TINT, size: SIZES };
const find = (k, id) => LISTS[k].find((o) => o.id === id);
const pkgName = (id) => { const p = AG && AG.pkg(id); return p ? p.name.replace(/^PPF — /, '') : id; };
CERAMIC.forEach((c) => { if (!c.name) c.name = pkgName(c.id).replace(' Ceramic Coating', '').replace(' Base Ceramic Protection', '') + ' ceramic'; });

/* =========================================================================
   STATE
   ========================================================================= */
function clean(obj) {
  const out = {};
  if (!obj) return out;
  for (const k of Object.keys(LISTS)) if (obj[k] != null && find(k, String(obj[k]))) out[k] = String(obj[k]);
  if (Array.isArray(obj.extras)) out.extras = obj.extras.filter((id) => ADDONS.some((a) => a.id === id));
  if (Array.isArray(obj.chips)) out.chips = obj.chips.filter((id) => CHIPS.some((c) => c.id === id));
  if (typeof obj.notes === 'string') out.notes = obj.notes.slice(0, 600);
  if (typeof obj.car === 'string') out.car = obj.car.slice(0, 60);
  return out;
}
function fromQuery(q) {
  const o = {};
  ['colour', 'finish', 'coverage', 'ceramic', 'tint', 'size', 'notes', 'car'].forEach((k) => { if (q.get(k) != null) o[k] = q.get(k); });
  if (q.get('extras') != null) o.extras = q.get('extras').split(',').filter(Boolean);
  if (q.get('chips') != null) o.chips = q.get('chips').split(',').filter(Boolean);
  const legacy = { 'stealth-ppf': 'ppf-stealth', 'gloss-ppf': 'ppf-gloss', 'full-body': 'full', 'full-front': 'front', 'quarter-front': 'quarter', rosso: 'rosso-corsa', 'obsidian-black': 'jet-black', 'racing-green': 'british-green', 'frozen-grey': 'graphite', 'sunburst-yellow': 'giallo' };
  ['finish', 'coverage', 'colour'].forEach((k) => { if (o[k] && legacy[o[k]]) o[k] = legacy[o[k]]; });
  return clean(o);
}
const query = new URLSearchParams(location.search);
const urlBuild = fromQuery(query);
const fromLink = Object.keys(urlBuild).length > 0;
const state = { ...DEFAULTS, ...(fromLink ? {} : clean(ls.get('ag.cfg.current', {}))), ...urlBuild };
state.extras = [...(state.extras || [])]; state.chips = [...(state.chips || [])];
normalise(state);
const ui = { step: 0, visited: new Set([0]), focus: null };
{
  let s = parseInt(query.get('step'), 10);
  // links made before the model and wheel steps were removed had 8–9 steps
  if (s > STEPS.length) s = STEPS.length;
  if (s >= 1) { ui.step = s - 1; for (let i = 0; i <= ui.step; i++) ui.visited.add(i); }
  else if (fromLink) { ui.step = STEPS.length - 1; STEPS.forEach((_, i) => ui.visited.add(i)); }
}
function normalise(s) {
  const f = find('finish', s.finish);
  if (f.group === 'ppf' && s.coverage === 'none') s.coverage = 'full';
  if (s.coverage === 'none') s.extras = s.extras.filter((x) => x !== 'add-filmceramic');
}

/* =========================================================================
   PRICING
   ========================================================================= */
function pricing(s = state) {
  const size = s.size, lines = [];
  const f = find('finish', s.finish), c = find('colour', s.colour), cov = find('coverage', s.coverage);
  const P = (id) => (AG && AG.pkg(id)) || null;
  const add = (k, label, pkg, opts = {}) => {
    const p = typeof pkg === 'string' ? P(pkg) : null;
    const price = p ? AG.priceOf(p, size) : (opts.price || 0);
    lines.push({ k, label, price, quote: !!opts.quote || !!(p && p.quote), from: p ? AG.isFrom(p, size) : !!opts.from, incl: !!opts.incl, pkg: p ? p.id : null });
  };
  if (f.group === 'wrap') {
    add('finish', `${f.name} vinyl wrap · ${c.name}`, 'wrap-premium');
    if (c.premium) add('colour', `${c.name} specialty film`, null, { quote: true });
  } else {
    lines.push({ k: 'colour', label: `${c.name} (your paint)`, price: 0, incl: true });
  }
  if (cov.pkg) {
    add('coverage', `${f.group === 'ppf' ? f.name : 'Clear PPF over wrap'} · ${cov.name}`, cov.pkg);
    if (cov.extra) add('coverage', 'Track pack: A-pillars, sills, door edges & rear arches', null, { quote: true });
  }
  if (s.ceramic !== 'none') add('ceramic', P(s.ceramic) ? P(s.ceramic).name : s.ceramic, s.ceramic);
  if (s.tint !== 'factory') add('tint', `Window film · ${find('tint', s.tint).name}`, null, { quote: true });
  s.extras.forEach((id) => { const a = ADDONS.find((x) => x.id === id); if (a) lines.push({ k: 'extras', label: a.name, price: a.price || 0, quote: !!a.quote || !a.price }); });
  const total = lines.reduce((t, l) => t + (l.price || 0), 0);
  const hasQuote = lines.some((l) => l.quote);
  const from = lines.some((l) => l.from) || hasQuote;
  return { lines, total, hasQuote, from, mainPkg: f.group === 'wrap' ? 'wrap-premium' : cov.pkg, service: f.group === 'wrap' ? 'wrap' : 'ppf' };
}
// 'Large SUV' -> 'large SUV' (keeps acronyms)
const lcSize = (t) => String(t).replace(/\b[A-Z][a-z]+\b/g, (w) => w.toLowerCase());
const aSize = (t) => { const w = lcSize(t); return (/^(SUV|[aeiou])/.test(w) ? 'an ' : 'a ') + w; };
const priceTag = (l) => (l.incl ? 'Included' : l.quote && !l.price ? 'Quote' : (l.from ? 'From ' : '') + fmt(l.price));

/* =========================================================================
   LABELS
   ========================================================================= */
function values(s = state) {
  const cov = find('coverage', s.coverage);
  const n = s.chips.length + (s.notes.trim() ? 1 : 0);
  return {
    colour: find('colour', s.colour).name,
    finish: find('finish', s.finish).name,
    protection: [s.coverage === 'none' ? 'No PPF' : cov.name, s.ceramic !== 'none' ? find('ceramic', s.ceramic).name : ''].filter(Boolean).join(' + '),
    glass: s.tint === 'factory' ? 'No tint' : `${s.tint}% VLT`,
    extras: s.extras.length ? `${s.extras.length} added` : 'None',
    notes: n ? `${n} note${n === 1 ? '' : 's'}` : 'Optional',
    summary: 'Review',
  };
}
function summaryText(s = state) {
  const f = find('finish', s.finish), c = find('colour', s.colour), cov = find('coverage', s.coverage);
  const bits = [f.group === 'wrap' ? `${c.name} ${f.name.toLowerCase()} wrap` : `${c.name} · ${f.name}`];
  if (s.coverage !== 'none' && f.group === 'wrap') bits.push(`${cov.name} PPF`); else if (f.group === 'ppf') bits.push(cov.name);
  if (s.ceramic !== 'none') bits.push(find('ceramic', s.ceramic).name);
  if (s.tint !== 'factory') bits.push(`${s.tint}% tint`);
  if (s.extras.length) bits.push(`+${s.extras.length} extra${s.extras.length > 1 ? 's' : ''}`);
  return bits.join(' · ');
}

/* =========================================================================
   URL / STORAGE / HAND-OFF
   ========================================================================= */
function buildQuery(s = state, withStep) {
  const q = new URLSearchParams();
  q.set('colour', s.colour); q.set('finish', s.finish); q.set('coverage', s.coverage);
  if (s.ceramic !== 'none') q.set('ceramic', s.ceramic);
  q.set('tint', s.tint); q.set('size', s.size);
  if (s.extras.length) q.set('extras', s.extras.join(','));
  if (s.chips.length) q.set('chips', s.chips.join(','));
  if (s.car.trim()) q.set('car', s.car.trim());
  if (s.notes.trim()) q.set('notes', s.notes.trim());
  if (withStep) q.set('step', String(withStep));
  return q.toString();
}
function shareUrl(s = state) { return location.origin + location.pathname + '?' + buildQuery(s, STEPS.length); }
let urlTimer = 0;
function persist() {
  ls.set('ag.cfg.current', snapshot());
  clearTimeout(urlTimer);
  urlTimer = setTimeout(() => { try { history.replaceState(null, '', '?' + buildQuery(state, ui.step + 1)); } catch (e) {} }, 250);
}
function snapshot(s = state) { return { colour: s.colour, finish: s.finish, coverage: s.coverage, ceramic: s.ceramic, tint: s.tint, extras: [...s.extras], chips: [...s.chips], notes: s.notes, size: s.size, car: s.car }; }
function handoff(s = state) {
  const pr = pricing(s), f = find('finish', s.finish), c = find('colour', s.colour), cov = find('coverage', s.coverage);
  const chips = s.chips.map((id) => CHIPS.find((x) => x.id === id).name);
  return {
    v: 3, source: 'configurator', ts: Date.now(),
    model: CAR.name, modelId: 'f458',
    colour: c.name, colourId: c.id, colourHex: c.hex,
    finish: f.name, finishId: f.id, film: f.group,
    coverage: cov.name, coverageId: cov.id, panels: cov.panels.map((p) => panel(p).name),
    ceramic: s.ceramic === 'none' ? '' : find('ceramic', s.ceramic).name, ceramicPkg: s.ceramic === 'none' ? '' : s.ceramic,
    wheels: '',
    tint: find('tint', s.tint).name,
    extras: s.extras.map((id) => (ADDONS.find((a) => a.id === id) || {}).name).filter(Boolean), extraIds: [...s.extras],
    requests: chips,
    notes: [chips.length ? 'Requests: ' + chips.join(', ') + '.' : '', s.notes.trim()].filter(Boolean).join(' '),
    size: s.size, vehicle: s.car.trim(),
    pkg: pr.mainPkg, service: pr.service,
    total: pr.total, totalLabel: (pr.from ? 'From ' : '') + fmt(pr.total) + (pr.hasQuote ? ' + quoted items' : ''),
    lines: pr.lines.map((l) => ({ label: l.label, price: l.price, tag: priceTag(l) })),
    summary: summaryText(s), url: shareUrl(s),
  };
}
function reserveHref(s = state) {
  const pr = pricing(s), q = new URLSearchParams();
  q.set('service', pr.service); q.set('pkg', pr.mainPkg); q.set('size', s.size);
  q.set('finish', s.finish); q.set('colour', find('colour', s.colour).name); q.set('coverage', s.coverage);
  const addons = s.extras.filter((id) => AG && AG.addon(id));
  if (addons.length) q.set('addons', addons.join(','));
  q.set('from', 'configurator');
  return '/reserve/?' + q.toString();
}
function reserve() {
  const b = handoff();
  try { localStorage.setItem('ag.build', JSON.stringify(b)); } catch (e) {}
  try { sessionStorage.setItem('ag.build', JSON.stringify(b)); } catch (e) {}
  location.href = reserveHref();
}

/* =========================================================================
   UI
   ========================================================================= */
const stepsEl = $('#cfgSteps'), panesEl = $('#cfgPanes'), stage = $('#cfgStage');
const tick = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const arrowR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
const ICON = {
  save: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg>',
  share: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
  print: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9V3h10v6M7 17H4v-6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v6h-3"/><path d="M7 14h10v7H7z"/></svg>',
  chat: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/></svg>',
  trash: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
};

function opt(group, o, inner, cls = '') {
  const on = state[group] === o.id;
  return `<button type="button" class="opt ${cls}" role="radio" aria-checked="${on}" tabindex="${on ? 0 : -1}" data-g="${group}" data-v="${o.id}"${inner.aria ? ` aria-label="${esc(inner.aria)}"` : ''}>${inner.html}<span class="opt__tick">${tick}</span></button>`;
}
const optBody = (name, sub, price) => `<span class="opt__txt"><b>${esc(name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${price != null ? `<span class="opt__pr">${price}</span>` : ''}`;
function paneHead(i) {
  const s = STEPS[i];
  return `<header class="pane__hd"><p class="eyebrow pane__n"><span class="n">${String(i + 1).padStart(2, '0')}</span><span class="rule"></span>Step ${i + 1} of ${STEPS.length}</p><h2 class="pane__t">${s.t}</h2><p class="pane__lede" data-lede="${s.k}">${s.lede}</p></header>`;
}
const P = {
  colour() {
    return `<div role="radiogroup" aria-label="Colour">${COLOUR_GROUPS.map(([g, label]) => `<h3 class="grp">${label}${g === 'special' ? ' <em>specialty films</em>' : ''}</h3><div class="sws">${COLOURS.filter((c) => c.g === g).map((c) => `<button type="button" class="sw" role="radio" aria-checked="${state.colour === c.id}" tabindex="${state.colour === c.id ? 0 : -1}" data-g="colour" data-v="${c.id}" data-type="${c.g}" style="--c:${c.hex}" aria-label="${esc(c.name)}" title="${esc(c.name)}"><span class="sw__dot"></span><span class="sw__name">${esc(c.name)}</span></button>`).join('')}</div>`).join('')}</div>
      <p class="selrow"><span>Selected</span><b data-sel="colour"></b><i data-sel="colour-type"></i></p>`;
  },
  finish() {
    const card = (f) => opt('finish', f, { html: `<span class="ball" data-sheen="${f.id}" style="--c:${find('colour', state.colour).hex}"></span>${optBody(f.name, f.desc, `<span data-fin-price="${f.id}"></span>`)}` });
    return `<div role="radiogroup" aria-label="Finish"><h3 class="grp">Vinyl wrap <em>colour change</em></h3><div class="optlist">${FINISHES.filter((f) => f.group === 'wrap').map(card).join('')}</div>
      <h3 class="grp">Paint protection film <em>keeps your paint</em></h3><div class="optlist">${FINISHES.filter((f) => f.group === 'ppf').map(card).join('')}</div></div>
      <p class="hint" data-finish-hint></p>`;
  },
  protection() {
    const item = (c) => `<div class="covitem" data-covitem="${c.id}">${opt('coverage', c, { html: optBody(c.name, c.id === 'none' ? c.sub : c.id === 'full' ? c.sub : `${c.panels.length} panels covered`, `<span data-cov-price="${c.id}"></span>`) })}
      ${c.panels.length ? `<div class="pchips" role="group" aria-label="${esc(c.name)} panels">${c.panels.map((p) => `<button type="button" class="pchip" data-panel="${p}" data-of="${c.id}" aria-pressed="false">${esc(panel(p).name)}</button>`).join('')}</div>` : ''}</div>`;
    return `<h3 class="grp">Paint protection film <em>tap a panel to see it</em></h3><div class="optlist" role="radiogroup" aria-label="PPF coverage">${COVERAGE.map(item).join('')}</div>
      <h3 class="grp">Ceramic coating</h3><div class="optlist" role="radiogroup" aria-label="Ceramic coating">${CERAMIC.map((c) => opt('ceramic', c, { html: optBody(c.name, c.sub, c.id === 'none' ? '' : `<span data-cer-price="${c.id}"></span>`) })).join('')}</div>`;
  },
  glass() {
    return `<div class="optlist" role="radiogroup" aria-label="Window tint">${TINT.map((t) => opt('tint', t, { html: `<span class="tintv" style="--a:${t.op}" aria-hidden="true"></span>${optBody(t.name, t.sub, t.id === 'factory' ? '' : 'Quote')}` })).join('')}</div>
      <p class="hint">South African law asks for at least 35% VLT on the front side windows. We’ll advise on legal combinations in workshop.</p>`;
  },
  extras() {
    return `<div class="optlist">${ADDONS.map((a) => `<button type="button" class="opt opt--check" role="checkbox" aria-checked="${state.extras.includes(a.id)}" data-x="${a.id}">${optBody(a.name, a.needs === 'ppf' ? 'Needs PPF coverage' : '', a.price ? fmt(a.price) : 'Quote')}<span class="opt__tick">${tick}</span></button>`).join('')}</div>`;
  },
  notes() {
    return `<h3 class="grp">Quick requests</h3><div class="chiprow chiprow--wrap">${CHIPS.map((c) => `<button type="button" class="chip" aria-pressed="${state.chips.includes(c.id)}" data-chip="${c.id}">${esc(c.name)}</button>`).join('')}</div>
      <label class="fld"><span>Special requests</span><textarea class="textarea" id="cfgNotes" rows="5" maxlength="600" placeholder="e.g. Keep the factory badges, wrap the door shuts, I’d like it back before 12 December.">${esc(state.notes)}</textarea><small class="fld__count"><span id="cfgNotesN">0</span>/600</small></label>
      <p class="hint">Notes are saved with the build, included in share links and sent to the workshop when you reserve.</p>`;
  },
  summary() {
    return `<div class="carbox"><h3 class="grp">Your car</h3>
      <label class="fld fld--tight"><span class="sr-only">Your car, make and model</span><input class="input" id="cfgCar" type="text" maxlength="60" autocomplete="off" placeholder="Make and model, e.g. BMW X5 M Sport 2024" value="${esc(state.car)}"></label>
      <div class="chiprow" role="radiogroup" aria-label="Vehicle size for pricing">${SIZES.map((z) => `<button type="button" class="chip" role="radio" aria-checked="${state.size === z.id}" tabindex="${state.size === z.id ? 0 : -1}" data-g="size" data-v="${z.id}" title="${esc(z.hint || '')}">${esc(z.label)}</button>`).join('')}</div>
      <p class="hint" data-size-hint></p></div>
      <div id="cfgSheet"></div>`;
  },
};

function buildUI() {
  stepsEl.innerHTML = STEPS.map((s, i) => `<li><button type="button" role="tab" id="st-${s.k}" aria-controls="cfgPanes" data-step="${i}" aria-selected="false" tabindex="-1"><span class="st__n"><i>${String(i + 1).padStart(2, '0')}</i>${tick}</span><span class="st__t">${s.t}</span><span class="st__v" data-stv="${s.k}"></span></button></li>`).join('');
  panesEl.innerHTML = STEPS.map((s, i) => `<section class="pane" id="pane-${s.k}" role="tabpanel" aria-labelledby="st-${s.k}" tabindex="-1" hidden>${paneHead(i)}<div class="pane__bd">${P[s.k]()}</div></section>`).join('');
}

function goStep(i, opts = {}) {
  i = Math.max(0, Math.min(STEPS.length - 1, i));
  const prev = ui.step;
  ui.step = i; ui.visited.add(i);
  if (ui.focus) setFocus(null);
  $$('.pane', panesEl).forEach((p, k) => { p.hidden = k !== i; p.classList.toggle('is-in', k === i && !RM && prev !== i); });
  panesEl.scrollTop = 0;
  $('#cfg').dataset.step = STEPS[i].k;
  if (STEPS[i].k === 'summary') renderSheet();
  refresh();
  if (opts.focus) { const b = $(`[data-step="${i}"]`, stepsEl); b && b.focus(); }
  const btn = $(`[data-step="${i}"]`, stepsEl), nav = stepsEl.parentElement;
  if (btn && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: btn.offsetLeft - (nav.clientWidth - btn.offsetWidth) / 2, behavior: RM ? 'auto' : 'smooth' });
  if (scene3d) scene3d.onStep(STEPS[i].k, prev !== i);
  persist();
}

function refresh() {
  const v = values(), pr = pricing();
  const f = find('finish', state.finish), c = find('colour', state.colour);
  $$('[role="radio"][data-g]', panesEl).forEach((b) => { const on = state[b.dataset.g] === b.dataset.v; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
  $$('[data-x]', panesEl).forEach((b) => {
    const a = ADDONS.find((x) => x.id === b.dataset.x); const dis = a.needs === 'ppf' && state.coverage === 'none';
    b.setAttribute('aria-checked', state.extras.includes(a.id)); b.disabled = dis; b.title = dis ? 'Choose PPF coverage first' : '';
  });
  $$('[data-chip]', panesEl).forEach((b) => b.setAttribute('aria-pressed', state.chips.includes(b.dataset.chip)));
  $$('[data-covitem]', panesEl).forEach((el) => el.classList.toggle('is-on', el.dataset.covitem === state.coverage));
  $$('.ball', panesEl).forEach((b) => b.style.setProperty('--c', c.hex));
  $$('[data-sel="colour"]', panesEl).forEach((el) => { el.textContent = c.name; });
  $$('[data-sel="colour-type"]', panesEl).forEach((el) => { el.textContent = { solid: 'Solid', metallic: 'Metallic', special: 'Signature film' }[c.g]; });
  const pp = (id) => (AG && AG.pkg(id) ? AG.priceOf(AG.pkg(id), state.size) : 0);
  COVERAGE.forEach((cv) => {
    const b = $(`[data-g="coverage"][data-v="${cv.id}"]`, panesEl); if (!b) return;
    const off = cv.id === 'none' && f.group === 'ppf';
    b.disabled = off; b.classList.toggle('is-off', off);
    const sub = b.querySelector('small'); if (sub && cv.id === 'none') sub.textContent = f.group === 'ppf' ? 'Film finishes need coverage' : 'Colour change only';
    const el = $(`[data-cov-price="${cv.id}"]`, panesEl); if (el) el.textContent = cv.pkg ? `${cv.extra ? 'From ' : ''}${fmt(pp(cv.pkg))}${cv.extra ? '+' : ''}` : 'Included';
  });
  CERAMIC.forEach((ce) => { const el = $(`[data-cer-price="${ce.id}"]`, panesEl); if (el) el.textContent = fmt(pp(ce.id)); });
  FINISHES.forEach((fi) => { const el = $(`[data-fin-price="${fi.id}"]`, panesEl); if (el) el.textContent = fi.group === 'wrap' ? `From ${fmt(pp('wrap-premium'))}` : `From ${fmt(pp('ppf-quarter'))}`; });
  const fh = $('[data-finish-hint]', panesEl); if (fh) fh.textContent = f.group === 'ppf' ? `Clear film shows the colour underneath, so ${c.name} is treated as your current paint colour.` : c.premium ? `${c.name} is a specialty film, so it’s quoted on top of the wrap price.` : 'All prices include fitting. Door shuts on request.';
  const sh = $('[data-size-hint]', panesEl); if (sh) { const z = find('size', state.size); sh.textContent = `Prices shown for ${aSize(z.label)}${z.hint ? ` (${z.hint})` : ''}.`; }
  const cl = $('[data-lede="colour"]', panesEl); if (cl) cl.textContent = f.group === 'ppf' ? 'You chose clear film, so pick the colour your car is painted today. Switch to a wrap finish for a colour change.' : STEPS[0].lede;
  $$('[data-step]', stepsEl).forEach((b) => {
    const i = +b.dataset.step, on = i === ui.step;
    b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1;
    b.classList.toggle('is-done', ui.visited.has(i) && i !== ui.step);
    b.setAttribute('aria-label', `Step ${i + 1}: ${STEPS[i].t}, ${v[STEPS[i].k]}${b.classList.contains('is-done') ? ', done' : ''}`);
  });
  $$('[data-stv]', stepsEl).forEach((el) => { el.textContent = v[el.dataset.stv]; });
  $('#cfgSummary').textContent = summaryText();
  $('#cfgPrice').textContent = fmt(pr.total);
  $('#cfgFrom').textContent = pr.from ? 'From' : '';
  $('#cfgPriceNote').textContent = pr.hasQuote ? '+ quoted items · final quote after inspection' : 'Final quote after inspection';
  const last = ui.step === STEPS.length - 1;
  $('#cfgNextTxt').innerHTML = last ? 'Reserve<span class="long"> this build</span>' : `Next<span class="long">: ${STEPS[ui.step + 1].t}</span>`;
  $('#cfgBack').disabled = ui.step === 0;
  if (STEPS[ui.step].k === 'summary') renderSheetLive();
}

/* ---------- PPF panel focus (chips) ---------- */
function setFocus(id, opts = {}) {
  ui.focus = id;
  $$('.pchip', panesEl).forEach((b) => b.setAttribute('aria-pressed', !!id && b.dataset.panel === id && b.dataset.of === (opts.of || state.coverage)));
  if (scene3d) scene3d.focusPanel(id, opts.camera !== false);
}

/* ---------- summary / spec sheet ---------- */
function specRows(s = state) {
  const pr = pricing(s), f = find('finish', s.finish), c = find('colour', s.colour), cov = find('coverage', s.coverage);
  const lineFor = (k) => pr.lines.filter((l) => l.k === k);
  const tagOf = (k, fallback = '—') => { const l = lineFor(k); return l.length ? l.map(priceTag).join(' + ') : fallback; };
  return [
    ['Model', `${CAR.name} <small>Workshop model</small>`, ''],
    ['Your car', esc(s.car.trim() || 'Not specified') + ` <small>${find('size', s.size).label} pricing</small>`, ''],
    ['Colour', `<span class="dot" style="--c:${c.hex}"></span>${esc(c.name)} <small>${{ solid: 'Solid', metallic: 'Metallic', special: 'Signature film' }[c.g]}${f.group === 'ppf' ? ', your paint' : ''}</small>`, tagOf('colour', 'Included')],
    ['Finish', `${f.name} <small>${f.group === 'wrap' ? 'Premium cast vinyl, full colour change' : 'Self-healing paint protection film'}</small>`, f.group === 'wrap' ? tagOf('finish') : 'With coverage'],
    ['Protection film', s.coverage === 'none' ? 'None' : `${cov.name} <small>${esc(cov.panels.map((p) => panel(p).name).join(', '))}</small>`, tagOf('coverage', 'Included')],
    ['Ceramic coating', s.ceramic === 'none' ? 'None' : esc(find('ceramic', s.ceramic).name), s.ceramic === 'none' ? '—' : tagOf('ceramic')],
    ['Window tint', esc(find('tint', s.tint).name), tagOf('tint', 'Included')],
    ['Extras', s.extras.length ? s.extras.map((id) => esc((ADDONS.find((a) => a.id === id) || {}).name)).join('<br>') : 'None', s.extras.length ? lineFor('extras').map(priceTag).join('<br>') : '—'],
    ['Requests', s.chips.length ? s.chips.map((id) => esc(CHIPS.find((x) => x.id === id).name)).join(', ') : 'None', ''],
    ['Notes', s.notes.trim() ? esc(s.notes.trim()).replace(/\n/g, '<br>') : 'None', ''],
  ];
}
function renderSheet() {
  const el = $('#cfgSheet'); if (!el) return;
  el.innerHTML = `
    <div class="sheet__shot" id="cfgShot"><span>${esc(CAR.name)}</span></div>
    <table class="sheet"><caption class="sr-only">Build specification</caption><tbody id="cfgSheetRows"></tbody>
      <tfoot><tr><th scope="row">Estimated total</th><td></td><td id="cfgSheetTotal"></td></tr></tfoot></table>
    <p class="sheet__note">Final quote after inspection. 1-year warranty on all services.</p>
    <div class="sheet__acts">
      <button type="button" class="btn btn--primary" data-act="reserve">Reserve this build ${arrowR}</button>
      <div class="sheet__row">
        <button type="button" class="btn btn--sm" data-act="save">${ICON.save}<span>Save</span></button>
        <button type="button" class="btn btn--sm" data-act="share">${ICON.share}<span>Share link</span></button>
        <button type="button" class="btn btn--sm" data-act="print">${ICON.print}<span>Print / PDF</span></button>
        <button type="button" class="btn btn--sm" data-act="concierge" data-chat>${ICON.chat}<span>Ask concierge</span></button>
      </div>
    </div>
    <section class="saved" aria-labelledby="savedT"><div class="saved__hd"><h3 class="grp" id="savedT">Saved builds</h3><button type="button" class="chip" data-act="compare" disabled>Compare 2</button></div><ul id="cfgSaved"></ul></section>`;
  renderSheetLive(); renderSaved(); updateShot(0);
}
let shotT = 0;
function updateShot(delay = 700) {
  clearTimeout(shotT);
  shotT = setTimeout(() => {
    const el = $('#cfgShot'); if (!el || !scene3d || el.offsetParent === null) return;
    scene3d.snapshot().then((url) => { if (url) el.style.backgroundImage = `url(${url})`; });
  }, delay);
}
function renderSheetLive() {
  const body = $('#cfgSheetRows'); if (!body) return;
  body.innerHTML = specRows().map(([k, v, p]) => `<tr><th scope="row">${k}</th><td>${v}</td><td>${p}</td></tr>`).join('');
  const pr = pricing();
  $('#cfgSheetTotal').innerHTML = `${pr.from ? '<small>From</small> ' : ''}<b>${fmt(pr.total)}</b>${pr.hasQuote ? '<small>+ quoted items</small>' : ''}`;
}
const fullState = (b) => { const c = clean(b); return { ...DEFAULTS, ...c, extras: c.extras || [], chips: c.chips || [] }; };
function savedList() { return ls.get('ag.cfg.saved', []).filter((x) => x && x.build); }
function renderSaved() {
  const ul = $('#cfgSaved'); if (!ul) return;
  const list = savedList();
  ul.innerHTML = list.length ? list.map((b) => {
    const pr = pricing(fullState(b.build));
    return `<li><label class="saved__cmp"><input type="checkbox" data-cmp="${b.id}"><span class="sr-only">Compare</span></label>
      <button type="button" class="saved__load" data-load="${b.id}"><b>${esc(b.name)}</b><small>${new Date(b.ts).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })} · ${pr.from ? 'from ' : ''}${fmt(pr.total)}</small></button>
      <button type="button" class="saved__del" data-del="${b.id}" aria-label="Delete ${esc(b.name)}">${ICON.trash}</button></li>`;
  }).join('') : '<li class="saved__empty">Nothing saved yet. Save this build to come back to it or compare two builds.</li>';
  updateCompareBtn();
}
function updateCompareBtn() { const b = $('[data-act="compare"]'); if (b) b.disabled = $$('[data-cmp]:checked').length !== 2; }
function saveBuild() {
  const list = savedList();
  const name = `${find('colour', state.colour).name} ${find('finish', state.finish).name}${state.coverage !== 'none' ? ' · ' + find('coverage', state.coverage).name : ''}`;
  const dup = list.find((b) => JSON.stringify(fullState(b.build)) === JSON.stringify(fullState(snapshot())));
  if (dup) { notify('Already saved', dup.name); return; }
  list.unshift({ id: 'b' + Date.now().toString(36), name, ts: Date.now(), build: snapshot() });
  ls.set('ag.cfg.saved', list.slice(0, 12));
  renderSaved(); notify('Build saved', 'Find it under Saved builds on the summary step.');
}
async function shareBuild() {
  const url = shareUrl();
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title: 'My Argentum build', text: summaryText(), url }); return; }
    await navigator.clipboard.writeText(url); notify('Link copied', 'Anyone with the link sees this exact build.');
  } catch (e) { prompt('Copy your build link:', url); }
}
function compareBuilds() {
  const ids = $$('[data-cmp]:checked').map((i) => i.dataset.cmp); if (ids.length !== 2) return;
  const list = savedList(), [a, b] = ids.map((id) => list.find((x) => x.id === id));
  const sa = fullState(a.build), sb = fullState(b.build);
  const ra = specRows(sa), rb = specRows(sb), pa = pricing(sa), pb = pricing(sb);
  $('#cfgCmpBody').innerHTML = `<table class="sheet sheet--cmp"><thead><tr><th></th><th scope="col">${esc(a.name)}</th><th scope="col">${esc(b.name)}</th></tr></thead><tbody>
    ${ra.map((r, i) => `<tr class="${r[1] !== rb[i][1] ? 'is-diff' : ''}"><th scope="row">${r[0]}</th><td>${r[1]}</td><td>${rb[i][1]}</td></tr>`).join('')}</tbody>
    <tfoot><tr><th scope="row">Estimated total</th><td><b>${fmt(pa.total)}</b>${pa.hasQuote ? ' <small>+ quotes</small>' : ''}</td><td><b>${fmt(pb.total)}</b>${pb.hasQuote ? ' <small>+ quotes</small>' : ''}</td></tr></tfoot></table>
    <div class="sheet__row"><button type="button" class="btn btn--sm" data-load="${a.id}">Load first</button><button type="button" class="btn btn--sm" data-load="${b.id}">Load second</button></div>`;
  const d = $('#cfgCompareDlg'); if (d.showModal) d.showModal(); else d.setAttribute('open', '');
}
function loadBuild(id) {
  const b = savedList().find((x) => x.id === id); if (!b) return;
  const prev = snapshot();
  Object.assign(state, fullState(b.build));
  normalise(state);
  const d = $('#cfgCompareDlg'); if (d.open) d.close();
  syncInputs(); apply(prev); renderSheet(); notify('Build loaded', b.name);
}
function syncInputs() { const car = $('#cfgCar'); if (car) car.value = state.car; const n = $('#cfgNotes'); if (n) { n.value = state.notes; $('#cfgNotesN').textContent = n.value.length; } }
function printHTML(img) {
  const pr = pricing();
  return `<header><img src="https://onlinepixelcode-collab.github.io/argentum-premium/assets/brand/logo-on-light.png" alt="Argentum Bespoke Motorworks" height="44"><div><b>Build specification</b><span>${new Date().toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' })}</span></div></header>
    ${img ? `<img class="cfg-print__shot" src="${img}" alt="">` : ''}
    <h1>${esc(CAR.name)} <em>${esc(summaryText())}</em></h1>
    <table>${specRows().map(([k, v, p]) => `<tr><th>${k}</th><td>${v}</td><td>${p}</td></tr>`).join('')}
    <tr class="tot"><th>Estimated total</th><td></td><td>${pr.from ? 'From ' : ''}${fmt(pr.total)}${pr.hasQuote ? ' + quoted items' : ''}</td></tr></table>
    <p>Final quote after inspection. Prices in ZAR for ${esc(aSize(find('size', state.size).label))}. 1-year warranty on all services.</p>
    <p>Argentum Bespoke Motorworks · ${AG ? esc(AG.BIZ.address) : ''} · ${AG ? esc(AG.BIZ.phone) : ''} · ${AG ? esc(AG.BIZ.email) : ''}</p>
    <p class="url">${esc(shareUrl())}</p>`;
}
function printSheet() {
  const go = (img) => { $('#cfgPrint').innerHTML = printHTML(img); setTimeout(() => window.print(), 60); };
  if (scene3d) scene3d.snapshot().then(go, () => go(null)); else go(null);
}
function toConcierge() {
  // the button carries data-chat, so core.js opens the concierge; we only prefill the question
  setTimeout(() => {
    const inp = document.querySelector('#chatIn, .chat input');
    if (inp) { inp.value = `I'd like a quote for this build: ${summaryText()}. Estimate ${fmt(pricing().total)}.${state.notes.trim() ? ' Notes: ' + state.notes.trim() : ''}`; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.focus(); }
  }, 450);
}
let noticeT = 0;
function notify(title, text) {
  if (UI.toast) { UI.toast(title, text, 3200); return; }
  const n = $('#cfgNotice'); if (!n) return; n.textContent = title + (text ? ' — ' + text : ''); n.classList.add('is-on'); clearTimeout(noticeT); noticeT = setTimeout(() => n.classList.remove('is-on'), 3000);
}

/* ---------- events ---------- */
function apply(prev) {
  normalise(state);
  refresh();
  persist();
  if (scene3d) scene3d.apply(prev);
  if (STEPS[ui.step].k === 'summary') updateShot(900);
}
function setOpt(g, v) {
  if (state[g] === v) return;
  const prev = snapshot();
  state[g] = v;
  if (g === 'finish' && find('finish', v).group === 'ppf' && state.coverage === 'none') state.coverage = 'full';
  if (g === 'coverage' && ui.focus) setFocus(null, { camera: false });
  apply(prev);
}
let chipLeaveT = 0;
function bind() {
  panesEl.addEventListener('click', (e) => {
    const pc = e.target.closest('.pchip');
    if (pc) {
      clearTimeout(chipLeaveT);
      if (state.coverage !== pc.dataset.of) setOpt('coverage', pc.dataset.of);
      // a mouse hover already previews the panel; the click then pins it instead of toggling it off
      const same = ui.focus === pc.dataset.panel && pc.getAttribute('aria-pressed') === 'true' && ui.hover !== pc.dataset.panel;
      ui.hover = null;
      setFocus(same ? null : pc.dataset.panel, { of: pc.dataset.of });
      return;
    }
    const r = e.target.closest('[role="radio"][data-g]');
    if (r && !r.disabled) { setOpt(r.dataset.g, r.dataset.v); return; }
    const x = e.target.closest('[data-x]');
    if (x && !x.disabled) { const prev = snapshot(); const id = x.dataset.x; state.extras = state.extras.includes(id) ? state.extras.filter((a) => a !== id) : [...state.extras, id]; apply(prev); return; }
    const ch = e.target.closest('[data-chip]');
    if (ch) { const prev = snapshot(); const id = ch.dataset.chip; state.chips = state.chips.includes(id) ? state.chips.filter((a) => a !== id) : [...state.chips, id]; apply(prev); return; }
    const act = e.target.closest('[data-act]');
    if (act) {
      const a = act.dataset.act;
      if (a === 'reserve') reserve(); else if (a === 'save') saveBuild(); else if (a === 'share') shareBuild(); else if (a === 'print') printSheet(); else if (a === 'concierge') toConcierge(); else if (a === 'compare') compareBuilds();
      return;
    }
    const ld = e.target.closest('[data-load]'); if (ld) { loadBuild(ld.dataset.load); return; }
    const del = e.target.closest('[data-del]');
    if (del) { ls.set('ag.cfg.saved', savedList().filter((b) => b.id !== del.dataset.del)); renderSaved(); notify('Build removed'); }
  });
  // hover (mouse) previews a panel; leaving returns to the full coverage after a moment
  panesEl.addEventListener('pointerover', (e) => {
    const pc = e.target.closest('.pchip'); if (!pc || e.pointerType !== 'mouse' || pc.dataset.of !== state.coverage) return;
    clearTimeout(chipLeaveT); if (ui.focus !== pc.dataset.panel) { ui.hover = pc.dataset.panel; setFocus(pc.dataset.panel, { of: pc.dataset.of }); }
  });
  panesEl.addEventListener('pointerout', (e) => {
    const pc = e.target.closest('.pchip'); if (!pc || e.pointerType !== 'mouse') return;
    if (e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.pchip')) return;
    clearTimeout(chipLeaveT); if (ui.hover) chipLeaveT = setTimeout(() => { if (ui.focus && ui.hover) { ui.hover = null; setFocus(null, { camera: false }); } }, 1400);
  });
  panesEl.addEventListener('focusin', (e) => { const pc = e.target.closest('.pchip'); if (pc && pc.dataset.of === state.coverage && e.target.matches(':focus-visible')) setFocus(pc.dataset.panel, { of: pc.dataset.of }); });
  panesEl.addEventListener('change', (e) => { if (e.target.matches('[data-cmp]')) updateCompareBtn(); });
  $('#cfgCompareDlg').addEventListener('click', (e) => {
    if (e.target.closest('[data-close]') || e.target === e.currentTarget) e.currentTarget.close();
    const ld = e.target.closest('[data-load]'); if (ld) loadBuild(ld.dataset.load);
  });
  panesEl.addEventListener('input', (e) => {
    if (e.target.id === 'cfgCar') { state.car = e.target.value.slice(0, 60); persist(); if (STEPS[ui.step].k === 'summary') renderSheetLive(); }
    if (e.target.id === 'cfgNotes') { state.notes = e.target.value.slice(0, 600); $('#cfgNotesN').textContent = state.notes.length; persist(); const el = $('[data-stv="notes"]', stepsEl); if (el) el.textContent = values().notes; }
  });
  // standard ARIA roving focus inside radio groups and the step tabs
  panesEl.addEventListener('keydown', (e) => {
    const r = e.target.closest('[role="radio"][data-g]'); if (!r || !['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    const group = $$(`[role="radio"][data-g="${r.dataset.g}"]:not(:disabled)`, panesEl);
    const i = group.indexOf(r), d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
    const n = group[(i + d + group.length) % group.length]; n.focus(); n.click();
  });
  stepsEl.addEventListener('click', (e) => { const b = e.target.closest('[data-step]'); if (b) goStep(+b.dataset.step); });
  stepsEl.addEventListener('keydown', (e) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return; e.preventDefault();
    goStep(e.key === 'Home' ? 0 : e.key === 'End' ? STEPS.length - 1 : ui.step + (e.key === 'ArrowRight' ? 1 : -1), { focus: true });
  });
  $('#cfgNext').addEventListener('click', () => { if (ui.step === STEPS.length - 1) reserve(); else goStep(ui.step + 1); });
  $('#cfgBack').addEventListener('click', () => goStep(ui.step - 1));
  window.addEventListener('beforeprint', () => { if (!$('#cfgPrint').innerHTML) $('#cfgPrint').innerHTML = printHTML(null); });
}

buildUI();
bind();
$('#cfgModelName').textContent = CAR.name;
$('#cfgBarModel').textContent = CAR.name;
/* CC BY credit for the model: in the footer's bottom row (core.js builds the footer), never on the stage */
{
  const addCredit = () => {
    const fb = document.querySelector('.ftr__bottom'); if (!fb || !CAR.credit) return !!fb;
    if (!fb.querySelector('.ftr__credit')) { const p = document.createElement('p'); p.className = 'ftr__credit'; p.innerHTML = `3D model: ${CAR.credit}.`; fb.appendChild(p); }
    return true;
  };
  if (!addCredit()) {
    document.addEventListener('ag:ready', addCredit, { once: true });
    const mo = new MutationObserver(() => { if (addCredit()) mo.disconnect(); }); mo.observe(document.body, { childList: true });
  }
}
goStep(ui.step);
syncInputs();
// the concierge orb sits just above the summary bar (see configurator.css)
{ const bar = $('#cfgBar'); const setBar = () => document.body.style.setProperty('--cfg-bar', bar.offsetHeight + 'px'); setBar(); new ResizeObserver(setBar).observe(bar); }
if (fromLink) setTimeout(() => notify('Build restored', 'Opened from a shared link.'), 600);

/* =========================================================================
   3D STUDIO
   ========================================================================= */
const canvas = $('#cfgCanvas'), loadEl = $('#cfgLoad');
function setProgress(p, msg) {
  const pct = Math.round(Math.max(0, Math.min(1, p)) * 100);
  $('#cfgPct').textContent = String(pct).padStart(3, '0');
  $('#cfgLoadBar').style.width = pct + '%';
  if (msg) $('#cfgLoadMsg').textContent = msg;
}
function fail(msg) {
  window.__cfgBoot = true;
  loadEl.hidden = true;
  const f = $('#cfgFail'); f.hidden = false; if (msg) $('#cfgFailMsg').textContent = msg;
}
function webglOK() { try { const c = document.createElement('canvas'); return !!(window.WebGL2RenderingContext && c.getContext('webgl2')) || !!c.getContext('webgl'); } catch (e) { return false; } }

if (!webglOK()) fail('This browser or device doesn’t support WebGL, so the 3D workshop can’t run here. Every step and price still works.');
else startScene().catch((err) => { console.warn('[configurator] 3D failed:', err); fail(); });

async function startScene() {
  setProgress(0.03, 'Opening the workshop');
  const THREE = await import('three');
  const [{ GLTFLoader }, { DRACOLoader }, { OrbitControls }, { Reflector }, { RectAreaLightUniformsLib }, { HorizontalBlurShader }, { VerticalBlurShader }] = await Promise.all([
    import('three/addons/loaders/GLTFLoader.js'),
    import('three/addons/loaders/DRACOLoader.js'),
    import('three/addons/controls/OrbitControls.js'),
    import('three/addons/objects/Reflector.js'),
    import('three/addons/lights/RectAreaLightUniformsLib.js'),
    import('three/addons/shaders/HorizontalBlurShader.js'),
    import('three/addons/shaders/VerticalBlurShader.js'),
  ]);
  window.__cfgBoot = true;
  setProgress(0.1, 'Lighting the workshop');

  const MOBILE = matchMedia('(max-width: 900px), (pointer: coarse)').matches;
  const DPR = Math.min(window.devicePixelRatio || 1, MOBILE ? 1.5 : 2);
  let visible = !document.hidden, inView = true, running = false, idle = 0, lastInput = performance.now();

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(DPR);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050506);
  const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 120);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.07;
  controls.enablePan = false; controls.rotateSpeed = 0.7; controls.zoomSpeed = 0.8;
  controls.minPolarAngle = 0.03; controls.maxPolarAngle = 1.5;
  controls.autoRotateSpeed = 0.45;
  let spinAllowed = !RM;
  const texLoader = new THREE.TextureLoader();
  const canvasTex = (w, h, draw, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const radialTex = canvasTex(256, 256, (x, w) => { const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); });

  /* ---------- the workshop ---------- */
  const ROOM = { w: 24, d: 24, h: 9.5 };
  const FRONT_AZ = 0.62; // default camera azimuth; the strip + logo wall faces the camera from here
  const room = new THREE.Group(); room.rotation.y = FRONT_AZ; scene.add(room);

  // charcoal walls with subtle vertical panels and a soft falloff towards the ceiling
  const wallMat = new THREE.ShaderMaterial({
    uniforms: { uLow: { value: new THREE.Color(0x202023) }, uHigh: { value: new THREE.Color(0x09090a) }, uH: { value: ROOM.h } },
    vertexShader: 'varying vec3 vW; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 uLow, uHigh; uniform float uH; varying vec3 vW; varying vec2 vUv;
      void main(){ float t = clamp(vW.y / (uH * 0.8), 0.0, 1.0); vec3 c = mix(uLow, uHigh, pow(t, 0.75));
        float px = fract(vUv.x * 20.0); float seam = smoothstep(0.0, 0.006, px) * smoothstep(1.0, 0.994, px);
        c *= mix(0.55, 1.0, seam); c *= 0.97 + 0.06 * smoothstep(0.1, 0.9, px) * (1.0 - smoothstep(0.1, 0.9, px)) * 4.0 * 0.25;
        float r = length(vW.xz); c *= mix(1.0, 0.8, smoothstep(8.0, 17.0, r));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const wall = (w, h, x, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat); m.position.set(x, h / 2, z); m.rotation.y = ry; room.add(m); return m; };
  wall(ROOM.w, ROOM.h, 0, -ROOM.d / 2, 0); wall(ROOM.w, ROOM.h, 0, ROOM.d / 2, Math.PI);
  wall(ROOM.d, ROOM.h, -ROOM.w / 2, 0, Math.PI / 2); wall(ROOM.d, ROOM.h, ROOM.w / 2, 0, -Math.PI / 2);
  const ceilMat = new THREE.MeshBasicMaterial({ color: 0x040404 });
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.d), ceilMat);
  ceil.rotation.x = Math.PI / 2; ceil.position.y = ROOM.h; room.add(ceil);

  // LED strips on the back wall (2 each side)
  const STRIP_H = ROOM.h * 0.6, stripXs = [-7.2, -5.7, 5.7, 7.2], BACK_Z = -ROOM.d / 2;
  const stripMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(4) });
  const glowTex = canvasTex(128, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'destination-in';
    const v = x.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.08, 'rgba(0,0,0,1)'); v.addColorStop(0.95, 'rgba(0,0,0,1)'); v.addColorStop(1, 'rgba(0,0,0,0.6)');
    x.fillStyle = v; x.fillRect(0, 0, w, h);
  });
  const glowMat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false });
  const strips = new THREE.Group(); room.add(strips);
  stripXs.forEach((x) => {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.07, STRIP_H), stripMat); s.position.set(x, STRIP_H / 2, BACK_Z + 0.03); strips.add(s);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(1.5, STRIP_H * 1.06), glowMat); g.position.set(x, STRIP_H / 2, BACK_Z + 0.06); strips.add(g);
  });

  // backlit Argentum sign, high and centred on the back wall
  const LOGO_W = 3.2, LOGO_H = LOGO_W * 250 / 700, LOGO_Y = MOBILE ? 0.95 : 2.25; // phones: keep it below the floating header
  const loadTex = (file) => new Promise((res) => texLoader.load(file, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); res(t); }, undefined, () => res(null)));
  const [logoTex, logoTexLight] = await Promise.all([loadTex('https://onlinepixelcode-collab.github.io/argentum-premium/assets/brand/logo-on-dark.png'), loadTex('https://onlinepixelcode-collab.github.io/argentum-premium/assets/brand/logo-on-light.png')]);
  let halo = null, logo = null;
  if (logoTex) {
    halo = new THREE.Mesh(new THREE.PlaneGeometry(LOGO_W * 1.9, LOGO_H * 3.2), new THREE.MeshBasicMaterial({ map: radialTex, color: 0xffe2c8, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.position.set(0, LOGO_Y, BACK_Z + 0.04); room.add(halo);
    logo = new THREE.Mesh(new THREE.PlaneGeometry(LOGO_W, LOGO_H), new THREE.MeshBasicMaterial({ map: logoTex, transparent: true, color: new THREE.Color(1, 1, 1).multiplyScalar(1.35), depthWrite: false }));
    logo.position.set(0, LOGO_Y, BACK_Z + 0.08); logo.renderOrder = 2; room.add(logo);
  }

  // soft rectangular softboxes: two long side boxes for clean body lines, a front key and a gentle top fill
  RectAreaLightUniformsLib.init();
  const BOXES = [
    { p: [-4.4, 3.1, 0.3], w: 7.5, h: 1.5, k: 5.5, look: [0, 0.55, 0] },
    { p: [4.4, 3.1, 0.3], w: 7.5, h: 1.5, k: 5.5, look: [0, 0.55, 0] },
    { p: [2.6, 2.4, 6.4], w: 3.4, h: 1.6, k: 3.2, look: [0, 0.6, 0] },
    { p: [0, 6.4, 0], w: 2.2, h: 7.0, k: 1.4, look: [0, 0, 0], top: 1 },
  ];
  const softboxes = BOXES.map((b) => {
    const l = new THREE.RectAreaLight(0xfff8f0, b.k, b.w, b.h);
    l.position.set(...b.p);
    if (b.top) l.rotation.set(-Math.PI / 2, 0, 0); else l.lookAt(...b.look);
    scene.add(l);
    return { l, b }; // the visible panels live only in the reflection environment, not in frame
  });
  const hemi = new THREE.HemisphereLight(0x34343a, 0x0e0e0e, 0.35); scene.add(hemi);

  // floor: polished marble over a soft reflection that fades with distance
  const marbleTex = canvasTex(1024, 1024, (x, w, h) => {
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    x.fillStyle = '#e4e3e0'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { const cx = rnd() * w, cy = rnd() * h, r = 60 + rnd() * 260, g = x.createRadialGradient(cx, cy, 0, cx, cy, r); const k = 150 + rnd() * 70 | 0; g.addColorStop(0, `rgba(${k},${k},${k + 4},0.08)`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
    const vein = (sx, sy, ang, len, width, alpha, depth) => {
      let px = sx, py = sy; x.beginPath(); x.moveTo(px, py);
      for (let i = 0; i < len; i++) { ang += (rnd() - 0.5) * 0.22; px += Math.cos(ang) * 5; py += Math.sin(ang) * 5; x.lineTo(px, py); if (depth < 2 && rnd() < 0.025) vein(px, py, ang + (rnd() - 0.5) * 1.6, len * 0.35, width * 0.55, alpha * 0.8, depth + 1); }
      x.strokeStyle = `rgba(48,48,54,${alpha})`; x.lineWidth = width; x.stroke();
    };
    x.lineCap = 'round'; x.lineJoin = 'round';
    const dir = rnd() * Math.PI;
    x.filter = 'blur(5px)'; for (let i = 0; i < 10; i++) vein(rnd() * w, rnd() * h, dir + (rnd() - 0.5) * 0.9, 160 + rnd() * 160, 8 + rnd() * 10, 0.08, 2);
    x.filter = 'blur(1px)'; for (let i = 0; i < 14; i++) vein(rnd() * w, rnd() * h, dir + (rnd() - 0.5) * 0.9, 140 + rnd() * 180, 0.7 + rnd() * 1.3, 0.3, 0);
    x.filter = 'none';
  });
  marbleTex.wrapS = marbleTex.wrapT = THREE.MirroredRepeatWrapping; marbleTex.repeat.set(3.4, 3.4);
  let reflector = null;
  const underMat = new THREE.MeshBasicMaterial({ color: 0x040404 });
  if (!MOBILE) {
    reflector = new Reflector(new THREE.PlaneGeometry(ROOM.w, ROOM.d), { textureWidth: 1024, textureHeight: 1024, color: 0xa8a8a8, clipBias: 0.002 });
    reflector.rotation.x = -Math.PI / 2; scene.add(reflector);
  } else {
    const under = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.d), underMat);
    under.rotation.x = -Math.PI / 2; under.position.y = -0.002; scene.add(under);
  }
  const marbleMat = new THREE.MeshStandardMaterial({ map: marbleTex, color: 0x9a9a9a, roughness: 0.28, metalness: 0, transparent: true, opacity: 1, envMapIntensity: 0.35 });
  marbleMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFw;').replace('#include <project_vertex>', '#include <project_vertex>\nvFw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFw;').replace('#include <map_fragment>', `#include <map_fragment>
diffuseColor.a = mix(${MOBILE ? '0.68' : '0.68'}, 0.96, smoothstep(2.5, 11.0, length(vFw.xz)));`);
  };
  const marble = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.d), marbleMat);
  marble.rotation.x = -Math.PI / 2; marble.position.y = 0.002; marble.renderOrder = 1; scene.add(marble);
  const spillMat = new THREE.MeshBasicMaterial({ map: radialTex, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false });
  stripXs.forEach((sx) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.6), spillMat); m.rotation.x = -Math.PI / 2; m.position.set(sx, 0.005, BACK_Z + 0.7); m.renderOrder = 2; room.add(m); });
  if (MOBILE) { const ms = strips.clone(); ms.scale.y = -1; room.add(ms); }

  /* reflections on paint and glass: a PMREM of this workshop (softboxes, strips, logo) */
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envs = {};
  const envFor = (light) => {
    const key = light ? 'light' : 'dark'; if (envs[key]) return envs[key];
    const es = new THREE.Scene();
    const dark = new THREE.MeshBasicMaterial({ color: light ? new THREE.Color(0.17, 0.165, 0.16) : new THREE.Color(0.016, 0.016, 0.018), side: THREE.BackSide });
    const boxM = new THREE.Mesh(new THREE.BoxGeometry(ROOM.w, ROOM.h, ROOM.d), dark); boxM.position.y = ROOM.h / 2 - 0.6; es.add(boxM);
    const lit = (k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(k), side: THREE.DoubleSide });
    const g = new THREE.Group(); g.rotation.y = FRONT_AZ; g.position.y = -0.6; es.add(g);
    stripXs.forEach((x) => { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.22, STRIP_H), lit(8)); s.position.set(x, STRIP_H / 2, BACK_Z + 0.05); g.add(s); });
    if (logoTex && !light) { const lg = new THREE.Mesh(new THREE.PlaneGeometry(LOGO_W, LOGO_H), new THREE.MeshBasicMaterial({ map: logoTex, transparent: true, color: new THREE.Color(1, 1, 1).multiplyScalar(3) })); lg.position.set(0, LOGO_Y, BACK_Z + 0.08); g.add(lg); }
    softboxes.forEach(({ l, b }) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h), lit(b.top ? 3 : 7)); m.position.copy(l.position); m.position.y -= 0.6; m.quaternion.copy(l.quaternion); m.rotateY(Math.PI); m.material.side = THREE.DoubleSide; es.add(m); });
    const fl = new THREE.Mesh(new THREE.CircleGeometry(6, 48), lit(light ? 0.3 : 0.12)); fl.rotation.x = -Math.PI / 2; fl.position.y = -0.58; es.add(fl);
    envs[key] = pmrem.fromScene(es, 0.015, 0.1, 60).texture;
    es.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    return envs[key];
  };
  const themeLight = () => document.documentElement.dataset.theme === 'light';
  scene.environment = envFor(themeLight());

  /* workshop look per site theme: charcoal room (dark) or porcelain room (light). The car lights stay off in both. */
  const STUDIO = {
    dark: { bg: 0x050506, low: 0x202023, high: 0x09090a, ceil: 0x040404, under: 0x040404, marble: 0x9a9a9a, hemi: 0.35, glow: 0.28, spill: 0.1, halo: 0.16, shadow: 0.95 },
    light: { bg: 0xe6e3dd, low: 0xc9c5be, high: 0xe9e6e0, ceil: 0xf1eee9, under: 0xb9b6b0, marble: 0xd4d1cb, hemi: 0.75, glow: 0.12, spill: 0.04, halo: 0, shadow: 0.7 },
  };
  let studioLight = null;
  function setStudio(light) {
    if (studioLight === light) return; studioLight = light;
    const t = STUDIO[light ? 'light' : 'dark'];
    scene.background.set(t.bg); wallMat.uniforms.uLow.value.set(t.low); wallMat.uniforms.uHigh.value.set(t.high);
    ceilMat.color.set(t.ceil); underMat.color.set(t.under); marbleMat.color.set(t.marble);
    hemi.intensity = t.hemi; glowMat.opacity = t.glow; spillMat.opacity = t.spill;
    if (halo) { halo.material.opacity = t.halo; halo.visible = t.halo > 0; }
    if (logo) { const lt = light && logoTexLight ? logoTexLight : logoTex; logo.material.map = lt; logo.material.color.setScalar(light ? 1 : 1.35); logo.material.needsUpdate = true; }
    contactMat.uniforms.uK.value = t.shadow; // declared further down; setStudio first runs after the car is in
    scene.environment = envFor(light);
  }

  /* ---------- materials ---------- */
  const U = {
    uZ: { value: new THREE.Vector2(-2, 2) }, uY: { value: new THREE.Vector2(0, 1.3) }, uXh: { value: 1.1 },
    uCovP: { value: new Array(9).fill(0) }, uFocP: { value: new Array(9).fill(0) }, uFocOn: { value: 0 }, uDbg: { value: -1 },
    uFilm: { value: new THREE.Vector3(0.1, 1, 0.02) }, uBase: { value: new THREE.Vector3(0.15, 1, 0.04) },
    uSweep: { value: -2 }, uSweepCol: { value: new THREE.Color(1, 1, 1) },
    uHi: { value: 0 }, uHiCol: { value: new THREE.Color(1, 0.36, 0.05) }, uTime: { value: 0 },
    uFlake: { value: 0 }, uFlakeScale: { value: 1100 },
    uTexMode: { value: 0 }, uPaintCol: { value: new THREE.Color(1, 1, 1) }, uRefLum: { value: 0.55 }, uCovHead: { value: 0 }, uFocHead: { value: 0 },
  };
  const paint = new THREE.MeshPhysicalMaterial({ color: 0x990000, metalness: 0, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.04, sheen: 1, sheenColor: 0x000000, sheenRoughness: 0.6, iridescence: 0.001, iridescenceIOR: 1.6, iridescenceThicknessRange: [200, 800], envMapIntensity: 1.25 });
  paint.name = 'ag-paint';
  paint.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN;')
      .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\nvWN = normalize(mat3(modelMatrix) * objectNormal);')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vW; varying vec3 vWN;
uniform vec2 uZ, uY; uniform float uXh, uCovP[9], uFocP[9], uFocOn, uDbg;
uniform vec3 uFilm, uBase, uSweepCol, uHiCol; uniform float uSweep, uHi, uTime, uFlake, uFlakeScale;
uniform float uTexMode, uRefLum, uCovHead, uFocHead; uniform vec3 uPaintCol;
float agMask = 1.0; float agGlass = 0.0; float agHead = 0.0; float agXT, agYT, agZT;
vec3 agHash(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float agBand(float v, float a, float b){ return smoothstep(a - 0.012, a + 0.012, v) * (1.0 - smoothstep(b - 0.012, b + 0.012, v)); }
float agT; float agCov; float agFoc;
void agPanels(){
  float zT = (vW.z - uZ.x) / (uZ.y - uZ.x);   // 0 rear .. 1 nose
  float yT = (vW.y - uY.x) / (uY.y - uY.x);   // 0 floor .. 1 top
  float xT = abs(vW.x) / uXh;                 // 0 centre .. 1 flank
  vec3 n = normalize(vWN);
  float up = smoothstep(0.32, 0.55, n.y);
  float side = smoothstep(0.5, 0.75, abs(n.x)) * smoothstep(0.6, 0.72, xT);
  float p[9];
  p[0] = agBand(zT, 0.665, 1.2) * up * (1.0 - smoothstep(0.86, 0.92, xT));                     // bonnet
  p[1] = agBand(zT, 0.85, 1.2) * smoothstep(0.1, 0.35, n.y) * (1.0 - smoothstep(0.88, 0.94, xT)); // bonnet leading edge
  p[2] = agBand(zT, 0.885, 1.2) * (1.0 - smoothstep(0.3, 0.5, n.y)) * agBand(yT, -0.1, 0.62);   // front bumper
  p[3] = agBand(zT, 0.63, 0.93) * smoothstep(0.62, 0.74, xT) * agBand(yT, 0.12, 0.72) * (1.0 - up * 0.0); // front wings
  p[4] = agBand(zT, 0.535, 0.615) * agBand(yT, 0.6, 0.86) * smoothstep(0.78, 0.86, xT);       // mirrors
  p[5] = agBand(zT, 0.43, 0.62) * smoothstep(0.66, 0.74, yT) * (1.0 - p[4]);                  // A-pillars & screen frame
  p[6] = agBand(zT, 0.3, 0.665) * agBand(yT, -0.1, 0.33) * smoothstep(0.7, 0.8, xT);           // sills & lower door edges
  p[7] = agBand(zT, 0.05, 0.34) * agBand(yT, -0.1, 0.62) * smoothstep(0.66, 0.76, xT);         // rear arches
  p[8] = 1.0;
  agT = zT; agCov = 0.0; agFoc = 0.0; agXT = xT; agYT = yT; agZT = zT;
  for (int i = 0; i < 9; i++) { agCov = max(agCov, p[i] * uCovP[i]); agFoc = max(agFoc, p[i] * uFocP[i]); }
  if (uDbg >= 0.0) { for (int i = 0; i < 9; i++) if (float(i) == uDbg) agFoc = p[i]; }
}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
#ifdef USE_MAP
{ agPanels();
  vec3 tc = sampledDiffuseColor.rgb;
  float mx = max(tc.r, max(tc.g, tc.b)), mn = min(tc.r, min(tc.g, tc.b)), dl = max(mx - mn, 1e-5);
  float sat = mx > 0.0 ? (mx - mn) / mx : 0.0;
  float hue = (mx == tc.r) ? mod((tc.g - tc.b) / dl, 6.0) : (mx == tc.g) ? (tc.b - tc.r) / dl + 2.0 : (tc.r - tc.g) / dl + 4.0;
  hue *= 60.0;
  // linear-light orange of the baked paint; shaded orange keeps its hue, so the mask follows it into the shadows
  float isOr = smoothstep(2.0, 5.0, hue) * (1.0 - smoothstep(44.0, 52.0, hue)) * smoothstep(0.35, 0.5, sat) * smoothstep(0.015, 0.045, mx);
  // the only orange that is not paint sits inside the wheels (the calipers): an ellipse around each hub, outer flank only
  float calF = pow((agZT - 0.79) / 0.038, 2.0) + pow((agYT - 0.27) / 0.15, 2.0);
  float calR = pow((agZT - 0.215) / 0.038, 2.0) + pow((agYT - 0.27) / 0.15, 2.0);
  float caliper = smoothstep(0.8, 0.88, agXT) * (1.0 - smoothstep(0.75, 1.0, min(calF, calR)));
  agMask = isOr * (1.0 - caliper) * uTexMode + (1.0 - uTexMode);
  float lum = dot(tc, vec3(0.299, 0.587, 0.114));
  vec3 recol = uPaintCol * clamp(lum / max(uRefLum, 1e-3), 0.0, 1.8);
  diffuseColor.rgb = mix(diffuseColor.rgb, recol, agMask * uTexMode);
  agGlass = (1.0 - isOr) * smoothstep(0.56, 0.64, agYT) * (1.0 - smoothstep(0.12, 0.3, mx)) * uTexMode;
  agHead = (1.0 - isOr) * agBand(agZT, 0.88, 1.3) * agBand(agYT, 0.4, 0.7) * agBand(agXT, 0.45, 1.05) * uTexMode;
}
#endif`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
agPanels();
{ float texR = 0.5;
  #ifdef USE_ROUGHNESSMAP
  texR = texture2D(roughnessMap, vRoughnessMapUv).g;
  #endif
  float filmR = mix(uBase.x, uFilm.x, agCov);
  roughnessFactor = mix(mix(texR, 0.07, agGlass), filmR, agMask); }`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
#ifdef USE_METALNESSMAP
metalnessFactor = mix(texture2D(metalnessMap, vMetalnessMapUv).b, metalness, agMask);
#endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (uFlake > 0.0) { vec3 fl = agHash(floor(vW * uFlakeScale)) * 2.0 - 1.0; normal = normalize(normal + fl * uFlake * agMask); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += uSweepCol * exp(-pow((agT - uSweep) / 0.045, 2.0)) * 0.22;
{
  // no tint when coverage is chosen; a tapped panel only gets a thin outline so the camera move has a reference
  float m = (uFocOn > 0.5 || uDbg >= 0.0) ? agFoc : 0.0;
  m = max(m, agHead * ((uFocOn > 0.5) ? uFocHead : 0.0));
  float edge = clamp(fwidth(m) * 2.2, 0.0, 1.0);
  float k = (uDbg >= 0.0) ? 1.0 : uFocOn;
  if (uDbg >= 0.0) { diffuseColor.rgb = mix(diffuseColor.rgb, uHiCol, m * 0.94); roughnessFactor = mix(roughnessFactor, 0.3, m); }
  totalEmissiveRadiance += uHiCol * (edge * 1.6 + m * 0.08) * k;
}`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
#ifdef USE_CLEARCOAT
material.clearcoat = mix(agGlass, mix(uBase.y, uFilm.y, agCov), agMask);
material.clearcoatRoughness = clamp(mix(0.06, mix(uBase.z, uFilm.z, agCov), agMask), 0.0525, 1.0);
#endif`);
  };

  const rimMat = new THREE.MeshPhysicalMaterial({ color: 0xc9ccd1, metalness: 1, roughness: 0.25, clearcoat: 0.4, clearcoatRoughness: 0.1, envMapIntensity: 1.3 }); // bright silver alloy
  const GU = { uGMin: { value: new THREE.Vector3() }, uGMax: { value: new THREE.Vector3() } };
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xc4cfc8, metalness: 0, roughness: 0.02, ior: 1.5, specularIntensity: 1, envMapIntensity: 2.2, side: THREE.DoubleSide,
    ...(MOBILE ? { transparent: true, opacity: 0.4, depthWrite: false } : { transmission: 1, thickness: 0.006, transparent: false }),
  });
  glassMat.onBeforeCompile = (sh) => { // thin black ceramic frit band around the windscreen edge
    Object.assign(sh.uniforms, GU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGw;').replace('#include <project_vertex>', '#include <project_vertex>\nvGw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vGw; uniform vec3 uGMin, uGMax; float agFrit;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 q = (vGw - uGMin) / max(uGMax - uGMin, vec3(1e-3));
  float screen = smoothstep(0.55, 0.62, q.z);                         // forward part of the glass = windscreen
  float sideE = smoothstep(0.86, 0.95, abs(q.x * 2.0 - 1.0));
  float lowE = 1.0 - smoothstep(0.03, 0.09, q.y);
  float topE = smoothstep(0.93, 0.98, q.y);
  agFrit = screen * clamp(max(max(sideE, lowE), topE), 0.0, 1.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012), agFrit);
  diffuseColor.a = mix(diffuseColor.a, 1.0, agFrit); }`)
      .replace('material.transmission = transmission;', 'material.transmission = transmission * (1.0 - agFrit);');
  };
  let headMat = null, ledMat = null, tailMat = null;
  const headU = { uLamp: { value: 0 }, uHX: { value: new THREE.Vector2(0.1, 0.7) }, uHY: { value: new THREE.Vector2(0.57, 0.65) } };
  const headHi = { v: 0, to: 0 };
  const lightsOn = { v: 0, to: 0 };
  const glows = { head: [], tail: [], pool: null };
  const lampMats = { head: [], tail: [] };
  function setLightsLevel(v) {
    glows.head.forEach((s) => { s.userData.base = (s.userData.core ? 1 : 0.9) * v; s.visible = v > 0.01; });
    glows.tail.forEach((s) => { s.userData.base = 0.85 * v; s.visible = v > 0.01; });
    if (glows.pool) { glows.pool.material.opacity = 0.5 * v; glows.pool.visible = v > 0.01; }
    if (ledMat) ledMat.emissive.setRGB(1, 0.98, 0.95).multiplyScalar(2.6 * v);
    if (tailMat) tailMat.emissive.setRGB(1, 0.04, 0.02).multiplyScalar(2.4 * v);
    ['head', 'tail'].forEach((k) => lampMats[k].forEach((m) => m.emissive.copy(m.userData.col).multiplyScalar((k === 'head' ? 2.4 : 2.0) * v)));
  }

  /* animated values */
  const cur = { col: new THREE.Color(), metal: 0, flake: 0, irid: 0.001, sheen: new THREE.Color(0, 0, 0), sheenR: 0.6, base: new THREE.Vector3(), film: new THREE.Vector3(), cov: new Array(9).fill(0), glass: new THREE.Color(), glassOp: 0.3 };
  const covVec = (id) => { const a = new Array(9).fill(0); find('coverage', id).panels.forEach((p) => { const i = panel(p).idx; if (i >= 0) a[i] = 1; }); return a; };
  function targetOf(s) {
    const f = find('finish', s.finish), c = find('colour', s.colour), t = find('tint', s.tint);
    const col = new THREE.Color(c.hex);
    const matte = f.id === 'matte' ? 1 : f.id === 'satin' || f.id === 'ppf-stealth' ? 0.5 : 0;
    const fp = new THREE.Vector3(f.r, f.cc, f.ccr);
    const base = f.group === 'wrap' ? fp.clone() : new THREE.Vector3(PAINT.r, PAINT.cc, PAINT.ccr), film = fp.clone();
    if (c.chrome) { base.x = Math.max(0.03, base.x * 0.4); film.x = Math.max(0.03, film.x * 0.4); }
    const metal = c.metal || 0;
    return {
      col, metal: f.id === 'matte' ? metal * 0.75 : metal, flake: (c.flake || 0) * 0.03 * (1 - matte * 0.5), irid: c.irid || 0.001,
      sheen: col.clone().lerp(new THREE.Color(1, 1, 1), 0.2).multiplyScalar(f.sh * 0.55), sheenR: 0.5 + matte * 0.3,
      base, film, cov: covVec(s.coverage), glass: new THREE.Color(t.col), glassOp: t.op,
    };
  }
  const cloneT = (o) => ({ col: o.col.clone(), metal: o.metal, flake: o.flake, irid: o.irid, sheen: o.sheen.clone(), sheenR: o.sheenR, base: o.base.clone(), film: o.film.clone(), cov: [...o.cov], glass: o.glass.clone(), glassOp: o.glassOp });
  function lerpT(a, b, e) {
    cur.col.copy(a.col).lerp(b.col, e); cur.metal = a.metal + (b.metal - a.metal) * e; cur.flake = a.flake + (b.flake - a.flake) * e; cur.irid = a.irid + (b.irid - a.irid) * e;
    cur.sheen.copy(a.sheen).lerp(b.sheen, e); cur.sheenR = a.sheenR + (b.sheenR - a.sheenR) * e;
    cur.base.copy(a.base).lerp(b.base, e); cur.film.copy(a.film).lerp(b.film, e);
    for (let i = 0; i < 9; i++) cur.cov[i] = a.cov[i] + (b.cov[i] - a.cov[i]) * e;
    cur.glass.copy(a.glass).lerp(b.glass, e); cur.glassOp = a.glassOp + (b.glassOp - a.glassOp) * e;
  }
  function push() {
    if (U.uTexMode.value > 0.5) { U.uPaintCol.value.copy(cur.col); paint.color.setRGB(1, 1, 1); } else paint.color.copy(cur.col);
    paint.metalness = cur.metal; paint.iridescence = Math.max(0.001, cur.irid);
    paint.sheenColor.copy(cur.sheen); paint.sheenRoughness = cur.sheenR;
    U.uFlake.value = cur.flake; U.uBase.value.copy(cur.base); U.uFilm.value.copy(cur.film);
    for (let i = 0; i < 9; i++) U.uCovP.value[i] = cur.cov[i];
    glassMat.color.copy(cur.glass); if (!glassMat.transmission) glassMat.opacity = Math.max(0.35, cur.glassOp);
  }
  Object.assign(cur, cloneT(targetOf(state))); push();
  let tween = null, sweep = null, pulse = null, hiBase = 0, focusFade = null;
  const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  function applyState(prev) {
    const to = targetOf(state);
    const bodyChanged = !prev || prev.colour !== state.colour || prev.finish !== state.finish || prev.coverage !== state.coverage;
    if (RM || !prev) { Object.assign(cur, cloneT(to)); push(); tween = null; }
    else tween = { from: cloneT(cur), to, t0: performance.now(), dur: 700 };
    if (prev && bodyChanged && !RM) {
      const hsl = {}; to.col.getHSL(hsl); U.uSweepCol.value.setHSL(hsl.h, Math.min(1, hsl.s * 0.5), 0.8);
      sweep = { t0: performance.now() + 120, dur: 1300 };
    }
    updateHeadlight();
    wake();
  }
  function updateHeadlight() {
    const covers = find('coverage', state.coverage).panels.includes('headlights');
    U.uCovHead.value = covers ? 1 : 0; U.uFocHead.value = ui.focus === 'headlights' ? 1 : 0;
    headHi.to = hiBase > 0 ? (ui.focus ? (ui.focus === 'headlights' ? 1 : 0.15) : covers ? 0.85 : 0) : 0;
  }
  function stepTweens(now) {
    let busy = false;
    if (tween) { const k = Math.min(1, (now - tween.t0) / tween.dur); lerpT(tween.from, tween.to, easeIO(k)); push(); if (k >= 1) tween = null; else busy = true; }
    if (sweep) { const k = (now - sweep.t0) / sweep.dur; U.uSweep.value = k < 0 ? -2 : 1.12 - easeOut(Math.min(1, k)) * 1.3; if (k >= 1) { sweep = null; U.uSweep.value = -2; } else busy = true; }
    let hi = hiBase;
    if (pulse) { const k = (now - pulse.t0) / pulse.dur; if (k >= 1) pulse = null; else { busy = true; if (k > 0) hi += Math.sin(k * Math.PI) * 0.35; } }
    U.uHi.value = hi;
    if (focusFade) { const k = Math.min(1, (now - focusFade.t0) / 350); U.uFocOn.value = focusFade.a + (focusFade.b - focusFade.a) * k; if (k >= 1) focusFade = null; else busy = true; }
    if (Math.abs(headHi.v - headHi.to) > 0.005) { headHi.v += (headHi.to - headHi.v) * 0.15; busy = true; } else headHi.v = headHi.to;
    if (headMat) { headU.uLamp.value = lightsOn.v; headMat.emissive.setRGB(1, 0.36, 0.05).multiplyScalar(headHi.v * 0.5); }
    if (Math.abs(lightsOn.v - lightsOn.to) > 0.004) { lightsOn.v += (lightsOn.to - lightsOn.v) * 0.12; busy = true; setLightsLevel(lightsOn.v); } else if (lightsOn.v !== lightsOn.to) { lightsOn.v = lightsOn.to; setLightsLevel(lightsOn.v); }
    if (hiBase > 0) { U.uTime.value = now / 1000; busy = busy || !RM; }
    return busy;
  }


  /* ---------- contact shadow (baked once; the car never moves) ---------- */
  const SH_RES = 512;
  const shRT = new THREE.WebGLRenderTarget(SH_RES, SH_RES), shBlur = new THREE.WebGLRenderTarget(SH_RES, SH_RES);
  shRT.texture.generateMipmaps = shBlur.texture.generateMipmaps = false;
  const depthMat = new THREE.MeshDepthMaterial();
  depthMat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('vec4( vec3( 1.0 - fragCoordZ ), opacity );', 'vec4( vec3( 0.0 ), min( 1.0, pow( 1.0 - fragCoordZ, 2.0 ) * 1.6 ) );'); };
  depthMat.depthTest = false; depthMat.depthWrite = false; depthMat.side = THREE.DoubleSide;
  const hBlur = new THREE.ShaderMaterial(HorizontalBlurShader), vBlur = new THREE.ShaderMaterial(VerticalBlurShader);
  hBlur.depthTest = vBlur.depthTest = false;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); const quadScene = new THREE.Scene(); quadScene.add(quad);
  const contactMat = new THREE.ShaderMaterial({
    uniforms: { uTex: { value: shRT.texture }, uK: { value: 0.95 } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform sampler2D uTex; uniform float uK; varying vec2 vUv; void main(){ gl_FragColor = vec4(0.0, 0.0, 0.0, texture2D(uTex, vec2(vUv.x, 1.0 - vUv.y)).a * uK); }',
  });
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), contactMat);
  contact.rotation.x = -Math.PI / 2; contact.position.y = 0.006; contact.renderOrder = 3; scene.add(contact);

  function blurPass(amount) {
    quad.material = hBlur; hBlur.uniforms.tDiffuse.value = shRT.texture; hBlur.uniforms.h.value = amount / 256;
    renderer.setRenderTarget(shBlur); renderer.render(quadScene, quadCam);
    quad.material = vBlur; vBlur.uniforms.tDiffuse.value = shBlur.texture; vBlur.uniforms.v.value = amount / 256;
    renderer.setRenderTarget(shRT); renderer.render(quadScene, quadCam);
  }
  function bakeShadow(obj, size) {
    const W = size.x * 2.3, D = size.z * 1.55, H = 0.8;
    const cam = new THREE.OrthographicCamera(-W / 2, W / 2, D / 2, -D / 2, 0, H);
    cam.rotation.x = Math.PI / 2; cam.position.y = -0.005;
    const tmp = new THREE.Scene(); const parent = obj.parent; tmp.add(obj);
    tmp.overrideMaterial = depthMat;
    const prevCol = renderer.getClearColor(new THREE.Color()), prevA = renderer.getClearAlpha();
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(shRT); renderer.clear(); renderer.render(tmp, cam);
    blurPass(3); blurPass(2.2); blurPass(1.4); blurPass(0.8);
    renderer.setRenderTarget(null); renderer.setClearColor(prevCol, prevA);
    tmp.overrideMaterial = null; if (parent) parent.add(obj); else tmp.remove(obj);
    contact.scale.set(W, D, 1); // plane v runs towards -z after the rotation, the shader flips it to match the bake
    contactMat.uniforms.uTex.value = shRT.texture;
  }


  /* ---------- the car ---------- */
  function refLum(tex) {
    try {
      const img = tex.image, c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(img, 0, 0, 256, 256); const d = x.getImageData(0, 0, 256, 256).data, L = [];
      const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
      for (let i = 0; i < d.length; i += 4) {
        const r = lin(d[i]), g = lin(d[i + 1]), b = lin(d[i + 2]), mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        if (mx < 0.045 || (mx - mn) / mx < 0.5) continue;
        const dl = mx - mn; let h = mx === r ? ((g - b) / dl) % 6 : mx === g ? (b - r) / dl + 2 : (r - g) / dl + 4; h *= 60; if (h < 0) h += 360;
        if (h > 5 && h < 44) L.push(0.299 * r + 0.587 * g + 0.114 * b);
      }
      L.sort((a, b) => a - b); return L.length > 50 ? L[L.length >> 1] : 0.55;
    } catch (e) { return 0.55; }
  }
  const draco = new DRACOLoader();
  draco.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/');
  const loader = new GLTFLoader(); loader.setDRACOLoader(draco);
  const roles = { paint: [], rim: [], glass: [], headlight: [] };
  const box = new THREE.Box3(), size = new THREE.Vector3(), tgtMain = new THREE.Vector3();
  setProgress(0.15, `Rolling in the ${CAR.name}`);
  const gltf = await new Promise((res, rej) => loader.load(CAR.file, res, (x) => { if (x.total) setProgress(0.15 + 0.8 * (x.loaded / x.total), `Rolling in the ${CAR.name}`); }, rej));
  const car = new THREE.Group(); const inner = gltf.scene; car.add(inner);
  inner.rotation.y = CAR.rotY; inner.updateMatrixWorld(true);
  let b0 = new THREE.Box3().setFromObject(inner, true), s0 = b0.getSize(new THREE.Vector3());
  inner.scale.setScalar(CAR.length / Math.max(s0.x, s0.z)); inner.updateMatrixWorld(true);
  b0 = new THREE.Box3().setFromObject(inner, true); const c0 = b0.getCenter(new THREE.Vector3());
  inner.position.set(-c0.x, -b0.min.y, -c0.z); inner.updateMatrixWorld(true);

  // --- detail pass: interior, carbon, chrome, lights, tyres, brake discs ---
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.78, metalness: 0, envMapIntensity: 0.6 });
  const interiorTrim = new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.35, metalness: 0.85 });
  const weave = canvasTex(256, 256, (x, w) => {
    x.fillStyle = '#0c0c0e'; x.fillRect(0, 0, w, w); const n = 16, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const horiz = (i + j) % 2 === 0, g = horiz ? x.createLinearGradient(i * s, 0, i * s + s, 0) : x.createLinearGradient(0, j * s, 0, j * s + s);
      g.addColorStop(0, '#141417'); g.addColorStop(0.5, horiz ? '#34353a' : '#25262a'); g.addColorStop(1, '#141417'); x.fillStyle = g; x.fillRect(i * s + 0.5, j * s + 0.5, s - 1, s - 1);
    }
  });
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping; weave.repeat.set(10, 10);
  const carbonMat = new THREE.MeshPhysicalMaterial({ map: weave, color: 0xffffff, roughness: 0.45, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.1 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe6e8ea, metalness: 1, roughness: 0.07, envMapIntensity: 1.4 });
  const INTERIOR = /^(Leather_red|Leather|Interior_dark|Interior_light|Carpet)$/;
  const tyres = [], wheelGroups = [];
  inner.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material, mn = (m && m.name) || '';
    if (/^nuts/.test(o.name)) o.material = interiorTrim;
    else if (/^(leather|steering_leather|interior_light|interior_dark|carpet)/.test(o.name) || INTERIOR.test(mn)) o.material = interiorMat;
    else if (/^steering_(metal|trim|red_lights|centre|column)/.test(o.name)) o.material = interiorTrim;
    else if (/carbon/i.test(o.name) || mn === 'Carbon_Fiber') o.material = carbonMat;
    else if (o.name === 'chrome' || mn === 'metal_chrome') o.material = chromeMat;
    else if (/^tire/.test(o.name)) tyres.push(o);
    else if (o.name === 'leds') { ledMat = m.clone(); ledMat.color.set(0xd8d8d8); ledMat.emissive = new THREE.Color(0, 0, 0); o.material = ledMat; }
    else if (o.name === 'lights_red') { tailMat = m.clone(); tailMat.emissive = new THREE.Color(0, 0, 0); tailMat.transparent = true; tailMat.opacity = 0.92; o.material = tailMat; }
    if (/^wheel_(fl|fr|rl|rr)/.test(o.parent && o.parent.name) && /^brake(_\d+)?$/.test(o.name)) o.visible = false; // replaced by the drilled discs below
  });
  inner.traverse((o) => { if (/^wheel_(fl|fr|rl|rr)$/.test(o.name)) wheelGroups.push(o); });

  // tyres: cylindrical tread + sidewall relief in object space (the model's tyre UVs are unusable)
  tyres.forEach((t) => {
    const g = t.geometry; g.computeBoundingBox(); const bb = g.boundingBox, sz = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
    const ai = sz.x <= sz.y && sz.x <= sz.z ? 0 : sz.y <= sz.z ? 1 : 2;
    const axis = new THREE.Vector3().setComponent(ai, 1), u = new THREE.Vector3().setComponent((ai + 1) % 3, 1), v = new THREE.Vector3().setComponent((ai + 2) % 3, 1);
    const R = Math.max(sz.getComponent((ai + 1) % 3), sz.getComponent((ai + 2) % 3)) / 2, HW = sz.getComponent(ai) / 2;
    const mat = new THREE.MeshStandardMaterial({ color: 0x0e0e0f, roughness: 0.86, metalness: 0, envMapIntensity: 0.5 });
    const TU = { uC: { value: c }, uA: { value: axis }, uU: { value: u }, uV: { value: v }, uR: { value: R }, uHW: { value: HW } };
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, TU);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOp = position;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
varying vec3 vOp; uniform vec3 uC, uA, uU, uV; uniform float uR, uHW;
float tyreH(vec3 p){
  vec3 q = p - uC; float ax = dot(q, uA) / uHW; vec3 rd = q - uA * dot(q, uA);
  float rad = length(rd); float ang = atan(dot(rd, uV), dot(rd, uU)); float arc = ang * uR;
  float tread = smoothstep(uR * 0.9, uR * 0.96, rad);
  float h = 0.0;
  // circumferential grooves
  h -= tread * (1.0 - smoothstep(0.03, 0.07, abs(ax))) ;
  h -= tread * (1.0 - smoothstep(0.03, 0.07, abs(abs(ax) - 0.42)));
  // shoulder blocks and angled sipes
  float bl = fract(arc / 0.034 + ax * 0.45);
  h -= tread * (1.0 - smoothstep(0.06, 0.14, bl)) * smoothstep(0.45, 0.55, abs(ax)) * 0.9;
  float sp = fract(arc / 0.017 - ax * 0.9);
  h -= tread * (1.0 - smoothstep(0.0, 0.05, sp)) * (1.0 - smoothstep(0.36, 0.4, abs(ax))) * smoothstep(0.1, 0.12, abs(ax)) * 0.35;
  // sidewall: rim protector ribs and a band of raised 'lettering' dashes
  float side = 1.0 - tread;
  h += side * (1.0 - smoothstep(0.0, 0.004, abs(rad - uR * 0.74))) * 0.6;
  float band = smoothstep(uR * 0.80, uR * 0.81, rad) * (1.0 - smoothstep(uR * 0.86, uR * 0.87, rad));
  float letters = step(0.45, fract(arc / 0.012)) * step(0.15, fract(arc / 0.21)) * step(fract(arc / 0.21), 0.55);
  h += side * band * letters * 0.35;
  return h;
}
float agTyre;`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ agTyre = tyreH(vOp);
  vec3 sp = -vViewPosition; vec3 sx = dFdx(sp), sy = dFdy(sp);
  float hx = dFdx(agTyre) * 0.004, hy = dFdy(agTyre) * 0.004;
  vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
  vec3 grad = sign(det) * (hx * r1 + hy * r2);
  normal = normalize(abs(det) * normal - grad);
  diffuseColor.rgb *= mix(1.0, 0.45, clamp(-agTyre, 0.0, 1.0));
  diffuseColor.rgb += vec3(0.05) * clamp(agTyre, 0.0, 1.0); }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = 0.86;');
    };
    t.material = mat;
  });

  // drilled, ventilated brake discs sized to each hub
  const discTex = canvasTex(512, 512, (x, w) => {
    const c = w / 2; x.fillStyle = '#000'; x.fillRect(0, 0, w, w);
    const g = x.createRadialGradient(c, c, c * 0.5, c, c, c); g.addColorStop(0, '#5a5d61'); g.addColorStop(1, '#7a7d81');
    x.fillStyle = g; x.beginPath(); x.arc(c, c, c * 0.995, 0, Math.PI * 2); x.fill();
    for (let r = c * 0.56; r < c; r += 2.2) { x.strokeStyle = `rgba(255,255,255,${0.02 + Math.random() * 0.03})`; x.lineWidth = 1; x.beginPath(); x.arc(c, c, r, 0, Math.PI * 2); x.stroke(); }
    x.fillStyle = '#26282b'; x.beginPath(); x.arc(c, c, c * 0.54, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#0a0a0a';
    [[0.66, 0], [0.76, 0.5], [0.86, 0.25]].forEach(([rr, off]) => { for (let i = 0; i < 30; i++) { const a = ((i + off) / 30) * Math.PI * 2 + rr; x.beginPath(); x.arc(c + Math.cos(a) * c * rr, c + Math.sin(a) * c * rr, c * 0.022, 0, Math.PI * 2); x.fill(); } });
    x.fillStyle = '#3a3d41'; for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; x.beginPath(); x.arc(c + Math.cos(a) * c * 0.3, c + Math.sin(a) * c * 0.3, c * 0.05, 0, Math.PI * 2); x.fill(); }
  });
  const discFace = new THREE.MeshStandardMaterial({ map: discTex, metalness: 0.85, roughness: 0.42, envMapIntensity: 0.9 });
  const discEdge = new THREE.MeshStandardMaterial({ color: 0x3b3e42, metalness: 0.8, roughness: 0.5 });
  const discs = new THREE.Group(); car.add(discs);
  car.updateMatrixWorld(true);
  wheelGroups.forEach((wg) => {
    const tyre = wg.children.find((o) => o.isMesh && /^tire/.test(o.name)); if (!tyre) return;
    const wb = new THREE.Box3().setFromObject(tyre, true), wc = wb.getCenter(new THREE.Vector3()), ws = wb.getSize(new THREE.Vector3());
    const sign = Math.sign(wc.x) || 1, R = (ws.y / 2) * 0.57, T = Math.min(0.032, ws.x * 0.13);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(R, R, T, 72, 1, false), [discEdge, discFace, discFace]);
    disc.rotation.z = Math.PI / 2; disc.position.set(wc.x - sign * ws.x * 0.06, wc.y, wc.z); disc.castShadow = false;
    discs.add(disc);
  });

  const mirror = MOBILE ? car.clone(true) : null; if (mirror) mirror.scale.y = -1;
  const A = [], B = []; car.traverse((o) => { if (o.isMesh) A.push(o); }); if (mirror) mirror.traverse((o) => { if (o.isMesh) B.push(o); });
  A.forEach((o, i) => {
    const role = CAR.role(o), twin = B[i];
    if (role === 'headlight' && !headMat) {
      // the model's lamp is one slim strip per side: draw a real unit onto it (housing, LED bar, projector + chrome bezel)
      const hb = new THREE.Box3().setFromObject(o, true);
      headU.uHX.value.set(Math.max(0.05, hb.max.x * 0.16), hb.max.x * 0.985); headU.uHY.value.set(hb.min.y, hb.max.y);
      headMat = new THREE.MeshPhysicalMaterial({ color: 0x111316, metalness: 0.15, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6 });
      headMat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, headU);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHw;').replace('#include <project_vertex>', '#include <project_vertex>\nvHw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vHw; uniform float uLamp; uniform vec2 uHX, uHY; float agLed = 0.0; float agLens = 0.0; float agRing = 0.0;')
          .replace('#include <color_fragment>', `#include <color_fragment>
{ float t = clamp((abs(vHw.x) - uHX.x) / max(uHX.y - uHX.x, 1e-3), 0.0, 1.0);
  float v = clamp((vHw.y - uHY.x) / max(uHY.y - uHY.x, 1e-3), 0.0, 1.0);
  float seg = fract(t * 10.0); float bar = smoothstep(0.1, 0.22, seg) * (1.0 - smoothstep(0.78, 0.9, seg));
  float band = smoothstep(0.3, 0.42, v) * (1.0 - smoothstep(0.58, 0.7, v));
  agLed = bar * band * (1.0 - smoothstep(0.6, 0.64, t));
  vec2 q = vec2((t - 0.8) * 3.4, (v - 0.5) * 1.1); float r = length(q);
  agLens = 1.0 - smoothstep(0.4, 0.46, r);
  agRing = smoothstep(0.4, 0.46, r) * (1.0 - smoothstep(0.58, 0.66, r));
  vec3 col = vec3(0.03, 0.033, 0.038);
  col = mix(col, vec3(0.8, 0.82, 0.85), agRing);
  col = mix(col, mix(vec3(0.07, 0.08, 0.1), vec3(0.5, 0.56, 0.62), smoothstep(0.0, 0.4, r) * 0.7), agLens);
  col = mix(col, vec3(0.88, 0.91, 0.96), agLed * 0.8);
  diffuseColor.rgb = col; }`)
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.3, 0.06, max(agLens, agRing));')
          .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(0.15, 1.0, agRing);')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(0.85, 0.9, 1.0) * (agLed * 3.2 + agLens * 1.5) * uLamp + vec3(0.95, 0.97, 1.0) * agLed * 0.1;');
      };
    }
    o.userData.orig = o.material; if (twin) twin.userData.orig = o.material;
    if (role) { roles[role].push(o); if (twin) roles[role].push(twin); }
  });
  if (CAR.textured) {
    const src = roles.paint.map((o) => o.userData.orig).find((m) => m && m.map);
    if (src) {
      paint.map = src.map; paint.normalMap = src.normalMap || null; if (src.normalMap) paint.normalScale.set(0.6, 0.6);
      paint.roughnessMap = src.roughnessMap || null; paint.metalnessMap = src.metalnessMap || null;
      paint.needsUpdate = true; U.uTexMode.value = 1; U.uRefLum.value = refLum(src.map);
    }
  }
  box.setFromObject(car, true); box.getSize(size);
  U.uZ.value.set(box.min.z, box.max.z); U.uY.value.set(box.min.y, box.max.y); U.uXh.value = Math.max(Math.abs(box.min.x), box.max.x);
  if (roles.glass[0]) { const gb = new THREE.Box3().setFromObject(roles.glass[0], true); GU.uGMin.value.copy(gb.min); GU.uGMax.value.copy(gb.max); }
  scene.add(car); if (mirror) scene.add(mirror);

  // badges: the model's shields and wheel caps are plain yellow. Map the Ferrari shield onto them
  // with planar UVs per badge.
  {
    const texLoader = new THREE.TextureLoader();
    const badgeTex = (file) => { const t = texLoader.load(file); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false; return t; };
    const shieldTex = badgeTex('https://onlinepixelcode-collab.github.io/argentum-premium/assets/models/badge-atlas.png'), capTex = badgeTex('https://onlinepixelcode-collab.github.io/argentum-premium/assets/models/badge-cap.png');
    const mkMat = (map) => new THREE.MeshPhysicalMaterial({ map, roughness: 0.4, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.15, envMapIntensity: 0.45 });
    const v = new THREE.Vector3(), ATL = 338 / 624;
    const planarUV = (m, pick) => {
      m.updateWorldMatrix(true, false);
      const p = m.geometry.attributes.position, n = p.count, pts = [];
      for (let i = 0; i < n; i++) pts.push(v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).clone());
      // group vertices into badges by proximity (12 cm), then project each group on its flattest plane
      const grp = new Int32Array(n).fill(-1), groups = [];
      for (let i = 0; i < n; i++) {
        if (grp[i] >= 0) continue;
        const id = groups.length, list = [i]; grp[i] = id;
        for (let q = 0; q < list.length; q++) for (let j = 0; j < n; j++) if (grp[j] < 0 && pts[j].distanceTo(pts[list[q]]) < 0.12) { grp[j] = id; list.push(j); }
        groups.push(list);
      }
      const uv = new Float32Array(n * 2);
      groups.forEach(list => {
        const bb = new THREE.Box3(); list.forEach(i => bb.expandByPoint(pts[i]));
        const sz = bb.getSize(new THREE.Vector3());
        const cx = (bb.min.x + bb.max.x) / 2;
        const nose = pick === 'shield' && Math.abs(cx) < 0.2 && bb.min.z > 1.8;   // bonnet badge on the nose
        const side = !nose && sz.x <= sz.z;              // thin in x: badge faces sideways
        // shields use the left part of the atlas, the nose uses the rectangular bonnet badge on the right
        const u0 = pick === 'cap' ? 0 : (nose ? ATL : 0), u1 = pick === 'cap' ? 1 : (nose ? 1 : ATL);
        list.forEach(i => {
          const a = pts[i];
          let u = side ? (a.z - bb.min.z) / (sz.z || 1) : (a.x - bb.min.x) / (sz.x || 1);
          if (side && a.x > 0) u = 1 - u;                // read the artwork unmirrored from outside the car
          let t = (a.y - bb.min.y) / (sz.y || 1);
          if (nose) t = ((a.y - bb.min.y) / (sz.y || 1) + (bb.max.z - a.z) / (sz.z || 1)) / 2;  // follow the sloped nose
          uv[i * 2] = u0 + u * (u1 - u0); uv[i * 2 + 1] = 1 - t;
        });
      });
      m.geometry = m.geometry.clone();
      m.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    };
    car.traverse(o => {
      if (!o.isMesh || !o.material || o.material.name !== 'Ferrari_Yellow') return;
      const cap = /^centre/.test(o.name);
      try { planarUV(o, cap ? 'cap' : 'shield'); o.material = mkMat(cap ? capTex : shieldTex); } catch (e) { /* keep plain yellow */ }
    });
  }

  // light glows (dark site theme): find the visible lamp covers by casting rays at the lamp positions,
  // make those covers emissive and put a soft glow card in front of each
  {
    const ray = new THREE.Raycaster(), meshes = A.filter((o) => o.visible && (CAR.textured || !roles.paint.includes(o)));
    const hw = Math.max(Math.abs(box.min.x), box.max.x), H = box.max.y;
    const probe = (xs, ys, front) => {
      for (const y of ys) for (const xf of xs) {
        const x = xf * hw; ray.set(new THREE.Vector3(x, y * H, front ? box.max.z + 1 : box.min.z - 1), new THREE.Vector3(0, 0, front ? -1 : 1));
        const hits = ray.intersectObjects(A.filter((o) => o.visible), false); const h = hits[0];
        if (h && meshes.includes(h.object)) return h;
      }
      return null;
    };
    // camera-facing glow sprites, so the lamps read as lit from every angle (flat cards vanished edge-on)
    const card = (col, w, hgt, pos, front) => {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTex, color: col, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.scale.set(w, hgt, 1); m.position.copy(pos); m.position.z += front ? 0.14 : -0.14; m.visible = false; m.renderOrder = 6;
      // only glow when the lamp faces the camera: headlights vanish from behind, tail lights from the front
      const facing = new THREE.Vector3(0, 0, front ? 1 : -1), toCam = new THREE.Vector3();
      m.userData.base = 0;
      m.onBeforeRender = (r, s, cam) => { toCam.copy(cam.position).sub(m.position).normalize(); const f = THREE.MathUtils.clamp((toCam.dot(facing) - 0.05) * 2.2, 0, 1); m.material.opacity = m.userData.base * f; };
      scene.add(m); return m;
    };
    const lampify = (obj, list, col) => {
      if (!obj || obj.userData.lamp) return; obj.userData.lamp = true;
      const mm = obj.material.clone(); mm.emissive = new THREE.Color(0, 0, 0); mm.userData.col = new THREE.Color(col); obj.material = mm; list.push(mm);
    };
    // probe the left lamps, then mirror the glow cards to the right (the car is symmetric)
    const h = probe([-0.72, -0.66, -0.6, -0.78], [0.58, 0.55, 0.62, 0.5], true);
    if (h) { if (!CAR.textured && !roles.glass.includes(h.object)) lampify(h.object, lampMats.head, 0xe8eeff); [-1, 1].forEach((sx) => { const p = new THREE.Vector3(sx * Math.abs(h.point.x), h.point.y, h.point.z); glows.head.push(card(0xf2f6ff, 1.25, 0.7, p, true)); const core = card(0xffffff, 0.34, 0.2, p, true); core.userData.core = true; glows.head.push(core); }); }
    const t = probe([-0.72, -0.66, -0.6, -0.78], [0.62, 0.58, 0.66, 0.55], false);
    if (t) { if (!CAR.textured && !roles.glass.includes(t.object)) lampify(t.object, lampMats.tail, 0xff1a0a); [-1, 1].forEach((sx) => glows.tail.push(card(0xff2a14, 0.85, 0.5, new THREE.Vector3(sx * Math.abs(t.point.x), t.point.y, t.point.z), false))); }
    if (roles.headlight[0]) { /* projector lamps behind the covers glow through via headMat */ }
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 4.2), new THREE.MeshBasicMaterial({ map: radialTex, color: 0xeef2ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.006, box.max.z + 1.7); pool.renderOrder = 2; pool.visible = false; scene.add(pool); glows.pool = pool;
  }
  // follow the site theme (header toggle sets data-theme; compat.applyTheme also fires 'ag:theme')
  const syncTheme = () => {
    setStudio(themeLight());
    lightsOn.to = 0; /* the workshop car stays switched off in both themes */
    lightsOn.v = 0; setLightsLevel(0);
    wake();
  };
  document.addEventListener('ag:theme', () => setTimeout(syncTheme, 0));
  new MutationObserver(syncTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  function applyMaterials(factory) {
    const set = (list, mat) => list.forEach((o) => { o.material = factory || !mat ? o.userData.orig : mat; });
    set(roles.paint, paint); set(roles.rim, rimMat); set(roles.glass, glassMat); set(roles.headlight, headMat);
  }
  applyMaterials(false);
  applyState(null);
  bakeShadow(car, size);

  /* ---------- camera ---------- */
  const VIEWS = {
    front34: { az: FRONT_AZ, pol: 1.36, f: 1 },
    side: { az: Math.PI / 2, pol: 1.44, f: 0.95 },
    rear34: { az: Math.PI - 0.7, pol: 1.3, f: 1 },
    top: { az: FRONT_AZ, pol: 0.05, f: 0.92 },
  };
  let viewName = 'front34', camTween = null, fitR = 8;
  const MAXR = Math.min(ROOM.w, ROOM.d) / 2 - 1.2;
  const sph = new THREE.Spherical();
  function fitDistance() {
    const vfov = THREE.MathUtils.degToRad(camera.fov), hT = Math.tan(vfov / 2) * camera.aspect, vT = Math.tan(vfov / 2);
    return Math.min(MAXR, Math.max((size.z * 1.5) / 2 / hT, (size.y * 3.1) / 2 / vT) + size.x * 0.5);
  }
  function viewOf(v) {
    const t = tgtMain.clone();
    if (v.tz) t.z += size.z * v.tz * 0.5;
    if (v.ty) t.y += size.y * v.ty;
    return { t, az: v.az, pol: v.pol, r: Math.min(MAXR, fitR * v.f) };
  }
  function flyTo(to, instant) {
    controls.minDistance = Math.min(fitR * 0.5, to.r * 0.8); controls.maxDistance = MAXR;
    if (instant || RM) { controls.target.copy(to.t); sph.set(to.r, to.pol, to.az); camera.position.setFromSpherical(sph).add(to.t); controls.update(); wake(); return; }
    const off = camera.position.clone().sub(controls.target); sph.setFromVector3(off);
    let dAz = to.az - sph.theta; dAz = Math.atan2(Math.sin(dAz), Math.cos(dAz));
    camTween = { t0: performance.now(), dur: 1150, a0: sph.theta, a1: sph.theta + dAz, p0: sph.phi, p1: to.pol, r0: sph.radius, r1: to.r, c0: controls.target.clone(), c1: to.t };
    lastInput = performance.now(); controls.autoRotate = false; wake();
  }
  function goView(name, instant) {
    if (!VIEWS[name]) return;
    viewName = name;
    $$('#cfgViews button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === name));
    flyTo(viewOf(VIEWS[name]), instant);
  }
  controls.addEventListener('start', () => { camTween = null; lastInput = performance.now(); controls.autoRotate = false; $$('#cfgViews button').forEach((b) => b.setAttribute('aria-pressed', 'false')); viewName = ''; });
  controls.addEventListener('end', () => { lastInput = performance.now(); });
  controls.addEventListener('change', () => {
    // keep the eye inside the room
    const lim = ROOM.w / 2 - 0.8; camera.position.x = THREE.MathUtils.clamp(camera.position.x, -lim, lim); camera.position.z = THREE.MathUtils.clamp(camera.position.z, -lim, lim); camera.position.y = Math.min(camera.position.y, ROOM.h - 0.4);
    idle = 0; if (!running) start();
  });
  $('#cfgViews').addEventListener('click', (e) => { const b = e.target.closest('[data-view]'); if (b) goView(b.dataset.view); });

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.fov = w / h < 0.9 ? 36 : 28;
    camera.setViewOffset(w, h, 0, -h * (w < 700 ? 0.02 : 0.04), w, h);
    camera.updateProjectionMatrix();
    if (reflector) reflector.getRenderTarget().setSize(Math.round(w * DPR * 0.5), Math.round(h * DPR * 0.5));
    const prev = fitR; fitR = fitDistance();
    tgtMain.set(0, size.y * 0.4, 0);
    controls.maxDistance = MAXR;
    if (prev && camera.position.lengthSq() > 0) { const off = camera.position.clone().sub(controls.target); off.multiplyScalar(fitR / prev); if (off.length() > MAXR) off.setLength(MAXR); camera.position.copy(controls.target).add(off); }
    wake();
  }
  new ResizeObserver(() => resize()).observe(stage);

  canvas.addEventListener('keydown', (e) => { // arrow keys orbit the focused viewer (accessibility)
    const off = camera.position.clone().sub(controls.target); sph.setFromVector3(off);
    let used = true;
    if (e.key === 'ArrowLeft') sph.theta -= 0.18; else if (e.key === 'ArrowRight') sph.theta += 0.18;
    else if (e.key === 'ArrowUp') sph.phi = Math.max(controls.minPolarAngle, sph.phi - 0.1);
    else if (e.key === 'ArrowDown') sph.phi = Math.min(controls.maxPolarAngle, sph.phi + 0.1);
    else used = false;
    if (!used) return;
    e.preventDefault(); camTween = null; lastInput = performance.now(); controls.autoRotate = false;
    camera.position.setFromSpherical(sph).add(controls.target); controls.update(); wake();
  });

  /* ---------- before / after split ---------- */
  const splitEl = $('#cfgSplit'), splitBar = $('#cfgSplitBar'), cmpBtn = $('#cfgCompare');
  let compare = false, splitX = 0.5, dragging = false;
  function setSplit(x) { splitX = Math.max(0.05, Math.min(0.95, x)); splitEl.style.setProperty('--x', splitX * 100 + '%'); splitBar.setAttribute('aria-valuenow', Math.round(splitX * 100)); wake(); }
  cmpBtn.addEventListener('click', () => {
    compare = !compare; cmpBtn.setAttribute('aria-pressed', compare); splitEl.hidden = !compare; setSplit(0.5);
    if (!compare) applyMaterials(false);
    notify(compare ? 'Before / after' : 'Your build', compare ? 'Drag the divider: factory finish on the left, your build on the right.' : '');
    wake();
  });
  const splitPos = (e) => { const r = stage.getBoundingClientRect(); setSplit((e.clientX - r.left) / r.width); };
  splitBar.addEventListener('pointerdown', (e) => { dragging = true; splitBar.setPointerCapture(e.pointerId); e.stopPropagation(); });
  splitBar.addEventListener('pointermove', (e) => { if (dragging) splitPos(e); });
  splitBar.addEventListener('pointerup', () => { dragging = false; });
  splitBar.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') { setSplit(splitX - 0.05); e.preventDefault(); } if (e.key === 'ArrowRight') { setSplit(splitX + 0.05); e.preventDefault(); } });

  /* ---------- render loop ---------- */
  const fps = { n: 0, t0: performance.now(), v: 0 };
  function render() {
    if (compare) {
      const w = stage.clientWidth, h = stage.clientHeight, x = Math.round(w * splitX);
      renderer.setScissorTest(true);
      applyMaterials(true); renderer.setScissor(0, 0, x, h); renderer.render(scene, camera);
      applyMaterials(false); renderer.setScissor(x, 0, w - x, h); renderer.render(scene, camera);
      renderer.setScissorTest(false);
    } else renderer.render(scene, camera);
  }
  function loop(now) {
    let busy = stepTweens(now);
    if (camTween) {
      const k = Math.min(1, (now - camTween.t0) / camTween.dur), e = easeIO(k);
      controls.target.copy(camTween.c0).lerp(camTween.c1, e);
      sph.set(camTween.r0 + (camTween.r1 - camTween.r0) * e, camTween.p0 + (camTween.p1 - camTween.p0) * e, camTween.a0 + (camTween.a1 - camTween.a0) * e);
      camera.position.setFromSpherical(sph).add(controls.target);
      if (k >= 1) camTween = null; busy = true;
    }
    const wantSpin = spinAllowed && !camTween && !dragging && !ui.focus && now - lastInput > 6000;
    if (wantSpin !== controls.autoRotate) controls.autoRotate = wantSpin;
    controls.update();
    render();
    fps.n++; if (now - fps.t0 > 1000) { fps.v = Math.round(fps.n * 1000 / (now - fps.t0)); fps.n = 0; fps.t0 = now; }
    busy = busy || controls.autoRotate || (spinAllowed && now - lastInput <= 6200);
    idle = busy ? 0 : idle + 1;
    if (idle > 60) stop();
  }
  function start() { if (running || !visible || !inView) return; running = true; idle = 0; renderer.setAnimationLoop(loop); }
  function stop() { if (!running) return; running = false; renderer.setAnimationLoop(null); }
  function wake() { idle = 0; start(); }
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; visible ? wake() : stop(); });
  new IntersectionObserver((ents) => { inView = ents[0].isIntersecting; inView ? wake() : stop(); }, { threshold: 0.02 }).observe(stage);
  ['pointerdown', 'wheel'].forEach((ev) => canvas.addEventListener(ev, () => { lastInput = performance.now(); }, { passive: true }));

  const spinBtn = $('#cfgSpin');
  spinBtn.setAttribute('aria-pressed', spinAllowed);
  spinBtn.addEventListener('click', () => { spinAllowed = !spinAllowed; spinBtn.setAttribute('aria-pressed', spinAllowed); if (spinAllowed) lastInput = 0; wake(); });
  const fullBtn = $('#cfgFull');
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  if (!(stage.requestFullscreen || stage.webkitRequestFullscreen)) fullBtn.hidden = true;
  fullBtn.addEventListener('click', () => { if (fsEl()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else (stage.requestFullscreen || stage.webkitRequestFullscreen).call(stage); });
  const onFS = () => { const on = !!fsEl(); fullBtn.setAttribute('aria-pressed', on); fullBtn.title = on ? 'Exit fullscreen' : 'Fullscreen'; setTimeout(resize, 80); };
  document.addEventListener('fullscreenchange', onFS); document.addEventListener('webkitfullscreenchange', onFS);


  /* ---------- public api ---------- */
  scene3d = {
    apply: (prev) => applyState(prev),
    focusPanel(id, moveCam) {
      for (let i = 0; i < 9; i++) U.uFocP.value[i] = 0;
      const p = id && panel(id);
      if (p && p.idx >= 0) U.uFocP.value[p.idx] = 1;
      focusFade = RM ? null : { t0: performance.now(), a: U.uFocOn.value, b: id ? 1 : 0 };
      if (RM) U.uFocOn.value = id ? 1 : 0;
      updateHeadlight();
      if (p && moveCam) { viewName = ''; $$('#cfgViews button').forEach((b) => b.setAttribute('aria-pressed', 'false')); flyTo(viewOf(p.view)); }
      wake();
    },
    onStep(k, changed) {
      hiBase = 0; // coverage is never tinted on the car; a tapped panel gets a thin outline only
      updateHeadlight();
      wake();
    },
    snapshot() { return new Promise((res) => { render(); try { res(renderer.domElement.toDataURL('image/jpeg', 0.86)); } catch (e) { res(null); } }); },
    get fps() { return fps.v; },
  };

  resize();
  goView('front34', true);
  syncTheme(); lightsOn.v = lightsOn.to; setLightsLevel(lightsOn.v);
  renderer.compile(scene, camera);
  setProgress(1);
  setTimeout(() => { loadEl.classList.add('is-done'); canvas.classList.add('is-on'); }, RM ? 0 : 200);
  scene3d.onStep(STEPS[ui.step].k, false);
  if (STEPS[ui.step].k === 'summary') updateShot(400);
  wake();

  window.__cfg = { THREE, scene, camera, controls, renderer, state, goView, car, roles, paint, U, softboxes, discs, glassMat, lightsOn, glows, lampMats, get headMat() { return headMat; }, ledMat, tailMat, get fps() { return fps.v; } };
}
