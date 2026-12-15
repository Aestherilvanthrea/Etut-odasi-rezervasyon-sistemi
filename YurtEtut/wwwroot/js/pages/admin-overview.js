(function (global) {
  'use strict';

  if (!global.YurtLayout.requireAuth('admin')) return;

  const { escapeHtml } = global.YurtFloorPlan;
  const { renderPageShell, showToast, startCountdownTicker } = global.YurtLayout;

  function render() {
    const state = global.YurtStore.getState();
    if (!state.currentUser) return;

    const dates = global.YurtData.buildDateWindow();
    const selectedDate = state.ui.adminSelectedDate || dates[0].iso;
    const refHour = typeof state.ui.adminSelectedHour === 'number' ? state.ui.adminSelectedHour : 19;
    const refDur = 1;

    let totalDesks = 0;
    let totalFree = 0;
    let totalOccupied = 0;
    let totalBreak = 0;
    let totalClosed = 0;

    const hallSummaries = state.halls.map(hall => {
      const s = global.YurtStore.getHallSummary(hall.id, selectedDate, refHour, refDur);
      totalDesks += s.total;
      totalFree += s.available;
      totalOccupied += s.occupied;
      totalBreak += s.onBreak;
      totalClosed += s.closed;
      return { hall, summary: s };
    });

    const activeUserReservations = state.reservations.filter(
      r => ['pending_checkin', 'checked_in', 'on_break'].includes(r.status)
    ).length;

    const html = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Yurt Görevlisi Yönetim Paneli</h1>
          <p class="page-subtitle">Salon dolulukları (${selectedDate} · ${global.YurtStore.formatHourRange(refHour, refDur)}), arızalı masa kapatma ve temizlik saatleri yönetimi</p>
        </div>
        <div class="controls-cluster">
          <select id="admin-overview-date" class="form-select" style="width:auto; padding:6px 10px;" aria-label="Tarih seç">
            ${dates.map(d => `<option value="${d.iso}" ${d.iso === selectedDate ? 'selected' : ''}>${d.dayNum} ${d.monthName}</option>`).join('')}
          </select>
          <select id="admin-overview-hour" class="form-select" style="width:auto; padding:6px 10px;" aria-label="Saat seç">
            ${global.YurtData.TIME_SLOTS.map(s => `<option value="${s.hour}" ${s.hour === refHour ? 'selected' : ''}>${s.label}</option>`).join('')}
          </select>
          <button type="button" class="btn btn-outline btn-sm" data-action="admin-run-sweep">
            ⏱ Zaman Aşımı Taraması
          </button>
          <button type="button" class="btn btn-outline btn-sm" data-action="reset-demo">
            ↺ Demo Verilerini Sıfırla
          </button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <small>Toplam Masa</small>
          <strong>${totalDesks}</strong>
        </div>
        <div class="kpi-card" style="border-color: rgba(16,185,129,0.45);">
          <small>Boş Masa</small>
          <strong style="color:#6ee7b7;">${totalFree}</strong>
        </div>
        <div class="kpi-card" style="border-color: rgba(239,68,68,0.45);">
          <small>Dolu / Onay Bekleyen</small>
          <strong style="color:#fca5a5;">${totalOccupied}</strong>
        </div>
        <div class="kpi-card" style="border-color: rgba(6,182,212,0.45);">
          <small>Molada (15 dk)</small>
          <strong style="color:#67e8f9;">${totalBreak}</strong>
        </div>
        <div class="kpi-card" style="border-color: rgba(148,163,184,0.45);">
          <small>Kapalı / Bakımda</small>
          <strong style="color:#cbd5e1;">${totalClosed}</strong>
        </div>
      </div>

      <div class="halls-grid" style="margin-bottom: 18px;">
        ${hallSummaries.map(({ hall, summary }) => {
          const pct = summary.total > 0 ? Math.round((summary.busyTotal / summary.total) * 100) : 0;
          return `
            <div class="card card-stack">
              <div class="hall-card-top">
                <div>
                  <div class="hall-card-name">${escapeHtml(hall.name)}</div>
                  <div class="hall-card-count">${summary.busyTotal} / ${summary.total} dolu · ${summary.available} boş</div>
                </div>
                <span class="free-badge ${hall.maintenanceClosed ? 'closed' : ''}">
                  ${hall.maintenanceClosed ? 'Kapalı' : `%${pct} dolu`}
                </span>
              </div>

              <div class="progress-track">
                <div class="progress-fill ${hall.maintenanceClosed ? 'danger' : ''}" style="width:${pct}%"></div>
              </div>

              <div class="hall-meta-tags">
                <span class="meta-tag">⚡ ${hall.desks.filter(d => d.hasOutlet).length} prizli</span>
                <span class="meta-tag">🔧 ${hall.desks.filter(d => d.maintenanceClosed).length} bakımda</span>
              </div>

              <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-top:4px;">
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  data-action="admin-open-hall"
                  data-hall-id="${hall.id}"
                >
                  🪑 Masaları Yönet
                </button>
                <button
                  type="button"
                  class="btn ${hall.maintenanceClosed ? 'btn-success' : 'btn-danger-outline'} btn-sm"
                  data-action="admin-toggle-hall"
                  data-hall-id="${hall.id}"
                >
                  ${hall.maintenanceClosed ? 'Salonu Aç' : 'Salonu Kapat'}
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>

      <div class="admin-split-grid">
        <div class="card">
          <h3 style="margin:0 0 10px; font-size:1.05rem;">Sabit Yurt Yönergesi & Sistem Kuralları</h3>
          <div class="alert-box info" style="margin-bottom:10px;">
            <strong>Gece Temizlik Kuralı (Alan Gereksinimi 1)</strong>
            <p class="muted-note" style="margin:4px 0 0;">
              ${escapeHtml(state.cleaningRule.label)} saatleri arasında tüm etüt salonları genel temizlik nedeniyle otomatik olarak randevuya kapalıdır.
            </p>
          </div>
          <div class="alert-box" style="margin:0;">
            <strong>Aktif Takip Özeti</strong>
            <p class="muted-note" style="margin:4px 0 0;">
              Şu anda sistemde <strong>${activeUserReservations}</strong> aktif masa kaydı ve <strong>${state.closures.length}</strong> planlı bakım/temizlik kapatması bulunuyor.
            </p>
          </div>
        </div>

        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <h3 style="margin:0; font-size:1.05rem;">Son Sistem Hareketleri</h3>
            <a href="logs.html" class="btn btn-outline btn-sm" style="text-decoration:none;">Tümü</a>
          </div>
          <div class="card-stack">
            ${state.auditLogs.slice(0, 4).map(log => `
              <div style="font-size:0.8rem; border-bottom:1px solid rgba(255,255,255,0.08); padding-bottom:8px;">
                <div style="display:flex; justify-content:space-between; color:var(--text-muted); font-size:0.72rem;">
                  <span>${escapeHtml(log.actor)}</span>
                  <span>${new Date(log.time).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
                <div style="margin-top:2px;">${escapeHtml(log.message)}</div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;

    renderPageShell('overview', html);
  }

  document.addEventListener('click', (e) => {
    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;
    const state = global.YurtStore.getState();
    const action = actionEl.dataset.action;

    if (action === 'admin-open-hall') {
      const hall = state.halls.find(h => h.id === actionEl.dataset.hallId);
      global.YurtStore.updateUI({
        adminSelectedHallId: actionEl.dataset.hallId,
        adminSelectedDeskId: hall?.desks[0]?.id || null
      });
      window.location.href = 'halls.html';
    } else if (action === 'admin-toggle-hall') {
      const r = global.YurtStore.toggleHallMaintenance(actionEl.dataset.hallId, 'Temizlik / Bakım nedeniyle görevli tarafından kapatıldı');
      if (r.ok) {
        showToast(
          r.closed
            ? `Salon kapatıldı.${r.cancelledCount > 0 ? ' Etkilenen ' + r.cancelledCount + ' randevu iptal edildi.' : ''}`
            : 'Salon tekrar kullanıma açıldı.',
          r.closed ? 'info' : 'success'
        );
      }
    } else if (action === 'admin-run-sweep') {
      const changed = global.YurtStore.processExpirations();
      showToast(changed ? 'Süresi dolan randevu/molalar otomatik iptal edildi.' : 'Süresi dolmuş kayıt bulunamadı.', 'info');
    } else if (action === 'reset-demo') {
      global.YurtStore.resetDemo();
      showToast('Tüm demo verileri başlangıç durumuna sıfırlandı.', 'success');
    }
  });

  document.addEventListener('change', (e) => {
    if (e.target.id === 'admin-overview-date') {
      global.YurtStore.updateUI({ adminSelectedDate: e.target.value });
    } else if (e.target.id === 'admin-overview-hour') {
      global.YurtStore.updateUI({ adminSelectedHour: Number(e.target.value) });
    }
  });

  global.YurtStore.subscribe(render);
  render();
  startCountdownTicker();
  global.YurtStore.hydrateRemote().then(() => {
    global.YurtStore.processExpirations();
    render();
  });
})(window);
