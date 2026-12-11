/* ==========================================================================
   ARGENTUM PREMIUM: legal pages (privacy, terms)
   Contents column built from the sections, numbered headings, scroll spy,
   reading progress line, deep links, and "cookie preferences" (privacy).
   Ported from the first site's pages/legal.js.
   ========================================================================== */
(function () {
  'use strict';
  const { $, $$ } = AGUI;
  const body = $('#legalBody');
  const secs = $$('section[id]', body);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  secs.forEach((s, i) => { const n = s.querySelector('h2 .n'); if (n) n.textContent = String(i + 1).padStart(2, '0'); });
  $('#toc').innerHTML = secs.map((s) => { const h = s.querySelector('h2'); const t = h.dataset.short || (h.querySelector('.t') || h).textContent; return `<li><a href="#${s.id}" data-id="${s.id}">${esc(t)}</a></li>`; }).join('');

  const scrollToEl = (el, instant) => {
    if (window.__lenis) window.__lenis.scrollTo(el, { offset: -100, immediate: !!instant });
    else el.scrollIntoView({ behavior: instant || AGUI.RM ? 'auto' : 'smooth', block: 'start' });
  };
  $('#toc').addEventListener('click', (e) => {
    const a = e.target.closest('a'); if (!a) return; e.preventDefault();
    const el = document.getElementById(a.dataset.id);
    history.replaceState(null, '', '#' + a.dataset.id);
    scrollToEl(el);
    el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true });
  });

  /* scroll spy */
  const links = $$('#toc a');
  const io = new IntersectionObserver((ents) => ents.forEach((en) => {
    if (en.isIntersecting) links.forEach((a) => { const on = a.dataset.id === en.target.id; a.classList.toggle('is-on', on); if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  }), { rootMargin: '-25% 0px -65% 0px' });
  secs.forEach((s) => io.observe(s));

  /* reading progress */
  const bar = $('#lprog') || (() => { const d = document.createElement('div'); d.id = 'lprog'; d.setAttribute('aria-hidden', 'true'); d.style.cssText = 'position:fixed;left:0;top:0;z-index:61;height:2px;width:0;background:var(--accent);pointer-events:none'; document.body.appendChild(d); return d; })();
  const onS = () => { const r = body.getBoundingClientRect(); const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight * .6))); bar.style.width = (p * 100).toFixed(2) + '%'; };
  addEventListener('scroll', onS, { passive: true }); addEventListener('resize', onS); onS();

  /* privacy: reopen the cookie choice (core.js shows the notice when no choice is stored) */
  const again = $('#cookieAgain');
  if (again) again.addEventListener('click', (e) => {
    e.preventDefault();
    try { localStorage.removeItem('agp.consent'); } catch (er) {}
    AGUI.toast('Cookie choice cleared', 'The page will reload so you can choose again.', 2400);
    setTimeout(() => location.reload(), 1400);
  });

  /* deep link on load (e.g. /terms/#courtesy) */
  const id = location.hash.slice(1); const target = id && document.getElementById(id);
  if (target && secs.includes(target)) setTimeout(() => { if (window.__lenis && window.__lenis.resize) window.__lenis.resize(); scrollToEl(target, true); }, 200);
})();
