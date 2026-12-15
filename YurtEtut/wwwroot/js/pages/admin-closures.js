(function (global) {
  'use strict';

  if (!global.YurtLayout.requireAuth('admin')) return;

  const { escapeHtml } = global.YurtFloorPlan;
  const { renderPageShell, showToast, startCountdownTicker } = global.YurtLayout;

  function render() {
    const state = global.YurtStore.getState();
    if (!state.currentUser) return;

    const dates = global.YurtData.buildDateWindow();
    const firstHall = state.halls[0];
    const startHours = [
      { hour: 9, label: '09:00' }, { hour: 10, label: '10:00' }, { hour: 11, label: '11:00' },
      { hour: 12, label: '12:00' }, { hour: 13, label: '13:00' }, { hour: 14, label: '14:00' },
      { hour: 15, label: '15:00' }, { hour: 16, label: '16:00' }, { hour: 17, label: '17:00' },
      { hour: 18, label: '18:00' }, { hour: 19, label: '19:00' }, { hour: 20, label: '20:00' },
      { hour: 21, label: '21:00' }, { hour: 22, label: '22:00' }, { hour: 23, label: '23:00' },
      { hour: 0, label: '00:00' }, { hour: 1, label: '01:00' }
    ];
    const endHours = [
      { hour: 10, label: '10:00' }, { hour: 11, label: '11:00' }, { hour: 12, label: '12:00' },
      { hour: 13, label: '13:00' }, { hour: 14, label: '14:00' }, { hour: 15, label: '15:00' },
      { hour: 16, label: '16:00' }, { hour: 17, label: '17:00' }, { hour: 18, label: '18:00' },
      { hour: 19, label: '19:00' }, { hour: 20, label: '20:00' }, { hour: 21, label: '21:00' },
      { hour: 22, label: '22:00' }, { hour: 23, label: '23:00' }, { hour: 0, label: '00:00' },
      { hour: 1, label: '01:00' }, { hour: 2, label: '02:00' }
    ];

    const html = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Görevli Paneli · Kapatma & Aralıklar</h1>
          <p class="page-subtitle">Salon ya da masa kapat, aktif kapatılan aralıkları yönet (Mobil-17 & SG-05)</p>
        </div>
      </div>

      <div class="admin-split-grid">
        <div class="card">
          <h3 style="margin:0 0 4px;">Salon ya da masa kapat</h3>
          <p class="muted-note" style="margin:0 0 14px;">Seçili aralıkta çakışan randevular otomatik iptal edilir.</p>

          <form id="closure-form" class="card-stack">
            <div class="form-group" style="margin:0;">
              <label class="form-label" for="cls-hall">Salon</label>
              <select id="cls-hall" name="hallId" class="form-select">
                ${state.halls.map(h => `<option value="${h.id}">${escapeHtml(h.name)}</option>`).join('')}
              </select>
            </div>

            <div class="form-group" style="margin:0;">
              <label class="form-label">Kapatılacak</label>
              <input type="hidden" id="cls-target-type" name="targetType" value="hall" />
              <div class="segmented-row" data-seg-target="cls-target-type">
                <button type="button" class="seg-btn active" data-seg-val="hall">Tüm salon</button>
                <button type="button" class="seg-btn" data-seg-val="desk">Tek masa</button>
              </div>
            </div>

            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
              <div class="form-group" id="cls-desk-group" style="margin:0; display:none;">
                <label class="form-label" for="cls-desk">Masa no</label>
                <select id="cls-desk" name="deskId" class="form-select">
                  ${firstHall.desks.map(d => `<option value="${d.id}">${d.code} · ${escapeHtml(d.zone)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group" style="margin:0; grid-column: span 1;">
                <label class="form-label" for="cls-date">Tarih</label>
                <select id="cls-date" name="date" class="form-select">
                  ${dates.map(d => `<option value="${d.iso}">${d.dayNum} ${d.monthName} (${d.shortDay})</option>`).join('')}
                </select>
              </div>
            </div>

            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
              <div class="form-group" style="margin:0;">
                <label class="form-label" for="cls-hour">Başlangıç saati</label>
                <select id="cls-hour" name="startHour" class="form-select">
                  ${startHours.map(s => `<option value="${s.hour}" ${s.hour === 1 ? 'selected' : ''}>${s.label}</option>`).join('')}
                </select>
              </div>
              <div class="form-group" style="margin:0;">
                <label class="form-label" for="cls-end-hour">Bitiş saati</label>
                <select id="cls-end-hour" name="endHour" class="form-select">
                  ${endHours.map(s => `<option value="${s.hour}" ${s.hour === 2 ? 'selected' : ''}>${s.label}</option>`).join('')}
                </select>
              </div>
            </div>

            <label class="toggle-switch-label" style="width:100%; justify-content:space-between;">
              <span>Tüm gün kapat</span>
              <input type="checkbox" id="cls-allday" name="allDay" class="toggle-switch-input" />
              <span class="switch-track"></span>
            </label>

            <div class="form-group" style="margin:0;">
              <label class="form-label">Sebep</label>
              <input type="hidden" id="cls-reason-type" name="reasonType" value="Temizlik" />
              <div class="segmented-row three" data-seg-target="cls-reason-type">
                <button type="button" class="seg-btn active" data-seg-val="Temizlik">Temizlik</button>
                <button type="button" class="seg-btn" data-seg-val="Bakım">Bakım</button>
                <button type="button" class="seg-btn" data-seg-val="Arıza">Arıza</button>
              </div>
            </div>

            <div class="alert-box warning" style="margin:0; font-size:0.82rem;">
              Bu saat aralığında randevusu olan öğrencilerin randevuları iptal edilir ve öğrencilere bilgilendirme mesajı gönderilir.
            </div>

            <button type="submit" class="btn btn-primary btn-full">Kapat</button>
          </form>
        </div>

        <div class="card card-stack">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <div>
              <h3 style="margin:0;">Kapatılan Aralıklar</h3>
              <span class="muted-note">Aktif kapatmalar</span>
            </div>
            <span class="free-badge">${state.closures.length} kayıt</span>
          </div>

          <div class="alert-box info" style="margin:0;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <strong>Sabit Yönerge · 01:00 - 02:00</strong>
              <span class="status-chip active">Otomatik</span>
            </div>
            <p class="muted-note" style="margin:4px 0 0;">
              Yükseköğrenim Yurtları Yönergesi gereği tüm salonlar her gece temizlik için kilitlidir.
            </p>
          </div>

          ${state.closures.length === 0 ? `
            <p class="muted-note" style="margin:0;">Henüz eklenmiş özel tarihli kapatma kuralı yok.</p>
          ` : state.closures.map(c => {
            const hall = state.halls.find(h => h.id === c.hallId);
            const desk = c.deskId ? hall?.desks.find(d => d.id === c.deskId) : null;
            const timeLabel = c.allDay ? 'Tüm gün' : global.YurtStore.formatHourRange(c.startHour, c.duration);
            const pillCls = c.reasonType === 'Arıza' ? 'cancelled' : c.reasonType === 'Bakım' ? 'pending' : 'break';
            return `
              <div class="alert-box" style="margin:0;">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                  <div>
                    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:4px;">
                      <strong>${escapeHtml(hall?.shortName || '')}${desk ? ' · Masa ' + desk.code : ' · Tüm salon'}</strong>
                      <span class="status-chip ${pillCls}">${escapeHtml(c.reasonType || 'Temizlik')}</span>
                    </div>
                    <div class="muted-note">${c.date} · ${timeLabel}</div>
                  </div>
                  <button
                    type="button"
                    class="btn btn-danger-outline btn-sm"
                    data-action="admin-remove-closure"
                    data-closure-id="${c.id}"
                  >
                    Kaldır
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;

    renderPageShell('closures', html);
  }

  document.addEventListener('click', (e) => {
    const segBtn = e.target.closest('[data-seg-val]');
    if (segBtn) {
      const group = segBtn.closest('[data-seg-target]');
      if (group) {
        const inputId = group.dataset.segTarget;
        const hiddenInput = document.getElementById(inputId);
        if (hiddenInput) hiddenInput.value = segBtn.dataset.segVal;
        group.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
        segBtn.classList.add('active');
        if (inputId === 'cls-target-type') {
          const deskGroup = document.getElementById('cls-desk-group');
          if (deskGroup) deskGroup.style.display = segBtn.dataset.segVal === 'desk' ? 'block' : 'none';
        }
      }
      return;
    }

    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;
    if (actionEl.dataset.action === 'admin-remove-closure') {
      global.YurtStore.removeClosure(actionEl.dataset.closureId);
      showToast('Planlı kapatma kaydı kaldırıldı.', 'info');
    }
  });

  document.addEventListener('change', (e) => {
    if (e.target.id === 'cls-hall') {
      const state = global.YurtStore.getState();
      const hall = state.halls.find(h => h.id === e.target.value);
      const deskSelect = document.getElementById('cls-desk');
      if (hall && deskSelect) {
        deskSelect.innerHTML = hall.desks.map(d => `<option value="${d.id}">${d.code} · ${escapeHtml(d.zone)}</option>`).join('');
      }
    }
  });

  document.addEventListener('submit', (e) => {
    if (e.target.id !== 'closure-form') return;
    e.preventDefault();
    const fd = new FormData(e.target);
    const res = global.YurtStore.addScheduledClosure({
      targetType: fd.get('targetType'),
      hallId: fd.get('hallId'),
      deskId: fd.get('deskId'),
      date: fd.get('date'),
      startHour: fd.get('startHour'),
      endHour: fd.get('endHour'),
      allDay: fd.get('allDay') === 'on',
      reasonType: fd.get('reasonType'),
      reason: fd.get('reasonType')
    });
    if (res.ok) {
      showToast(
        `Kapatma aralığı kaydedildi.${res.cancelledCount > 0 ? ' Çakışan ' + res.cancelledCount + ' randevu iptal edildi ve öğrencilere bildirildi.' : ''}`,
        'success'
      );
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
