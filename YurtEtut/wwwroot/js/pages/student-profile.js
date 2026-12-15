(function (global) {
  'use strict';

  if (!global.YurtLayout.requireAuth('student')) return;

  const { escapeHtml } = global.YurtFloorPlan;
  const { renderPageShell, startCountdownTicker } = global.YurtLayout;

  function render() {
    const state = global.YurtStore.getState();
    if (!state.currentUser) return;

    const user = state.currentUser;
    const dates = global.YurtData.buildDateWindow();
    const todayIso = dates[0].iso;
    const used = global.YurtStore.getStudentUsedHours(user.id, todayIso);
    const remaining = Math.max(0, 4 - used);
    const pct = Math.min(100, Math.round((remaining / 4) * 100));
    const penalty = global.YurtStore.getStudentPenalty(user.id);

    const html = `
      <div class="narrow-panel">
        <div class="page-header">
          <div>
            <h1 class="page-title">Profil</h1>
            <p class="page-subtitle">Hesap bilgilerin, ceza puanı ve günlük kota kullanımın</p>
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
      </div>
    `;

    renderPageShell('profile', html);
  }

  global.YurtStore.subscribe(render);
  render();
  startCountdownTicker();
  global.YurtStore.hydrateRemote().then(() => {
    global.YurtStore.processExpirations();
    render();
  });
})(window);
