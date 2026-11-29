/* Wrap Studio page: keep the closing "Reserve this build" link in step with the studio */
(function () {
  'use strict';
  const go = document.getElementById('studioQuote');
  const studio = document.getElementById('studio');
  if (!go || !studio) return;
  studio.addEventListener('ws:change', (e) => { if (e.detail && e.detail.href) go.href = e.detail.href; });
  if (studio.__ws) go.href = studio.__ws.href();
})();
