(function (global) {
  'use strict';

  if (!global.YurtLayout.requireAuth('admin')) return;

  const { escapeHtml } = global.YurtFloorPlan;
  const { renderPageShell, showToast, startCountdownTicker } = global.YurtLayout;

  function render() {
    const state = global.YurtStore.getState();
    if (!state.currentUser) return;

    const announcements = state.announcements || [];
    const faults = state.faultReports || [];

    const html = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Duyurular & Arıza Bildirimleri</h1>
          <p class="page-subtitle">Öğrencilere duyuru yayınlayın ve masa arıza bildirimlerini yönetin</p>
        </div>
      </div>

      <div class="admin-split-grid">
        <div class="card card-stack">
          <h3 style="margin:0;">📢 Yeni Duyuru Yayınla</h3>
          <form id="announcement-form" class="card-stack">
            <div class="form-group" style="margin:0;">
              <label class="form-label" for="ann-title">Başlık</label>
              <input id="ann-title" name="title" type="text" class="form-input" placeholder="Örn: Hafta Sonu Etüt Saatleri" required />
            </div>
            <div class="form-group" style="margin:0;">
              <label class="form-label" for="ann-hall">Hedef Salon</label>
              <select id="ann-hall" name="hallId" class="form-select">
                <option value="all">Tüm Salonlar</option>
                ${state.halls.map(h => `<option value="${h.id}">${escapeHtml(h.shortName)}</option>`).join('')}
              </select>
            </div>
            <div class="form-group" style="margin:0;">
              <label class="form-label" for="ann-content">İçerik</label>
              <textarea id="ann-content" name="content" class="form-input" rows="3" placeholder="Duyuru metnini yazın..." required></textarea>
            </div>
            <label class="toggle-switch-label" style="width:100%; justify-content:space-between;">
              <span>📌 Öğrenci ana sayfasına sabitle</span>
              <input type="checkbox" name="pinned" class="toggle-switch-input" />
              <span class="switch-track"></span>
            </label>
            <button type="submit" class="btn btn-primary btn-full">Duyuru Yayınla</button>
          </form>

          <hr style="border:0; border-top:1px solid rgba(255,255,255,0.1); margin:6px 0;" />
          <h4 style="margin:0;">Yayındaki Duyurular (${announcements.length})</h4>
          ${announcements.length === 0 ? `
            <p class="muted-note" style="margin:0;">Henüz duyuru yok.</p>
          ` : announcements.map(a => `
            <div class="alert-box ${a.pinned ? 'info' : ''}" style="margin:0;">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                <div>
                  <strong>${a.pinned ? '📌 ' : ''}${escapeHtml(a.title)}</strong>
                  <p class="muted-note" style="margin:4px 0 0;">${escapeHtml(a.content)}</p>
                </div>
                <div class="controls-cluster" style="flex-shrink:0;">
                  <button type="button" class="btn btn-outline btn-sm" data-action="toggle-pin" data-id="${a.id}">
                    ${a.pinned ? 'Kaldır' : 'Sabitle'}
                  </button>
                  <button type="button" class="btn btn-danger-outline btn-sm" data-action="delete-ann" data-id="${a.id}">
                    Sil
                  </button>
                </div>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="card card-stack">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <h3 style="margin:0;">🔧 Arıza Bildirimleri</h3>
            <span class="free-badge">${faults.filter(f => f.status !== 'resolved').length} açık</span>
          </div>

          ${faults.length === 0 ? `
            <p class="muted-note" style="margin:0;">Öğrencilerden gelen arıza bildirimi bulunmuyor.</p>
          ` : faults.map(f => `
            <div class="alert-box ${f.status === 'resolved' ? '' : 'warning'}" style="margin:0;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
                <strong>${escapeHtml(f.hallName)} · Masa ${f.deskCode}</strong>
                <span class="status-chip ${f.status === 'resolved' ? 'active' : f.status === 'in_maintenance' ? 'pending' : 'cancelled'}">
                  ${f.status === 'resolved' ? 'Çözüldü' : f.status === 'in_maintenance' ? 'Bakımda' : 'Açık'}
                </span>
              </div>
              <div class="muted-note"><strong>${escapeHtml(f.category)}</strong> · Öğrenci: ${escapeHtml(f.studentNo)}</div>
              <p class="muted-note" style="color:#fff; margin:6px 0;">${escapeHtml(f.description)}</p>
              ${f.resolutionNote ? `<div class="muted-note" style="color:#6ee7b7; margin-bottom:6px;">Çözüm Notu: ${escapeHtml(f.resolutionNote)}</div>` : ''}

              ${f.status !== 'resolved' ? `
                <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:8px;">
                  ${f.status === 'open' ? `
                    <button type="button" class="btn btn-outline btn-sm" data-action="fault-maintenance" data-id="${f.id}">
                      🔧 Masayı Bakıma Al
                    </button>
                  ` : ''}
                  <button type="button" class="btn btn-success btn-sm" data-action="fault-resolve" data-id="${f.id}">
                    ✓ Çözüldü İşaretle
                  </button>
                </div>
              ` : ''}
            </div>
          `).join('')}
        </div>
      </div>
    `;

    renderPageShell('announcements', html);
  }

  document.addEventListener('submit', (e) => {
    if (e.target.id !== 'announcement-form') return;
    e.preventDefault();
    const fd = new FormData(e.target);
    const res = global.YurtStore.addAnnouncement({
      title: fd.get('title'),
      content: fd.get('content'),
      hallId: fd.get('hallId'),
      pinned: fd.get('pinned') === 'on'
    });
    if (res.ok) {
      showToast('Duyuru yayınlandı.', 'success');
      e.target.reset();
    } else {
      showToast(res.message, 'error');
    }
  });

  document.addEventListener('click', (e) => {
    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.dataset.action;
    const id = actionEl.dataset.id;

    if (action === 'toggle-pin') {
      global.YurtStore.toggleAnnouncementPin(id);
      showToast('Duyuru sabitleme durumu güncellendi.', 'info');
    } else if (action === 'delete-ann') {
      global.YurtStore.deleteAnnouncement(id);
      showToast('Duyuru silindi.', 'info');
    } else if (action === 'fault-maintenance') {
      global.YurtStore.setFaultReportInMaintenance(id);
      showToast('Masa bakıma alındı.', 'info');
    } else if (action === 'fault-resolve') {
      global.YurtStore.resolveFaultReport(id, 'Görevli tarafından kontrol edilip çözüldü.');
      showToast('Arıza bildirimi çözüldü olarak işaretlendi.', 'success');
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
