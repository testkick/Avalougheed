/* Ava Lougheed presale — interactions */
(function () {
  const $ = (sel) => document.querySelector(sel);
  const emailRe = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

  /* ---------- smooth scroll ---------- */
  document.querySelectorAll('[data-scroll-email]').forEach((el) =>
    el.addEventListener('click', () =>
      $('#email-anchor').scrollIntoView({ behavior: 'smooth' })
    )
  );

  /* ---------- email capture ---------- */
  const emailForm = $('#email-form');
  const emailInput = $('#email-input');
  const emailSuccess = $('#email-success');
  const emailError = $('#email-error');

  if (emailForm) {
    emailForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      emailError.hidden = true;
      const email = emailInput.value.trim();
      if (!emailRe.test(email)) {
        emailError.textContent = 'Please enter a valid email address.';
        emailError.hidden = false;
        return;
      }
      // Pull spam-protection artefacts: honeypot + Turnstile token
      const hpUrl = document.getElementById('hp-url');
      const tsEl = emailForm.querySelector('[name="cf-turnstile-response"]');
      const turnstileToken = tsEl ? tsEl.value : '';
      const btn = emailForm.querySelector('button');
      btn.disabled = true;
      btn.textContent = '…';
      try {
        const res = await fetch('/api/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email,
            turnstile_token: turnstileToken,
            website: hpUrl ? hpUrl.value : '',
          }),
        });
        if (!res.ok) throw new Error((await res.json()).detail || 'Something went wrong.');
        emailForm.hidden = true;
        emailSuccess.textContent = `You're on the list, ${email} — I'll be in touch. — Ava`;
        emailSuccess.hidden = false;
      } catch (err) {
        emailError.textContent = err.message || 'Something went wrong — please try again.';
        emailError.hidden = false;
        // Reset Turnstile so the user can try again without a full reload
        const widget = emailForm.querySelector('.cf-turnstile');
        if (window.turnstile && widget) {
          try { window.turnstile.reset(widget); } catch (_) {}
        }
        btn.disabled = false;
        btn.textContent = 'Join';
      }
    });
  }

  /* ---------- deposit modal ---------- */
  const modal = $('#deposit-modal');
  if (!modal) return;

  const formView = $('#deposit-form-view');
  const successView = $('#deposit-success-view');
  const nameInput = $('#deposit-name');
  const depEmailInput = $('#deposit-email');
  const sizeSelect = $('#deposit-size');
  const payBtn = $('#pay-button');
  const depError = $('#deposit-error');

  function openModal(showSuccess) {
    formView.hidden = !!showSuccess;
    successView.hidden = !showSuccess;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    if (!showSuccess && nameInput) nameInput.focus();
  }
  function closeModal() {
    modal.hidden = true;
    document.body.style.overflow = '';
  }

  document.querySelectorAll('[data-open-deposit]').forEach((el) =>
    el.addEventListener('click', () => openModal(false))
  );
  document.querySelectorAll('[data-close-deposit]').forEach((el) =>
    el.addEventListener('click', (e) => {
      e.preventDefault();
      closeModal();
      // If the close trigger was the size-help link, scroll the user to the chart.
      if (el.closest('.modal-size-help')) {
        setTimeout(() => {
          const sizing = document.querySelector('.sizing');
          if (sizing) sizing.scrollIntoView({ behavior: 'smooth' });
        }, 150);
      }
    })
  );
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden) closeModal();
  });

  function updatePayButton() {
    const ready = !!(
      nameInput.value.trim() &&
      emailRe.test(depEmailInput.value.trim()) &&
      (sizeSelect ? sizeSelect.value : true)
    );
    payBtn.disabled = !ready;
  }
  if (nameInput) nameInput.addEventListener('input', updatePayButton);
  if (depEmailInput) depEmailInput.addEventListener('input', updatePayButton);
  if (sizeSelect) sizeSelect.addEventListener('change', updatePayButton);

  payBtn.addEventListener('click', async () => {
    depError.hidden = true;
    payBtn.disabled = true;
    payBtn.textContent = 'Redirecting…';
    try {
      const body = {
        name: nameInput.value.trim(),
        email: depEmailInput.value.trim(),
      };
      if (sizeSelect) body.shoe_size = sizeSelect.value;
      const res = await fetch('/api/create-checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Could not start checkout.');
      window.location.href = data.url;
    } catch (err) {
      depError.textContent = err.message || 'Could not start checkout — please try again.';
      depError.hidden = false;
      payBtn.disabled = false;
      payBtn.textContent = 'Continue to secure payment';
    }
  });

  /* ---------- post-checkout confirmation ---------- */
  const params = new URLSearchParams(window.location.search);
  if (params.get('reserved') === '1' && params.get('session_id')) {
    fetch('/api/checkout-status?session_id=' + encodeURIComponent(params.get('session_id')))
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
        if (s && s.paid) {
          const who = s.name ? `, ${s.name}` : '';
          const where = s.email ? ` I'll email ${s.email}` : ` I'll email you`;
          $('#deposit-success-copy').textContent =
            `Thank you${who} — your $25 deposit is confirmed.${where} when it's time to complete your order. — Ava`;
          openModal(true);
        }
      })
      .catch(() => {});
    history.replaceState(null, '', window.location.pathname + '#reserve');
  } else if (params.get('canceled') === '1') {
    history.replaceState(null, '', window.location.pathname + '#reserve');
  }
})();
