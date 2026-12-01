/* PPF page: coverage selector (Quarter / Full front / Full body) with size pricing */
(function () {
  'use strict';
  const { $, $$, RM } = window.AGUI;
  const { esc, sizeChips, sizeLabel, daysTxt } = window.AGSVC;
  const S = AG.service('ppf');
  const COVER = {
    'ppf-quarter': ['bumper', 'bonnet-lead', 'mirror', 'hl'],
    'ppf-full-front': ['bumper', 'bonnet-lead', 'bonnet', 'wing', 'mirror', 'hl'],
    'ppf-full-body': ['bumper', 'bonnet-lead', 'bonnet', 'wing', 'mirror', 'hl', 'roof', 'boot', 'rbumper', 'door', 'quarter', 'tail'],
  };
  const SHORT = { 'ppf-quarter': 'Quarter front', 'ppf-full-front': 'Full front', 'ppf-full-body': 'Full body' };
  const q = new URLSearchParams(location.search);
  let pkg = COVER[q.get('pkg')] ? q.get('pkg') : 'ppf-full-front';
  let size = AG.SIZES.some((s) => s.id === q.get('size')) ? q.get('size') : 'sedan';
  const tabs = $('#covTabs'), seg = $('#covSize');
  if (!tabs || !seg) return;
  tabs.innerHTML = S.packages.map((p) => `<button type="button" class="chip" data-pkg="${p.id}" aria-pressed="false">${SHORT[p.id] || esc(p.name)}</button>`).join('');
  seg.innerHTML = sizeChips(size);
  const panels = $$('#covPanels .pn[data-p]');

  function render() {
    const p = AG.pkg(pkg); const on = COVER[pkg];
    $$('[data-pkg]', tabs).forEach((b) => b.setAttribute('aria-pressed', b.dataset.pkg === pkg));
    $$('[data-size]', seg).forEach((b) => b.setAttribute('aria-pressed', b.dataset.size === size));
    let count = 0;
    panels.forEach((el) => {
      const yes = on.includes(el.dataset.p);
      if (yes) count++;
      let d = 0; try { d = el.getBBox().x / 1400; } catch (e) {}
      el.style.transitionDelay = RM || !yes ? '0s' : d.toFixed(2) + 's';
      el.classList.toggle('is-on', yes);
      el.setAttribute('aria-label', el.dataset.name + (yes ? ', covered' : ', not covered'));
    });
    $('#covCount').textContent = count;
    const price = AG.priceOf(p, size);
    $('#covPrice').textContent = (AG.isFrom(p, size) ? 'From ' : '') + AG.fmt(price);
    const rec = p.recommended && p.recommended.includes(size);
    $('#covFrom').textContent = AG.isFrom(p, size) ? 'Final quote after inspection' : (rec ? `Recommended for a ${sizeLabel(size).toLowerCase()}` : 'Fixed package price');
    $('#covList').innerHTML = `<li><span>Time in workshop</span><span>${daysTxt(p.days)}</span></li>
      <li><span>Covers</span><span>${p.covers.map(esc).join(', ')}</span></li>`;
    $('#covReserve').href = `reserve.html?service=ppf&pkg=${pkg}&size=${size}`;
  }
  tabs.addEventListener('click', (e) => { const b = e.target.closest('[data-pkg]'); if (b && b.dataset.pkg !== pkg) { pkg = b.dataset.pkg; render(); } });
  seg.addEventListener('click', (e) => { const b = e.target.closest('[data-size]'); if (b && b.dataset.size !== size) { size = b.dataset.size; render(); } });
  const hov = $('#covHover');
  panels.forEach((el) => {
    const show = () => { hov.textContent = el.dataset.name + (el.classList.contains('is-on') ? ' · covered' : ' · not in this package'); };
    el.addEventListener('mouseenter', show); el.addEventListener('focus', show);
    el.addEventListener('mouseleave', () => { hov.textContent = 'Hover or tab to a panel'; });
  });
  render();
})();
