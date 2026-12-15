(function (global) {
  'use strict';

  if (!global.YurtLayout.requireAuth('student')) return;

  const { escapeHtml } = global.YurtFloorPlan;
  const { renderPageShell, showToast, startCountdownTicker } = global.YurtLayout;

  function render() {
    const state = global.YurtStore.getState();
    if (!state.currentUser) return;

    const user = state.currentUser;
    const dates = global.YurtData.buildDateWindow();
    const todayIso = dates[0].iso;
    const used = global.YurtStore.getStudentUsedHours(user.id, todayIso);
    const remaining = Math.max(0, 4 - used);
    const pct = Math.min(100, Math.round((remaining / 4) * 100));

    const weeklyUsed = global.YurtStore.getStudentWeeklyUsedHours(user.id);
    const weeklyRemaining = Math.max(0, 20 - weeklyUsed);
    const weeklyPct = Math.min(100, Math.round((weeklyRemaining / 20) * 100));

    const penalty = global.YurtStore.getStudentPenalty(user.id);
    const announcements = state.announcements || [];
    const firstHall = state.halls[0];
    const myFaults = (state.faultReports || []).filter(f => f.studentId === user.id);

    const html = `
      <div class="narrow-panel">
        <div class="page-header">
          <div>
            <h1 class="page-title">Profil</h1>
            <p class="page-subtitle">Hesap bilgilerin, kota kullanımın, duyurular ve arıza bildirimleri</p>
          </div>
        </div>

        <div class="card card-stack">
          <div class="profile-user-row">
            <div class="avatar-circle">${escapeHtml(user.initials)}</div>
            <div>
              <strong style="font-size:1.15rem; display:block;">${escapeHtml(user.name)}</strong>
              <span class="muted-note">Öğrenci No: ${escapeHtml(user.studentNo)}</span><br/>
              <span class="muted-note">${escapeHtml(user.block || 'A Blok')}</span>
            </div>
          </div>

          <div class="alert-box" style="margin:0;">
            <div style="display:flex; justify-content:space-between; align-items:baseline; margin-bottom:10px; gap:8px;">
              <div>
                <div class="muted-note">Bugünkü randevu hakkın</div>
                <strong style="font-size:1.45rem;">${remaining} saat kaldı</strong>
              </div>
              <span class="muted-note">Günlük toplam 4 saat</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill ${remaining === 0 ? 'danger' : ''}" style="width:${pct}%"></div>
            </div>
          </div>

          <div class="alert-box" style="margin:0;">
            <div style="display:flex; justify-content:space-between; align-items:baseline; margin-bottom:10px; gap:8px;">
              <div>
                <div class="muted-note">Haftalık randevu hakkın</div>
                <strong style="font-size:1.35rem;">${weeklyRemaining} saat kaldı</strong>
              </div>
              <span class="muted-note">Haftalık toplam 20 saat</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill ${weeklyRemaining === 0 ? 'danger' : ''}" style="width:${weeklyPct}%"></div>
            </div>
          </div>

          <div class="alert-box ${penalty.points > 0 ? 'danger' : ''}" style="margin:0;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <strong>Ceza Puanı (No-Show)</strong>
              <strong style="font-size:1.1rem;">${penalty.points} / 3</strong>
            </div>
            <p class="muted-note" style="margin:4px 0 0;">
              ${penalty.isSuspended
                ? '3 puana ulaştığınız için rezervasyon hakkınız 7 gün süreyle askıya alınmıştır.'
                : '15 dakika içinde QR check-in yapılmayan randevularda +1 ceza puanı işlenir. 3 puanda hak 7 gün askıya alınır.'}
            </p>
          </div>

          <div class="alert-box info" style="margin:0;">
            <strong>KVKK Gizlilik Güvencesi (FO-02)</strong>
            <p class="muted-note" style="margin:4px 0 0;">
              Adın, soyadın ve öğrenci numaran 6698 sayılı KVKK uyarınca diğer öğrencilerin ekranlarında asla gösterilmez.
            </p>
          </div>

          <button type="button" class="btn btn-danger-outline btn-full" data-layout-action="logout">
            Çıkış Yap
          </button>
        </div>

        <div class="card card-stack" style="margin-top:16px;">
          <h3 style="margin:0; font-size:1.05rem;">📢 Yurt Duyuruları</h3>
          ${announcements.length === 0 ? `
            <p class="muted-note" style="margin:0;">Henüz yayınlanmış duyuru bulunmuyor.</p>
          ` : announcements.map(a => `
            <div class="alert-box ${a.pinned ? 'info' : ''}" style="margin:0;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
                <strong>${a.pinned ? '📌 ' : ''}${escapeHtml(a.title)}</strong>
                <span class="muted-note">${new Date(a.createdAt).toLocaleDateString('tr-TR')}</span>
              </div>
              <p class="muted-note" style="margin:0;">${escapeHtml(a.content)}</p>
            </div>
          `).join('')}
        </div>

        <div class="card card-stack" style="margin-top:16px;">
          <h3 style="margin:0; font-size:1.05rem;">🔧 Masa Arıza Bildirimi</h3>
          <form id="fault-report-form" class="card-stack">
            <div class="form-row-2">
              <div class="form-group" style="margin:0;">
                <label class="form-label" for="fault-hall">Salon</label>
                <select id="fault-hall" name="hallId" class="form-select">
                  ${state.halls.map(h => `<option value="${h.id}">${escapeHtml(h.shortName)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group" style="margin:0;">
                <label class="form-label" for="fault-desk">Masa</label>
                <select id="fault-desk" name="deskId" class="form-select">
                  ${firstHall.desks.map(d => `<option value="${d.id}">${d.code} · ${escapeHtml(d.zone)}</option>`).join('')}
                </select>
              </div>
            </div>

            <div class="form-group" style="margin:0;">
              <label class="form-label" for="fault-category">Kategori</label>
              <select id="fault-category" name="category" class="form-select">
                <option value="Sandalye / Masa">Sandalye / Masa</option>
                <option value="Priz / Elektrik">Priz / Elektrik</option>
                <option value="Aydınlatma">Aydınlatma</option>
                <option value="Diğer">Diğer</option>
              </select>
            </div>

            <div class="form-group" style="margin:0;">
              <label class="form-label" for="fault-desc">Açıklama</label>
              <input id="fault-desc" name="description" type="text" class="form-input" placeholder="Arızayı kısaca açıklayın..." required minlength="5" />
            </div>

            <button type="submit" class="btn btn-primary btn-full">Arıza Bildirimi Gönder</button>
          </form>

          ${myFaults.length > 0 ? `
            <div class="card-stack" style="margin-top:8px;">
              <strong style="font-size:0.9rem;">Gönderdiğim Bildirimler</strong>
              ${myFaults.map(f => `
                <div class="alert-box" style="margin:0; padding:10px 12px;">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <strong>${escapeHtml(f.hallName)} · ${f.deskCode} (${escapeHtml(f.category)})</strong>
                    <span class="status-chip ${f.status === 'resolved' ? 'active' : f.status === 'in_maintenance' ? 'pending' : 'cancelled'}">
                      ${f.status === 'resolved' ? 'Çözüldü' : f.status === 'in_maintenance' ? 'Bakımda' : 'Açık'}
                    </span>
                  </div>
                  <div class="muted-note" style="margin-top:3px;">${escapeHtml(f.description)}</div>
                  ${f.resolutionNote ? `<div class="muted-note" style="color:#6ee7b7; margin-top:3px;">Not: ${escapeHtml(f.resolutionNote)}</div>` : ''}
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>
      </div>
    `;

    renderPageShell('profile', html);
  }

  document.addEventListener('change', (e) => {
    if (e.target.id === 'fault-hall') {
      const state = global.YurtStore.getState();
      const hall = state.halls.find(h => h.id === e.target.value);
      const deskSelect = document.getElementById('fault-desk');
      if (hall && deskSelect) {
        deskSelect.innerHTML = hall.desks.map(d => `<option value="${d.id}">${d.code} · ${escapeHtml(d.zone)}</option>`).join('');
      }
    }
  });

  document.addEventListener('submit', (e) => {
    if (e.target.id !== 'fault-report-form') return;
    e.preventDefault();
    const fd = new FormData(e.target);
    const res = global.YurtStore.submitFaultReport({
      hallId: fd.get('hallId'),
      deskId: fd.get('deskId'),
      category: fd.get('category'),
      description: fd.get('description')
    });
    if (res.ok) {
      showToast('Arıza bildiriminiz yurt görevlisine iletildi.', 'success');
      e.target.reset();
    } else {
      showToast(res.message || 'Bildirim gönderilemedi.', 'error');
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
