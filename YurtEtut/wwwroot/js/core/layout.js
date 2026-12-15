(function (global) {
  'use strict';

  function getBasePrefix() {
    const p = window.location.pathname;
    if (p.includes('/student/') || p.includes('/admin/')) {
      return '../';
    }
    return '';
  }

  function pageUrl(relPath) {
    return `${getBasePrefix()}${relPath}`;
  }

  function showToast(message, type = 'info') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }

  function formatCountdown(ms) {
    const safe = Math.max(0, Math.floor(ms / 1000));
    const hrs = Math.floor(safe / 3600);
    const mins = Math.floor((safe % 3600) / 60);
    const secs = safe % 60;
    if (hrs > 0) {
      return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function requireAuth(expectedRole) {
    const state = global.YurtStore.getState();
    if (!state.currentUser) {
      window.location.replace(pageUrl('index.html'));
      return false;
    }
    if (expectedRole && state.currentUser.role !== expectedRole) {
      const target = state.currentUser.role === 'admin'
        ? pageUrl('admin/overview.html')
        : pageUrl('student/home.html');
      window.location.replace(target);
      return false;
    }

    // Sunucu imzalı oturum doğrulaması (localStorage manipülasyonunu engeller)
    if (typeof global.YurtStore.verifySessionRemote === 'function') {
      global.YurtStore.verifySessionRemote().then((res) => {
        if (res.authenticated === false) {
          window.location.replace(pageUrl('index.html'));
          return;
        }
        if (res.authenticated === true && expectedRole && res.user?.role !== expectedRole) {
          const target = res.user.role === 'admin'
            ? pageUrl('admin/overview.html')
            : pageUrl('student/home.html');
          window.location.replace(target);
        }
      });
    }
    return true;
  }

  function redirectIfAuthenticated() {
    const state = global.YurtStore.getState();
    if (!state.currentUser) return false;
    if (typeof global.YurtStore.verifySessionRemote === 'function') {
      global.YurtStore.verifySessionRemote().then((res) => {
        if (res.authenticated === true && res.user) {
          const target = res.user.role === 'admin'
            ? pageUrl('admin/overview.html')
            : pageUrl('student/home.html');
          window.location.replace(target);
        }
      });
      return false;
    }
    const target = state.currentUser.role === 'admin'
      ? pageUrl('admin/overview.html')
      : pageUrl('student/home.html');
    window.location.replace(target);
    return true;
  }

  function renderHeader(state) {
    const { escapeHtml, renderBrandLogo } = global.YurtFloorPlan;
    const user = state.currentUser;
    const isAdmin = user.role === 'admin';
    const unreadCount = state.notifications.filter(n => n.userId === user.id && !n.read).length;

    return `
      <header class="app-header">
        <div class="app-header-inner">
          <a class="brand-row" href="${isAdmin ? pageUrl('admin/overview.html') : pageUrl('student/home.html')}" style="text-decoration:none; color:inherit;">
            ${renderBrandLogo(38)}
            <div class="brand-title">
              <strong>Yurt Etüt Randevu</strong>
              <span>${isAdmin ? 'Yurt Görevlisi Yönetim Paneli' : 'Grup Pentabyte · Öğrenci Portalı'}</span>
            </div>
          </a>

          <div class="header-actions">
            <span class="role-pill ${isAdmin ? 'admin' : ''}">
              ${isAdmin ? '🛡️ Görevli' : `🎓 ${escapeHtml(user.studentNo)}`}
            </span>

            ${!isAdmin ? `
              <button type="button" class="icon-btn" data-layout-action="open-notifications" title="Bildirimler">
                🔔
                ${unreadCount > 0 ? `<span class="notif-badge">${unreadCount}</span>` : ''}
              </button>
            ` : ''}

            <button type="button" class="icon-btn" data-layout-action="logout" title="Çıkış Yap">
              🚪
            </button>
          </div>
        </div>
      </header>
    `;
  }

  function renderNavigation(role, activeNav) {
    const tabs = role === 'admin'
      ? [
          { id: 'overview', icon: '📊', label: 'Genel Bakış', href: pageUrl('admin/overview.html') },
          { id: 'halls', icon: '🪑', label: 'Salon & Masalar', href: pageUrl('admin/halls.html') },
          { id: 'closures', icon: '🔒', label: 'Kapatma & Aralıklar', href: pageUrl('admin/closures.html') },
          { id: 'qrlabels', icon: '🏷️', label: 'QR Etiketler', href: pageUrl('admin/qr-labels.html') },
          { id: 'sessions', icon: '⏱', label: 'Oturumlar', href: pageUrl('admin/sessions.html') },
          { id: 'announcements', icon: '📢', label: 'Duyuru & Arıza', href: pageUrl('admin/announcements.html') },
          { id: 'logs', icon: '📜', label: 'Kayıtlar', href: pageUrl('admin/logs.html') }
        ]
      : [
          { id: 'home', icon: '🏠', label: 'Ana Sayfa', href: pageUrl('student/home.html') },
          { id: 'appointments', icon: '📅', label: 'Randevularım', href: pageUrl('student/appointments.html') },
          { id: 'profile', icon: '👤', label: 'Profil', href: pageUrl('student/profile.html') }
        ];

    const ariaLabel = role === 'admin' ? 'Yönetici menüsü' : 'Öğrenci menüsü';
    const mobileAriaLabel = role === 'admin' ? 'Yönetici alt menü' : 'Öğrenci alt menü';

    return `
      <nav class="desktop-nav-bar" aria-label="${ariaLabel}">
        ${tabs.map(t => `
          <a href="${t.href}" class="nav-tab-btn ${activeNav === t.id ? 'active' : ''}" style="text-decoration:none;">
            <span>${t.icon}</span><span>${t.label}</span>
          </a>
        `).join('')}
      </nav>
      <nav class="mobile-bottom-nav" aria-label="${mobileAriaLabel}">
        ${tabs.map(t => `
          <a href="${t.href}" class="mobile-nav-item ${activeNav === t.id ? 'active' : ''}" style="text-decoration:none;">
            <span style="font-size:1.15rem;">${t.icon}</span>
            <span>${t.label}</span>
          </a>
        `).join('')}
      </nav>
    `;
  }

  function renderPageShell(activeNav, bodyHtml) {
    const state = global.YurtStore.getState();
    const appRoot = document.getElementById('app');
    if (!appRoot || !state.currentUser) return;

    appRoot.innerHTML = `
      ${renderHeader(state)}
      <main class="main-shell">
        ${renderNavigation(state.currentUser.role, activeNav)}
        ${bodyHtml}
      </main>
    `;
  }

  function openNotificationsModal() {
    const { escapeHtml } = global.YurtFloorPlan;
    const modalRoot = document.getElementById('modal-root');
    if (!modalRoot) return;

    const state = global.YurtStore.getState();
    const userId = state.currentUser.id;
    global.YurtStore.markNotificationsRead(userId);
    const list = state.notifications.filter(n => n.userId === userId);

    modalRoot.innerHTML = `
      <div class="modal-card" role="dialog" aria-modal="true" aria-label="Bildirimler">
        <div class="modal-header">
          <h3>🔔 Bildirimler</h3>
          <button type="button" class="icon-btn" data-layout-action="close-modal" aria-label="Kapat">✕</button>
        </div>
        <div class="card-stack">
          ${list.length === 0 ? '<p class="muted-note">Bildiriminiz bulunmuyor.</p>' : list.map(n => `
            <div class="alert-box ${n.type === 'warning' ? 'danger' : 'info'}" style="margin:0;">
              <strong style="display:block; margin-bottom:4px;">${escapeHtml(n.title)}</strong>
              <p class="muted-note" style="margin:0;">${escapeHtml(n.message)}</p>
              <small style="display:block; margin-top:6px; color:var(--text-dim);">
                ${new Date(n.createdAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
              </small>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    modalRoot.hidden = false;
  }

  function closeModal() {
    const modalRoot = document.getElementById('modal-root');
    if (!modalRoot) return;
    modalRoot.hidden = true;
    modalRoot.innerHTML = '';
  }

  document.addEventListener('click', async function (e) {
    const modalRoot = document.getElementById('modal-root');
    if (e.target === modalRoot) {
      closeModal();
      return;
    }

    const actionEl = e.target.closest('[data-layout-action]');
    if (!actionEl) return;

    const action = actionEl.dataset.layoutAction;
    const state = global.YurtStore.getState();

    if (action === 'open-notifications') {
      openNotificationsModal();
    } else if (action === 'close-modal') {
      closeModal();
    } else if (action === 'logout') {
      global.YurtStore.logout();
      window.location.href = pageUrl('index.html');
    }
  });

  let tickerStarted = false;
  function startCountdownTicker() {
    if (tickerStarted) return;
    tickerStarted = true;
    setInterval(function () {
      global.YurtStore.processExpirations();
      const now = Date.now();
      document.querySelectorAll('[data-countdown-target]').forEach(el => {
        const target = Number(el.dataset.countdownTarget);
        if (!Number.isNaN(target)) {
          el.textContent = formatCountdown(target - now);
        }
      });
    }, 1000);
  }

  global.YurtLayout = {
    pageUrl,
    showToast,
    formatCountdown,
    requireAuth,
    redirectIfAuthenticated,
    renderPageShell,
    startCountdownTicker
  };
})(window);
