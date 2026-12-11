/* ==========================================================================
   ARGENTUM PREMIUM: Login · Register · first-time owner setup.
   Sign-in is email or mobile plus password. Password resets go through the
   workshop (WhatsApp, email or phone) until the WordPress backend sends codes.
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
    if (/^\/my-garage\//.test(next) && u.role !== 'client') return homeFor(u);
    if (/^\/command-centre\//.test(next) && u.role === 'client') return homeFor(u);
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

  /* ---------- signed-in banner ---------- */
  function signedBanner() {
    const u = S.session(); const box = $('#signedIn'); if (!box) return;
    if (!u) { box.innerHTML = ''; return; }
    box.innerHTML = `<div class="signed"><span class="pt-av">${esc(initials(u.name))}</span><div>Signed in as<b>${esc(u.name)}</b></div><a class="btn btn--sm btn--primary" href="${homeFor(u)}">My Garage ${AGUI.I.arrow}</a><button class="btn btn--sm" type="button" id="soBtn">Sign out</button></div>`;
    $('#soBtn').addEventListener('click', async () => { await S.logout(); signedBanner(); toast('Signed out', 'See you soon.'); });
  }

  /* ---------- flash messages ---------- */
  function flash(msg) { const f = $('#flash'); if (f) f.innerHTML = msg ? `<div class="flash" role="status"><i></i><span>${msg}</span></div>` : ''; }

  /* ======================= LOGIN ======================= */
  if (page === 'login') {
    signedBanner(); S.on('auth', signedBanner);
    if (qs.get('signedout')) flash('You have been signed out. Your garage is safe with us.');
    else if (qs.get('reset')) flash('Password updated. Sign in with your new password.');
    else if (next) flash('Please sign in to continue to My Garage.');
    $$('a[href="/register/"], a[href="/forgot-password/"]').forEach((a) => { if (next) a.href += `?next=${encodeURIComponent(next)}`; });

    const pwForm = $('#pwForm');
    pwForm.addEventListener('submit', (e) => {
      e.preventDefault(); err(pwForm, '');
      const id = norm($('#lgId').value), pw = $('#lgPw').value;
      if (!id) { err(pwForm, 'Enter your email address or mobile number.'); $('#lgId').focus(); return; }
      if (!pw) { err(pwForm, 'Enter your password.'); $('#lgPw').focus(); return; }
      const btn = pwForm.querySelector('[type=submit]'); busy(btn, true, 'Signing in…');
      setTimeout(async () => {
        const u = await S.login(id, pw);
        if (!u) { busy(btn, false); err(pwForm, 'That email/mobile and password don’t match. <a class="link-u" href="/forgot-password/">Forgot your password?</a>'); $('#lgPw').select(); return; }
        toast(`Welcome back, ${u.name.split(' ')[0]}`, u.role === 'client' ? 'Opening My Garage…' : 'Opening the Command Centre…');
        setTimeout(() => go(u), 450);
      }, 300);
    });

    /* first visit on the workshop's device: create the owner (admin) account */
    const box = $('#ownerSetup');
    if (box && !S.hasAdmin()) {
      box.innerHTML = `<div style="margin-top:28px;padding:22px;border:1px solid var(--line);border-radius:18px">
        <span class="mono">Workshop owner · first-time setup</span>
        <h2 class="h3" style="margin:10px 0 6px">Create the owner account</h2>
        <p class="muted" style="margin:0 0 16px">No admin account exists on this device yet. The owner creates it once, then adds the team from Settings.</p>
        <form id="ownForm" class="fstack" novalidate>
          <label class="field"><span>Full name</span><input class="input" id="owName" autocomplete="name" placeholder="First and last name"></label>
          <label class="field"><span>Email</span><input class="input" id="owEmail" type="email" autocomplete="email" placeholder="you@argentumbespoke.co.za"></label>
          <label class="field"><span>Mobile</span><input class="input" id="owMobile" type="tel" autocomplete="tel" placeholder="073 810 4496"></label>
          <div class="field"><label for="owPw">Password</label><div class="pw-wrap"><input class="input" id="owPw" type="password" autocomplete="new-password" placeholder="At least 10 characters"><button type="button" class="pw-eye" aria-pressed="false" aria-label="Show password">Show</button></div></div>
          <p class="ferr" aria-live="assertive"></p>
          <button class="btn btn--lg btn--block" type="submit"><span>Create owner account</span></button>
        </form></div>`;
      const f = $('#ownForm');
      $$('.pw-eye', f).forEach((b) => b.addEventListener('click', () => { const i = b.parentElement.querySelector('input'); const show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.textContent = show ? 'Hide' : 'Show'; }));
      f.addEventListener('submit', (e) => {
        e.preventDefault(); err(f, '');
        const name = norm($('#owName').value), email = norm($('#owEmail').value), mobile = norm($('#owMobile').value), pw = $('#owPw').value;
        if (name.split(/\s+/).length < 2) { err(f, 'Enter your first and last name.'); return; }
        if (!isEmail(email)) { err(f, 'Enter a valid email address.'); return; }
        if (!isMobile(mobile)) { err(f, 'Enter a South African mobile number.'); return; }
        if (pw.length < 10) { err(f, 'Choose a password of at least 10 characters.'); return; }
        const r = S.createOwner({ name, email, mobile, password: pw });
        if (r.error) { err(f, esc(r.error)); return; }
        toast(`Welcome, ${name.split(' ')[0]}`, 'Owner account created. Opening the Command Centre…');
        setTimeout(() => { location.href = '/command-centre/'; }, 500);
      });
    }
  }

  /* ======================= FORGOT PASSWORD ======================= */
  if (page === 'forgot-password') {
    const lede = $('.auth__card .lede');
    if (lede && S.lostPassword) {
      lede.textContent = 'Enter the email or mobile number on your account and we will email you a link to choose a new password.';
      const f = document.createElement('form'); f.className = 'fstack'; f.id = 'fpForm'; f.noValidate = true; f.style.marginBottom = '22px';
      f.innerHTML = `<label class="field"><span>Email or mobile</span><input class="input" id="fpId" autocomplete="username" placeholder="you@email.com or 072 555 0142"></label>
        <p class="ferr" aria-live="assertive"></p>
        <button class="btn btn--lg btn--block" type="submit"><span>Email me a reset link</span></button>
        <p class="muted" style="margin:6px 0 0">No email on your account? Message the workshop instead:</p>`;
      lede.after(f);
      f.addEventListener('submit', async (e) => {
        e.preventDefault(); err(f, '');
        const id = norm($('#fpId').value); if (!id) { err(f, 'Enter your email address or mobile number.'); $('#fpId').focus(); return; }
        const btn = f.querySelector('[type=submit]'); busy(btn, true, 'Sending…');
        await S.lostPassword(id); busy(btn, false);
        f.innerHTML = `<div class="flash" role="status"><i></i><span>If an account matches <b>${esc(id)}</b>, a reset link is on its way to its email address. Check your spam folder if it hasn't arrived in a few minutes.</span></div>`;
      });
    }
  }

  /* ======================= REGISTER ======================= */
  if (page === 'register') {
    signedBanner(); S.on('auth', signedBanner);
    if (next) $$('a[href="/login/"]').forEach((a) => (a.href += `?next=${encodeURIComponent(next)}`));
    const form = $('#regForm');
    form.addEventListener('submit', (e) => {
      e.preventDefault(); err(form, '');
      const name = norm($('#rgName').value), mobile = norm($('#rgMobile').value), email = norm($('#rgEmail').value), pw = $('#rgPw').value;
      const bad = (msg, el) => { err(form, msg); if (el) { el.focus(); el.setAttribute('aria-invalid', 'true'); } };
      $$('[aria-invalid]', form).forEach((x) => x.removeAttribute('aria-invalid'));
      if (name.split(/\s+/).length < 2) return bad('Please enter your first and last name.', $('#rgName'));
      if (!isMobile(mobile)) return bad('Enter a South African mobile number, e.g. 072 555 0142.', $('#rgMobile'));
      if (!isEmail(email)) return bad('Enter a valid email address.', $('#rgEmail'));
      if (S.userByContact(email) || S.userByContact(mobile)) return bad('An account with this email or mobile already exists. <a class="link-u" href="/login/">Sign in</a> or <a class="link-u" href="/forgot-password/">reset your password</a>.', $('#rgEmail'));
      if (pw.length < 8) return bad('Choose a password of at least 8 characters.', $('#rgPw'));
      if (!$('#rgPopia').checked) return bad('Please accept the privacy notice so we can look after your details under POPIA.', $('#rgPopia'));
      const btn = form.querySelector('[type=submit]'); busy(btn, true, 'Creating your garage…');
      setTimeout(async () => {
        const r = await S.register({ name, mobile, email, password: pw, marketing: $('#rgMkt').checked });
        if (r.error) { busy(btn, false); err(form, esc(r.error) + ' <a class="link-u" href="/login/">Sign in instead</a>.'); return; }
        toast(`Welcome to Argentum, ${name.split(' ')[0]}`, 'Your garage is ready.');
        setTimeout(() => { location.href = '/my-garage/?welcome=1'; }, 500);
      }, 300);
    });
  }
})();
