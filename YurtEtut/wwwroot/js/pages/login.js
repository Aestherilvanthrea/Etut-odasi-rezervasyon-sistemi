(function (global) {
  'use strict';

  if (global.YurtLayout.redirectIfAuthenticated()) return;

  const logoWrap = document.getElementById('auth-logo-wrap');
  if (logoWrap) logoWrap.innerHTML = global.YurtFloorPlan.renderBrandLogo(104);

  const form = document.getElementById('login-form');
  const usernameInput = document.getElementById('auth-username');
  const passwordInput = document.getElementById('auth-password');
  const usernameLabel = document.getElementById('auth-username-label');
  const subTitle = document.getElementById('auth-sub');
  const togglePwBtn = document.getElementById('toggle-pw-btn');
  const errorBox = document.getElementById('auth-error-box');
  const errorText = document.getElementById('auth-error-text');
  const submitBtn = document.getElementById('login-submit-btn');

  let currentRoleTab = 'student';

  function updateLockState() {
    const lockInfo = global.YurtStore.getAuthLockStatus(usernameInput.value);
    if (lockInfo.locked) {
      showError('Hesabınız 15 dakika süreyle kilitlendi.');
      submitBtn.disabled = true;
    } else {
      submitBtn.disabled = false;
    }
  }

  function showError(msg) {
    if (!msg) {
      errorBox.hidden = true;
      errorText.textContent = '';
      passwordInput.classList.remove('error');
      return;
    }
    errorBox.hidden = false;
    errorText.textContent = msg;
    passwordInput.classList.add('error');
  }

  function redirectAfterLogin(user) {
    global.YurtLayout.showToast(`Hoş geldin, ${user.name}!`, 'success');
    const target = user.role === 'admin' ? 'admin/overview.html' : 'student/home.html';
    window.location.href = target;
  }

  document.querySelectorAll('.role-switch-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      currentRoleTab = btn.dataset.role;
      document.querySelectorAll('.role-switch-btn').forEach(b => b.classList.toggle('active', b === btn));
      const isAdmin = currentRoleTab === 'admin';
      subTitle.textContent = isAdmin
        ? 'Yurt görevlisi hesabınla yönetim paneline giriş yap'
        : 'Öğrenci numaran ve şifrenle giriş yap';
      usernameLabel.textContent = isAdmin ? 'Görevli Kullanıcı Adı' : 'Öğrenci numarası';
      usernameInput.placeholder = isAdmin ? 'gorevli' : '240710666';
      usernameInput.value = isAdmin ? 'gorevli' : '240710666';
      passwordInput.value = '';
      showError('');
      updateLockState();
    });
  });

  togglePwBtn.addEventListener('click', () => {
    const showing = passwordInput.type === 'text';
    passwordInput.type = showing ? 'password' : 'text';
    togglePwBtn.textContent = showing ? '👁️' : '🙈';
  });

  usernameInput.addEventListener('input', () => {
    showError('');
    updateLockState();
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const res = await global.YurtStore.login(usernameInput.value, passwordInput.value);
    if (!res.ok) {
      showError(res.message);
      if (res.locked) submitBtn.disabled = true;
      return;
    }
    redirectAfterLogin(res.user);
  });

  document.querySelectorAll('[data-quick-user]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const res = await global.YurtStore.login(btn.dataset.quickUser, btn.dataset.quickPass);
      if (!res.ok) {
        showError(res.message);
        if (res.locked) submitBtn.disabled = true;
        return;
      }
      redirectAfterLogin(res.user);
    });
  });

  updateLockState();
  global.YurtStore.hydrateRemote();
})(window);
