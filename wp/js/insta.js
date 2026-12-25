/* Instagram work from @argentum_za, served from our own hosting (wp/instagram/).
   People in every photo and clip are blurred before upload (tools/ig-blur.swift).
   Mounts:
     <div data-insta="marquee" data-n="10"></div>   Home: endless auto-scrolling strip, latest first
     <div data-insta="work" data-n="8"></div>       Portfolio: grid of the newest builds
   window.AGInsta.load() returns the feed for other pages (gallery.js). */
(function () {
  'use strict';
  if (window.AGInsta) return;
  const BASE = '/wp-content/uploads/argentum/wp/instagram/';
  const PROFILE = 'https://www.instagram.com/argentum_za/';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SAVE = !!(navigator.connection && navigator.connection.saveData);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const when = (d) => { const p = String(d).split('-'); return `${+p[2]} ${MON[+p[1] - 1]} ${p[0]}`; };
  const IG = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r=".9" fill="currentColor" stroke="none"/></svg>';
  const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M8 5.5v13l10.5-6.5z"/></svg>';

  let feedP = null;
  function load() {
    if (!feedP) feedP = fetch(BASE + 'feed.json', { cache: 'no-cache' }).then((r) => r.json()).then((f) => {
      (f.posts || []).forEach((p) => { p.img = BASE + p.img; if (p.video) p.video = BASE + p.video; });
      f.posts.sort((a, b) => (a.date < b.date ? 1 : -1));
      return f;
    });
    return feedP;
  }

  const css = `
.igm{position:relative;overflow:hidden;margin-top:clamp(36px,4.5vw,56px);-webkit-mask-image:linear-gradient(90deg,transparent,#000 5%,#000 95%,transparent);mask-image:linear-gradient(90deg,transparent,#000 5%,#000 95%,transparent)}
.igm__track{display:flex;width:max-content;animation:igm-run var(--dur,70s) linear infinite}
.igm:hover .igm__track,.igm:focus-within .igm__track,.igm.is-paused .igm__track{animation-play-state:paused}
@keyframes igm-run{to{transform:translate3d(-50%,0,0)}}
.igc{position:relative;flex:0 0 auto;display:block;overflow:hidden;border-radius:4px;background:var(--card);color:#F4F1EC;text-decoration:none;isolation:isolate}
.igm .igc{height:clamp(320px,36vw,480px);aspect-ratio:var(--ar,4/5);margin-right:clamp(12px,1.4vw,20px)}
.igc img,.igc video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform 1.4s var(--ease),opacity .6s var(--ease)}
.igc video{opacity:0}.igc.is-playing video{opacity:1}
.igc:hover img,.igc:hover video{transform:scale(1.04)}
.igc::after{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(0deg,rgba(0,0,0,.78),rgba(0,0,0,0) 52%);pointer-events:none}
.igc::before{content:"";position:absolute;inset:0;z-index:3;border-radius:inherit;box-shadow:inset 0 0 0 1px rgba(255,78,0,0);transition:box-shadow .4s var(--ease);pointer-events:none}
.igc:hover::before,.igc:focus-visible::before{box-shadow:inset 0 0 0 1.5px var(--accent)}
.igc__cap{position:absolute;left:18px;right:18px;bottom:16px;z-index:2}
.igc__tag{font:400 11px/1 var(--f-mono);letter-spacing:.14em;text-transform:uppercase;color:rgba(244,241,236,.7)}
.igc__car{display:block;margin-top:9px;font:300 clamp(1.1rem,1.5vw,1.35rem)/1.2 var(--f-display);letter-spacing:-.005em;color:#F4F1EC}
.igc__work{display:block;margin-top:5px;font-size:13.5px;line-height:1.4;color:rgba(244,241,236,.72)}
.igc__top{position:absolute;top:14px;left:16px;right:14px;z-index:2;display:flex;justify-content:space-between;align-items:center;font:400 11px/1 var(--f-mono);letter-spacing:.12em;color:rgba(244,241,236,.85)}
.igc__badge{display:inline-flex;align-items:center;gap:6px;padding:6px 9px;border-radius:99px;background:rgba(13,13,12,.5);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.igc__badge svg{width:12px;height:12px}
.igc:hover .igc__badge{color:var(--accent)}
.igw{display:grid;grid-template-columns:repeat(4,1fr);gap:clamp(12px,1.4vw,20px);margin-top:clamp(32px,4vw,48px)}
.igw .igc{aspect-ratio:4/5}
.igw .igc:nth-child(5n+1){grid-row:span 2;aspect-ratio:auto}
@media (max-width:1000px){.igw{grid-template-columns:repeat(2,1fr)}}
@media (max-width:560px){.igm .igc{height:min(64vh,420px)}.igw .igc:nth-child(5n+1){grid-row:auto;aspect-ratio:4/5}}
@media (prefers-reduced-motion:reduce){.igm{overflow-x:auto;-webkit-mask-image:none;mask-image:none}.igm__track{animation:none}}
.ig-row{display:flex;flex-wrap:wrap;gap:12px;margin-top:clamp(28px,3.5vw,40px)}
.ig-row .btn:hover{color:var(--accent);border-color:var(--accent)}
`;
  function style() { if (document.getElementById('ig-css')) return; const s = document.createElement('style'); s.id = 'ig-css'; s.textContent = css; document.head.appendChild(s); }

  function card(p, i, clone) {
    const ar = p.type === 'reel' ? '9/16' : (p.ar || '4/5');
    const vid = p.video && !SAVE ? `<video muted loop playsinline preload="none" poster="${p.img}" data-src="${p.video}"></video>` : '';
    return `<a class="igc" href="${p.url}" target="_blank" rel="noopener" style="--ar:${ar}"${clone ? ' aria-hidden="true" tabindex="-1"' : ''} aria-label="${esc(p.car)}: ${esc(p.work)}. Opens on Instagram">
      <img src="${p.img}" alt="${clone ? '' : esc(p.car + ', ' + p.work)}" loading="${i < 4 && !clone ? 'eager' : 'lazy'}" decoding="async">${vid}
      <span class="igc__top"><span>${when(p.date)}</span><span class="igc__badge">${p.type === 'reel' ? PLAY + 'Reel' : IG + 'Post'}</span></span>
      <span class="igc__cap"><span class="igc__tag">${esc(p.tag)}</span><span class="igc__car">${esc(p.car)}</span><span class="igc__work">${esc(p.work)}</span></span>
    </a>`;
  }

  /* play clips only while they are on screen; stop them when they leave */
  let io = null;
  function watch(root) {
    if (RM || SAVE || !('IntersectionObserver' in window)) return;
    io = io || new IntersectionObserver((es) => es.forEach((e) => {
      const v = e.target.querySelector('video'); if (!v) return;
      if (e.isIntersecting) { if (!v.src) v.src = v.dataset.src; const pr = v.play(); if (pr) pr.then(() => e.target.classList.add('is-playing')).catch(() => {}); }
      else { v.pause(); e.target.classList.remove('is-playing'); }
    }), { rootMargin: '0px 10% 0px 10%', threshold: 0.35 });
    root.querySelectorAll('.igc').forEach((c) => { if (c.querySelector('video')) io.observe(c); });
  }

  /* one tile per Instagram post (a post can hold several photos) */
  const perPost = (list) => { const seen = new Set(); return list.filter((p) => { const k = p.post || p.id; if (seen.has(k)) return false; seen.add(k); return true; }); };

  function marquee(el, f) {
    const n = +el.dataset.n || 10;
    const list = perPost(f.posts).slice(0, n);
    el.classList.add('igm');
    el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Latest work on Instagram');
    const set = list.map((p, i) => card(p, i, false)).join('');
    const dup = RM ? '' : list.map((p, i) => card(p, i, true)).join('');
    el.innerHTML = `<div class="igm__track" style="--dur:${Math.max(40, list.length * 7)}s">${set}${dup}</div>`;
    document.addEventListener('visibilitychange', () => el.classList.toggle('is-paused', document.hidden));
    watch(el);
  }

  function work(el, f) {
    const n = +el.dataset.n || 8;
    el.classList.add('igw');
    el.innerHTML = perPost(f.posts).slice(0, n).map((p, i) => card(p, i, false)).join('');
    watch(el);
  }

  function mount() {
    const els = document.querySelectorAll('[data-insta]');
    if (!els.length) return;
    /* Elementor editor preview: a short note instead of the Instagram cards (live page unchanged). */
    if (/[?&]elementor-preview=/.test(location.search)) { els.forEach((el) => { el.innerHTML = '<p class="lede">Instagram feed – the latest posts load on the live page.</p>'; }); return; }
    style();
    load().then((f) => els.forEach((el) => {
      if (el.dataset.igDone) return; el.dataset.igDone = '1';
      if (el.dataset.insta === 'marquee') marquee(el, f);
      else if (el.dataset.insta === 'work') work(el, f);
    })).catch(() => els.forEach((el) => { el.innerHTML = `<p class="lede"><a href="${PROFILE}" target="_blank" rel="noopener">See our latest work on Instagram @argentum_za</a></p>`; }));
  }

  window.AGInsta = { load, card, watch, style, when, esc, PROFILE };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
