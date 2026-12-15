(function (global) {
  'use strict';

  if (!global.YurtLayout.requireAuth('student')) return;

  const { escapeHtml, renderDeskMap } = global.YurtFloorPlan;
  const { renderPageShell, showToast, startCountdownTicker } = global.YurtLayout;

  function renderStepIndicator(currentStep) {
    const steps = [
      { id: 'halls', label: '1. Salon Seç' },
      { id: 'datetime', label: '2. Tarih & Saat' },
      { id: 'desks', label: '3. Masa Seç' },
      { id: 'confirm', label: '4. Onay' }
    ];
    const currentIdx = steps.findIndex(s => s.id === currentStep);
    return `
      <div class="step-bar" aria-label="Rezervasyon adımları">
        ${steps.map((s, idx) => {
          const cls = idx < currentIdx ? 'done' : idx === currentIdx ? 'active' : '';
          return `<span class="step-pill ${cls}">${idx < currentIdx ? '✓ ' : ''}${s.label}</span>`;
        }).join('')}
      </div>
    `;
  }

  function renderHallsStep(state) {
    const dates = global.YurtData.buildDateWindow();
    const dateIso = state.ui.selectedDate || dates[0].iso;
    const startHour = state.ui.selectedStartHour ?? 19;
    const duration = state.ui.selectedDuration ?? 2;
    const penalty = global.YurtStore.getStudentPenalty(state.currentUser.id);
    const pinnedAnnouncements = (state.announcements || []).filter(a => a.pinned);

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">Etüt Salonları</h1>
          <p class="page-subtitle">Rezervasyon için bir salon seç · Anlık doluluk (${global.YurtStore.formatHourRange(startHour, duration)})</p>
        </div>
        <span class="kvkk-pill">🔒 KVKK Uyumlu · İsimler Gizli</span>
      </div>

      ${pinnedAnnouncements.map(a => `
        <div class="alert-box info" style="margin-bottom:14px;">
          <strong style="display:block; margin-bottom:4px;">📌 ${escapeHtml(a.title)}</strong>
          <p class="muted-note" style="margin:0;">${escapeHtml(a.content)}</p>
        </div>
      `).join('')}

      ${penalty.isSuspended ? `
        <div class="alert-box danger">
          <strong>Rezervasyon Hakkınız 7 Gün Askıya Alındı (No-Show Ceza Limiti: ${penalty.points}/3)</strong>
          <p class="muted-note" style="margin:4px 0 0;">
            15 dakika içinde QR check-in yapılmayan randevular nedeniyle 3 ceza puanına ulaştınız. Yurt görevlisi panelinden ceza sıfırlanabilir.
          </p>
        </div>
      ` : ''}

      <div class="halls-grid">
        ${state.halls.map(hall => {
          const sum = global.YurtStore.getHallSummary(hall.id, dateIso, startHour, duration);
          const pct = sum.total > 0 ? Math.round((sum.busyTotal / sum.total) * 100) : 0;
          const isLow = sum.available <= 4 && !hall.maintenanceClosed;
          const badgeClass = hall.maintenanceClosed ? 'closed' : isLow ? 'low' : '';
          const badgeText = hall.maintenanceClosed ? 'Kapalı / Bakımda' : `${sum.available} boş`;
          const fillClass = hall.maintenanceClosed ? 'danger' : pct >= 85 ? 'danger' : '';

          return `
            <button
              type="button"
              class="hall-card ${hall.maintenanceClosed ? 'closed' : ''}"
              data-action="select-hall"
              data-hall-id="${hall.id}"
            >
              <div class="hall-card-top">
                <div>
                  <div class="hall-card-name">${escapeHtml(hall.name)}</div>
                  <div class="hall-card-count">${sum.busyTotal} / ${sum.total} masa dolu</div>
                </div>
                <span class="free-badge ${badgeClass}">${badgeText}</span>
              </div>

              <div class="progress-track">
                <div class="progress-fill ${fillClass}" style="width: ${pct}%"></div>
              </div>

              <p class="muted-note" style="margin:0;">${escapeHtml(hall.maintenanceClosed ? (hall.maintenanceReason || 'Görevli tarafından geçici olarak kapatıldı.') : hall.description)}</p>

              <div class="hall-meta-tags">
                <span class="meta-tag">⚡ ${hall.desks.filter(d => d.hasOutlet).length} prizli</span>
                <span class="meta-tag">🪟 ${escapeHtml(hall.hasVentilationNote)}</span>
              </div>
            </button>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderDateTimeStep(state) {
    const hall = state.halls.find(h => h.id === state.ui.selectedHallId) || state.halls[0];
    const dates = global.YurtData.buildDateWindow();
    const selectedDate = state.ui.selectedDate || dates[0].iso;
    const selectedHour = state.ui.selectedStartHour;
    const selectedDuration = state.ui.selectedDuration;
    const remainingHours = global.YurtStore.getStudentRemainingHours(state.currentUser.id, selectedDate);
    const weeklyRemaining = global.YurtStore.getStudentWeeklyRemainingHours(state.currentUser.id);
    const quotaExceeded = remainingHours === 0 || remainingHours < selectedDuration || weeklyRemaining === 0 || weeklyRemaining < selectedDuration;

    return `
      <div class="narrow-panel">
        <div class="page-header">
          <div class="page-title-row">
            <button type="button" class="back-btn" data-action="goto-step" data-step="halls" aria-label="Geri">←</button>
            <div>
              <h1 class="page-title">Tarih ve Saat</h1>
              <p class="page-subtitle">Tek oturum en fazla 2 saat, günlük kota 4 saat</p>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="selected-hall-banner">
            <span>${escapeHtml(hall.name)}</span>
            <button type="button" class="btn btn-outline btn-sm" data-action="goto-step" data-step="halls">Değiştir</button>
          </div>

          ${hall.maintenanceClosed ? `
            <div class="alert-box danger">
              <strong>Bu salon şu anda bakımda/kapalı</strong>
              <p class="muted-note" style="margin:4px 0 0;">${escapeHtml(hall.maintenanceReason || 'Lütfen başka bir salon seçin.')}</p>
            </div>
          ` : ''}

          <p class="section-label">Tarih</p>
          <div class="date-strip">
            ${dates.map(d => `
              <button
                type="button"
                class="date-pill ${d.iso === selectedDate ? 'active' : ''}"
                data-action="select-date"
                data-date="${d.iso}"
              >
                <span>${d.shortDay}</span>
                <strong>${d.dayNum}</strong>
              </button>
            `).join('')}
          </div>

          <p class="section-label">Başlangıç saati</p>
          <div class="time-grid">
            ${global.YurtData.TIME_SLOTS.map(slot => {
              const isLocked = slot.cleaningLocked || global.YurtStore.isSlotBlockedByCleaning(slot.hour, selectedDuration);
              const isActive = selectedHour === slot.hour && !slot.cleaningLocked;
              return `
                <button
                  type="button"
                  class="time-pill ${isActive ? 'active' : ''} ${slot.cleaningLocked ? 'cleaning-locked' : ''}"
                  data-action="select-hour"
                  data-hour="${slot.hour}"
                  ${slot.cleaningLocked ? 'disabled title="01:00 - 02:00 Genel Temizlik Saati"' : ''}
                >
                  <span>${slot.label}</span>
                  ${slot.cleaningLocked ? '<small>Temizlik</small>' : isLocked ? '<small>01:00 çakışır</small>' : ''}
                </button>
              `;
            }).join('')}
          </div>

          <p class="section-label">Süre</p>
          <div class="duration-row">
            ${[1, 2].map(dur => `
              <button
                type="button"
                class="time-pill ${selectedDuration === dur ? 'active' : ''}"
                data-action="select-duration"
                data-duration="${dur}"
              >
                <span>${dur} saat</span>
              </button>
            `).join('')}
          </div>

          <div class="quota-box ${remainingHours === 0 ? 'exceeded' : ''}">
            <span>${remainingHours === 0 ? 'Günlük 4 saatlik hakkını doldurdun' : 'Bugün kalan hakkın'}</span>
            <strong>${remainingHours} saat / 4 saat</strong>
          </div>
          <div class="quota-box ${weeklyRemaining === 0 ? 'exceeded' : ''}" style="margin-top:-6px;">
            <span>${weeklyRemaining === 0 ? 'Haftalık 20 saatlik hakkını doldurdun' : 'Haftalık kalan hakkın'}</span>
            <strong>${weeklyRemaining} saat / 20 saat</strong>
          </div>
          ${remainingHours === 0 ? '<p class="muted-note" style="color:#fca5a5; margin:-8px 0 14px;">Bugün için yeni randevu alamazsın. Diğer günlerden seçim yapabilirsin.</p>' : ''}
          ${remainingHours > 0 && remainingHours < selectedDuration ? `<p class="muted-note" style="color:#fde68a; margin:-8px 0 14px;">Kalan günlük hakkın ${remainingHours} saat olduğu için 1 saat seçmelisin.</p>` : ''}
          ${weeklyRemaining < selectedDuration ? `<p class="muted-note" style="color:#fca5a5; margin:-8px 0 14px;">Haftalık 20 saat kotası nedeniyle kalan hakkın: ${weeklyRemaining} saat.</p>` : ''}
          ${global.YurtStore.isSlotBlockedByCleaning(selectedHour, selectedDuration) ? '<p class="muted-note" style="color:#fca5a5; margin:-8px 0 14px;">Seçilen saat aralığı 01:00 - 02:00 temizlik saati ile çakışıyor.</p>' : ''}

          <button
            type="button"
            class="btn btn-primary btn-full"
            data-action="goto-step"
            data-step="desks"
            ${(quotaExceeded || hall.maintenanceClosed || global.YurtStore.isSlotBlockedByCleaning(selectedHour, selectedDuration)) ? 'disabled' : ''}
          >
            Masaları Göster
          </button>
        </div>
      </div>
    `;
  }

  function renderDeskSelectStep(state) {
    const hall = state.halls.find(h => h.id === state.ui.selectedHallId) || state.halls[0];
    const dates = global.YurtData.buildDateWindow();
    const dateObj = dates.find(d => d.iso === state.ui.selectedDate) || dates[0];
    const timeRange = global.YurtStore.formatHourRange(state.ui.selectedStartHour, state.ui.selectedDuration);

    const selectedDesk = hall.desks.find(d => d.id === state.ui.selectedDeskId) || null;
    const selectedDeskSlot = selectedDesk
      ? global.YurtStore.getDeskStatusForSlot(hall.id, selectedDesk.id, dateObj.iso, state.ui.selectedStartHour, state.ui.selectedDuration)
      : null;
    const isValidSelection = selectedDesk && selectedDeskSlot && selectedDeskSlot.status === 'available';

    return `
      <div class="page-header">
        <div class="page-title-row">
          <button type="button" class="back-btn" data-action="goto-step" data-step="datetime" aria-label="Geri">←</button>
          <div>
            <h1 class="page-title">Masa Seç</h1>
            <p class="page-subtitle">${escapeHtml(hall.name)} · ${dateObj.dayNum} ${dateObj.monthName} · ${timeRange}</p>
          </div>
        </div>
        <button type="button" class="btn btn-outline btn-sm" data-action="goto-step" data-step="datetime">Tarih / Saat Değiştir</button>
      </div>

      <div class="card">
        <div class="desk-toolbar">
          <div class="legend-row">
            <span class="legend-item"><span class="legend-dot free"></span>Boş</span>
            <span class="legend-item"><span class="legend-dot occupied"></span>Dolu</span>
            <span class="legend-item"><span class="legend-dot break"></span>Molada</span>
            <span class="legend-item"><span class="legend-dot closed"></span>Kapalı</span>
            <span class="legend-item"><span class="legend-dot selected"></span>Seçili</span>
            <span class="legend-item"><span style="color:var(--amber);">⚡</span>Prizli</span>
          </div>

          <div class="controls-cluster">
            <label class="toggle-switch-label">
              <span>Sadece prizli masalar</span>
              <input
                type="checkbox"
                class="toggle-switch-input"
                data-action="toggle-outlets"
                ${state.ui.onlyOutlets ? 'checked' : ''}
              />
              <span class="switch-track"></span>
            </label>

            <label class="toggle-switch-label">
              <span>🪟 Pencere kenarı</span>
              <input
                type="checkbox"
                class="toggle-switch-input"
                data-action="toggle-window"
                ${state.ui.onlyWindow ? 'checked' : ''}
              />
              <span class="switch-track"></span>
            </label>

            <div class="view-mode-switch" role="group" aria-label="Görünüm modu">
              <button
                type="button"
                class="view-mode-btn ${state.ui.deskViewMode === 'floorplan' ? 'active' : ''}"
                data-action="set-desk-view"
                data-mode="floorplan"
              >
                🪑 Kat Planı
              </button>
              <button
                type="button"
                class="view-mode-btn ${state.ui.deskViewMode === 'grid' ? 'active' : ''}"
                data-action="set-desk-view"
                data-mode="grid"
              >
                ▦ Kartlar
              </button>
            </div>
          </div>
        </div>

        <div id="student-desk-map">
          ${renderDeskMap({
            hall,
            date: dateObj.iso,
            startHour: state.ui.selectedStartHour,
            duration: state.ui.selectedDuration,
            onlyOutlets: state.ui.onlyOutlets,
            onlyWindow: state.ui.onlyWindow,
            viewMode: state.ui.deskViewMode,
            selectedDeskId: state.ui.selectedDeskId,
            isAdmin: false
          })}
        </div>

        <div class="selection-footer-bar">
          <div>
            <div style="font-size:0.78rem; color:var(--text-muted);">Seçili masa</div>
            ${isValidSelection ? `
              <strong style="font-size:1.05rem;">
                ${selectedDesk.code} · ${selectedDesk.hasOutlet ? '⚡ Prizli masa' : 'Prizsiz masa'} (${escapeHtml(selectedDesk.zone)})
              </strong>
            ` : `
              <strong style="font-size:0.96rem; color:var(--text-muted);">Lütfen yeşil (Boş) bir masa seçin</strong>
            `}
          </div>

          <button
            type="button"
            class="btn btn-primary"
            data-action="goto-step"
            data-step="confirm"
            ${!isValidSelection ? 'disabled' : ''}
          >
            Devam Et →
          </button>
        </div>
      </div>
    `;
  }

  function renderConfirmStep(state) {
    const hall = state.halls.find(h => h.id === state.ui.selectedHallId) || state.halls[0];
    const desk = hall.desks.find(d => d.id === state.ui.selectedDeskId);
    const dates = global.YurtData.buildDateWindow();
    const dateObj = dates.find(d => d.iso === state.ui.selectedDate) || dates[0];
    const timeRange = global.YurtStore.formatHourRange(state.ui.selectedStartHour, state.ui.selectedDuration);
    const remainingAfter = Math.max(
      0,
      global.YurtStore.getStudentRemainingHours(state.currentUser.id, dateObj.iso) - state.ui.selectedDuration
    );
    const hasError = state.ui.bookingConflictError;
    const myLock = global.YurtStore.getActiveDeskLockForUser(state.currentUser.id);
    const lockRemMs = myLock ? Math.max(0, myLock.expiresAt - Date.now()) : 0;

    if (!desk && !hasError) {
      return renderDeskSelectStep(state);
    }

    return `
      <div class="narrow-panel">
        <div class="page-header">
          <div class="page-title-row">
            <button type="button" class="back-btn" data-action="goto-step" data-step="desks" aria-label="Geri">←</button>
            <div>
              <h1 class="page-title">Randevu Onayı</h1>
              <p class="page-subtitle">Bilgileri kontrol edip randevunu tamamla</p>
            </div>
          </div>
        </div>

        ${myLock && !hasError ? `
          <div class="alert-box warning" style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:14px;">
            <span>🔒 Masa senin için geçici olarak kilitlendi</span>
            <strong data-countdown-target="${myLock.expiresAt}" style="font-variant-numeric:tabular-nums;">${global.YurtLayout.formatCountdown(lockRemMs)}</strong>
          </div>
        ` : ''}

        <div class="card">
          ${hasError ? `
            <div class="alert-box danger">
              <strong style="display:block; margin-bottom:4px;">Bu masa az önce başkası tarafından alındı</strong>
              <span class="muted-note">Lütfen başka bir masa seç.</span>
            </div>
          ` : ''}

          <div class="summary-row">
            <small>Salon</small>
            <strong>${escapeHtml(hall.name)}</strong>
          </div>
          <div class="summary-row">
            <small>Tarih</small>
            <strong>${escapeHtml(dateObj.labelLong)}</strong>
          </div>
          <div class="summary-row">
            <small>Saat</small>
            <strong>${timeRange} (${state.ui.selectedDuration} saat)</strong>
          </div>
          <div class="summary-row">
            <small>Masa</small>
            ${hasError ? `
              <strong style="color:#ff6b6b;">${desk ? desk.code : 'M18'} · Artık dolu</strong>
            ` : `
              <strong>${desk.code} · ${desk.hasOutlet ? '⚡ Prizli' : 'Prizsiz'} (${escapeHtml(desk.zone)})</strong>
            `}
          </div>

          ${!hasError ? `
            <div class="alert-box info" style="margin-top:14px;">
              <strong style="display:block; margin-bottom:4px;">Unutma</strong>
              <p class="muted-note" style="margin:0;">
                15 dakika içinde masada check-in yap. Gelmezsen randevun otomatik iptal olur.<br/>
                Bu randevudan sonra kalan hakkın: <strong>${remainingAfter} saat</strong>
              </p>
            </div>

            <label class="toggle-switch-label" style="width:100%; justify-content:space-between; margin-bottom:14px; border-style:dashed;">
              <span style="font-size:0.78rem; color:var(--text-muted);">Demo testi: Eşzamanlı çakışma hatası simüle et</span>
              <input
                type="checkbox"
                class="toggle-switch-input"
                data-action="toggle-race-sim"
                ${state.ui.simulateRaceConflict ? 'checked' : ''}
              />
              <span class="switch-track"></span>
            </label>

            <div class="card-stack">
              <button type="button" class="btn btn-outline btn-full" data-action="goto-step" data-step="desks">
                Masayı Değiştir
              </button>
              <button type="button" class="btn btn-primary btn-full" data-action="confirm-booking">
                Randevuyu Onayla
              </button>
            </div>
          ` : `
            <div style="margin-top:16px;">
              <button type="button" class="btn btn-primary btn-full" data-action="goto-step" data-step="desks">
                Başka Masa Seç
              </button>
            </div>
          `}
        </div>
      </div>
    `;
  }

  function render() {
    const state = global.YurtStore.getState();
    if (!state.currentUser) return;
    const step = state.ui.bookingStep || 'halls';
    let stepBody = '';
    if (step === 'datetime') stepBody = renderDateTimeStep(state);
    else if (step === 'desks') stepBody = renderDeskSelectStep(state);
    else if (step === 'confirm') stepBody = renderConfirmStep(state);
    else stepBody = renderHallsStep(state);

    renderPageShell('home', renderStepIndicator(step) + stepBody);
  }

  document.addEventListener('click', (e) => {
    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) {
      const deskBtn = e.target.closest('[data-desk-id]');
      if (deskBtn && !deskBtn.disabled) {
        global.YurtStore.updateUI({ selectedDeskId: deskBtn.dataset.deskId, bookingConflictError: false });
      }
      return;
    }

    const state = global.YurtStore.getState();
    const action = actionEl.dataset.action;

    if (action === 'select-hall') {
      global.YurtStore.updateUI({
        selectedHallId: actionEl.dataset.hallId,
        selectedDeskId: null,
        bookingStep: 'datetime',
        bookingConflictError: false
      });
    } else if (action === 'goto-step') {
      const nextStep = actionEl.dataset.step;
      if (nextStep === 'confirm') {
        const lockRes = global.YurtStore.acquireDeskLock({
          hallId: state.ui.selectedHallId,
          deskId: state.ui.selectedDeskId,
          date: state.ui.selectedDate,
          startHour: state.ui.selectedStartHour,
          duration: state.ui.selectedDuration
        });
        if (!lockRes.ok) {
          showToast(lockRes.message, 'error');
          return;
        }
      } else if (state.ui.bookingStep === 'confirm') {
        global.YurtStore.releaseDeskLock();
      }
      global.YurtStore.updateUI({ bookingStep: nextStep, bookingConflictError: false });
    } else if (action === 'select-date') {
      global.YurtStore.updateUI({ selectedDate: actionEl.dataset.date, selectedDeskId: null });
    } else if (action === 'select-hour') {
      global.YurtStore.updateUI({ selectedStartHour: Number(actionEl.dataset.hour), selectedDeskId: null });
    } else if (action === 'select-duration') {
      global.YurtStore.updateUI({ selectedDuration: Number(actionEl.dataset.duration), selectedDeskId: null });
    } else if (action === 'set-desk-view') {
      global.YurtStore.updateUI({ deskViewMode: actionEl.dataset.mode });
    } else if (action === 'confirm-booking') {
      const res = global.YurtStore.createReservation({
        hallId: state.ui.selectedHallId,
        deskId: state.ui.selectedDeskId,
        date: state.ui.selectedDate,
        startHour: state.ui.selectedStartHour,
        duration: state.ui.selectedDuration
      });
      if (res.ok) {
        showToast('Randevun onaylandı! 15 dakika içinde check-in yapmayı unutma.', 'success');
        window.location.href = 'appointments.html';
      } else {
        showToast(res.message, 'error');
      }
    }
  });

  document.addEventListener('change', (e) => {
    if (e.target.dataset.action === 'toggle-outlets') {
      global.YurtStore.updateUI({ onlyOutlets: e.target.checked, selectedDeskId: null });
    } else if (e.target.dataset.action === 'toggle-window') {
      global.YurtStore.updateUI({ onlyWindow: e.target.checked, selectedDeskId: null });
    } else if (e.target.dataset.action === 'toggle-race-sim') {
      global.YurtStore.updateUI({ simulateRaceConflict: e.target.checked });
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
