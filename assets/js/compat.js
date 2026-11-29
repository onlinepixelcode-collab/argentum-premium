/* ==========================================================================
   ARGENTUM PREMIUM: compatibility layer for the page scripts carried over
   from the first site (reserve, garage, portal, configurator, pricing...).
   Provides window.AGUI with the same helpers the old core.js exposed, but
   renders no chrome: header, footer, menu and theme come from core.js.
   Load order on such pages: data.js, store.js, compat.js, core.js, page script.
   ========================================================================== */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;

  const I = {
    arrow: '<svg class="arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M4 12h15M13 6l6 6-6 6"/></svg>',
    arrowUR: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M7 17L17 7M8 7h9v9"/></svg>',
    wa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M4.5 19.5 5.6 16A8 8 0 1 1 8.4 18.6z"/><path d="M9.2 8.6c0 3.2 2.6 6 6 6.2l1-1.4-1.8-1-1 .8a4 4 0 0 1-2.3-2.3l.8-1-1-1.8z"/></svg>',
    ig: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r=".8" fill="currentColor"/></svg>',
    tt: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M14 4v10.5a3.5 3.5 0 1 1-3.5-3.5M14 4c.6 2.6 2.4 4.2 5 4.5"/></svg>',
    fb: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M14 8h3V4h-3a4 4 0 0 0-4 4v2H8v4h2v8h4v-8h3l1-4h-4V8z"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><path d="M4 10.5 12 4l8 6.5V20h-5v-5h-6v5H4z"/></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="4" y="4" width="6.5" height="6.5"/><rect x="13.5" y="4" width="6.5" height="6.5"/><rect x="4" y="13.5" width="6.5" height="6.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5"/></svg>',
    cal: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="4" y="5.5" width="16" height="14.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/></svg>',
    garage: '<svg class="ico-garage" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><path d="M3 10.5 12 4l9 6.5V20H3z"/><path d="M7 20v-7h10v7M7 15.5h10M7 18h10"/></svg>',
    car: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M5 17h14M3 13l2-5a2 2 0 0 1 2-1h10a2 2 0 0 1 2 1l2 5v4a1 1 0 0 1-1 1h-1M4 18H3v-5"/><circle cx="7.5" cy="17" r="1.8"/><circle cx="16.5" cy="17" r="1.8"/></svg>',
    phone: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
    up: '<svg class="arr" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  };

  /* gauge motif from the logo (used by the tracker and portals) */
  function gaugeSVG(o = {}) {
    const { needle = true, dots = true, ticks = true, id = '' } = o;
    const R = 34, C = 2 * Math.PI * R, arc = C * 0.75;
    let t = '';
    if (ticks) for (let i = 0; i <= 10; i++) { const a = (-225 + i * 27) * Math.PI / 180; const r1 = 40, r2 = i % 5 === 0 ? 45 : 43; t += `<line class="tick" x1="${50 + r1 * Math.cos(a)}" y1="${50 + r1 * Math.sin(a)}" x2="${50 + r2 * Math.cos(a)}" y2="${50 + r2 * Math.sin(a)}"/>`; }
    const dotPos = [[-225, 7], [-171, 5], [-117, 6], [-63, 5], [-9, 7]];
    const d = dots ? dotPos.map(([deg, r], i) => { const a = deg * Math.PI / 180; return `<circle class="gdot" data-i="${i}" cx="${50 + 52 * Math.cos(a)}" cy="${50 + 52 * Math.sin(a)}" r="${r * .7}"/>`; }).join('') : '';
    return `<svg viewBox="0 0 100 100" ${id ? `id="${id}"` : ''} aria-hidden="true">${t}
      <circle class="track" cx="50" cy="50" r="${R}" stroke-dasharray="${arc} ${C}" transform="rotate(135 50 50)"/>
      <circle class="fill" cx="50" cy="50" r="${R}" stroke-dasharray="${arc} ${C}" stroke-dashoffset="${arc}" transform="rotate(135 50 50)" data-arc="${arc}"/>
      ${d}
      ${needle ? '<g class="needle-g" style="transform:rotate(-135deg)"><line x1="50" y1="50" x2="50" y2="22" stroke="var(--accent)" stroke-width="2.4" stroke-linecap="round"/><circle cx="50" cy="50" r="4" fill="var(--accent)"/></g>' : ''}
    </svg>`;
  }
  function setGauge(el, p) {
    p = Math.max(0, Math.min(1, p));
    const f = el.querySelector('.fill'); if (f) f.style.strokeDashoffset = (+f.dataset.arc) * (1 - p);
    const n = el.querySelector('.needle-g'); if (n) n.style.transform = `rotate(${-135 + 270 * p}deg)`;
    el.querySelectorAll('.gdot').forEach((dd, i) => dd.classList.toggle('is-on', p >= (i + 1) / 5 - 0.001));
  }

  /* theme: same key and attribute as core.js */
  function currentTheme() { return document.documentElement.dataset.theme || 'light'; }
  function applyTheme(t) {
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem('agp.theme', t); } catch (e) {}
    document.dispatchEvent(new CustomEvent('ag:theme', { detail: t }));
  }

  function baSliders(root = document) {
    $$('.ba', root).forEach((ba) => {
      if (ba.dataset.ready) return; ba.dataset.ready = 1;
      const r = ba.querySelector('input[type=range]') || (() => { const i = document.createElement('input'); i.type = 'range'; i.min = 0; i.max = 100; i.value = 50; i.setAttribute('aria-label', 'Drag to compare'); ba.appendChild(i); return i; })();
      if (!ba.querySelector('.ba__handle')) ba.insertAdjacentHTML('beforeend', '<div class="ba__handle"></div>');
      const set = () => ba.style.setProperty('--pos', r.value + '%');
      r.addEventListener('input', set); set();
    });
  }
  function accordions(root = document) {
    $$('.acc__q', root).forEach((q) => {
      if (q.dataset.ready) return; q.dataset.ready = 1;
      q.setAttribute('aria-expanded', q.closest('.acc__item').classList.contains('is-open'));
      q.addEventListener('click', () => { const it = q.closest('.acc__item'); it.classList.toggle('is-open'); q.setAttribute('aria-expanded', it.classList.contains('is-open')); });
    });
  }
  function toast(title, text, ms = 4200) {
    let box = $('#toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.className = 'toasts'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = `<i></i><div><b>${title}</b>${text ? `<span>${text}</span>` : ''}</div>`;
    box.appendChild(t); setTimeout(() => { t.style.transition = 'opacity .4s, transform .4s'; t.style.opacity = 0; t.style.transform = 'translateY(-8px)'; setTimeout(() => t.remove(), 400); }, ms);
  }
  const reveals = () => { if (window.AG && window.AG.scanReveals) window.AG.scanReveals(); };
  const refreshScroll = () => { reveals(); if (window.__lenis) window.__lenis.resize(); };

  window.AGUI = { $, $$, I, gaugeSVG, setGauge, toast, baSliders, accordions, reveals, refreshScroll, RM, FINE, applyTheme, currentTheme };

  // page scripts written for the old shell wait for 'ag:ready'; core.js fires it after the intro.
  document.addEventListener('ag:ready', () => { window.__agReady = true; accordions(); baSliders(); });
})();
