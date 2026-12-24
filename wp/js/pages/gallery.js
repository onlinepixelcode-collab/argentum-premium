/* Gallery: real Argentum work from Instagram (@argentum_za), people blurred.
   Best posts first, then the latest. Service tabs with counts, #hash deep links,
   keyboard tab navigation, clips that play while on screen, and a full-screen viewer
   (photos and clips). Data: wp/instagram/feed.json via insta.js. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const { esc, pad } = AGP;

  function start(f) {
    const I = window.AGInsta;
    const rank = (p) => (p.featured ? p.featured : 99);
    const posts = f.posts.slice().sort((a, b) => rank(a) - rank(b) || (a.date < b.date ? 1 : -1));
    const TAGS = ['All'].concat(['PPF', 'Wraps', 'Ceramic', 'Detailing', 'Workshop'].filter((t) => posts.some((p) => p.tag === t)));
    let tag = 'All';
    try { const h = decodeURIComponent(location.hash.slice(1)).toLowerCase(); const m = TAGS.find((t) => t.toLowerCase() === h); if (m) tag = m; } catch (e) {}
    const count = (t) => (t === 'All' ? posts.length : posts.filter((p) => p.tag === t).length);
    const reels = posts.filter((p) => p.type === 'reel').length;

    $('#gN').textContent = `${posts.length - reels} photos`;
    const sp = $('#gN').nextElementSibling; if (sp) sp.textContent = `${reels} reels`;
    $('#gTabs').innerHTML = TAGS.map((t) => `<button class="chip" type="button" role="tab" aria-selected="${t === tag}" aria-controls="wall" tabindex="${t === tag ? 0 : -1}" data-t="${t}">${t}<sup>${pad(count(t))}</sup></button>`).join('');
    $('#wall').innerHTML = posts.map((p, i) => `<button class="tile igt${p.type === 'reel' ? ' is-reel' : ''}" type="button" data-tags="${esc(p.tag)}" data-i="${i}" style="--ar:${p.type === 'reel' ? '9 / 16' : '4 / 5'}" aria-label="View: ${esc(p.car)}, ${esc(p.work)}">
        <img src="${p.img}" alt="${esc(p.car)}, ${esc(p.work)}" width="${p.type === 'reel' ? 540 : 1012}" height="${p.type === 'reel' ? 960 : 1350}" loading="${i < 6 ? 'eager' : 'lazy'}" decoding="async">
        ${p.video ? `<video muted loop playsinline preload="none" poster="${p.img}" data-src="${p.video}"></video>` : ''}
        <span class="tile__no">${pad(i + 1)}${p.type === 'reel' ? ' · Reel' : ''}</span>
        <span class="tile__cap"><span class="mono">${esc(p.tag)} · ${I.when(p.date)}</span><span class="tile__t">${esc(p.car)}</span><span class="tile__w">${esc(p.work)}</span></span>
      </button>`).join('');
    $('#wall').setAttribute('role', 'tabpanel');
    if (!document.getElementById('igt-css')) {
      const s = document.createElement('style'); s.id = 'igt-css';
      s.textContent = '.igt video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .6s var(--ease)}.igt.is-playing video{opacity:1}.igt .tile__w{display:block;margin-top:5px;font-size:13.5px;line-height:1.4;color:rgba(244,241,236,.75)}.igt .tile__cap,.igt::after{z-index:1}.igt .tile__no{z-index:2}.igt:hover{outline:1.5px solid var(--accent);outline-offset:-1.5px}.lbx__stage video{max-width:min(92vw,560px);max-height:80vh;border-radius:3px;background:#000}.lbx__cap a{color:var(--accent)}';
      document.head.appendChild(s);
    }
    I.watch($('#wall'));
    // the shared watcher expects .igc cards; observe gallery tiles too
    if ('IntersectionObserver' in window && !AGP.RM) {
      const io = new IntersectionObserver((es) => es.forEach((e) => {
        const v = e.target.querySelector('video'); if (!v) return;
        if (e.isIntersecting && !e.target.classList.contains('is-hidden')) { if (!v.src) v.src = v.dataset.src; const pr = v.play(); if (pr) pr.then(() => e.target.classList.add('is-playing')).catch(() => {}); }
        else { v.pause(); e.target.classList.remove('is-playing'); }
      }), { threshold: 0.4 });
      $$('#wall .igt.is-reel').forEach((t) => io.observe(t));
    }

    const visible = () => $$('#wall .tile:not(.is-hidden)');
    function apply(t, push) {
      tag = t;
      $$('#gTabs [role=tab]').forEach((b) => { const on = b.dataset.t === t; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
      $('#gTitle').textContent = t === 'All' ? 'All posts' : `${t} posts`;
      const tiles = $$('#wall .tile');
      tiles.forEach((el) => el.classList.add('is-off'));
      setTimeout(() => {
        tiles.forEach((el) => el.classList.toggle('is-hidden', !(t === 'All' || el.dataset.tags === t)));
        visible().forEach((el, i) => setTimeout(() => el.classList.remove('is-off'), AGP.RM ? 0 : 30 + Math.min(i * 40, 480)));
        $('#gEmpty').classList.toggle('is-on', visible().length === 0);
        AGP.resize();
      }, AGP.RM ? 0 : 260);
      if (push) history.replaceState(null, '', t === 'All' ? location.pathname : '#' + t.toLowerCase());
    }
    $('#gTabs').addEventListener('click', (e) => { const b = e.target.closest('[role=tab]'); if (b && b.dataset.t !== tag) apply(b.dataset.t, true); });
    $('#gTabs').addEventListener('keydown', (e) => {
      if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
      const tabs = $$('#gTabs [role=tab]'); const i = tabs.indexOf(document.activeElement); if (i < 0) return;
      e.preventDefault();
      const n = e.key === 'Home' ? tabs[0] : e.key === 'End' ? tabs[tabs.length - 1] : tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
      n.focus(); n.click();
    });

    $('#wall').addEventListener('click', (e) => {
      const b = e.target.closest('.tile'); if (!b) return;
      const list = visible();
      AGP.lightbox(list.map((el) => { const p = posts[+el.dataset.i]; return { src: p.img, video: p.video, alt: `${p.car}, ${p.work}`, cap: `<b>${esc(p.tag)}</b> · ${esc(p.car)}: ${esc(p.work)} · ${I.when(p.date)} · <a href="${p.url}" target="_blank" rel="noopener">View on Instagram</a>` }; }), list.indexOf(b));
    });

    AGP.jsonld({ '@context': 'https://schema.org', '@type': 'ImageGallery', name: 'Argentum Bespoke Motorworks: recent work from Instagram',
      image: posts.map((p) => ({ '@type': 'ImageObject', contentUrl: location.origin + p.img, description: `${p.car}, ${p.work}`, uploadDate: p.date })) });
    if (tag !== 'All') apply(tag, false);
  }

  const go = () => window.AGInsta.load().then(start).catch(() => { $('#gEmpty').classList.add('is-on'); });
  if (window.AGInsta) AGP.boot(go);
  else { const s = document.createElement('script'); s.src = '/wp-content/uploads/argentum/wp/js/insta.js'; s.onload = () => AGP.boot(go); document.head.appendChild(s); }
})();
