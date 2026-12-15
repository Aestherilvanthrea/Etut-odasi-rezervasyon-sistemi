(function (global) {
  'use strict';

  if (global.YurtLayout.redirectIfAuthenticated()) return;

  const logoWrap = document.getElementById('auth-logo-wrap');
  if (logoWrap) logoWrap.innerHTML = global.YurtFloorPlan.renderBrandLogo(96);

  const form = document.getElementById('register-form');
  const errorBox = document.getElementById('reg-error-box');
  const errorText = document.getElementById('reg-error-text');

  function showError(msg) {
    if (!msg) {
      errorBox.hidden = true;
      errorText.textContent = '';
      return;
    }
    errorBox.hidden = false;
    errorText.textContent = msg;
  }

  document.querySelectorAll('[data-toggle-pw]').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.togglePw);
      if (!input) return;
      const showing = input.type === 'text';
      input.type = showing ? 'password' : 'text';
      btn.textContent = showing ? '🙈' : '👁️';
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showError('');

    const fd = new FormData(form);
    const name = String(fd.get('name') || '').trim();
    const studentNo = String(fd.get('studentNo') || '').trim();
    const block = String(fd.get('block') || 'A Blok').trim();
    const room = String(fd.get('room') || '').trim();
    const password = String(fd.get('password') || '');
    const passwordConfirm = String(fd.get('passwordConfirm') || '');

    if (password !== passwordConfirm) {
      showError('Girdiğiniz şifreler birbiriyle eşleşmiyor.');
      return;
    }

    const blockLabel = room ? `${block} · Oda ${room}` : block;
    const res = await global.YurtStore.registerStudent({
      name,
      studentNo,
      block: blockLabel,
      password
    });

    if (!res.ok) {
      showError(res.message);
      return;
    }

    global.YurtLayout.showToast(`Kayıt başarılı! Hoş geldin, ${res.user.name}!`, 'success');
    window.location.href = 'student/home.html';
  });
})(window);
