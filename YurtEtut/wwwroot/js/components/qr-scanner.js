(function (global) {
  'use strict';

  function createQrScanner() {
    let stream = null;
    let rafId = null;
    let active = false;
    let lastScanAt = 0;
    let detector = null;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    if ('BarcodeDetector' in global) {
      try {
        detector = new global.BarcodeDetector({ formats: ['qr_code'] });
      } catch (e) {
        detector = null;
      }
    }

    function stop(videoEl) {
      active = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
        stream = null;
      }
      if (videoEl) {
        videoEl.srcObject = null;
      }
    }

    function mapCameraError(err) {
      if (!global.isSecureContext && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
        return 'Kamera erişimi için HTTPS bağlantısı gereklidir. "Kod Gir" sekmesini kullanabilirsiniz.';
      }
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        return 'Kamera izni reddedildi. Tarayıcı ayarlarından kamera izni verin veya "Kod Gir" seçeneğini kullanın.';
      }
      if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        return 'Cihazda kullanılabilir kamera bulunamadı. "Kod Gir" seçeneği ile check-in yapabilirsiniz.';
      }
      if (name === 'NotReadableError' || name === 'TrackStartError') {
        return 'Kamera başka bir uygulama tarafından kullanılıyor. Kapatıp tekrar deneyin veya "Kod Gir" kullanın.';
      }
      return 'Kamera başlatılamadı. "Kod Gir" seçeneği ile masa kodunu manuel girebilirsiniz.';
    }

    async function scanFrame(videoEl, onDetect) {
      if (!active) return;

      const now = performance.now();
      if (now - lastScanAt >= 150 && videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
        lastScanAt = now;

        // 1. Native BarcodeDetector (Chrome / Edge / Android)
        if (detector) {
          try {
            const barcodes = await detector.detect(videoEl);
            if (active && barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
              const value = barcodes[0].rawValue;
              stop(videoEl);
              onDetect(value);
              return;
            }
          } catch (e) {
            // Fallback to jsQR below
          }
        }

        // 2. jsQR fallback (Firefox / Safari / all browsers)
        if (typeof global.jsQR === 'function' && ctx) {
          const w = videoEl.videoWidth;
          const h = videoEl.videoHeight;
          if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
          }
          ctx.drawImage(videoEl, 0, 0, w, h);
          const imageData = ctx.getImageData(0, 0, w, h);
          const result = global.jsQR(imageData.data, w, h, { inversionAttempts: 'dontInvert' });
          if (active && result && result.data) {
            stop(videoEl);
            onDetect(result.data);
            return;
          }
        }
      }

      if (active) {
        rafId = requestAnimationFrame(() => scanFrame(videoEl, onDetect));
      }
    }

    async function start(videoEl, { onDetect, onError, onReady } = {}) {
      stop(videoEl);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (onError) onError('Tarayıcınız kamera erişimini desteklemiyor. "Kod Gir" seçeneğini kullanın.');
        return false;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false
        });
        videoEl.srcObject = stream;
        videoEl.setAttribute('playsinline', 'true');
        await videoEl.play();
        active = true;
        if (onReady) onReady();
        rafId = requestAnimationFrame(() => scanFrame(videoEl, onDetect || (() => {})));
        return true;
      } catch (err) {
        stop(videoEl);
        if (onError) onError(mapCameraError(err));
        return false;
      }
    }

    return {
      start,
      stop,
      isActive: () => active
    };
  }

  global.YurtQrScanner = { createQrScanner };
})(window);
