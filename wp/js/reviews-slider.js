/* Google reviews slider: one card at a time, auto-advancing, no reviewer photos.
   Data: /wp-json/argentum/v1/google-reviews, served by a Code Snippet built from the Google profile
   (google-reviews.json + tools/build-reviews-snippet.py; never Trustindex). Every 4-5 star review shows, star-only ones too. Colours follow the site theme. */
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const star = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.6 7.7l5.8-.8z"/></svg>';
  const ago = (d) => {
    const t = Date.parse(d); if (!t) return '';
    const days = Math.max(0, Math.round((Date.now() - t) / 864e5));
    if (days < 1) return 'Today'; if (days < 7) return days + (days === 1 ? ' day ago' : ' days ago');
    if (days < 60) { const w = Math.round(days / 7); return w + (w === 1 ? ' week ago' : ' weeks ago'); }
    if (days < 365) { const m = Math.round(days / 30); return m + (m === 1 ? ' month ago' : ' months ago'); }
    const y = Math.round(days / 365); return y + (y === 1 ? ' year ago' : ' years ago');
  };
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function build(root, data) {
    const list = (data.reviews || []).filter((r) => (r.rating || 5) >= 4).map((r) => Object.assign({}, r, { starOnly: !r.text, text: r.text || `Left a ${Math.round(r.rating || 5)}-star rating on Google.` }));
    if (!list.length) { root.hidden = true; return; }
    const rating = data.rating || 5, count = data.count;
    root.innerHTML = `
      <div class="rvs__head">
        <div>
          <p class="rvs__eyebrow"><span class="rvs__g" aria-hidden="true">G</span> Google reviews</p>
          <h2 class="rvs__title"><span class="rvs__score">${rating.toFixed(1)}</span><span class="rvs__stars" aria-label="${rating.toFixed(1)} out of 5 stars">${star.repeat(5)}</span></h2>
          <p class="rvs__sub">${count ? `From ${count} reviews on Google` : 'Rated by our clients on Google'}</p>
        </div>
        <div class="rvs__ctrl">
          <button class="rvs__btn" type="button" data-dir="-1" aria-label="Previous review"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
          <button class="rvs__btn" type="button" data-dir="1" aria-label="Next review"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
        </div>
      </div>
      <div class="rvs__viewport" aria-roledescription="carousel" aria-label="Client reviews">
        <ol class="rvs__track">${list.map((r, i) => `
          <li class="rvs__card" aria-roledescription="slide" aria-label="${i + 1} of ${list.length}">
            <span class="rvs__quote" aria-hidden="true">&ldquo;</span>
            <div class="rvs__rate" aria-label="${r.rating} out of 5 stars">${star.repeat(Math.round(r.rating || 5))}</div>
            <p class="rvs__text${r.starOnly ? ' rvs__text--stars' : ''}">${esc(r.text)}</p>
            <button class="rvs__more" type="button" hidden>Read more</button>
            <div class="rvs__by"><b>${esc(r.name)}</b><span>${esc(r.date_text || ago(r.date))}</span></div>
          </li>`).join('')}
        </ol>
      </div>
      <div class="rvs__foot">
        <div class="rvs__dots" role="tablist" aria-label="Choose a review">${list.map((_, i) => `<button type="button" role="tab" aria-label="Review ${i + 1}" data-i="${i}"></button>`).join('')}</div>
        <div class="rvs__links"><a href="${esc(data.url)}" target="_blank" rel="noopener">Read all on Google</a><a href="${esc(data.write)}" target="_blank" rel="noopener">Leave a review</a></div>
      </div>`;

    const track = root.querySelector('.rvs__track'), cards = [...track.children], dots = [...root.querySelectorAll('.rvs__dots button')];
    let i = 0, timer = null, paused = false;
    const perView = () => { const vw = root.querySelector('.rvs__viewport').clientWidth, cw = cards[0].getBoundingClientRect().width; return Math.max(1, Math.floor((vw + 1) / cw)); };
    const last = () => Math.max(0, cards.length - perView());
    const go = (n) => {
      i = n > last() ? 0 : n < 0 ? last() : n;
      const gap = parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap) || 0;
      track.style.transform = `translate3d(${-i * (cards[0].getBoundingClientRect().width + gap)}px,0,0)`;
      cards.forEach((c, k) => c.classList.toggle('is-active', k === i));
      dots.forEach((d, k) => { d.setAttribute('aria-selected', k === i ? 'true' : 'false'); d.hidden = k > last(); });
    };
    const play = () => { stop(); if (!reduce && !paused) timer = setInterval(() => go(i + 1), 5000); };
    function stop() { if (timer) clearInterval(timer); timer = null; }

    root.querySelectorAll('.rvs__btn').forEach((b) => b.addEventListener('click', () => { go(i + +b.dataset.dir); play(); }));
    dots.forEach((d) => d.addEventListener('click', () => { go(+d.dataset.i); play(); }));
    root.addEventListener('mouseenter', () => { paused = true; stop(); });
    root.addEventListener('mouseleave', () => { paused = false; play(); });
    root.addEventListener('focusin', () => { paused = true; stop(); });
    root.addEventListener('focusout', () => { paused = false; play(); });
    let sx = null;
    track.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; stop(); }, { passive: true });
    track.addEventListener('touchend', (e) => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1)); sx = null; play(); });

    cards.forEach((c) => {
      const p = c.querySelector('.rvs__text'), m = c.querySelector('.rvs__more');
      if (p.scrollHeight > p.clientHeight + 4) m.hidden = false;
      m.addEventListener('click', () => { const open = c.classList.toggle('is-open'); m.textContent = open ? 'Show less' : 'Read more'; });
    });
    window.addEventListener('resize', () => go(Math.min(i, last())));
    if ('IntersectionObserver' in window) new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? play() : stop()))).observe(root);
    else play();
    go(0);
  }

  function init() {
    const roots = document.querySelectorAll('[data-rvs]:not([data-rvs-ready])'); if (!roots.length) return;
    roots.forEach((r) => r.setAttribute('data-rvs-ready', '1'));
    /* Elementor editor preview: show a short note instead of all reviews, so editors (and Yoast's
       analysis of the page text) aren't flooded by customers' review text. The live page is unchanged. */
    if (/[?&]elementor-preview=/.test(location.search)) { roots.forEach((r) => { const t = r.querySelector('.rvs__track'); if (t) t.innerHTML = '<p class="lede">Google reviews slider – the reviews load on the live page.</p>'; }); return; }
    fetch('/wp-json/argentum/v1/google-reviews').then((r) => r.json()).then((d) => roots.forEach((r) => build(r, d))).catch(() => roots.forEach((r) => (r.hidden = true)));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
