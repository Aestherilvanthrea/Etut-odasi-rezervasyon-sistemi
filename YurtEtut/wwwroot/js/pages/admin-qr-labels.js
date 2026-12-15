(function (global) {
  'use strict';

  if (!global.YurtLayout.requireAuth('admin')) return;

  const { escapeHtml, renderQrSvg, renderBrandLogo } = global.YurtFloorPlan;
  const { renderPageShell, startCountdownTicker } = global.YurtLayout;

  function render() {
    const state = global.YurtStore.getState();
    if (!state.currentUser) return;

    const hall = state.halls.find(h => h.id === state.ui.adminSelectedHallId) || state.halls[0];
    const selectedDesk = hall.desks.find(d => d.id === state.ui.adminSelectedDeskId) || hall.desks[0];

    const html = `
      <div class="page-header no-print">
        <div>
          <h1 class="page-title">Masa QR Etiketleri</h1>
          <p class="page-subtitle">Kesip masalara yapıştırın · UV dayanımlı etikete yazdırın (Masa-QR-Etik)</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" data-action="print-qr-labels">
          🖨️ Etiketleri Yazdır
        </button>
      </div>

      <div class="controls-cluster no-print" style="margin-bottom:16px;">
        ${state.halls.map(h => `
          <button
            type="button"
            class="btn btn-sm ${h.id === hall.id ? 'btn-primary' : 'btn-outline'}"
            data-action="admin-select-hall"
            data-hall-id="${h.id}"
          >
            ${escapeHtml(h.shortName)}
          </button>
        `).join('')}
      </div>

      <div class="admin-split-grid">
        <div class="card printable-sheet">
          <div style="margin-bottom:12px;">
            <strong style="font-size:1.05rem;">${escapeHtml(hall.name)} · Masa QR Etiketleri</strong>
            <div class="muted-note">Kesip masalara yapıştırın · UV dayanımlı etikete yazdırın</div>
          </div>

          <div class="qr-sheet-grid">
            ${hall.desks.slice(0, 12).map(desk => `
              <button
                type="button"
                class="qr-sticker-card ${selectedDesk.id === desk.id ? 'active' : ''}"
                data-desk-id="${desk.id}"
              >
                <div class="qr-sticker-code-wrap">
                  ${renderQrSvg(`YURT-ETUT|${hall.id}|${desk.code}`, 72, '#0f2554')}
                </div>
                <div class="qr-sticker-info">
                  <small>${escapeHtml(hall.shortName)}</small>
                  <strong>${desk.code}</strong>
                  <span>${desk.hasOutlet ? '⚡ Prizli' : 'Prizsiz'} · ${escapeHtml(desk.zone)}</span>
                </div>
                <div class="qr-sticker-foot">Check-in: uygulamada «QR Kod Okut»</div>
              </button>
            `).join('')}
          </div>
        </div>

        <div class="card no-print">
          <div class="muted-note" style="margin-bottom:10px;">Tekil Masa Posteri Önizleme (Tıklanan Masa)</div>
          <div class="qr-poster-card">
            <div class="qr-poster-header">
              ${renderBrandLogo(42)}
              <div>
                <strong>Yurt Etüt</strong>
                <span>Rezervasyon Uygulaması</span>
              </div>
            </div>
            <div class="qr-poster-body">
              <div class="qr-poster-hall">${escapeHtml(hall.name)}</div>
              <div class="qr-poster-desk">${selectedDesk.code}</div>
              <div class="qr-poster-tags">
                ${selectedDesk.hasOutlet ? '<span>⚡ Prizli</span>' : '<span>Prizsiz</span>'}
                <span>${escapeHtml(selectedDesk.zone)}</span>
              </div>
              <div class="qr-poster-svg">
                ${renderQrSvg(`YURT-ETUT|${hall.id}|${selectedDesk.code}`, 168, '#0f2554')}
              </div>
              <div class="qr-poster-foot">
                <strong>Check-in: uygulamada «QR Kod Okut»</strong>
                <span>Yalnızca yurt içinde geçerlidir</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    renderPageShell('qrlabels', html);
  }

  document.addEventListener('click', (e) => {
    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) {
      const deskBtn = e.target.closest('[data-desk-id]');
      if (deskBtn) {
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
    } else if (action === 'print-qr-labels') {
      window.print();
    }
  });

  global.YurtStore.subscribe(render);
  render();
  startCountdownTicker();
})(window);
