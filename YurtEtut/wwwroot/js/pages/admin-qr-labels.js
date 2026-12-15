(function (global) {
  'use strict';

  if (!global.YurtLayout.requireAuth('admin')) return;

  const { escapeHtml, renderQrSvg, renderBrandLogo } = global.YurtFloorPlan;
  const { renderPageShell, showToast, startCountdownTicker } = global.YurtLayout;

  let searchQuery = '';

  function render() {
    const state = global.YurtStore.getState();
    if (!state.currentUser) return;

    const hall = state.halls.find(h => h.id === state.ui.adminSelectedHallId) || state.halls[0];
    const selectedDesk = hall.desks.find(d => d.id === state.ui.adminSelectedDeskId) || hall.desks[0];

    const q = searchQuery.trim().toLowerCase();
    const filteredDesks = q
      ? hall.desks.filter(d =>
          d.code.toLowerCase().includes(q) ||
          d.zone.toLowerCase().includes(q) ||
          (d.qrCode || '').toLowerCase().includes(q)
        )
      : hall.desks;

    const html = `
      <div class="page-header no-print">
        <div>
          <h1 class="page-title">Masa QR Etiketleri</h1>
          <p class="page-subtitle">Her masa için benzersiz QR kodları · Kesip masalara yapıştırın veya yazdırın</p>
        </div>
        <div class="controls-cluster">
          <button type="button" class="btn btn-outline btn-sm" data-action="regen-hall-qrs" data-hall-id="${hall.id}">
            🔄 Tüm Salon QR'larını Yenile
          </button>
          <button type="button" class="btn btn-primary btn-sm" data-action="print-qr-labels">
            🖨️ Etiketleri Yazdır
          </button>
        </div>
      </div>

      <div class="desk-toolbar no-print" style="margin-bottom:16px;">
        <div class="controls-cluster">
          ${state.halls.map(h => `
            <button
              type="button"
              class="btn btn-sm ${h.id === hall.id ? 'btn-primary' : 'btn-outline'}"
              data-action="admin-select-hall"
              data-hall-id="${h.id}"
            >
              ${escapeHtml(h.shortName)} (${h.desks.length})
            </button>
          `).join('')}
        </div>

        <input
          id="qr-desk-search"
          type="search"
          class="form-input"
          style="max-width:240px; padding:8px 12px;"
          placeholder="Masa ara (M01, Pencere...)"
          value="${escapeHtml(searchQuery)}"
        />
      </div>

      <div class="admin-split-grid">
        <div class="card printable-sheet">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:12px; flex-wrap:wrap;">
            <div>
              <strong style="font-size:1.05rem;">${escapeHtml(hall.name)} · Masa QR Etiketleri</strong>
              <div class="muted-note">Gösterilen: ${filteredDesks.length} / ${hall.desks.length} masa</div>
            </div>
          </div>

          <div class="qr-sheet-grid">
            ${filteredDesks.length === 0 ? `
              <p class="muted-note" style="grid-column: 1 / -1;">Aramanızla eşleşen masa bulunamadı.</p>
            ` : filteredDesks.map(desk => `
              <button
                type="button"
                class="qr-sticker-card ${selectedDesk.id === desk.id ? 'active' : ''}"
                data-desk-id="${desk.id}"
              >
                <div class="qr-sticker-code-wrap">
                  ${renderQrSvg(desk.qrPayload, 74, '#0f2554')}
                </div>
                <div class="qr-sticker-info">
                  <small>${escapeHtml(hall.shortName)}</small>
                  <strong>${desk.code}</strong>
                  <span>${desk.hasOutlet ? '⚡ Prizli' : 'Prizsiz'} · ${escapeHtml(desk.zone)}</span>
                  <code class="qr-unique-code">${escapeHtml(desk.qrCode)}</code>
                </div>
                <div class="qr-sticker-foot">Check-in: «QR Kod Okut» veya «Kod Gir»</div>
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
              <div id="qr-poster-svg-wrap" class="qr-poster-svg">
                ${renderQrSvg(selectedDesk.qrPayload, 184, '#0f2554')}
              </div>
              <div class="qr-poster-code-pill">${escapeHtml(selectedDesk.qrCode)}</div>
              <div class="qr-poster-foot">
                <strong>Check-in: «QR Kod Okut» veya kodu manuel girin</strong>
                <span>Her masa için benzersiz güvenlik kodu</span>
              </div>
            </div>
          </div>

          <div class="card-stack" style="margin-top:12px;">
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
              <button type="button" class="btn btn-outline btn-sm" data-action="copy-desk-code" data-code="${escapeHtml(selectedDesk.qrCode)}">
                📋 Kodu Kopyala
              </button>
              <button type="button" class="btn btn-outline btn-sm" data-action="download-desk-svg" data-hall-id="${hall.id}" data-desk-code="${selectedDesk.code}">
                ⬇ SVG İndir
              </button>
            </div>
            <button type="button" class="btn btn-primary btn-sm btn-full" data-action="regen-desk-qr" data-hall-id="${hall.id}" data-desk-id="${selectedDesk.id}">
              🔄 ${selectedDesk.code} İçin Yeni Benzersiz QR Üret
            </button>
          </div>
        </div>
      </div>
    `;

    renderPageShell('qrlabels', html);

    const searchInput = document.getElementById('qr-desk-search');
    if (searchInput && document.activeElement !== searchInput && searchQuery) {
      // keep value synced without stealing focus unnecessarily
      searchInput.value = searchQuery;
    }
  }

  document.addEventListener('input', (e) => {
    if (e.target.id === 'qr-desk-search') {
      const pos = e.target.selectionStart;
      searchQuery = e.target.value;
      render();
      const restored = document.getElementById('qr-desk-search');
      if (restored) {
        restored.focus();
        if (typeof pos === 'number') restored.setSelectionRange(pos, pos);
      }
    }
  });

  document.addEventListener('click', async (e) => {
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
      searchQuery = '';
      global.YurtStore.updateUI({
        adminSelectedHallId: actionEl.dataset.hallId,
        adminSelectedDeskId: hall?.desks[0]?.id || null
      });
    } else if (action === 'print-qr-labels') {
      window.print();
    } else if (action === 'regen-desk-qr') {
      const r = global.YurtStore.regenerateDeskQr(actionEl.dataset.hallId, actionEl.dataset.deskId);
      if (r.ok) {
        showToast(`Yeni benzersiz QR kod üretildi: ${r.qrCode}`, 'success');
      }
    } else if (action === 'regen-hall-qrs') {
      const r = global.YurtStore.regenerateHallQrs(actionEl.dataset.hallId);
      if (r.ok) {
        showToast(`${r.count} masa için yeni benzersiz QR kodlar üretildi.`, 'success');
      }
    } else if (action === 'copy-desk-code') {
      const code = actionEl.dataset.code || '';
      try {
        await navigator.clipboard.writeText(code);
        showToast(`Kod kopyalandı: ${code}`, 'success');
      } catch {
        showToast(`Kod: ${code}`, 'info');
      }
    } else if (action === 'download-desk-svg') {
      const svg = document.querySelector('#qr-poster-svg-wrap svg');
      if (!svg) return;
      const serializer = new XMLSerializer();
      const source = serializer.serializeToString(svg);
      const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `QR-${actionEl.dataset.hallId}-${actionEl.dataset.deskCode}.svg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('QR SVG indirildi.', 'success');
    }
  });

  global.YurtStore.subscribe(render);
  render();
  startCountdownTicker();
})(window);
