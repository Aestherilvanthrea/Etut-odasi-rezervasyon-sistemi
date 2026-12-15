(function (global) {
  'use strict';

  if (!global.YurtLayout.requireAuth('admin')) return;

  const { escapeHtml } = global.YurtFloorPlan;
  const { renderPageShell, showToast, formatCountdown, startCountdownTicker } = global.YurtLayout;

  function render() {
    const state = global.YurtStore.getState();
    if (!state.currentUser) return;

    const now = Date.now();
    const active = state.reservations.filter(r => ['pending_checkin', 'checked_in', 'on_break'].includes(r.status));
    const userCreated = active.filter(r => !r.isSeed);
    const seedList = active.filter(r => r.isSeed);
    const ordered = [...userCreated, ...seedList];

    const allStudents = [
      ...(global.YurtData?.DEMO_USERS || []),
      ...(state.registeredUsers || [])
    ];

    const html = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Aktif Oturumlar & Ceza Takibi</h1>
          <p class="page-subtitle">Onay bekleyen (15 dk), moladaki (15 dk) masalar ve No-Show ceza puanları</p>
        </div>
        <button type="button" class="btn btn-outline btn-sm" data-action="admin-run-sweep">
          ⏱ Zaman Aşımı Taraması Çalıştır
        </button>
      </div>

      ${Object.keys(state.studentPenalties || {}).some(id => (state.studentPenalties[id]?.points || 0) > 0) ? `
        <div class="card" style="margin-bottom:16px;">
          <h3 style="margin:0 0 10px; font-size:1.05rem;">No-Show Ceza Puanları</h3>
          <div class="card-stack">
            ${Object.entries(state.studentPenalties || {}).filter(([, v]) => v.points > 0).map(([sid, info]) => {
              const stu = allStudents.find(u => u.id === sid);
              const suspended = info.suspendedUntil && info.suspendedUntil > Date.now();
              return `
                <div class="alert-box ${suspended ? 'danger' : 'warning'}" style="margin:0; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                  <div>
                    <strong>${escapeHtml(stu ? stu.name + ' (' + stu.studentNo + ')' : sid)}</strong>
                    <div class="muted-note">Ceza Puanı: <strong>${info.points} / 3</strong> ${suspended ? '· ⛔ 7 gün askıda' : ''}</div>
                  </div>
                  <button type="button" class="btn btn-outline btn-sm" data-action="admin-reset-penalty" data-student-id="${sid}">
                    Cezayı Sıfırla
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      ` : ''}

      <div class="card table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Salon & Masa</th>
              <th>Öğrenci No</th>
              <th>Tarih / Saat</th>
              <th>Durum</th>
              <th>Kalan Süre</th>
              <th>İşlem</th>
            </tr>
          </thead>
          <tbody>
            ${ordered.slice(0, 25).map(r => {
              const hall = state.halls.find(h => h.id === r.hallId);
              let statusBadge = '<span class="status-chip active">Masada</span>';
              let countdownHtml = formatCountdown((r.sessionEndAt || now) - now);
              if (r.status === 'pending_checkin') {
                statusBadge = '<span class="status-chip pending">Onay Bekliyor</span>';
                countdownHtml = formatCountdown((r.checkinDeadlineAt || now) - now);
              } else if (r.status === 'on_break') {
                statusBadge = '<span class="status-chip break">Molada</span>';
                countdownHtml = formatCountdown((r.breakDeadlineAt || now) - now);
              }

              return `
                <tr>
                  <td><strong>${escapeHtml(hall?.shortName || '')}</strong> · ${r.deskCode}</td>
                  <td>${escapeHtml(r.studentNo)} ${!r.isSeed ? '<span class="meta-tag">Canlı</span>' : ''}</td>
                  <td>${r.date} · ${global.YurtStore.formatHourRange(r.startHour, r.duration)}</td>
                  <td>${statusBadge}</td>
                  <td style="font-variant-numeric:tabular-nums;">${countdownHtml}</td>
                  <td>
                    <button type="button" class="btn btn-danger-outline btn-sm" data-action="admin-end-res" data-res-id="${r.id}">
                      Sonlandır
                    </button>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;

    renderPageShell('sessions', html);
  }

  document.addEventListener('click', (e) => {
    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.dataset.action;

    if (action === 'admin-run-sweep') {
      const changed = global.YurtStore.processExpirations();
      showToast(changed ? 'Süresi dolan randevu/molalar otomatik iptal edildi.' : 'Süresi dolmuş kayıt bulunamadı.', 'info');
    } else if (action === 'admin-reset-penalty') {
      global.YurtStore.adminResetPenalty(actionEl.dataset.studentId);
      showToast('Öğrencinin ceza puanları ve askı durumu sıfırlandı.', 'success');
    } else if (action === 'admin-end-res') {
      global.YurtStore.adminForceEndReservation(actionEl.dataset.resId);
      showToast('Öğrenci oturumu sonlandırıldı ve masa boşa çıkarıldı.', 'info');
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
