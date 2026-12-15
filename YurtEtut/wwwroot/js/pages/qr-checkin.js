(function (global) {
  'use strict';

  if (!global.YurtLayout.requireAuth('student')) return;

  const { escapeHtml } = global.YurtFloorPlan;
  const { renderPageShell, showToast, startCountdownTicker } = global.YurtLayout;
  const scanner = global.YurtQrScanner.createQrScanner();

  const params = new URLSearchParams(window.location.search);
  const queryResId = params.get('resId');

  const uiState = {
    mode: 'camera', // 'camera' | 'code'
    step: 'scan', // 'scan' | 'wrong_desk' | 'location_error' | 'success'
    scannedCode: '',
    cameraStatus: 'idle', // 'idle' | 'starting' | 'active' | 'error'
    cameraError: '',
    manualCode: ''
  };

  function getTargetReservation(state) {
    const myRes = state.reservations.filter(r => r.studentId === state.currentUser.id);
    if (queryResId) {
      const exact = myRes.find(r => r.id === queryResId);
      if (exact) return exact;
    }
    return myRes.find(r => r.status === 'pending_checkin') || null;
  }

  function stopCamera() {
    const videoEl = document.getElementById('qr-video');
    scanner.stop(videoEl);
    uiState.cameraStatus = 'idle';
  }

  async function startCamera() {
    if (uiState.mode !== 'camera' || uiState.step !== 'scan') return;
    const videoEl = document.getElementById('qr-video');
    if (!videoEl) return;

    uiState.cameraStatus = 'starting';
    uiState.cameraError = '';
    updateCameraStatusUI();

    await scanner.start(videoEl, {
      onReady: () => {
        uiState.cameraStatus = 'active';
        uiState.cameraError = '';
        updateCameraStatusUI();
      },
      onDetect: (rawValue) => {
        uiState.cameraStatus = 'idle';
        handleCodeSubmission(rawValue);
      },
      onError: (errMsg) => {
        uiState.cameraStatus = 'error';
        uiState.cameraError = errMsg;
        updateCameraStatusUI();
      }
    });
  }

  function updateCameraStatusUI() {
    const statusEl = document.getElementById('qr-camera-status');
    const errorEl = document.getElementById('qr-camera-error');
    const viewfinderEl = document.getElementById('qr-viewfinder');
    if (statusEl) {
      if (uiState.cameraStatus === 'starting') {
        statusEl.textContent = 'Kamera başlatılıyor...';
      } else if (uiState.cameraStatus === 'active') {
        statusEl.textContent = 'Kamera aktif · QR kodu çerçeveye hizalayın';
      } else if (uiState.cameraStatus === 'error') {
        statusEl.textContent = 'Kamera kullanılamıyor';
      } else {
        statusEl.textContent = 'Kamera bekleniyor';
      }
    }
    if (errorEl) {
      errorEl.hidden = !uiState.cameraError;
      errorEl.textContent = uiState.cameraError;
    }
    if (viewfinderEl) {
      viewfinderEl.classList.toggle('is-streaming', uiState.cameraStatus === 'active');
    }
  }

  function handleCodeSubmission(rawCode, locVerified = true) {
    const state = global.YurtStore.getState();
    const res = getTargetReservation(state);
    if (!res) {
      showToast('Aktif bekleyen randevu bulunamadı.', 'error');
      return;
    }

    stopCamera();
    const result = global.YurtStore.verifyQrCheckIn(res.id, {
      scannedCode: rawCode,
      locationVerified: locVerified,
      wifiVerified: locVerified
    });

    if (result.ok) {
      uiState.step = 'success';
      uiState.scannedCode = res.deskCode;
      showToast('QR Check-in tamamlandı! İyi çalışmalar.', 'success');
    } else if (result.code === 'TOO_EARLY') {
      uiState.step = 'too_early';
      uiState.checkinOpenAt = result.checkinOpenAt;
      showToast(result.message, 'error');
    } else if (result.code === 'LOCATION_FAILED') {
      uiState.step = 'location_error';
      uiState.scannedCode = rawCode;
      showToast(result.message, 'error');
    } else if (result.code === 'WRONG_DESK') {
      uiState.step = 'wrong_desk';
      uiState.scannedCode = result.scanned;
      showToast(result.message, 'error');
    } else {
      showToast(result.message || 'Check-in doğrulanamadı.', 'error');
    }
    render();
  }

  function renderNoReservation() {
    return `
      <div class="narrow-panel">
        <div class="page-header">
          <div class="page-title-row">
            <a href="appointments.html" class="back-btn" style="text-decoration:none;" aria-label="Geri">←</a>
            <div>
              <h1 class="page-title">QR Check-in</h1>
              <p class="page-subtitle">Check-in bekleyen randevu bulunamadı</p>
            </div>
          </div>
        </div>
        <div class="card" style="text-align:center; padding:32px 20px;">
          <p class="muted-note" style="margin:0 0 18px;">Şu anda check-in bekleyen aktif bir randevun yok.</p>
          <a href="appointments.html" class="btn btn-primary" style="text-decoration:none;">Randevularıma Dön</a>
        </div>
      </div>
    `;
  }

  function renderResultStep(res) {
    const startLabel = `${String(res.startHour).padStart(2, '0')}:00`;
    const timeRange = global.YurtStore.formatHourRange(res.startHour, res.duration);

    if (uiState.step === 'too_early') {
      const openTime = uiState.checkinOpenAt
        ? new Date(uiState.checkinOpenAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
        : startLabel;
      return `
        <div class="narrow-panel">
          <div class="page-header">
            <div class="page-title-row">
              <a href="appointments.html" class="back-btn" style="text-decoration:none;" aria-label="Geri">←</a>
              <div>
                <h1 class="page-title">QR Check-in</h1>
                <p class="page-subtitle">${escapeHtml(res.hallName)} · Masa ${res.deskCode} · ${startLabel}</p>
              </div>
            </div>
          </div>
          <div class="card alert-box warning" style="text-align:center; padding:28px 22px;">
            <div class="qr-circle-icon warning">⏱</div>
            <h2 style="margin:12px 0 8px;">Yoklama Henüz Açılmadı</h2>
            <p class="muted-note" style="color:#fff; margin:0 0 20px;">
              QR check-in yalnızca seans başlangıcından 10 dakika önce açılır.<br/>
              Açılış saati: <strong>${escapeHtml(openTime)}</strong> (${escapeHtml(res.date)})
            </p>
            <div class="card-stack">
              <a href="appointments.html" class="btn btn-primary btn-full" style="text-decoration:none;">Randevulara Dön</a>
            </div>
          </div>
        </div>
      `;
    }

    if (uiState.step === 'wrong_desk') {
      return `
        <div class="narrow-panel">
          <div class="page-header">
            <div class="page-title-row">
              <a href="appointments.html" class="back-btn" style="text-decoration:none;" aria-label="Geri">←</a>
              <div>
                <h1 class="page-title">QR Kod Okut</h1>
                <p class="page-subtitle">${escapeHtml(res.hallName)} · Masa ${res.deskCode} · ${startLabel}</p>
              </div>
            </div>
          </div>
          <div class="card alert-box danger" style="text-align:center; padding:28px 22px;">
            <div class="qr-circle-icon danger">!</div>
            <h2 style="margin:12px 0 8px;">Hatalı Masa!</h2>
            <p class="muted-note" style="color:#fff; margin:0 0 20px;">
              Rezerve ettiğiniz masa: <strong>${res.deskCode}</strong>,<br/>
              okutulan / girilen kod: <strong>${escapeHtml(uiState.scannedCode || 'Bilinmiyor')}</strong>.<br/>
              Lütfen kendi masanızın kodunu kullanın.
            </p>
            <div class="card-stack">
              <button type="button" class="btn btn-primary btn-full" data-action="qr-retry">Tekrar Dene</button>
              <a href="appointments.html" class="btn btn-outline btn-full" style="text-decoration:none;">Randevulara Dön</a>
            </div>
          </div>
        </div>
      `;
    }

    if (uiState.step === 'location_error') {
      return `
        <div class="narrow-panel">
          <div class="page-header">
            <div class="page-title-row">
              <a href="appointments.html" class="back-btn" style="text-decoration:none;" aria-label="Geri">←</a>
              <div>
                <h1 class="page-title">QR Kod Okut</h1>
                <p class="page-subtitle">${escapeHtml(res.hallName)} · Masa ${res.deskCode} · ${startLabel}</p>
              </div>
            </div>
          </div>
          <div class="card alert-box warning" style="text-align:center; padding:28px 22px;">
            <div class="qr-circle-icon warning">!</div>
            <h2 style="margin:12px 0 8px;">Konum doğrulanamadı</h2>
            <p class="muted-note" style="color:#fff; margin:0 0 20px;">
              Check-in yalnızca yurt içinde yapılabilir.<br/>
              Yurt Wi-Fi ağına bağlan ya da konum iznini aç, sonra tekrar dene.
            </p>
            <div class="card-stack">
              <button type="button" class="btn btn-primary btn-full" data-action="qr-retry">Tekrar Dene</button>
              <a href="appointments.html" class="btn btn-outline btn-full" style="text-decoration:none;">Vazgeç</a>
            </div>
          </div>
        </div>
      `;
    }

    return `
      <div class="narrow-panel">
        <div class="card" style="text-align:center; padding:34px 22px;">
          <div class="qr-circle-icon success">✓</div>
          <h2 style="margin:14px 0 6px; font-size:1.45rem;">Check-in tamamlandı</h2>
          <p class="muted-note" style="margin:0 0 18px;">
            Masa <strong>${res.deskCode}</strong> artık senin adına kullanımda.
          </p>
          <div class="alert-box info" style="text-align:left; margin-bottom:20px;">
            <strong style="display:block; margin-bottom:4px;">${escapeHtml(res.hallName)}</strong>
            <span class="muted-note">Masa ${res.deskCode} · ${timeRange}</span><br/>
            <span class="muted-note">Mola ve Erken Çıkış butonları aktif.</span>
          </div>
          <a href="appointments.html" class="btn btn-primary btn-full" style="text-decoration:none;">
            Oturuma Git
          </a>
        </div>
      </div>
    `;
  }

  function renderScanStep(res) {
    const startLabel = `${String(res.startHour).padStart(2, '0')}:00`;
    const isCamera = uiState.mode === 'camera';

    return `
      <div class="narrow-panel">
        <div class="page-header">
          <div class="page-title-row">
            <a href="appointments.html" class="back-btn" style="text-decoration:none;" aria-label="Geri">←</a>
            <div>
              <h1 class="page-title">QR Check-in</h1>
              <p class="page-subtitle">Masanın üzerindeki QR kodu okut veya masa kodunu gir</p>
            </div>
          </div>
        </div>

        <div class="card card-stack">
          <div class="selected-hall-banner" style="margin-bottom:0;">
            <div>
              <div style="font-size:0.75rem; color:var(--text-muted); font-weight:500;">Randevun</div>
              <div>${escapeHtml(res.hallName)} · Masa ${res.deskCode} · ${startLabel}</div>
            </div>
          </div>

          <div class="role-switch-tabs" style="margin-bottom:0;" role="tablist">
            <button type="button" class="role-switch-btn ${isCamera ? 'active' : ''}" data-action="set-qr-mode" data-mode="camera">
              📷 Kamera ile Okut
            </button>
            <button type="button" class="role-switch-btn ${!isCamera ? 'active' : ''}" data-action="set-qr-mode" data-mode="code">
              ⌨️ Kod Gir
            </button>
          </div>

          ${isCamera ? `
            <div class="qr-scanner-box">
              <div id="qr-viewfinder" class="qr-viewfinder qr-camera-viewfinder">
                <video id="qr-video" class="qr-video-feed" playsinline muted></video>
                <span class="qr-corner tl"></span>
                <span class="qr-corner tr"></span>
                <span class="qr-corner bl"></span>
                <span class="qr-corner br"></span>
                <div class="qr-scan-line"></div>
              </div>
              <strong id="qr-camera-status" style="margin-top:14px; display:block;">Kamera başlatılıyor...</strong>
              <span class="muted-note" style="margin-top:4px; display:block;">Masanın üzerindeki QR etiketi çerçevenin içine al.</span>
              <div id="qr-camera-error" class="alert-box danger" style="margin-top:12px; text-align:left;" hidden></div>
              <div style="display:flex; gap:8px; justify-content:center; margin-top:12px;">
                <button type="button" class="btn btn-outline btn-sm" data-action="restart-camera">🔄 Kamerayı Yeniden Başlat</button>
                <button type="button" class="btn btn-outline btn-sm" data-action="set-qr-mode" data-mode="code">⌨️ Kod Gir</button>
              </div>
            </div>
          ` : `
            <form id="manual-code-form" class="card-stack">
              <div class="form-group" style="margin-bottom:0;">
                <label class="form-label" for="manual-desk-code">Masa Etiket Kodu veya QR Metni</label>
                <input
                  id="manual-desk-code"
                  name="deskCode"
                  type="text"
                  class="form-input"
                  value="${escapeHtml(uiState.manualCode)}"
                  placeholder="Örn: YE-A1-${res.deskCode}-..."
                  autocomplete="off"
                  required
                />
                <span class="muted-note" style="display:block; margin-top:6px;">
                  Masanın üzerindeki etikette yazan benzersiz kodu (örn. <strong>YE-A1-${res.deskCode}-XXXXXX</strong>) girin.
                </span>
              </div>
              <label class="toggle-switch-label" style="width:100%; justify-content:space-between; border-style:dashed;">
                <span style="font-size:0.78rem; color:var(--text-muted);">Demo modu: Kısa masa kodunu (${res.deskCode}) kabul et</span>
                <input
                  type="checkbox"
                  class="toggle-switch-input"
                  data-action="toggle-plain-qr-demo"
                  ${global.YurtStore.getState().ui.allowPlainQrDemo ? 'checked' : ''}
                />
                <span class="switch-track"></span>
              </label>
              <button type="submit" class="btn btn-primary btn-full">
                Kodu Doğrula ve Check-in Yap
              </button>
            </form>
          `}

          <a href="appointments.html" class="btn btn-outline btn-full" style="text-decoration:none;">Vazgeç</a>
        </div>
      </div>
    `;
  }

  function render() {
    const state = global.YurtStore.getState();
    if (!state.currentUser) return;

    const res = getTargetReservation(state);
    let html = '';

    if (!res && uiState.step !== 'success') {
      stopCamera();
      html = renderNoReservation();
    } else if (uiState.step !== 'scan') {
      stopCamera();
      html = renderResultStep(res || { hallName: 'Etüt Salonu', deskCode: uiState.scannedCode, startHour: 19, duration: 2 });
    } else {
      html = renderScanStep(res);
    }

    renderPageShell('appointments', html);

    if (res && uiState.step === 'scan' && uiState.mode === 'camera') {
      startCamera();
    }
  }

  document.addEventListener('click', (e) => {
    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.dataset.action;

    if (action === 'set-qr-mode') {
      const nextMode = actionEl.dataset.mode;
      if (nextMode === uiState.mode) return;
      stopCamera();
      uiState.mode = nextMode;
      render();
    } else if (action === 'restart-camera') {
      startCamera();
    } else if (action === 'qr-retry') {
      uiState.step = 'scan';
      uiState.scannedCode = '';
      render();
    }
  });

  document.addEventListener('input', (e) => {
    if (e.target.id === 'manual-desk-code') {
      uiState.manualCode = e.target.value;
    }
  });

  document.addEventListener('change', (e) => {
    if (e.target.dataset.action === 'toggle-plain-qr-demo') {
      global.YurtStore.updateUI({ allowPlainQrDemo: e.target.checked });
    }
  });

  document.addEventListener('submit', (e) => {
    if (e.target.id === 'manual-code-form') {
      e.preventDefault();
      const code = String(e.target.deskCode.value || '').trim();
      if (!code) return;
      handleCodeSubmission(code, true);
    }
  });

  window.addEventListener('beforeunload', stopCamera);

  render();
  startCountdownTicker();
})(window);
