/* ==========================================================================
   ARGENTUM PREMIUM: Login · Register · Forgot password (ported from the first site)
   One-time codes are simulated in this demo: the code is shown in a toast
   (labelled demo) instead of being sent by WhatsApp / email.
   ========================================================================== */
(function () {
  const S = window.AGStore; const { $, $$, esc, ic, safeNext, homeFor, initials } = window.AGP;
  const page = document.body.dataset.page;
  const qs = new URLSearchParams(location.search);
  const next = safeNext(qs.get('next'));
  const toast = (a, b, ms) => AGUI.toast(a, b, ms);
  const norm = (s) => String(s || '').trim();
  const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(norm(s));
  const isMobile = (s) => /^(\+?27|0)\d{9}$/.test(norm(s).replace(/[\s-]/g, ''));

  function dest(u) {
    if (!next) return homeFor(u);
    if (/^my-garage/.test(next) && u.role !== 'client') return homeFor(u);
    if (/^command-centre/.test(next) && u.role === 'client') return homeFor(u);
    return next;
  }
  function go(u, extra) { const d = dest(u); location.href = d + (extra && !d.includes('?') && !d.includes('#') ? extra : ''); }
  function err(form, msg) { const e = form.querySelector('.ferr'); if (e) { e.innerHTML = msg || ''; if (msg) e.setAttribute('role', 'alert'); } }
  function busy(btn, on, label) { if (!btn) return; if (on) { btn.dataset.l = btn.innerHTML; btn.innerHTML = label || 'One moment…'; btn.disabled = true; } else { btn.innerHTML = btn.dataset.l || btn.innerHTML; btn.disabled = false; } }

  /* ---------- password show/hide + meter ---------- */
  $$('.pw-eye').forEach((b) => b.addEventListener('click', () => {
    const i = b.parentElement.querySelector('input'); const show = i.type === 'password';
    i.type = show ? 'text' : 'password'; b.textContent = show ? 'Hide' : 'Show'; b.setAttribute('aria-pressed', show);
  }));
  $$('[data-meter]').forEach((inp) => {
    const m = document.getElementById(inp.dataset.meter); const lab = document.getElementById(inp.dataset.meter + 'L');
    inp.addEventListener('input', () => {
      const v = inp.value; let s = 0; if (v.length >= 8) s++; if (/[A-Z]/.test(v) && /[a-z]/.test(v)) s++; if (/\d/.test(v)) s++; if (/[^A-Za-z0-9]/.test(v) || v.length >= 14) s++;
      if (!v) s = 0; m.dataset.s = s; if (lab) lab.textContent = v ? ['Too short', 'Weak', 'Fair', 'Strong', 'Excellent'][s] : 'At least 8 characters';
    });
  });

  /* ---------- segmented tabs ---------- */
  function seg(root, onChange) {
    const btns = $$('button', root);
    btns.forEach((b) => b.addEventListener('click', () => { btns.forEach((x) => x.setAttribute('aria-pressed', x === b)); onChange(b.dataset.v); }));
    root.addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      const i = btns.indexOf(document.activeElement); if (i < 0) return;
      const n = btns[(i + (e.key === 'ArrowRight' ? 1 : -1) + btns.length) % btns.length]; n.focus(); n.click();
    });
    return () => (btns.find((b) => b.getAttribute('aria-pressed') === 'true') || btns[0]).dataset.v;
  }

  /* ---------- one-time code (simulated) ---------- */
  let pending = null; // { code, at, channel, to }
  function sendCode(channel, to, silent) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    pending = { code, at: Date.now(), channel, to };
    if (!silent) toast(`Demo code: ${code}`, `In production this arrives by ${channel === 'email' ? 'email' : 'WhatsApp'} to ${esc(to)}. Nothing was sent in this demo.`, 12000);
    return code;
  }
  function checkCode(v) { return pending && Date.now() - pending.at < 10 * 60 * 1000 && v === pending.code; }
  function otp(root, onComplete) {
    const ins = $$('input', root);
    const val = () => ins.map((i) => i.value).join('');
    ins.forEach((inp, i) => {
      inp.addEventListener('input', () => {
        inp.value = inp.value.replace(/\D/g, '').slice(-1);
        if (inp.value && ins[i + 1]) ins[i + 1].focus();
        if (val().length === 6) onComplete(val());
      });
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !inp.value && ins[i - 1]) { ins[i - 1].focus(); ins[i - 1].value = ''; }
        if (e.key === 'ArrowLeft' && ins[i - 1]) ins[i - 1].focus();
        if (e.key === 'ArrowRight' && ins[i + 1]) ins[i + 1].focus();
      });
      inp.addEventListener('paste', (e) => {
        const t = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6); if (!t) return;
        e.preventDefault(); t.split('').forEach((c, k) => { if (ins[k]) ins[k].value = c; }); (ins[t.length] || ins[5]).focus();
        if (t.length === 6) onComplete(t);
      });
    });
    return { clear: () => { ins.forEach((i) => (i.value = '')); ins[0].focus(); }, fill: (c) => { c.split('').forEach((d, k) => (ins[k].value = d)); onComplete(c); }, focus: () => ins[0].focus(), value: val };
  }
  function cooldown(btn, secs = 30) {
    let n = secs; btn.disabled = true; const base = btn.dataset.base || btn.textContent; btn.dataset.base = base;
    const t = setInterval(() => { n--; btn.textContent = n > 0 ? `${base} in ${n}s` : base; if (n <= 0) { clearInterval(t); btn.disabled = false; } }, 1000);
    btn.textContent = `${base} in ${n}s`;
  }
  const otpHTML = (id) => `<div class="otp" id="${id}" role="group" aria-label="6-digit code">${Array.from({ length: 6 }, (_, i) => `<input inputmode="numeric" pattern="[0-9]*" maxlength="1" aria-label="Digit ${i + 1}" ${i === 0 ? 'autocomplete="one-time-code"' : 'autocomplete="off"'}>`).join('')}</div>`;
  ['cdOtp', 'regOtp', 'fgOtp'].forEach((id) => { const el = document.getElementById(id); if (el) el.outerHTML = otpHTML(id); });

  /* ---------- signed-in banner ---------- */
  function signedBanner() {
    const u = S.session(); const box = $('#signedIn'); if (!box) return;
    if (!u) { box.innerHTML = ''; return; }
    box.innerHTML = `<div class="signed"><span class="pt-av">${esc(initials(u.name))}</span><div>Signed in as<b>${esc(u.name)}</b></div><a class="btn btn--sm btn--primary" href="${homeFor(u)}">My Garage ${AGUI.I.arrow}</a><button class="btn btn--sm" type="button" id="soBtn">Sign out</button></div>`;
    $('#soBtn').addEventListener('click', () => { S.logout(); signedBanner(); toast('Signed out', 'See you soon.'); });
  }

  /* ---------- flash messages ---------- */
  function flash(msg) { const f = $('#flash'); if (f) f.innerHTML = msg ? `<div class="flash" role="status"><i></i><span>${msg}</span></div>` : ''; }

  /* ======================= LOGIN ======================= */
  if (page === 'login') {
    signedBanner(); S.on('auth', signedBanner);
    if (qs.get('signedout')) flash('You have been signed out. Your garage is safe with us.');
    else if (qs.get('reset')) flash('Password updated — sign in with your new password.');
    else if (next) flash(`Please sign in to continue to ${'My Garage'}.`);
    $$('a[href="register.html"], a[href="forgot-password.html"]').forEach((a) => { if (next) a.href += `?next=${encodeURIComponent(next)}`; });

    const pwForm = $('#pwForm'), codeForm = $('#codeForm');
    seg($('#loginMode'), (v) => { pwForm.hidden = v !== 'pw'; codeForm.hidden = v !== 'code'; (v === 'pw' ? $('#lgId') : $('#cdId')).focus(); });

    pwForm.addEventListener('submit', (e) => {
      e.preventDefault(); err(pwForm, '');
      const id = norm($('#lgId').value), pw = $('#lgPw').value;
      if (!id) { err(pwForm, 'Enter your email address or mobile number.'); $('#lgId').focus(); return; }
      if (!pw) { err(pwForm, 'Enter your password.'); $('#lgPw').focus(); return; }
      const btn = pwForm.querySelector('[type=submit]'); busy(btn, true, 'Signing in…');
      setTimeout(() => {
        const u = S.login(id, pw);
        if (!u) { busy(btn, false); err(pwForm, 'That email/mobile and password don’t match. <a class="link-u" href="forgot-password.html">Reset your password</a> or use a one-time code.'); $('#lgPw').select(); return; }
        toast(`Welcome back, ${u.name.split(' ')[0]}`, 'Opening My Garage…');
        setTimeout(() => go(u), 450);
      }, 380);
    });

    // passwordless
    const step1 = $('#cdStep1'), step2 = $('#cdStep2'); let cdUser = null;
    const getCh = seg($('#cdCh'), () => {});
    const o = otp($('#cdOtp'), (v) => verify(v));
    function verify(v) {
      err(codeForm, '');
      if (!checkCode(v)) { err(codeForm, 'That code isn’t right or has expired. Check the latest code and try again.'); o.clear(); return; }
      const u = S.loginWithCode(cdUser.email || cdUser.mobile);
      toast(`Welcome back, ${u.name.split(' ')[0]}`, 'Verified with a one-time code.'); setTimeout(() => go(u), 450);
    }
    codeForm.addEventListener('submit', (e) => {
      e.preventDefault(); err(codeForm, '');
      if (!step2.hidden) { verify(o.value()); return; }
      const id = norm($('#cdId').value);
      if (!id) { err(codeForm, 'Enter your email address or mobile number.'); $('#cdId').focus(); return; }
      cdUser = S.userByContact(id);
      if (!cdUser) { err(codeForm, 'We couldn’t find an account for that email or mobile. <a class="link-u" href="register.html">Create one</a> — it takes a minute.'); return; }
      const ch = getCh(); const to = ch === 'email' ? cdUser.email : cdUser.mobile;
      sendCode(ch, to);
      $('#cdTo').textContent = `${ch === 'email' ? 'Email' : 'WhatsApp'} · ${to}`;
      step1.hidden = true; step2.hidden = false; codeForm.querySelector('[type=submit]').textContent = 'Verify & sign in'; o.focus(); cooldown($('#cdResend'));
    });
    $('#cdResend').addEventListener('click', () => { const ch = getCh(); sendCode(ch, ch === 'email' ? cdUser.email : cdUser.mobile); o.clear(); cooldown($('#cdResend')); });
    $('#cdBack').addEventListener('click', () => { step1.hidden = false; step2.hidden = true; codeForm.querySelector('[type=submit]').textContent = 'Send my code'; err(codeForm, ''); $('#cdId').focus(); });
    $('#cdFill').addEventListener('click', () => pending && o.fill(pending.code));

    // demo access
    $$('[data-demo]').forEach((b) => b.addEventListener('click', () => {
      $$('#loginMode button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.v === 'pw')); pwForm.hidden = false; codeForm.hidden = true;
      $('#lgId').value = b.dataset.demo; $('#lgPw').value = 'argentum'; err(pwForm, '');
      const s = pwForm.querySelector('[type=submit]'); s.focus({ preventScroll: true });
      s.classList.remove('is-cue'); void s.offsetWidth; s.classList.add('is-cue');
      toast('Demo account filled', `${b.dataset.role} · press Sign in to continue.`, 3000);
    }));
  }

  /* ======================= REGISTER ======================= */
  if (page === 'register') {
    signedBanner(); S.on('auth', signedBanner);
    if (next) $$('a[href="login.html"]').forEach((a) => (a.href += `?next=${encodeURIComponent(next)}`));
    const form = $('#regForm'); let mode = 'pw';
    seg($('#regMode'), (v) => { mode = v; $('#regPwWrap').hidden = v !== 'pw'; $('#regChWrap').hidden = v !== 'code'; form.querySelector('[type=submit]').innerHTML = v === 'pw' ? `Create my account ${AGUI.I.arrow}` : `Send my code ${AGUI.I.arrow}`; });
    const getCh = seg($('#regCh'), () => {});
    const stepA = $('#regA'), stepB = $('#regB'); let data = null;
    const o = otp($('#regOtp'), (v) => verify(v));
    function finish() {
      const r = S.register(data);
      if (r.error) { err(form, esc(r.error) + ' <a class="link-u" href="login.html">Sign in instead</a>.'); stepA.hidden = false; stepB.hidden = true; return; }
      toast(`Welcome to Argentum, ${data.name.split(' ')[0]}`, 'Your garage is ready.');
      setTimeout(() => { location.href = 'my-garage.html?welcome=1'; }, 500);
    }
    function verify(v) { err(form, ''); if (!checkCode(v)) { err(form, 'That code isn’t right or has expired.'); o.clear(); return; } finish(); }
    form.addEventListener('submit', (e) => {
      e.preventDefault(); err(form, '');
      if (!stepB.hidden) { verify(o.value()); return; }
      const name = norm($('#rgName').value), mobile = norm($('#rgMobile').value), email = norm($('#rgEmail').value), pw = $('#rgPw').value;
      const bad = (msg, el) => { err(form, msg); el && el.focus(); el && el.setAttribute('aria-invalid', 'true'); };
      $$('[aria-invalid]', form).forEach((x) => x.removeAttribute('aria-invalid'));
      if (name.split(/\s+/).length < 2) return bad('Please enter your first and last name.', $('#rgName'));
      if (!isMobile(mobile)) return bad('Enter a South African mobile number, e.g. 072 555 0142.', $('#rgMobile'));
      if (!isEmail(email)) return bad('Enter a valid email address.', $('#rgEmail'));
      if (S.userByContact(email)) return bad('An account with this email already exists. <a class="link-u" href="login.html">Sign in</a> or <a class="link-u" href="forgot-password.html">reset your password</a>.', $('#rgEmail'));
      if (mode === 'pw' && pw.length < 8) return bad('Choose a password of at least 8 characters.', $('#rgPw'));
      if (!$('#rgPopia').checked) return bad('Please accept the privacy notice so we can look after your details under POPIA.', $('#rgPopia'));
      data = { name, mobile, email, password: mode === 'pw' ? pw : undefined, marketing: $('#rgMkt').checked };
      if (mode === 'pw') { busy(form.querySelector('[type=submit]'), true, 'Creating your garage…'); setTimeout(finish, 420); return; }
      const ch = getCh(); const to = ch === 'email' ? email : mobile;
      sendCode(ch, to); $('#regTo').textContent = `${ch === 'email' ? 'Email' : 'WhatsApp'} · ${to}`;
      stepA.hidden = true; stepB.hidden = false; form.querySelector('[type=submit]').innerHTML = `Verify &amp; create account ${AGUI.I.arrow}`; o.focus(); cooldown($('#regResend'));
    });
    $('#regResend').addEventListener('click', () => { const ch = getCh(); sendCode(ch, ch === 'email' ? data.email : data.mobile); o.clear(); cooldown($('#regResend')); });
    $('#regBack').addEventListener('click', () => { stepA.hidden = false; stepB.hidden = true; form.querySelector('[type=submit]').innerHTML = `Send my code ${AGUI.I.arrow}`; });
    $('#regFill').addEventListener('click', () => pending && o.fill(pending.code));
  }

  /* ======================= FORGOT ======================= */
  if (page === 'forgot-password') {
    const form = $('#fgForm'); const A = $('#fgA'), Bs = $('#fgB'), C = $('#fgC'); let who = null;
    const getCh = seg($('#fgCh'), () => {});
    const o = otp($('#fgOtp'), () => { const p = $('#fgPw'); if (p) p.focus(); });
    const submit = form.querySelector('[type=submit]');
    form.addEventListener('submit', (e) => {
      e.preventDefault(); err(form, '');
      if (!A.hidden) {
        const id = norm($('#fgId').value);
        if (!id) { err(form, 'Enter the email address or mobile number on your account.'); $('#fgId').focus(); return; }
        who = S.userByContact(id); const ch = getCh();
        if (who) sendCode(ch, ch === 'email' ? who.email : who.mobile);
        $('#fgTo').textContent = `If an account exists for ${id}, a 6-digit code is on its way by ${ch === 'email' ? 'email' : 'WhatsApp'}.`;
        A.hidden = true; Bs.hidden = false; submit.innerHTML = `Set new password ${AGUI.I.arrow}`; o.focus(); cooldown($('#fgResend'));
        return;
      }
      if (!Bs.hidden) {
        const code = o.value(), pw = $('#fgPw').value, pw2 = $('#fgPw2').value;
        if (code.length < 6) { err(form, 'Enter the 6-digit code.'); o.focus(); return; }
        if (!who || !checkCode(code)) { err(form, 'That code isn’t right or has expired. Request a new one.'); o.clear(); return; }
        if (pw.length < 8) { err(form, 'Choose a password of at least 8 characters.'); $('#fgPw').focus(); return; }
        if (pw !== pw2) { err(form, 'The two passwords don’t match.'); $('#fgPw2').focus(); return; }
        S.setPassword(who.email || who.mobile, pw);
        Bs.hidden = true; C.hidden = false; submit.hidden = true; $('#fgDone').focus();
      }
    });
    $('#fgResend').addEventListener('click', () => { if (who) { const ch = getCh(); sendCode(ch, ch === 'email' ? who.email : who.mobile); } o.clear(); cooldown($('#fgResend')); });
    $('#fgFill').addEventListener('click', () => { if (pending) { o.fill(pending.code); } else toast('No code yet', 'No account matched — try client@argentum.demo in this demo.'); });
  }
})();
