(function (global) {
  'use strict';

  if (!global.YurtLayout.requireAuth('admin')) return;

  const { escapeHtml } = global.YurtFloorPlan;
  const { renderPageShell, startCountdownTicker } = global.YurtLayout;

  function render() {
    const state = global.YurtStore.getState();
    if (!state.currentUser) return;

    const html = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Sistem & Güvenlik Kayıtları</h1>
          <p class="page-subtitle">Otomatik iptaller, bakım kapatmaları ve hesap kilitleme kayıtları</p>
        </div>
      </div>

      <div class="card card-stack">
        ${state.auditLogs.map(log => `
          <div class="alert-box" style="margin:0; display:flex; justify-content:space-between; gap:12px; align-items:flex-start;">
            <div>
              <strong style="font-size:0.88rem;">${escapeHtml(log.actor)}</strong>
              <div class="muted-note" style="color:#fff; margin-top:2px;">${escapeHtml(log.message)}</div>
            </div>
            <span class="muted-note" style="white-space:nowrap;">
              ${new Date(log.time).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
          </div>
        `).join('')}
      </div>
    `;

    renderPageShell('logs', html);
  }

  global.YurtStore.subscribe(render);
  render();
  startCountdownTicker();
})(window);
