(function (global) {
  'use strict';

  if (!global.YurtLayout.requireAuth('admin')) return;

  const { escapeHtml, renderDeskMap } = global.YurtFloorPlan;
  const { renderPageShell, showToast, startCountdownTicker } = global.YurtLayout;

  function render() {
    const state = global.YurtStore.getState();
    if (!state.currentUser) return;

    const hall = state.halls.find(h => h.id === state.ui.adminSelectedHallId) || state.halls[0];
    const dates = global.YurtData.buildDateWindow();
    const selectedDate = state.ui.adminSelectedDate || dates[0].iso;
    const selectedHour = typeof state.ui.adminSelectedHour === 'number' ? state.ui.adminSelectedHour : 19;
    const duration = 1;
    const slotLabel = global.YurtStore.formatHourRange(selectedHour, duration);

    const selectedDesk = hall.desks.find(d => d.id === state.ui.adminSelectedDeskId) || hall.desks[0];
    const deskSlot = global.YurtStore.getDeskStatusForSlot(hall.id, selectedDesk.id, selectedDate, selectedHour, duration);
    const isDeskClosedByClosure = deskSlot.status === 'closed' && deskSlot.closureTargetType === 'desk';
    const isDeskClosed = selectedDesk.maintenanceClosed || isDeskClosedByClosure;

    const html = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Salon & Masa Yönetimi</h1>
          <p class="page-subtitle">Krokiden herhangi bir masaya tıklayarak bakım kapatma veya priz düzenlemesi yapın</p>
        </div>

        <div class="view-mode-switch">
          <button
            type="button"
            class="view-mode-btn ${state.ui.adminDeskViewMode === 'floorplan' ? 'active' : ''}"
            data-action="admin-set-view"
            data-mode="floorplan"
          >
            🪑 Kat Planı
          </button>
          <button
            type="button"
            class="view-mode-btn ${state.ui.adminDeskViewMode === 'grid' ? 'active' : ''}"
            data-action="admin-set-view"
            data-mode="grid"
          >
            ▦ Kartlar
          </button>
        </div>
      </div>

      <div class="desk-toolbar" style="margin-bottom:16px;">
        <div class="controls-cluster">
          ${state.halls.map(h => `
            <button
              type="button"
              class="btn btn-sm ${h.id === hall.id ? 'btn-primary' : 'btn-outline'}"
              data-action="admin-select-hall"
              data-hall-id="${h.id}"
            >
              ${escapeHtml(h.shortName)} ${h.maintenanceClosed ? '(Kapalı)' : ''}
            </button>
          `).join('')}
        </div>

        <div class="controls-cluster">
          <select id="admin-halls-date" class="form-select" style="width:auto; padding:7px 12px;" aria-label="Tarih seç">
            ${dates.map(d => `<option value="${d.iso}" ${d.iso === selectedDate ? 'selected' : ''}>${d.dayNum} ${d.monthName} (${d.shortDay})</option>`).join('')}
          </select>
          <select id="admin-halls-hour" class="form-select" style="width:auto; padding:7px 12px;" aria-label="Saat seç">
            ${global.YurtData.TIME_SLOTS.map(s => `<option value="${s.hour}" ${s.hour === selectedHour ? 'selected' : ''}>${s.label}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="admin-split-grid">
        <div class="card">
          <div class="desk-toolbar">
            <div>
              <strong>${escapeHtml(hall.name)}</strong>
              <div class="muted-note">${selectedDate} · ${slotLabel} görünümü · ${hall.maintenanceClosed ? 'Salon şu an kapalı' : 'Salon aktif'}</div>
            </div>
            <button
              type="button"
              class="btn btn-sm ${hall.maintenanceClosed ? 'btn-success' : 'btn-danger-outline'}"
              data-action="admin-toggle-hall"
              data-hall-id="${hall.id}"
            >
              ${hall.maintenanceClosed ? 'Salonu Aç' : 'Tüm Salonu Kapat'}
            </button>
          </div>

          <div class="legend-row" style="margin-bottom:12px;">
            <span class="legend-item"><span class="legend-dot free"></span>Boş</span>
            <span class="legend-item"><span class="legend-dot occupied"></span>Dolu</span>
            <span class="legend-item"><span class="legend-dot break"></span>Molada</span>
            <span class="legend-item"><span class="legend-dot closed"></span>Bakımda</span>
            <span class="legend-item"><span class="legend-dot selected"></span>Seçili Masa</span>
          </div>

          <div id="admin-desk-map">
            ${renderDeskMap({
              hall,
              date: selectedDate,
              startHour: selectedHour,
              duration,
              onlyOutlets: false,
              viewMode: state.ui.adminDeskViewMode,
              selectedDeskId: selectedDesk.id,
              isAdmin: true
            })}
          </div>
        </div>

        <div class="card card-stack">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <h3 style="margin:0;">Masa ${selectedDesk.code}</h3>
            <span class="status-chip ${deskSlot.status === 'available' ? 'active' : deskSlot.status === 'on_break' ? 'break' : 'cancelled'}">
              ${deskSlot.status === 'available' ? 'Boş' : deskSlot.status === 'occupied' ? 'Dolu' : deskSlot.status === 'on_break' ? 'Molada' : 'Kapalı/Bakımda'}
            </span>
          </div>

          <div class="summary-row">
            <small>Konum / Bölge</small>
            <strong>${escapeHtml(selectedDesk.zone)} ${selectedDesk.isWindow ? '· 🪟 Pencere Yanı' : ''}</strong>
          </div>

          <div class="summary-row">
            <small>Priz Özelliği (SG-06)</small>
            <strong>${selectedDesk.hasOutlet ? '⚡ Prizli Masa' : 'Prizsiz Masa'}</strong>
          </div>

          ${isDeskClosed ? `
            <div class="alert-box danger" style="margin:0;">
              <strong>Bakım / Kapatma Nedeni</strong>
              <p class="muted-note" style="margin:4px 0 0;">${escapeHtml(selectedDesk.maintenanceReason || deskSlot.reason || 'Bakıma kapatıldı')}</p>
            </div>
          ` : ''}

          ${deskSlot.reservation ? `
            <div class="alert-box info" style="margin:0;">
              <strong>Aktif Rezervasyon Bilgisi</strong>
              <p class="muted-note" style="margin:4px 0 0;">
                Öğrenci No: <strong>${escapeHtml(deskSlot.reservation.studentNo)}</strong><br/>
                Saat: ${global.YurtStore.formatHourRange(deskSlot.reservation.startHour, deskSlot.reservation.duration)}<br/>
                Durum: ${deskSlot.reservation.status === 'pending_checkin' ? 'Check-in Bekliyor' : deskSlot.reservation.status === 'on_break' ? 'Molada' : 'Masada'}
              </p>
              <button
                type="button"
                class="btn btn-danger-outline btn-sm btn-full"
                style="margin-top:10px;"
                data-action="admin-end-res"
                data-res-id="${deskSlot.reservation.id}"
              >
                Oturumu Sonlandır
              </button>
            </div>
          ` : ''}

          ${!isDeskClosed ? `
            <div class="form-group" style="margin:0;">
              <label class="form-label" for="desk-close-reason">Kapatma / Arıza Nedeni</label>
              <input
                id="desk-close-reason"
                type="text"
                class="form-input"
                placeholder="Örn: Priz arızalı, sandalye kırık..."
                value="Bakım / Arıza kontrolü"
              />
            </div>
          ` : ''}

          <button
            type="button"
            class="btn ${isDeskClosed ? 'btn-success' : 'btn-danger'} btn-full"
            data-action="admin-toggle-desk"
            data-hall-id="${hall.id}"
            data-desk-id="${selectedDesk.id}"
            data-force-open="${isDeskClosed ? '1' : '0'}"
          >
            ${isDeskClosed ? '✓ Masayı Tekrar Kullanıma Aç' : '🔧 Masayı Bakıma Kapat (SG-05)'}
          </button>

          <button
            type="button"
            class="btn btn-outline btn-full"
            data-action="admin-toggle-outlet"
            data-hall-id="${hall.id}"
            data-desk-id="${selectedDesk.id}"
          >
            ⚡ Priz Durumunu Değiştir (${selectedDesk.hasOutlet ? 'Prizsiz Yap' : 'Prizli Yap'})
          </button>

          <p class="muted-note" style="margin:0;">
            Not: Bir masayı bakıma kapattığınızda, o masadaki aktif öğrenci randevuları otomatik iptal edilir ve öğrenciye bildirim gönderilir.
          </p>
        </div>
      </div>
    `;

    renderPageShell('halls', html);
  }

  document.addEventListener('click', (e) => {
    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) {
      const deskBtn = e.target.closest('[data-desk-id]');
      if (deskBtn && !deskBtn.disabled) {
        global.YurtStore.updateUI({ adminSelectedDeskId: deskBtn.dataset.deskId });
      }
      return;
    }

    const state = global.YurtStore.getState();
    const action = actionEl.dataset.action;

    if (action === 'admin-select-hall') {
      const hall = state.halls.find(h => h.id === actionEl.dataset.hallId);
      global.YurtStore.updateUI({
        adminSelectedHallId: actionEl.dataset.hallId,
        adminSelectedDeskId: hall?.desks[0]?.id || null
      });
    } else if (action === 'admin-set-view') {
      global.YurtStore.updateUI({ adminDeskViewMode: actionEl.dataset.mode });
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
    } else if (action === 'admin-toggle-desk') {
      const reasonEl = document.getElementById('desk-close-reason');
      const reason = reasonEl ? reasonEl.value.trim() : '';
      const forceOpen = actionEl.dataset.forceOpen === '1';
      const r = global.YurtStore.toggleDeskMaintenance(actionEl.dataset.hallId, actionEl.dataset.deskId, reason, { forceOpen });
      if (r.ok) {
        showToast(
          r.closed
            ? `Masa bakıma kapatıldı.${r.cancelledCount > 0 ? ' ' + r.cancelledCount + ' aktif randevu iptal edildi.' : ''}`
            : 'Masa tekrar kullanıma açıldı.',
          'info'
        );
      }
    } else if (action === 'admin-toggle-outlet') {
      global.YurtStore.toggleDeskOutlet(actionEl.dataset.hallId, actionEl.dataset.deskId);
      showToast('Masa priz özelliği güncellendi.', 'success');
    } else if (action === 'admin-end-res') {
      global.YurtStore.adminForceEndReservation(actionEl.dataset.resId);
      showToast('Öğrenci oturumu sonlandırıldı ve masa boşa çıkarıldı.', 'info');
    }
  });

  document.addEventListener('change', (e) => {
    if (e.target.id === 'admin-halls-date') {
      global.YurtStore.updateUI({ adminSelectedDate: e.target.value });
    } else if (e.target.id === 'admin-halls-hour') {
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
