(function (global) {
  'use strict';

  if (!global.YurtLayout.requireAuth('student')) return;

  const { escapeHtml } = global.YurtFloorPlan;
  const { renderPageShell, showToast, formatCountdown, startCountdownTicker } = global.YurtLayout;

  function renderReminderBannerCard(banner) {
    return `
      <div class="push-notif-card" role="status">
        <div class="push-notif-top">
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="push-app-badge">YE</span>
            <strong>Yurt Etüt Randevu Sistemi</strong>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="muted-note">şimdi</span>
            <button type="button" class="icon-btn" style="width:26px; height:26px; font-size:0.75rem;" data-action="dismiss-reminder-preview" aria-label="Kapat">✕</button>
          </div>
        </div>
        <div style="font-weight:700; margin-top:6px;">Randevunuz 15 dakika sonra başlayacaktır</div>
        <div class="muted-note" style="margin-top:2px;">
          ${escapeHtml(banner.hallName)} · Masa ${escapeHtml(banner.deskCode)} · ${escapeHtml(banner.startLabel)}
        </div>
      </div>
    `;
  }

  function renderEndedEventCard(res, studentId) {
    const timeRange = global.YurtStore.formatHourRange(res.startHour, res.duration);
    const deskLine = `Masa ${res.deskCode} · ${res.hasOutlet ? 'Prizli' : 'Prizsiz'}`;

    if (res.status === 'auto_cancelled') {
      const pen = global.YurtStore.getStudentPenalty(studentId);
      return `
        <div class="card alert-box danger" style="margin:0;">
          <span class="status-chip cancelled" style="margin-bottom:10px;">No-Show</span>
          <h2 style="margin:0 0 4px; font-size:1.25rem;">${escapeHtml(res.hallName)}</h2>
          <div class="muted-note">${res.date} · ${timeRange}</div>
          <div class="muted-note" style="font-weight:600; color:#fff; margin-top:2px;">${deskLine}</div>

          <div style="margin:16px 0 12px;">
            <strong style="display:block; font-size:1.05rem; margin-bottom:4px;">Randevun otomatik iptal edildi</strong>
            <span class="muted-note">15 dakika içinde QR check-in yapılmadığı için masa boşa çıkarıldı.</span>
          </div>

          <div class="alert-box danger" style="margin:0 0 16px;">
            <strong style="display:block; margin-bottom:3px;">Profiline +1 ceza puanı işlendi (${pen.points}/3)</strong>
            <span class="muted-note">3 puanda rezervasyon hakkın 7 gün askıya alınır.</span>
          </div>

          <button type="button" class="btn btn-primary btn-full" data-action="new-booking-shortcut">
            Yeni Randevu Al
          </button>
        </div>
      `;
    }

    if (res.status === 'completed_break_timeout') {
      return `
        <div class="card">
          <span class="status-chip cancelled" style="margin-bottom:10px;">Oturum sonlandı</span>
          <h2 style="margin:0 0 4px; font-size:1.25rem;">${escapeHtml(res.hallName)}</h2>
          <div class="muted-note">${res.date} · ${timeRange}</div>
          <div class="muted-note" style="font-weight:600; color:#fff; margin-top:2px;">${deskLine}</div>

          <div style="margin:16px 0 16px;">
            <strong style="display:block; font-size:1.05rem; margin-bottom:4px;">Oturumun sonlandı</strong>
            <span class="muted-note">Mola süresi doldu ve dönüş onayı verilmedi, bu yüzden masan boşa çıkarıldı.</span>
          </div>

          <button type="button" class="btn btn-primary btn-full" data-action="new-booking-shortcut">
            Yeni Randevu Al
          </button>
        </div>
      `;
    }

    return `
      <div class="card alert-box danger" style="margin:0;">
        <span class="status-chip cancelled" style="margin-bottom:10px;">İptal edildi</span>
        <h2 style="margin:0 0 4px; font-size:1.25rem;">${escapeHtml(res.hallName)}</h2>
        <div class="muted-note">${res.date} · ${timeRange}</div>
        <div class="muted-note" style="font-weight:600; color:#fff; margin-top:2px;">${deskLine}</div>

        <div style="margin:16px 0 16px;">
          <strong style="display:block; font-size:1.05rem; margin-bottom:4px;">Salon bu saatte kapatıldı</strong>
          <span class="muted-note">Yurt yönetimi bu saat aralığını temizlik ya da bakım için kapattı, randevun iptal edildi.</span>
        </div>

        <button type="button" class="btn btn-primary btn-full" data-action="new-booking-shortcut">
          Yeni Randevu Al
        </button>
      </div>
    `;
  }

  function renderActiveReservationCard(res, now) {
    const timeRange = global.YurtStore.formatHourRange(res.startHour, res.duration);
    const metaLine = `${res.date} · ${timeRange}`;
    const deskLine = `Masa ${res.deskCode} · ${res.hasOutlet ? 'Prizli' : 'Prizsiz'} · ${escapeHtml(res.zone || 'Çalışma Alanı')}`;

    if (res.status === 'pending_checkin') {
      const isBeforeWindow = !!(res.checkinOpenAt && now < res.checkinOpenAt);
      const targetTs = isBeforeWindow ? res.checkinOpenAt : res.checkinDeadlineAt;
      const remMs = Math.max(0, targetTs - now);
      const pct = isBeforeWindow
        ? 100
        : Math.min(100, Math.round((remMs / (15 * 60 * 1000)) * 100));
      return `
        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
            <span class="status-chip pending">${isBeforeWindow ? 'Planlandı' : 'Check-in bekliyor'}</span>
            <span class="muted-note">QR Check-in</span>
          </div>

          <h2 style="margin:0 0 4px; font-size:1.25rem;">${escapeHtml(res.hallName)}</h2>
          <div class="muted-note">${metaLine}</div>
          <div class="muted-note" style="font-weight:600; color:#fff; margin-top:2px;">${deskLine}</div>

          <div class="timer-display">
            <div class="timer-label">${isBeforeWindow ? 'Yoklama penceresi açılmasına kalan süre' : 'Check-in için kalan süre'}</div>
            <div class="timer-digits" data-countdown-target="${targetTs}">
              ${formatCountdown(remMs)}
            </div>
          </div>

          <div class="progress-track" style="margin-bottom:8px;">
            <div class="progress-fill" style="width:${pct}%"></div>
          </div>
          <div class="muted-note" style="text-align:center; margin-bottom:16px;">Seanstan 10 dk önce — 15 dk sonra arası</div>

          <div class="card-stack">
            <a href="qr-checkin.html?resId=${encodeURIComponent(res.id)}" class="btn btn-primary btn-full" style="text-decoration:none;">
              <span>📷</span><span>QR Kod Okut / Kod Gir</span>
            </a>
            <button type="button" class="btn btn-danger-outline btn-full" data-action="cancel-res" data-res-id="${res.id}">
              Randevuyu İptal Et
            </button>
          </div>

          <p class="muted-note" style="margin:12px 0 0; text-align:center;">
            Seansa 30 dakikadan fazla varsa iptal cezasızdır.<br/>Son 30 dakikada iptal edersen bu seansın kotası yanar.
          </p>

          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-top:12px;">
            <button type="button" class="btn btn-outline btn-sm" style="border-style:dashed;" data-action="demo-expire-res" data-res-id="${res.id}">
              ⏱ Demo: No-Show Testi
            </button>
            <button type="button" class="btn btn-outline btn-sm" style="border-style:dashed;" data-action="cancel-res-late" data-res-id="${res.id}">
              🔥 Son 30 dk İptal Testi
            </button>
          </div>
        </div>
      `;
    }

    if (res.status === 'checked_in') {
      const remMs = Math.max(0, res.sessionEndAt - now);
      const totalMs = res.duration * 60 * 60 * 1000;
      const pct = Math.min(100, Math.round((remMs / totalMs) * 100));
      return `
        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
            <span class="status-chip active">Check-in yapıldı</span>
            <span class="muted-note">Aktif Oturum</span>
          </div>

          <h2 style="margin:0 0 4px; font-size:1.25rem;">${escapeHtml(res.hallName)}</h2>
          <div class="muted-note">${metaLine}</div>
          <div class="muted-note" style="font-weight:600; color:#fff; margin-top:2px;">${deskLine}</div>

          <div class="timer-display">
            <div class="timer-label">Seans bitişine kalan süre</div>
            <div class="timer-digits" data-countdown-target="${res.sessionEndAt}">
              ${formatCountdown(remMs)}
            </div>
          </div>

          <div class="progress-track" style="margin-bottom:16px;">
            <div class="progress-fill" style="width:${pct}%"></div>
          </div>

          <div class="card-stack">
            <button
              type="button"
              class="btn btn-primary btn-full"
              data-action="start-break"
              data-res-id="${res.id}"
              ${res.breakUsed ? 'disabled' : ''}
            >
              ${res.breakUsed ? 'Mola Hakkı Kullanıldı' : 'Mola Başlat (15 dk)'}
            </button>
            <button type="button" class="btn btn-outline btn-full" data-action="cancel-res" data-res-id="${res.id}">
              Erken Çıkış
            </button>
          </div>

          <p class="muted-note" style="margin:12px 0 0; text-align:center;">
            Seans bitimine en az 30 dk varken çıkarsan kullanmadığın süre kotana iade edilir.
          </p>
        </div>
      `;
    }

    const remMs = Math.max(0, res.breakDeadlineAt - now);
    const pct = Math.min(100, Math.round((remMs / (15 * 60 * 1000)) * 100));
    return `
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <span class="status-chip break">Moladasın</span>
          <span class="muted-note">15 dk Mola</span>
        </div>

        <h2 style="margin:0 0 4px; font-size:1.25rem;">${escapeHtml(res.hallName)}</h2>
        <div class="muted-note">${metaLine}</div>
        <div class="muted-note" style="font-weight:600; color:#fff; margin-top:2px;">${deskLine}</div>

        <div class="timer-display">
          <div class="timer-label">Mola bitimine kalan süre</div>
          <div class="timer-digits" data-countdown-target="${res.breakDeadlineAt}">
            ${formatCountdown(remMs)}
          </div>
        </div>

        <div class="progress-track" style="margin-bottom:14px;">
          <div class="progress-fill cyan" style="width:${pct}%"></div>
        </div>

        <p class="muted-note" style="margin:0 0 12px; text-align:center;">
          Masan bu sürede 'Molada' görünür.
        </p>

        <button type="button" class="btn btn-primary btn-full" data-action="end-break" data-res-id="${res.id}">
          Döndüm (Molayı Bitir)
        </button>

        <p class="muted-note" style="margin:12px 0 0; text-align:center;">
          Mola süresi sonunda dönüş onayı vermezsen oturumun sonlanır ve masa boşa çıkar.
        </p>

        <button type="button" class="btn btn-outline btn-sm btn-full" style="margin-top:12px; border-style:dashed;" data-action="demo-expire-res" data-res-id="${res.id}">
          ⏱ Demo: Mola süresini doldur (Otomatik Bitiş Testi)
        </button>
      </div>
    `;
  }

  function mapHistoryStatus(status) {
    switch (status) {
      case 'completed': return { label: 'Tamamlandı', cls: 'completed' };
      case 'cancelled_by_student': return { label: 'Cezasız İptal', cls: 'completed' };
      case 'cancelled_late_burn': return { label: 'Son 30 dk İptal (Kota Yandı)', cls: 'cancelled' };
      case 'auto_cancelled': return { label: 'No-Show (+1 Ceza)', cls: 'cancelled' };
      case 'completed_break_timeout': return { label: 'Mola Zaman Aşımı', cls: 'cancelled' };
      case 'cancelled_by_admin': return { label: 'Salon/Masa Kapatıldı', cls: 'cancelled' };
      default: return { label: status, cls: 'completed' };
    }
  }

  function render() {
    const state = global.YurtStore.getState();
    if (!state.currentUser) return;

    const now = Date.now();
    const myRes = state.reservations.filter(r => r.studentId === state.currentUser.id);
    const activeList = myRes
      .filter(r => ['pending_checkin', 'checked_in', 'on_break'].includes(r.status))
      .sort((a, b) => {
        if (a.date !== b.date) return String(a.date).localeCompare(String(b.date));
        return global.YurtStore.normalizeHour(a.startHour) - global.YurtStore.normalizeHour(b.startHour);
      });
    const historyRes = myRes.filter(r => !['pending_checkin', 'checked_in', 'on_break'].includes(r.status));
    const latestEnded = activeList.length === 0 && historyRes.length > 0 ? historyRes[0] : null;
    const showEventStatusCard = latestEnded && ['auto_cancelled', 'completed_break_timeout', 'cancelled_by_admin'].includes(latestEnded.status);

    const html = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Randevularım</h1>
          <p class="page-subtitle">QR check-in yap, oturumunu ve molalarını yönet</p>
        </div>
        <div class="controls-cluster">
          <button type="button" class="btn btn-outline btn-sm" data-action="demo-reminder-preview">🔔 Hatırlatma Bildirimi</button>
          <button type="button" class="btn btn-primary btn-sm" data-action="new-booking-shortcut">+ Yeni Randevu</button>
        </div>
      </div>

      ${state.ui.pushReminderBanner ? renderReminderBannerCard(state.ui.pushReminderBanner) : ''}

      <div class="appointments-grid">
        <div class="card-stack">
          ${activeList.length > 0
            ? activeList.map(r => renderActiveReservationCard(r, now)).join('')
            : (showEventStatusCard ? renderEndedEventCard(latestEnded, state.currentUser.id) : `
              <div class="card" style="text-align:center; padding:34px 20px;">
                <div style="font-size:2.1rem; margin-bottom:8px;">📅</div>
                <h3 style="margin:0 0 6px;">Aktif randevun bulunmuyor</h3>
                <p class="muted-note" style="margin:0 0 18px;">
                  Ana sayfadan salon ve masa seçerek 4 adımda yeni randevu oluşturabilirsin.
                </p>
                <button type="button" class="btn btn-primary" data-action="new-booking-shortcut">
                  Etüt Masası Seç
                </button>
              </div>
            `)}
        </div>

        <div class="card">
          <h3 style="margin:0 0 12px; font-size:1.05rem;">Geçmiş & İptal Kayıtları</h3>
          ${historyRes.length === 0 ? `
            <p class="muted-note" style="margin:0;">Henüz tamamlanmış veya iptal edilmiş randevu kaydın yok.</p>
          ` : `
            <div class="card-stack">
              ${historyRes.slice(0, 6).map(r => {
                const statusInfo = mapHistoryStatus(r.status);
                return `
                  <div class="alert-box" style="margin:0; padding:12px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
                      <strong>${escapeHtml(r.hallName || 'Etüt Salonu')} · ${r.deskCode}</strong>
                      <span class="status-chip ${statusInfo.cls}">${statusInfo.label}</span>
                    </div>
                    <div class="muted-note">${r.date} · ${global.YurtStore.formatHourRange(r.startHour, r.duration)}</div>
                    ${r.refundedHours > 0 ? `<div class="muted-note" style="color:#6ee7b7; margin-top:3px;">+${r.refundedHours} saat kotana iade edildi</div>` : ''}
                  </div>
                `;
              }).join('')}
            </div>
          `}
        </div>
      </div>
    `;

    renderPageShell('appointments', html);
  }

  document.addEventListener('click', (e) => {
    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.dataset.action;

    if (action === 'new-booking-shortcut') {
      global.YurtStore.updateUI({ bookingStep: 'halls', bookingConflictError: false });
      window.location.href = 'home.html';
    } else if (action === 'cancel-res') {
      const r = global.YurtStore.cancelReservation(actionEl.dataset.resId);
      if (r.earlyCheckout && r.refundedHours > 0) {
        showToast(`Erken çıkış yapıldı · ${r.refundedHours} saat günlük kotana iade edildi.`, 'success');
      } else {
        showToast('Rezervasyon sonlandırıldı.', 'info');
      }
    } else if (action === 'cancel-res-late') {
      global.YurtStore.cancelReservation(actionEl.dataset.resId, { forceLatePenalty: true });
      showToast('Son 30 dakikada iptal edildiği için bu seansın kotası yandı.', 'error');
    } else if (action === 'start-break') {
      const r = global.YurtStore.startBreak(actionEl.dataset.resId);
      if (r.ok) showToast('15 dakikalık molan başladı. Masan "Molada" olarak işaretlendi.', 'info');
    } else if (action === 'end-break') {
      global.YurtStore.endBreak(actionEl.dataset.resId);
      showToast('Moladan dönüldü! Çalışma oturumun devam ediyor.', 'success');
    } else if (action === 'demo-expire-res') {
      global.YurtStore.simulateTimeoutForReservation(actionEl.dataset.resId);
      showToast('Süre dolumu simüle edildi! Otomatik işlem uygulandı.', 'info');
    } else if (action === 'demo-reminder-preview') {
      global.YurtStore.triggerReminderPreview();
      showToast('15 dk öncesi hatırlatma bildirimi tetiklendi.', 'info');
    } else if (action === 'dismiss-reminder-preview') {
      global.YurtStore.updateUI({ pushReminderBanner: null });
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
