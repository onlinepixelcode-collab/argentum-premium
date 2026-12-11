/* ==========================================================================
   Premium confirmation email, restyled to the Argentum premium brand.
   AGEmail.build(booking, 'dark'|'light', baseUrl) → standalone, email-client-
   safe HTML (tables + inline styles, 600px, bulletproof buttons).
   ========================================================================== */
(function () {
  const S = window.AGStore; const B = AG.BIZ;
  const e = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* brand palette (premium.css tokens flattened to hex for email clients) */
  const THEMES = {
    dark: { outer: '#080807', body: '#0D0D0C', card: '#151513', line: '#262523', line2: '#3B3A37', head: '#F4F1EC', text: '#B9B5AF', muted: '#8E8B86', accentInk: '#FF4E00', logo: 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/brand/logo-on-dark.png', scheme: 'dark' },
    light: { outer: '#EAE6DF', body: '#F4F1EC', card: '#FFFFFF', line: '#DCD8D1', line2: '#C3BFB8', head: '#111110', text: '#4A4946', muted: '#73716D', accentInk: '#FF4E00', logo: 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/brand/logo-on-light.png', scheme: 'light' },
  };
  const AFTERCARE = {
    ppf: ['Keep the car dry for 48 hours and skip washing for the first 7 days.', 'Small haze or moisture spots under the film clear as it cures.', 'Hand wash only. Keep pressure washers 30 cm from film edges.'],
    ceramic: ['Keep the car dry for 24 hours and avoid soaps for 7 days.', 'Two-bucket hand wash with a pH-neutral shampoo from week two.', 'No automatic brush washes, waxes or sealants over the coating.'],
    detailing: ['Avoid automatic brush washes to keep the finish swirl-free.', 'Rinse first, then wash with a soft mitt and pH-neutral shampoo.', 'Book a maintenance wash every three months.'],
    wrap: ['No washing for 7 days while the adhesive reaches full bond.', 'Hand wash with a wrap-safe shampoo; never polish matte or satin.', 'Clean fuel spills off the vinyl straight away.'],
    aesthetics: ['Glass coating: keep glass dry and avoid the wipers for 24 hours.', 'Leather: wipe with a damp microfibre and pH-neutral cleaner.', 'Smoked lights: no pressure washing near the lights for a week.'],
  };
  const GUIDE = { ppf: 'ppf', ceramic: 'ceramic', detailing: 'ceramic', wrap: 'wrap', aesthetics: 'interior' };

  function data(b) {
    const u = S.find('users', b.user) || {}; const v = S.find('vehicles', b.vehicle) || {}; const P = AG.pkg(b.pkg) || {}; const svc = AG.service(b.service) || {};
    const adds = (b.addons || []).map((a) => AG.addon(a)).filter(Boolean);
    const q = S.quoteTotal(b.pkg, b.addons || [], v.size || 'sedan');
    const from = b.from != null ? b.from : q.from;
    const total = b.total || 0;
    const fleet = b.courtesy ? AG.FLEET.find((c) => c.id === b.courtesy) : null;
    return { u, v, P, svc, adds, from, total, fleet, first: (u.name || '').split(' ')[0] || 'there', hand: S.handBack(b.date, b.days || P.days || 1) };
  }

  function subject(b) { const d = data(b); return `Confirmed: ${d.v.make || ''} ${d.v.model || ''} · ${S.fmtDate(b.date, { weekday: 'short', day: 'numeric', month: 'short' })} · ${b.ref}`; }

  function build(b, theme = 'dark', base = '') {
    const T = THEMES[theme] || THEMES.dark; const d = data(b);
    const abs = (p) => (/^https?:/.test(p) ? p : base + p);
    const font = "'Inter Tight',Helvetica,Arial,sans-serif";
    const serif = "'Montserrat','Helvetica Neue',Arial,sans-serif";
    const mono = "'JetBrains Mono',Menlo,Consolas,'Courier New',monospace";
    const lab = (c) => `font-family:${mono};font-size:11px;line-height:16px;letter-spacing:2px;text-transform:uppercase;color:${c || T.muted};font-weight:normal;`;
    const img = abs(d.v.photo || d.svc.img || 'https://onlinepixelcode-collab.github.io/argentum-premium/assets/photo/supercar-white.jpg');
    const track = S.trackLink(b).replace(/^.*?my-garage\.html/, base + '/my-garage/');
    const totalTxt = d.total ? `${d.from ? 'From ' : ''}${AG.fmt(d.total)}` : 'Quote after inspection';
    const totalNote = d.from || !d.total ? 'Final quote after inspection, confirmed before any work begins.' : 'Payable on collection. Tax invoice issued.';
    const svcLine = e(d.P.name || d.svc.name || '') + (d.adds.length ? `<br><span style="color:${T.muted};font-size:13px;">+ ${d.adds.map((a) => e(a.name)).join(', ')}</span>` : '');
    const tips = AFTERCARE[b.service] || AFTERCARE.ceramic;
    const row = (k, v, last) => `<tr><td class="kcell" style="padding:15px 0;border-bottom:${last ? '0' : `1px solid ${T.line}`};${lab()}width:36%;vertical-align:top;">${k}</td><td class="vcell" style="padding:13px 0;border-bottom:${last ? '0' : `1px solid ${T.line}`};font-family:${font};font-size:15px;line-height:22px;color:${T.head};vertical-align:top;">${v}</td></tr>`;
    const btn = (href, label, primary) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="display:inline-table;margin:0 8px 10px 0;"><tr><td align="center" bgcolor="${primary ? T.head : T.body}" style="border-radius:999px;border:1px solid ${primary ? T.head : T.line2};">
      <!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" href="${href}" style="height:48px;v-text-anchor:middle;width:230px;" arcsize="50%" ${primary ? `fillcolor="${T.head}" stroked="f"` : `fillcolor="${T.body}" strokecolor="${T.line2}"`}><center style="color:${primary ? T.body : T.head};font-family:Arial,sans-serif;font-size:14px;">${label}</center></v:roundrect><![endif]-->
      <!--[if !mso]><!--><a href="${href}" target="_blank" style="display:inline-block;padding:15px 26px;font-family:${font};font-size:14px;line-height:18px;font-weight:500;color:${primary ? T.body : T.head};text-decoration:none;border-radius:999px;">${label} &rarr;</a><!--<![endif]-->
    </td></tr></table>`;

    return `<!doctype html>
<html lang="en-ZA" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="color-scheme" content="${T.scheme}"><meta name="supported-color-schemes" content="${T.scheme}">
<title>${e(subject(b))}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<!--[if !mso]><!--><link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@300;500&family=Inter+Tight:wght@400;500&family=JetBrains+Mono&display=swap" rel="stylesheet"><!--<![endif]-->
<style>
  body,table,td,a{-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}table,td{mso-table-lspace:0;mso-table-rspace:0}img{-ms-interpolation-mode:bicubic;border:0;outline:none;text-decoration:none;display:block}
  a{color:${T.head}}
  @media only screen and (max-width:620px){
    .container{width:100%!important}.px{padding-left:22px!important;padding-right:22px!important}
    .h1{font-size:38px!important;line-height:40px!important}.ref{font-size:30px!important}
    .stack{display:block!important;width:100%!important}.stack-pad{padding:0 0 20px 0!important}
    .hero img{height:auto!important}.kcell{display:block!important;width:100%!important;border-bottom:0!important;padding:14px 0 2px 0!important}.vcell{display:block!important;width:100%!important;padding:0 0 14px 0!important}.outer{padding:0!important}.card-pad{padding-left:18px!important;padding-right:18px!important}
  }
</style>
</head>
<body style="margin:0;padding:0;background:${T.outer};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:${T.outer};">Reservation ${b.ref} confirmed. Drop-off ${e(S.fmtDate(b.date))} at ${S.slotTime(b.slot)}. Track your car live.&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${T.outer}" style="background:${T.outer};">
<tr><td class="outer" align="center" style="padding:32px 12px;">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" class="container" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;background:${T.body};border:1px solid ${T.line};border-radius:3px;overflow:hidden;" bgcolor="${T.body}">

  <tr><td class="px" style="padding:28px 40px 24px 40px;border-bottom:1px solid ${T.line};">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      <td style="vertical-align:middle;"><a href="${abs('/home/')}" target="_blank"><img src="${abs(T.logo)}" width="132" height="47" alt="Argentum Bespoke Motorworks" style="width:132px;height:auto;"></a></td>
      <td align="right" style="vertical-align:middle;${lab()}">Reservation<br><span style="color:${T.accentInk};">&#9679;</span> <span style="color:${T.head};">Confirmed</span></td>
    </tr></table>
  </td></tr>

  <tr><td class="hero" style="padding:0;"><img src="${img}" width="600" alt="${e((d.svc && d.svc.name ? d.svc.name : 'Argentum Bespoke Motorworks') + ', illustrative image')}" style="width:100%;max-width:600px;height:auto;max-height:380px;object-fit:cover;"></td></tr>

  <tr><td class="px" style="padding:44px 40px 8px 40px;">
    <p style="margin:0 0 18px 0;${lab()}"><span style="color:${T.accentInk};">01</span> &nbsp;&mdash;&nbsp; Your reservation</p>
    <h1 class="h1" style="margin:0;font-family:${serif};font-size:46px;line-height:48px;letter-spacing:-1.4px;color:${T.head};font-weight:500;">Hi ${e(d.first)}, your reservation<br><em style="font-style:normal;font-weight:300;color:${T.accentInk};">is confirmed.</em></h1>
    <p style="margin:20px 0 0 0;font-family:${font};font-size:16px;line-height:26px;color:${T.text};">Thank you for trusting us with your ${e(d.v.make || 'vehicle')}. Everything you need is below. Reply to this email or WhatsApp us to change anything.</p>
  </td></tr>

  <tr><td class="px" style="padding:30px 40px 8px 40px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${T.card}" style="background:${T.card};border:1px solid ${T.line};border-radius:3px;">
      <tr><td class="card-pad" style="padding:24px 26px 4px 26px;">
        <p style="margin:0;${lab()}">Booking reference</p>
        <p class="ref" style="margin:8px 0 12px 0;font-family:${serif};font-size:36px;line-height:40px;letter-spacing:1px;color:${T.head};font-weight:300;">${b.ref}</p>
      </td></tr>
      <tr><td class="card-pad" style="padding:0 26px 8px 26px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid ${T.line};">
          ${row('Vehicle', `${e(d.v.make || '')} ${e(d.v.model || '')}${d.v.year ? ` <span style="color:${T.muted};">· ${d.v.year}</span>` : ''}${d.v.colour ? `<br><span style="color:${T.muted};font-size:13px;">${e(d.v.colour)}${d.v.reg ? ' · ' + e(d.v.reg) : ''}</span>` : ''}`)}
          ${row('Services', svcLine)}
          ${row('Drop-off', `${e(S.fmtDate(b.date))}<br><span style="color:${T.muted};font-size:13px;">${b.slot === 'afternoon' ? 'Afternoon' : 'Morning'} slot · arrive from ${S.slotTime(b.slot)}</span>`)}
          ${row('Est. hand-back', e(S.fmtDate(d.hand)))}
          ${d.fleet ? row('Courtesy car', `${e(d.fleet.name)}<br><span style="color:${T.muted};font-size:13px;">No deposit · from ${AG.fmt(d.fleet.rate)}/day excl. VAT</span>`) : ''}
          ${row('Total', `<span style="font-family:${serif};font-size:26px;line-height:30px;font-weight:300;letter-spacing:-.5px;">${totalTxt}</span><br><span style="color:${T.muted};font-size:13px;">${totalNote}</span>`, true)}
        </table>
      </td></tr>
    </table>
  </td></tr>

  <tr><td class="px" align="left" style="padding:26px 40px 6px 40px;">
    ${btn(track, 'Track your car live', true)}${btn(B.maps, 'Open in Maps', false)}
  </td></tr>

  <tr><td class="px" style="padding:24px 40px 8px 40px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid ${T.line};"><tr>
      ${[['01', 'Drop-off', `Unit 11, Flamingo Business Park. Bring your keys${d.fleet ? ' and licence for your courtesy car' : ''}.`], ['02', 'Live updates', 'A photo and a message at every stage, in My Garage and on WhatsApp.'], ['03', 'Hand-back', 'Inspected under the lights, with your 1-year warranty certificate.']].map(([n, h, t]) => `<td class="stack stack-pad" width="33%" style="vertical-align:top;padding:22px 14px 0 0;"><p style="margin:0 0 10px 0;${lab(T.accentInk)}">${n}</p><p style="margin:0 0 6px 0;font-family:${serif};font-size:20px;line-height:24px;color:${T.head};font-weight:300;">${h}</p><p style="margin:0;font-family:${font};font-size:13px;line-height:20px;color:${T.text};">${t}</p></td>`).join('')}
    </tr></table>
  </td></tr>

  <tr><td class="px" style="padding:30px 40px 8px 40px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid ${T.line};"><tr><td style="padding-top:28px;">
      <p style="margin:0 0 10px 0;${lab()}">Aftercare preview</p>
      <p style="margin:0 0 16px 0;font-family:${serif};font-size:26px;line-height:30px;color:${T.head};font-weight:300;">Keep it in <em style="font-style:normal;">showroom condition.</em></p>
      ${tips.map((t, k) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td width="34" style="vertical-align:top;padding:4px 0 10px 0;${lab(T.accentInk)}">0${k + 1}</td><td style="vertical-align:top;padding:2px 0 10px 0;font-family:${font};font-size:14px;line-height:22px;color:${T.text};">${t}</td></tr></table>`).join('')}
      <p style="margin:8px 0 0 0;font-family:${font};font-size:14px;line-height:22px;"><a href="${abs('/warranty-aftercare/#' + (GUIDE[b.service] || 'ppf'))}" target="_blank" style="color:${T.head};text-decoration:underline;">Read the full aftercare guide</a> <span style="color:${T.muted};">· 1-year warranty on every service</span></p>
    </td></tr></table>
  </td></tr>

  <tr><td class="px" style="padding:32px 40px 36px 40px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${T.card}" style="background:${T.card};border:1px solid ${T.line};border-radius:3px;"><tr>
      <td class="stack stack-pad" width="55%" style="padding:22px 24px;vertical-align:top;font-family:${font};font-size:13px;line-height:21px;color:${T.text};">
        <p style="margin:0 0 8px 0;${lab()}">The workshop</p>
        <a href="${B.maps}" target="_blank" style="color:${T.head};text-decoration:none;">83 Intersite Avenue, Unit 11<br>Flamingo Business Park, Durban, 4001</a>
      </td>
      <td class="stack stack-pad" width="45%" style="padding:22px 24px;vertical-align:top;font-family:${font};font-size:13px;line-height:21px;color:${T.text};">
        <p style="margin:0 0 8px 0;${lab()}">Contact</p>
        <a href="tel:${B.phoneIntl}" style="color:${T.head};text-decoration:none;">${B.phone}</a><br>
        Bookings <a href="tel:${B.bookings[0].replace(/\s/g, '')}" style="color:${T.head};text-decoration:none;">${B.bookings[0]}</a><br>
        <a href="mailto:${B.email}" style="color:${T.head};text-decoration:none;">${B.email}</a><br>
        <a href="https://wa.me/${B.whatsapp}" target="_blank" style="color:${T.head};text-decoration:underline;">WhatsApp the workshop</a>
      </td>
    </tr></table>
  </td></tr>

  <tr><td class="px" align="center" style="padding:24px 40px 30px 40px;border-top:1px solid ${T.line};font-family:${font};font-size:12px;line-height:19px;color:${T.muted};">
    You are receiving this because you reserved a slot with ${B.name}.<br>
    <a href="${abs('/my-garage/')}" target="_blank" style="color:${T.muted};text-decoration:underline;">Manage your booking</a> &nbsp;·&nbsp; <a href="${abs('/privacy-policy/')}" target="_blank" style="color:${T.muted};text-decoration:underline;">Privacy</a> &nbsp;·&nbsp; <a href="${abs('/terms/')}" target="_blank" style="color:${T.muted};text-decoration:underline;">Terms</a>
    <p style="margin:16px 0 0 0;${lab()}font-size:10px;">Made with 🧡 by Pixel Code</p>
  </td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>`;
  }

  window.AGEmail = { build, subject };

  /* ---------------- preview page ---------------- */
  const $ = (s) => document.querySelector(s); const $$ = (s) => Array.from(document.querySelectorAll(s));
  if (!$('#ep')) return;
  const base = location.origin;
  const params = new URLSearchParams(location.search);
  const pick = (r) => S.bookingByRef(r) || S.all('bookings').slice(-1)[0];
  let b = pick(params.get('ref'));
  if (!b) { $('#epSubject').textContent = 'No bookings yet. Email previews appear once a booking exists.'; return; }
  let theme = params.get('theme') || (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
  let width = params.get('w') === 'mobile' ? 'mobile' : 'desktop';

  const opts = S.all('bookings').filter((x) => x.status !== 'cancelled').slice().reverse();
  $('#epRef').innerHTML = opts.map((x) => `<option value="${x.ref}" ${x.ref === b.ref ? 'selected' : ''}>${x.ref} · ${e(S.vehicleName(x.vehicle))}</option>`).join('');

  const frame = $('#ep');
  function fit() { try { const d = frame.contentDocument; if (d && d.body) { frame.style.height = Math.max(600, d.documentElement.scrollHeight) + 'px'; if (window.AGUI) AGUI.refreshScroll(); } } catch (er) {} }
  function render() {
    frame.srcdoc = build(b, theme, base);
    frame.onload = () => { fit(); setTimeout(fit, 400); try { frame.contentDocument.querySelectorAll('img').forEach((im) => im.addEventListener('load', fit)); } catch (er) {} };
    const d = data(b);
    $('#epSubject').textContent = subject(b);
    $('#epTo').textContent = `To: ${d.u.name || 'Client'}${d.u.email ? ` <${d.u.email}>` : ''}`;
    $('#epRefLab').textContent = `${b.ref} · ${theme === 'dark' ? 'Dark' : 'Light'} · ${width === 'mobile' ? 'Mobile' : 'Desktop'}`;
    const kv = [['Ref', b.ref], ['Client', d.u.name || '—'], ['Vehicle', S.vehicleName(b.vehicle)], ['Package', d.P.name || '—'], ['Drop-off', S.fmtDate(b.date, { day: 'numeric', month: 'short', year: 'numeric' })], ['Hand-back', S.fmtDate(d.hand, { day: 'numeric', month: 'short', year: 'numeric' })]];
    $('#epKv').innerHTML = kv.map(([k, v]) => `<li><span>${k}</span><span>${e(v)}</span></li>`).join('');
    $('#epTrack').href = S.trackLink(b);
    $$('[data-theme-set]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.themeSet === theme)));
    $$('[data-w]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.w === width)));
    $('#epDevice').classList.toggle('is-mobile', width === 'mobile');
    const u = new URL(location.href); u.searchParams.set('ref', b.ref); history.replaceState(null, '', u);
  }
  $('#epRef').addEventListener('change', (ev) => { b = pick(ev.target.value); render(); });
  $$('[data-theme-set]').forEach((x) => x.addEventListener('click', () => { theme = x.dataset.themeSet; render(); }));
  $$('[data-w]').forEach((x) => x.addEventListener('click', () => { width = x.dataset.w; render(); setTimeout(fit, 650); }));
  $('#epDl').addEventListener('click', () => {
    const html = build(b, theme, base);
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `argentum-confirmation-${b.ref}-${theme}.html`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    window.AGUI && AGUI.toast('Email downloaded', `${b.ref} · ${theme} version, with absolute image links.`);
  });
  addEventListener('resize', fit);
  S.on('*', () => { const nb = S.bookingByRef(b.ref); if (nb) { b = nb; render(); } });
  render();
})();
