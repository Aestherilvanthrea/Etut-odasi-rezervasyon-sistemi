(function (global) {
  'use strict';

  const STORAGE_KEY = 'yurt_etut_rezervasyon_v1';

  const DEFAULT_CLEANING_RULE = {
    startHour: 1,
    endHour: 2,
    label: '01:00 - 02:00',
    description: 'Yükseköğrenim Yurtları Yönergesi gereği her gece genel temizlik nedeniyle kapalıdır.'
  };

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createDefaultUi(todayIso) {
    return {
      studentTab: 'home', // 'home' | 'appointments' | 'profile'
      bookingStep: 'halls', // 'halls' | 'datetime' | 'desks' | 'confirm'
      selectedHallId: 'hall-a1',
      selectedDate: todayIso,
      selectedStartHour: 19,
      selectedDuration: 2,
      onlyOutlets: false,
      onlyWindow: false,
      deskViewMode: 'floorplan', // 'floorplan' | 'grid'
      selectedDeskId: null,
      bookingConflictError: false,
      simulateRaceConflict: false,
      qrFlow: null, // { resId, step: 'scan'|'wrong_desk'|'location_error'|'success', scannedCode: string }
      pushReminderBanner: null, // { hallName, deskCode, startLabel, createdAt }
      adminTab: 'overview', // 'overview' | 'halls' | 'closures' | 'qrlabels' | 'sessions' | 'logs'
      adminClosureTab: 'create', // 'create' | 'list'
      adminSelectedHallId: 'hall-a1',
      adminSelectedDate: todayIso,
      adminSelectedHour: 19,
      adminDeskViewMode: 'floorplan',
      adminSelectedDeskId: null,
      allowPlainQrDemo: false
    };
  }

  function createInitialState() {
    const dates = global.YurtData.buildDateWindow();
    const todayIso = dates[0].iso;

    return {
      version: 1,
      seedCleared: true,
      currentUser: null,
      registeredUsers: [], // Kayıt ekranından oluşturulan öğrenci hesapları
      authSecurity: {}, // { [username]: { failedAttempts: number, lockedUntil: number|null } }
      halls: clone(global.YurtData.INITIAL_HALLS),
      reservations: global.YurtData.buildSeedReservations(todayIso),
      deskLocks: [], // 120 saniyelik geçici onay kilidi: { deskId, hallId, date, startHour, duration, userId, expiresAt }
      studentPenalties: {}, // { [studentId]: { points: number, suspendedUntil: number|null } }
      announcements: [
        {
          id: 'ann-seed-1',
          title: 'Gece Genel Temizlik Saatleri (01:00 - 02:00)',
          content: 'Yükseköğrenim Yurtları Yönergesi gereği tüm etüt salonları her gece 01:00 - 02:00 saatleri arasında temizlik nedeniyle kapalıdır.',
          hallId: 'all',
          pinned: true,
          author: 'Yurt Yönetimi',
          createdAt: Date.now() - 86400 * 1000
        },
        {
          id: 'ann-seed-2',
          title: 'QR Yoklama ve 15 Dakika Kuralı',
          content: 'Randevu başlangıcından 10 dakika önce yoklama penceresi açılır; 15 dakika içinde QR check-in yapılmayan masalar otomatik iptal edilir.',
          hallId: 'all',
          pinned: false,
          author: 'Yurt Görevlisi',
          createdAt: Date.now() - 43200 * 1000
        }
      ],
      faultReports: [],
      closures: [
        {
          id: 'cls-seed-clean-a',
          targetType: 'hall',
          hallId: 'hall-a1',
          deskId: null,
          date: todayIso,
          startHour: 1,
          duration: 1,
          allDay: false,
          reasonType: 'Temizlik',
          reason: 'Gece Genel Temizlik',
          createdAt: Date.now() - 7200 * 1000
        },
        {
          id: 'cls-seed-clean-b',
          targetType: 'hall',
          hallId: 'hall-b2',
          deskId: null,
          date: todayIso,
          startHour: 1,
          duration: 1,
          allDay: false,
          reasonType: 'Temizlik',
          reason: 'Gece Genel Temizlik',
          createdAt: Date.now() - 7200 * 1000
        }
      ], // Zamanlı salon/masa kapatma kuralları
      notifications: [
        {
          id: 'notif-welcome',
          userId: 'stu-1',
          type: 'info',
          title: 'Hoş Geldin! · Günlük 4 Saat Kota',
          message: 'Tek seferde en fazla 2 saat, günde toplam 4 saat etüt masası rezerve edebilirsin.',
          createdAt: Date.now() - 3600 * 1000,
          read: false
        }
      ],
      auditLogs: [
        {
          id: 'log-1',
          time: Date.now() - 1800 * 1000,
          actor: 'Sistem',
          type: 'rule',
          message: 'Gece temizlik kuralı (01:00 - 02:00) tüm salonlar için aktif.'
        },
        {
          id: 'log-2',
          time: Date.now() - 900 * 1000,
          actor: 'Yurt Görevlisi',
          type: 'maintenance',
          message: 'A Blok 1. Kat · M21 numaralı masa bakım nedeniyle kapatıldı.'
        }
      ],
      cleaningRule: clone(DEFAULT_CLEANING_RULE),
      ui: createDefaultUi(todayIso)
    };
  }

  function normalizeState(raw) {
    const fallback = createInitialState();
    if (!raw || raw.version !== 1 || !Array.isArray(raw.halls)) {
      return fallback;
    }

    const dates = global.YurtData.buildDateWindow();
    const todayIso = dates[0].iso;
    const validDates = new Set(dates.map(d => d.iso));

    const normalized = {
      ...fallback,
      ...raw,
      currentUser: raw.currentUser ?? null,
      registeredUsers: Array.isArray(raw.registeredUsers) ? raw.registeredUsers : [],
      authSecurity: raw.authSecurity && typeof raw.authSecurity === 'object' ? raw.authSecurity : {},
      halls: Array.isArray(raw.halls) ? raw.halls : fallback.halls,
      reservations: Array.isArray(raw.reservations) ? raw.reservations : fallback.reservations,
      deskLocks: Array.isArray(raw.deskLocks) ? raw.deskLocks : [],
      studentPenalties: raw.studentPenalties && typeof raw.studentPenalties === 'object' ? raw.studentPenalties : {},
      announcements: Array.isArray(raw.announcements) ? raw.announcements : fallback.announcements,
      faultReports: Array.isArray(raw.faultReports) ? raw.faultReports : [],
      closures: Array.isArray(raw.closures) ? raw.closures : fallback.closures,
      notifications: Array.isArray(raw.notifications) ? raw.notifications : fallback.notifications,
      auditLogs: Array.isArray(raw.auditLogs) ? raw.auditLogs : fallback.auditLogs,
      cleaningRule: raw.cleaningRule && typeof raw.cleaningRule === 'object'
        ? { ...DEFAULT_CLEANING_RULE, ...raw.cleaningRule }
        : clone(DEFAULT_CLEANING_RULE),
      ui: {
        ...createDefaultUi(todayIso),
        ...(raw.ui && typeof raw.ui === 'object' ? raw.ui : {})
      }
    };

    if (!validDates.has(normalized.ui.selectedDate)) {
      normalized.ui.selectedDate = todayIso;
    }
    if (!validDates.has(normalized.ui.adminSelectedDate)) {
      normalized.ui.adminSelectedDate = todayIso;
    }

    if (!raw.seedCleared) {
      normalized.reservations = normalized.reservations.filter(r => !r || !r.isSeed);
      normalized.seedCleared = true;
    }

    normalized.reservations.forEach(r => {
      if (!r) return;
      if (r.isSeed && r.date !== todayIso) {
        r.date = todayIso;
      }
      if ((!r.sessionStartAt || !r.checkinOpenAt) && r.date && typeof r.startHour === 'number') {
        const ts = getSessionTimestamps(r.date, r.startHour, r.duration || 1);
        r.sessionStartAt = r.sessionStartAt || ts.sessionStartAt;
        r.checkinOpenAt = r.checkinOpenAt || (ts.sessionStartAt - 10 * 60 * 1000);
        r.sessionEndAt = r.sessionEndAt || ts.sessionEndAt;
      }
    });

    normalized.closures.forEach(c => {
      if (c && c.id && String(c.id).startsWith('cls-seed-') && c.date !== todayIso) {
        c.date = todayIso;
      }
    });

    normalized.halls.forEach(h => {
      if (h && Array.isArray(h.desks)) {
        h.desks.forEach(d => {
          if (d && (!d.qrCode || !d.qrPayload)) {
            const qr = global.YurtData.buildDeskQr(h.id, d.code);
            d.qrCode = qr.qrCode;
            d.qrPayload = qr.qrPayload;
          }
        });
      }
    });

    return normalized;
  }

  let state = loadState();
  const listeners = new Set();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createInitialState();
      const parsed = JSON.parse(raw);
      return normalizeState(parsed);
    } catch (e) {
      return createInitialState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // Depolama doluysa sessiz geç
    }
  }

  let remoteRevision = Number(state.revision) || 0;
  let syncTimer = null;

  function buildSharedPayload() {
    const {
      currentUser: _cu,
      authSecurity: _as,
      registeredUsers: _ru,
      ui: _ui,
      ...shared
    } = state;
    return {
      ...shared,
      baseRevision: remoteRevision
    };
  }

  function applyRemoteState(remote) {
    if (!remote || remote.version !== 1 || !Array.isArray(remote.halls)) return;
    const prevUser = state.currentUser;
    const prevAuth = state.authSecurity;
    const prevUi = state.ui;
    const merged = normalizeState(remote);
    merged.currentUser = prevUser;
    merged.authSecurity = prevAuth;
    merged.ui = prevUi;
    remoteRevision = Number(remote.revision) || 0;
    merged.revision = remoteRevision;
    state = merged;
    saveState();
    listeners.forEach(fn => fn(state));
  }

  async function flushRemoteSync() {
    if (syncTimer) {
      clearTimeout(syncTimer);
      syncTimer = null;
    }
    if (!state.currentUser) return;

    try {
      const response = await fetch('/api/state', {
        method: 'PUT',
        keepalive: true,
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildSharedPayload())
      });
      if (response.ok) {
        const data = await response.json().catch(() => null);
        if (data && typeof data.revision === 'number') {
          remoteRevision = data.revision;
          state.revision = remoteRevision;
          saveState();
        }
      } else if (response.status === 409) {
        const conflict = await response.json().catch(() => null);
        if (conflict?.state) {
          applyRemoteState(conflict.state);
        } else {
          await hydrateRemote();
        }
        if (global.YurtLayout && typeof global.YurtLayout.showToast === 'function') {
          global.YurtLayout.showToast('Veriler güncellendi, lütfen işlemi tekrar deneyin.', 'info');
        }
      }
    } catch {
      // Ağ hatasında yerel durum korunur
    }
  }

  function notify(opts = {}) {
    saveState();
    listeners.forEach(fn => fn(state));
    if (!state.currentUser) return;
    if (opts.immediate) {
      flushRemoteSync();
    } else {
      if (syncTimer) clearTimeout(syncTimer);
      syncTimer = setTimeout(() => {
        syncTimer = null;
        flushRemoteSync();
      }, 300);
    }
  }

  async function hydrateRemote() {
    try {
      const response = await fetch('/api/state', { credentials: 'same-origin' });
      if (response.status === 204) {
        if (state.currentUser) {
          await flushRemoteSync();
        }
        return;
      }
      if (!response.ok) return;
      const remote = await response.json();
      applyRemoteState(remote);
    } catch (e) {
      console.warn('Sunucu verisi alınamadı; yerel başlangıç verisi kullanılıyor.', e);
    }
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function getState() {
    return state;
  }

  function resetDemo() {
    const prevUser = state.currentUser;
    state = createInitialState();
    state.currentUser = prevUser;
    notify({ immediate: true });
  }

  function updateUI(patch) {
    state.ui = { ...state.ui, ...patch };
    saveState();
    listeners.forEach(fn => fn(state));
  }

  // Saat aralığı çakışma kontrolü (00:00..08:00 ertesi gece yarısı sırası: 09..23, 00->24, 01->25, 02->26...)
  function normalizeHour(h) {
    const n = Number(h);
    return n < 9 ? n + 24 : n;
  }

  function hoursOverlap(startA, durA, startB, durB) {
    const a1 = normalizeHour(startA);
    const a2 = a1 + durA;
    const b1 = normalizeHour(startB);
    const b2 = b1 + durB;
    return a1 < b2 && b1 < a2;
  }

  function getSessionTimestamps(dateIso, startHour, duration) {
    const [y, m, d] = String(dateIso || '').split('-').map(Number);
    const hr = Number(startHour);
    const dur = Number(duration) || 1;
    const dayOffset = hr < 9 ? 1 : 0;
    const startDt = new Date(y, (m || 1) - 1, (d || 1) + dayOffset, hr, 0, 0, 0);
    const sessionStartAt = startDt.getTime();
    const sessionEndAt = sessionStartAt + dur * 60 * 60 * 1000;
    return { sessionStartAt, sessionEndAt };
  }

  function formatHourRange(startHour, duration) {
    const endHour = (startHour + duration) % 24;
    const s = String(startHour).padStart(2, '0') + ':00';
    const e = String(endHour).padStart(2, '0') + ':00';
    return `${s} - ${e}`;
  }

  function isSlotBlockedByCleaning(startHour, duration) {
    if (!state.cleaningRule) return false;
    const a1 = normalizeHour(startHour);
    const a2 = a1 + duration;
    const c1 = normalizeHour(state.cleaningRule.startHour);
    const c2 = c1 + 1;
    return a1 < c2 && c1 < a2;
  }

  // Giriş ve FO-05 (sunucu taraflı 5 hatalı denemede 15 dk kilitleme)
  async function login(username, password) {
    const cleanUser = String(username || '').trim();
    if (!cleanUser || !password) {
      return { ok: false, message: 'Kullanıcı adı ve şifre zorunludur.' };
    }

    let response;
    let data = null;
    try {
      response = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: cleanUser, password })
      });
      data = await response.json().catch(() => null);
    } catch (e) {
      return { ok: false, message: 'Sunucuya bağlanılamadı. Lütfen tekrar deneyin.' };
    }

    if (!response.ok || !data?.user) {
      if (data?.locked) {
        addAuditLog('Güvenlik', 'security', `"${cleanUser}" hesabı 5 hatalı deneme nedeniyle 15 dk kilitlendi (FO-05).`);
        notify();
      }
      return {
        ok: false,
        locked: !!data?.locked,
        lockedUntil: data?.lockedUntil ?? null,
        remainingAttempts: data?.remainingAttempts,
        message: data?.message || 'Kullanıcı adı veya şifre hatalı.'
      };
    }

    const found = data.user;
    state.currentUser = clone(found);
    if (found.role === 'student') {
      state.ui.studentTab = 'home';
      state.ui.bookingStep = 'halls';
    } else {
      state.ui.adminTab = 'overview';
    }
    addAuditLog(found.name, 'auth', `${found.role === 'admin' ? 'Yurt Görevlisi' : 'Öğrenci'} sisteme giriş yaptı.`);
    notify();
    return { ok: true, user: state.currentUser };
  }

  async function registerStudent({ name, studentNo, block, password }) {
    const cleanName = String(name || '').trim();
    const cleanNo = String(studentNo || '').trim();
    const cleanBlock = String(block || '').trim() || 'A Blok';
    const cleanPass = String(password || '');

    let response;
    let data = null;
    try {
      response = await fetch('/api/auth/register', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cleanName,
          studentNo: cleanNo,
          block: cleanBlock,
          password: cleanPass
        })
      });
      data = await response.json().catch(() => null);
    } catch (e) {
      return { ok: false, message: 'Sunucuya bağlanılamadı. Lütfen tekrar deneyin.' };
    }

    if (!response.ok || !data?.user) {
      return { ok: false, message: data?.message || 'Kayıt oluşturulamadı.' };
    }

    const safeUser = data.user;
    state.currentUser = clone(safeUser);
    state.ui.studentTab = 'home';
    state.ui.bookingStep = 'halls';

    pushNotification(
      safeUser.id,
      'info',
      'Hoş Geldin! · Günlük 4 Saat Kota',
      'Hesabın oluşturuldu. Tek seferde en fazla 2 saat, günde toplam 4 saat etüt masası rezerve edebilirsin.'
    );
    addAuditLog(safeUser.name, 'auth', `Yeni öğrenci kaydı oluşturuldu (${cleanNo}).`);
    notify();
    return { ok: true, user: state.currentUser };
  }

  function clearLocalSession() {
    state.currentUser = null;
    saveState();
  }

  function setCurrentUser(user) {
    state.currentUser = user ? clone(user) : null;
    saveState();
  }

  function logout(skipRemote = false) {
    state.currentUser = null;
    saveState();
    if (!skipRemote) {
      fetch('/api/auth/logout', { method: 'POST', keepalive: true, credentials: 'same-origin' }).catch(() => {});
    }
    listeners.forEach(fn => fn(state));
  }

  async function verifySessionRemote() {
    try {
      const response = await fetch('/api/auth/me', { credentials: 'same-origin' });
      if (response.status === 401) {
        clearLocalSession();
        return { authenticated: false };
      }
      if (!response.ok) return { authenticated: null };
      const data = await response.json().catch(() => null);
      if (data?.user) {
        setCurrentUser(data.user);
        return { authenticated: true, user: data.user };
      }
      return { authenticated: null };
    } catch {
      return { authenticated: null };
    }
  }

  function getAuthLockStatus() {
    return { locked: false, remainingAttempts: 5 };
  }

  // Günlük kota hesabı (SG-03: günde en fazla 4 saat; son 30 dk iptalde kota yanar; erken çıkışta iade)
  function getStudentUsedHours(studentId, dateIso) {
    return state.reservations
      .filter(r =>
        r.studentId === studentId &&
        r.date === dateIso &&
        ['pending_checkin', 'checked_in', 'on_break', 'completed', 'cancelled_late_burn'].includes(r.status)
      )
      .reduce((sum, r) => sum + (typeof r.effectiveDuration === 'number' ? r.effectiveDuration : r.duration), 0);
  }

  function getStudentRemainingHours(studentId, dateIso) {
    return Math.max(0, 4 - getStudentUsedHours(studentId, dateIso));
  }

  // Haftalık kota hesabı (BR-02: 7 günlük pencerede en fazla 20 saat)
  function getStudentWeeklyUsedHours(studentId) {
    const validDates = new Set(global.YurtData.buildDateWindow().map(d => d.iso));
    return state.reservations
      .filter(r =>
        r.studentId === studentId &&
        validDates.has(r.date) &&
        ['pending_checkin', 'checked_in', 'on_break', 'completed', 'cancelled_late_burn'].includes(r.status)
      )
      .reduce((sum, r) => sum + (typeof r.effectiveDuration === 'number' ? r.effectiveDuration : r.duration), 0);
  }

  function getStudentWeeklyRemainingHours(studentId) {
    return Math.max(0, 20 - getStudentWeeklyUsedHours(studentId));
  }

  function getStudentPenalty(studentId) {
    const rec = state.studentPenalties?.[studentId] || { points: 0, suspendedUntil: null };
    if (rec.suspendedUntil && rec.suspendedUntil <= Date.now()) {
      return { points: 0, suspendedUntil: null, isSuspended: false };
    }
    return {
      points: rec.points || 0,
      suspendedUntil: rec.suspendedUntil || null,
      isSuspended: !!(rec.suspendedUntil && rec.suspendedUntil > Date.now())
    };
  }

  function addPenaltyPoint(studentId, reasonText) {
    if (!state.studentPenalties) state.studentPenalties = {};
    const cur = getStudentPenalty(studentId);
    const nextPoints = cur.points + 1;
    let suspendedUntil = cur.suspendedUntil;
    if (nextPoints >= 3) {
      suspendedUntil = Date.now() + 7 * 24 * 60 * 60 * 1000;
    }
    state.studentPenalties[studentId] = { points: nextPoints, suspendedUntil };
    addAuditLog('Ceza Sistemi', 'penalty', `${studentId} hesabına +1 ceza puanı işlendi (${nextPoints}/3): ${reasonText}`);
    return state.studentPenalties[studentId];
  }

  function adminResetPenalty(studentId) {
    if (!state.studentPenalties) state.studentPenalties = {};
    state.studentPenalties[studentId] = { points: 0, suspendedUntil: null };
    addAuditLog('Yurt Görevlisi', 'penalty_reset', `${studentId} öğrencisinin ceza puanları sıfırlandı.`);
    notify();
    return true;
  }

  // Belirli tarih ve saat aralığı için masa durumunu hesapla
  function getDeskStatusForSlot(hallId, deskId, dateIso, startHour, duration) {
    const hall = state.halls.find(h => h.id === hallId);
    if (!hall) return { status: 'closed', reason: 'Salon bulunamadı' };
    const desk = hall.desks.find(d => d.id === deskId);
    if (!desk) return { status: 'closed', reason: 'Masa bulunamadı' };

    if (hall.maintenanceClosed) {
      return { status: 'closed', reason: hall.maintenanceReason || 'Salon bakımda / kapalı' };
    }
    if (desk.maintenanceClosed) {
      return { status: 'closed', reason: desk.maintenanceReason || 'Masa arızalı / kapalı' };
    }
    if (isSlotBlockedByCleaning(startHour, duration)) {
      return { status: 'closed', reason: 'Gece temizlik saati (01:00 - 02:00)' };
    }

    // Zamanlanmış kapatma kontrolü (SG-05)
    const closure = state.closures.find(c =>
      c.date === dateIso &&
      c.hallId === hallId &&
      (c.targetType === 'hall' || c.deskId === deskId) &&
      (c.allDay || hoursOverlap(startHour, duration, c.startHour, c.duration))
    );
    if (closure) {
      return {
        status: 'closed',
        reason: closure.reason || 'Görevli tarafından kapatıldı',
        closureId: closure.id,
        closureTargetType: closure.targetType
      };
    }

    // Aktif rezervasyon çakışması
    const res = state.reservations.find(r =>
      r.hallId === hallId &&
      r.deskId === deskId &&
      r.date === dateIso &&
      ['pending_checkin', 'checked_in', 'on_break'].includes(r.status) &&
      hoursOverlap(startHour, duration, r.startHour, r.duration)
    );

    if (res) {
      if (res.status === 'on_break') {
        return { status: 'on_break', reservation: res };
      }
      return { status: 'occupied', reservation: res };
    }

    // 120 sn geçici onay kilidi kontrolü (FR-09)
    const now = Date.now();
    const lock = (state.deskLocks || []).find(l =>
      l &&
      l.expiresAt > now &&
      l.hallId === hallId &&
      l.deskId === deskId &&
      l.date === dateIso &&
      hoursOverlap(startHour, duration, l.startHour, l.duration)
    );
    if (lock && lock.userId !== state.currentUser?.id) {
      return { status: 'locked', reason: 'Başka bir öğrenci onay aşamasında (120 sn kilit)', lock };
    }

    return { status: 'available' };
  }

  // Salon özet istatistiği (seçili tarih/saat ya da varsayılan 19:00-21:00 için)
  function getHallSummary(hallId, dateIso, startHour, duration) {
    const hall = state.halls.find(h => h.id === hallId);
    if (!hall) return { total: 0, available: 0, occupied: 0, onBreak: 0, closed: 0 };
    let available = 0;
    let occupied = 0;
    let onBreak = 0;
    let closed = 0;

    hall.desks.forEach(d => {
      const s = getDeskStatusForSlot(hallId, d.id, dateIso, startHour, duration);
      if (s.status === 'available') available++;
      else if (s.status === 'on_break') onBreak++;
      else if (s.status === 'closed') closed++;
      else occupied++;
    });

    return {
      total: hall.desks.length,
      available,
      occupied,
      onBreak,
      closed,
      busyTotal: occupied + onBreak + closed
    };
  }

  // Rezervasyon oluşturma (SG-01, SG-03, SG-07, Alan Gereksinimi 1 & 2)
  function createReservation({ hallId, deskId, date, startHour, duration }) {
    const user = state.currentUser;
    if (!user || user.role !== 'student') {
      return { ok: false, message: 'Lütfen öğrenci hesabıyla giriş yapın.' };
    }

    const penalty = getStudentPenalty(user.id);
    if (penalty.isSuspended) {
      return {
        ok: false,
        code: 'SUSPENDED',
        message: '3 ceza puanına ulaştığınız için rezervasyon hakkınız 7 gün süreyle askıya alınmıştır.'
      };
    }

    if (duration < 1 || duration > 2) {
      return { ok: false, message: 'Tek seferde en fazla 2 saat rezervasyon yapılabilir.' };
    }

    if (isSlotBlockedByCleaning(startHour, duration)) {
      return { ok: false, message: '01:00 - 02:00 genel temizlik saatinde rezervasyon alınamaz.' };
    }

    const remaining = getStudentRemainingHours(user.id, date);
    if (remaining < duration) {
      return {
        ok: false,
        code: 'QUOTA_EXCEEDED',
        message: `Günlük 4 saatlik hakkın yetersiz. Kalan hakkın: ${remaining} saat.`
      };
    }

    const weeklyRemaining = getStudentWeeklyRemainingHours(user.id);
    if (weeklyRemaining < duration) {
      return {
        ok: false,
        code: 'WEEKLY_QUOTA_EXCEEDED',
        message: `Haftalık 20 saatlik hakkın yetersiz. Kalan hakkın: ${weeklyRemaining} saat.`
      };
    }

    // Alan Gereksinimi 2: Aynı öğrenci aynı saatte birden fazla masaya rezervasyon yapamaz
    const studentOverlap = state.reservations.find(r =>
      r.studentId === user.id &&
      r.date === date &&
      ['pending_checkin', 'checked_in', 'on_break'].includes(r.status) &&
      hoursOverlap(startHour, duration, r.startHour, r.duration)
    );
    if (studentOverlap) {
      return {
        ok: false,
        message: `Bu saat aralığında zaten ${studentOverlap.deskCode} masası için aktif randevunuz var.`
      };
    }

    // Demo çakışma simülasyonu açık ise (Figma 08b-Randevu-Hata 1)
    if (state.ui.simulateRaceConflict) {
      const now = Date.now();
      const hall = state.halls.find(h => h.id === hallId);
      const desk = hall?.desks.find(d => d.id === deskId);
      const { sessionStartAt, sessionEndAt } = getSessionTimestamps(date, startHour, duration);
      const checkinOpenAt = sessionStartAt - 10 * 60 * 1000;
      const checkinDeadlineAt = (now >= sessionStartAt && now < sessionEndAt)
        ? Math.min(sessionEndAt, now + 15 * 60 * 1000)
        : sessionStartAt + 15 * 60 * 1000;
      state.reservations.push({
        id: `res-race-${now}`,
        hallId,
        deskId,
        deskCode: desk ? desk.code : 'M18',
        studentId: 'other-race',
        studentNo: '240719999',
        date,
        startHour,
        duration,
        status: 'pending_checkin',
        createdAt: now,
        sessionStartAt,
        checkinOpenAt,
        checkinDeadlineAt,
        checkedInAt: null,
        sessionEndAt,
        breakUsed: false,
        breakStartedAt: null,
        breakDeadlineAt: null
      });
      state.ui.simulateRaceConflict = false;
      state.ui.bookingConflictError = true;
      addAuditLog('Sistem', 'conflict', `${desk?.code || deskId} masası eşzamanlı istek nedeniyle başka öğrenciye atandı.`);
      notify();
      return {
        ok: false,
        code: 'RACE_CONFLICT',
        message: 'Bu masa az önce başkası tarafından alındı. Lütfen başka bir masa seç.'
      };
    }

    const slotStatus = getDeskStatusForSlot(hallId, deskId, date, startHour, duration);
    if (slotStatus.status !== 'available') {
      state.ui.bookingConflictError = true;
      notify();
      return {
        ok: false,
        code: 'RACE_CONFLICT',
        message: 'Bu masa az önce başkası tarafından alındı veya kapatıldı. Lütfen başka bir masa seç.'
      };
    }

    const hall = state.halls.find(h => h.id === hallId);
    const desk = hall.desks.find(d => d.id === deskId);
    const now = Date.now();
    const { sessionStartAt, sessionEndAt } = getSessionTimestamps(date, startHour, duration);
    const checkinOpenAt = sessionStartAt - 10 * 60 * 1000;
    const checkinDeadlineAt = (now >= sessionStartAt && now < sessionEndAt)
      ? Math.min(sessionEndAt, now + 15 * 60 * 1000)
      : sessionStartAt + 15 * 60 * 1000;

    const reservation = {
      id: `res-${now}-${Math.floor(Math.random() * 1000)}`,
      hallId,
      hallName: hall.name,
      deskId,
      deskCode: desk.code,
      hasOutlet: desk.hasOutlet,
      studentId: user.id,
      studentNo: user.studentNo,
      date,
      startHour,
      duration,
      status: 'pending_checkin', // Onay bekliyor (seans başlangıcında 15 dk check-in penceresi)
      createdAt: now,
      sessionStartAt,
      checkinOpenAt,
      checkinDeadlineAt,
      checkedInAt: null,
      sessionEndAt,
      breakUsed: false,
      breakStartedAt: null,
      breakDeadlineAt: null
    };

    state.reservations.unshift(reservation);
    state.deskLocks = (state.deskLocks || []).filter(l => l.userId !== user.id);
    state.ui.bookingConflictError = false;
    state.ui.selectedDeskId = null;
    state.ui.studentTab = 'appointments';
    state.ui.bookingStep = 'halls';

    // SG-07: Hatırlatma bildirimi (demo akışında bilgilendirme)
    pushNotification(
      user.id,
      'reminder',
      'Randevu Oluşturuldu · Hatırlatma Aktif',
      `${hall.name} · Masa ${desk.code} (${formatHourRange(startHour, duration)}) için randevun onaylandı. Randevu başlangıcından 15 dk önce hatırlatma gönderilir.`
    );
    addAuditLog(user.name, 'booking', `${hall.shortName} · Masa ${desk.code} (${formatHourRange(startHour, duration)}) rezerve edildi.`);
    notify({ immediate: true });

    return { ok: true, reservation };
  }

  // QR Kod + Konum/Wi-Fi Doğrulamalı Check-in (QR-02..QR-05)
  function verifyQrCheckIn(resId, { scannedCode, locationVerified = true, wifiVerified = true, allowPlainCode = false }) {
    const res = state.reservations.find(r => r.id === resId);
    if (!res || res.status !== 'pending_checkin') {
      return { ok: false, message: 'Aktif bekleyen randevu bulunamadı.' };
    }

    const checkNow = Date.now();
    if (res.checkinOpenAt && checkNow < res.checkinOpenAt) {
      return {
        ok: false,
        code: 'TOO_EARLY',
        checkinOpenAt: res.checkinOpenAt,
        message: 'Yoklama penceresi henüz açılmadı. Seans başlangıcından 10 dakika önce QR okutabilirsiniz.'
      };
    }

    if (!locationVerified || !wifiVerified) {
      state.ui.qrFlow = { resId, step: 'location_error', scannedCode: scannedCode || '' };
      addAuditLog(state.currentUser?.name || 'Öğrenci', 'qr_location_fail', `Masa ${res.deskCode} QR check-in konum/Wi-Fi doğrulamasını geçemedi.`);
      notify();
      return {
        ok: false,
        code: 'LOCATION_FAILED',
        message: 'Check-in yalnızca yurt içinde yapılabilir. Yurt Wi-Fi ağına bağlan ya da konum iznini aç.'
      };
    }

    const rawScanned = String(scannedCode || '').trim();
    if (!rawScanned) {
      return { ok: false, message: 'Lütfen geçerli bir QR kodu veya masa kodu girin.' };
    }

    const hall = state.halls.find(h => h.id === res.hallId);
    const targetDesk = hall?.desks.find(d => d.id === res.deskId || d.code === res.deskCode);
    const expectedQrCode = targetDesk?.qrCode ? targetDesk.qrCode.toUpperCase() : null;

    // Normal modda yalnızca benzersiz QR payload ("YURT-ETUT|hall|desk|token") veya benzersiz etiket kodu ("YE-...") kabul edilir.
    // Düz masa kodu ("M03" / "3") yalnızca açıkça demo modu etkinleştirildiğinde kabul edilir.
    const plainAllowed = !!(allowPlainCode || state.ui?.allowPlainQrDemo);
    let scannedHallId = null;
    let scannedDeskCode = '';
    let scannedQrToken = null;
    let isMatched = false;

    if (rawScanned.toUpperCase().startsWith('YURT-ETUT|')) {
      const parts = rawScanned.split('|');
      scannedHallId = (parts[1] || '').trim().toLowerCase();
      scannedDeskCode = (parts[2] || '').trim().toUpperCase();
      scannedQrToken = (parts[3] || '').trim().toUpperCase() || null;

      const hallOk = scannedHallId === String(res.hallId).toLowerCase();
      const deskOk = scannedDeskCode === res.deskCode.toUpperCase();
      const tokenOk = expectedQrCode ? scannedQrToken === expectedQrCode : true;
      isMatched = hallOk && deskOk && tokenOk;
    } else if (expectedQrCode && rawScanned.toUpperCase() === expectedQrCode) {
      isMatched = true;
      scannedDeskCode = res.deskCode.toUpperCase();
    } else if (plainAllowed) {
      const upper = rawScanned.toUpperCase();
      const numMatch = upper.match(/^M?(\d{1,2})$/);
      scannedDeskCode = numMatch ? `M${String(Number(numMatch[1])).padStart(2, '0')}` : upper;
      isMatched = scannedDeskCode === res.deskCode.toUpperCase();
    } else {
      scannedDeskCode = rawScanned.toUpperCase();
      isMatched = false;
    }

    if (!isMatched) {
      const displayCode = scannedQrToken || (scannedHallId ? `${scannedHallId.toUpperCase()} / ${scannedDeskCode}` : scannedDeskCode);
      state.ui.qrFlow = { resId, step: 'wrong_desk', scannedCode: displayCode };
      addAuditLog(state.currentUser?.name || 'Öğrenci', 'qr_wrong_desk', `Yanlış veya geçersiz masa QR okutuldu (Beklenen: ${res.deskCode}, Okutulan: ${displayCode}).`);
      notify();
      return {
        ok: false,
        code: 'WRONG_DESK',
        expected: res.deskCode,
        scanned: displayCode,
        message: `Rezerve ettiğiniz masa: ${res.deskCode}, okutulan kod: ${displayCode}.`
      };
    }

    const now = Date.now();
    res.status = 'checked_in';
    res.checkedInAt = now;
    if (!res.sessionEndAt || res.sessionEndAt <= now) {
      res.sessionEndAt = now + res.duration * 60 * 60 * 1000;
    }
    state.ui.qrFlow = { resId, step: 'success', scannedCode: res.deskCode };
    addAuditLog(state.currentUser?.name || 'Öğrenci', 'checkin', `Masa ${res.deskCode} QR kod ve konum doğrulaması ile check-in tamamlandı.`);
    notify({ immediate: true });
    return { ok: true, reservation: res };
  }

  // Check-in (SG-02) - doğrudan veya QR sonrası
  function checkInReservation(resId) {
    const res = state.reservations.find(r => r.id === resId);
    if (!res || res.status !== 'pending_checkin') return { ok: false };
    const now = Date.now();
    res.status = 'checked_in';
    res.checkedInAt = now;
    if (!res.sessionEndAt || res.sessionEndAt <= now) {
      res.sessionEndAt = now + res.duration * 60 * 60 * 1000;
    }
    addAuditLog(state.currentUser?.name || 'Öğrenci', 'checkin', `Masa ${res.deskCode} için kullanım onayı (check-in) verildi.`);
    notify();
    return { ok: true };
  }

  // Öğrenci tarafından iptal veya Erken Çıkış (QR-01 & QR-06 kuralları)
  function cancelReservation(resId, opts = {}) {
    const res = state.reservations.find(r => r.id === resId);
    if (!res) return { ok: false };
    if (!['pending_checkin', 'checked_in', 'on_break'].includes(res.status)) return { ok: false };

    const now = Date.now();
    const wasCheckedIn = res.status === 'checked_in' || res.status === 'on_break';

    if (wasCheckedIn) {
      // QR-06: Seans bitimine en az 30 dk varken çıkarsan kullanmadığın tam saat(ler) kotana iade edilir
      const remainingMs = Math.max(0, (res.sessionEndAt || now) - now);
      const remainingMins = Math.floor(remainingMs / 60000);
      let refundedHours = 0;
      if (remainingMins >= 30) {
        refundedHours = remainingMins >= 90 ? res.duration : 1;
        refundedHours = Math.min(res.duration, refundedHours);
        res.effectiveDuration = Math.max(0, res.duration - refundedHours);
      }
      res.status = 'completed';
      res.endedAt = now;
      res.refundedHours = refundedHours;
      addAuditLog(
        state.currentUser?.name || 'Öğrenci',
        'early_checkout',
        refundedHours > 0
          ? `Masa ${res.deskCode} erken çıkış yapıldı (${refundedHours} saat kotaya iade edildi).`
          : `Masa ${res.deskCode} oturumu erken sonlandırıldı.`
      );
      notify();
      return { ok: true, earlyCheckout: true, refundedHours };
    }

    // Pending check-in iptal kuralı: Son 30 dk içinde iptalde kota yanar
    const isWithin30Mins = res.sessionStartAt ? (res.sessionStartAt - now) <= 30 * 60 * 1000 : false;
    const forceLateBurn = !!opts.forceLateBurn || isWithin30Mins;
    if (forceLateBurn) {
      res.status = 'cancelled_late_burn';
      res.effectiveDuration = res.duration;
      res.endedAt = now;
      addAuditLog(state.currentUser?.name || 'Öğrenci', 'cancel_late', `Masa ${res.deskCode} son 30 dk içinde iptal edildiği için ${res.duration} saatlik kota yandı.`);
      notify();
      return { ok: true, quotaBurned: true };
    }

    res.status = 'cancelled_by_student';
    res.effectiveDuration = 0;
    res.endedAt = now;
    addAuditLog(state.currentUser?.name || 'Öğrenci', 'cancel', `Masa ${res.deskCode} randevusu cezasız iptal edildi.`);
    notify();
    return { ok: true, quotaBurned: false };
  }

  // Mola başlat (QR-06: 15 dk tek mola hakkı)
  function startBreak(resId) {
    const res = state.reservations.find(r => r.id === resId);
    if (!res || res.status !== 'checked_in') return { ok: false };
    if (res.breakUsed) {
      return { ok: false, message: 'Bu oturumda mola hakkınızı zaten kullandınız.' };
    }
    const now = Date.now();
    res.status = 'on_break';
    res.breakUsed = true;
    res.breakStartedAt = now;
    res.breakDeadlineAt = now + 15 * 60 * 1000;
    addAuditLog(state.currentUser?.name || 'Öğrenci', 'break', `Masa ${res.deskCode} için 15 dakikalık mola başlatıldı.`);
    notify();
    return { ok: true };
  }

  // Molayı bitir (SG-04)
  function endBreak(resId) {
    const res = state.reservations.find(r => r.id === resId);
    if (!res || res.status !== 'on_break') return { ok: false };
    res.status = 'checked_in';
    res.breakDeadlineAt = null;
    addAuditLog(state.currentUser?.name || 'Öğrenci', 'break', `Masa ${res.deskCode} moladan dönülerek oturuma devam edildi.`);
    notify();
    return { ok: true };
  }

  function acquireDeskLock({ hallId, deskId, date, startHour, duration }) {
    const user = state.currentUser;
    if (!user) return { ok: false, message: 'Oturum bulunamadı.' };
    const now = Date.now();
    state.deskLocks = (state.deskLocks || []).filter(l => l && l.expiresAt > now && l.userId !== user.id);

    const conflict = state.deskLocks.find(l =>
      l.hallId === hallId &&
      l.deskId === deskId &&
      l.date === date &&
      hoursOverlap(startHour, duration, l.startHour, l.duration)
    );
    if (conflict) {
      return { ok: false, message: 'Bu masa şu anda başka bir öğrenci tarafından onay aşamasında kilitli.' };
    }

    const lock = {
      deskId,
      hallId,
      date,
      startHour,
      duration,
      userId: user.id,
      expiresAt: now + 120 * 1000
    };
    state.deskLocks.push(lock);
    notify({ immediate: true });
    return { ok: true, lock };
  }

  function releaseDeskLock() {
    const user = state.currentUser;
    if (!user) return;
    const before = (state.deskLocks || []).length;
    state.deskLocks = (state.deskLocks || []).filter(l => l && l.userId !== user.id);
    if (state.deskLocks.length !== before) {
      notify({ immediate: true });
    }
  }

  function getActiveDeskLockForUser(userId) {
    const now = Date.now();
    return (state.deskLocks || []).find(l => l && l.userId === userId && l.expiresAt > now) || null;
  }

  function addAnnouncement({ title, content, hallId = 'all', pinned = false }) {
    const cleanTitle = String(title || '').trim();
    const cleanContent = String(content || '').trim();
    if (!cleanTitle || !cleanContent) {
      return { ok: false, message: 'Başlık ve içerik zorunludur.' };
    }
    if (!Array.isArray(state.announcements)) state.announcements = [];
    const ann = {
      id: `ann-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      title: cleanTitle,
      content: cleanContent,
      hallId: hallId || 'all',
      pinned: !!pinned,
      author: state.currentUser?.name || 'Yurt Görevlisi',
      createdAt: Date.now()
    };
    state.announcements.unshift(ann);
    addAuditLog(ann.author, 'announcement', `Yeni duyuru yayınlandı: "${cleanTitle}"`);
    notify({ immediate: true });
    return { ok: true, announcement: ann };
  }

  function toggleAnnouncementPin(id) {
    const ann = (state.announcements || []).find(a => a.id === id);
    if (!ann) return false;
    ann.pinned = !ann.pinned;
    notify({ immediate: true });
    return true;
  }

  function deleteAnnouncement(id) {
    state.announcements = (state.announcements || []).filter(a => a.id !== id);
    addAuditLog(state.currentUser?.name || 'Yurt Görevlisi', 'announcement', 'Bir duyuru kaldırıldı.');
    notify({ immediate: true });
    return true;
  }

  function submitFaultReport({ hallId, deskId, category, description }) {
    const user = state.currentUser;
    if (!user) return { ok: false, message: 'Oturum bulunamadı.' };
    const hall = state.halls.find(h => h.id === hallId);
    const desk = hall?.desks.find(d => d.id === deskId);
    const cleanDesc = String(description || '').trim();
    if (!hall || !desk) return { ok: false, message: 'Lütfen geçerli bir salon ve masa seçin.' };
    if (cleanDesc.length < 5) return { ok: false, message: 'Lütfen arıza açıklamasını en az 5 karakter yazın.' };

    if (!Array.isArray(state.faultReports)) state.faultReports = [];
    const report = {
      id: `fault-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      hallId: hall.id,
      hallName: hall.shortName || hall.name,
      deskId: desk.id,
      deskCode: desk.code,
      category: category || 'Diğer',
      description: cleanDesc,
      studentId: user.id,
      studentNo: user.studentNo || user.username,
      status: 'open',
      resolutionNote: '',
      createdAt: Date.now(),
      resolvedAt: null
    };
    state.faultReports.unshift(report);
    addAuditLog(user.name, 'fault', `${hall.shortName} · Masa ${desk.code} için arıza bildirimi (${report.category}).`);
    notify({ immediate: true });
    return { ok: true, report };
  }

  function setFaultReportInMaintenance(reportId) {
    const rep = (state.faultReports || []).find(r => r.id === reportId);
    if (!rep) return { ok: false };
    rep.status = 'in_maintenance';
    const hall = state.halls.find(h => h.id === rep.hallId);
    const desk = hall?.desks.find(d => d.id === rep.deskId);
    if (desk && !desk.maintenanceClosed) {
      toggleDeskMaintenance(rep.hallId, rep.deskId, `${rep.category}: ${rep.description}`);
    } else {
      notify({ immediate: true });
    }
    return { ok: true };
  }

  function resolveFaultReport(reportId, resolutionNote) {
    const rep = (state.faultReports || []).find(r => r.id === reportId);
    if (!rep) return { ok: false };
    rep.status = 'resolved';
    rep.resolutionNote = String(resolutionNote || '').trim() || 'Görevli tarafından çözüldü.';
    rep.resolvedAt = Date.now();
    addAuditLog(state.currentUser?.name || 'Yurt Görevlisi', 'fault_resolved', `${rep.hallName} · Masa ${rep.deskCode} arıza bildirimi çözüldü: ${rep.resolutionNote}`);
    notify({ immediate: true });
    return { ok: true };
  }

  // Zamanlayıcı & Lazy Evaluation (SG-02: 15 dk check-in, SG-04: 15 dk mola, FR-09: 120 sn kilit)
  function processExpirations() {
    const now = Date.now();
    let changed = false;

    state.reservations.forEach(res => {
      if (res.isSeed) return; // Demo tohum verileri sabit kalsın

      if (res.status === 'pending_checkin' && res.checkinDeadlineAt && now >= res.checkinDeadlineAt) {
        res.status = 'auto_cancelled';
        res.endedAt = now;
        const pen = addPenaltyPoint(res.studentId, `Masa ${res.deskCode} No-Show (15 dk QR check-in yapılmadı)`);
        res.penaltyApplied = pen.points;
        if (state.ui.qrFlow && state.ui.qrFlow.resId === res.id) {
          state.ui.qrFlow = null;
        }
        changed = true;
        pushNotification(
          res.studentId,
          'warning',
          'No-Show · Randevu Otomatik İptal Edildi',
          `Masa ${res.deskCode} için 15 dakika içinde QR check-in yapılmadığı için masa boşa çıkarıldı. Profiline +1 ceza puanı işlendi (${pen.points}/3).`
        );
        addAuditLog('Otomatik Zamanlayıcı', 'auto_cancel', `Masa ${res.deskCode} 15 dk içinde QR check-in yapılmadığı için iptal edildi (+1 ceza puanı).`);
      } else if (res.status === 'on_break' && res.breakDeadlineAt && now >= res.breakDeadlineAt) {
        res.status = 'completed_break_timeout';
        res.endedAt = now;
        changed = true;
        pushNotification(
          res.studentId,
          'warning',
          'Mola Süresi Doldu · Oturumun Sonlandı',
          `Masa ${res.deskCode} için mola süresi doldu ve dönüş onayı verilmedi, bu yüzden masan boşa çıkarıldı.`
        );
        addAuditLog('Otomatik Zamanlayıcı', 'break_timeout', `Masa ${res.deskCode} mola süresi dolduğu ve dönüş onayı verilmediği için boşa çıkarıldı.`);
      } else if (res.status === 'checked_in' && res.sessionEndAt && now >= res.sessionEndAt) {
        res.status = 'completed';
        res.endedAt = now;
        changed = true;
        addAuditLog('Sistem', 'complete', `Masa ${res.deskCode} çalışma süresi tamamlandı.`);
      }
    });

    if (Array.isArray(state.deskLocks) && state.deskLocks.length > 0) {
      const beforeLocks = state.deskLocks.length;
      const myExpired = state.currentUser
        ? state.deskLocks.some(l => l && l.userId === state.currentUser.id && l.expiresAt <= now)
        : false;
      state.deskLocks = state.deskLocks.filter(l => l && l.expiresAt > now);
      if (state.deskLocks.length !== beforeLocks) {
        changed = true;
      }
      if (myExpired && state.ui.bookingStep === 'confirm') {
        state.ui.bookingStep = 'desks';
        state.ui.selectedDeskId = null;
        if (global.YurtLayout && typeof global.YurtLayout.showToast === 'function') {
          global.YurtLayout.showToast('120 saniyelik masa kilidi doldu, lütfen tekrar masa seçin.', 'info');
        }
      }
    }

    if (changed) notify();
    return changed;
  }

  // Demo için tek tıkla süre sonunu tetikleme
  function simulateTimeoutForReservation(resId) {
    const res = state.reservations.find(r => r.id === resId);
    if (!res) return false;
    const now = Date.now();
    if (res.status === 'pending_checkin') {
      res.checkinDeadlineAt = now - 1000;
    } else if (res.status === 'on_break') {
      res.breakDeadlineAt = now - 1000;
    } else if (res.status === 'checked_in') {
      res.sessionEndAt = now - 1000;
    }
    return processExpirations();
  }

  // Admin: Masa bakım / priz durumu yönetimi (KG-03, SG-05)
  function toggleDeskMaintenance(hallId, deskId, reason, opts = {}) {
    const hall = state.halls.find(h => h.id === hallId);
    const desk = hall?.desks.find(d => d.id === deskId);
    if (!desk) return { ok: false };

    const hasDeskClosure = state.closures.some(c => c.targetType === 'desk' && c.hallId === hallId && c.deskId === deskId);
    const shouldReopen = opts.forceOpen || desk.maintenanceClosed || hasDeskClosure;

    if (shouldReopen) {
      desk.maintenanceClosed = false;
      desk.maintenanceReason = '';
      state.closures = state.closures.filter(c => !(c.targetType === 'desk' && c.hallId === hallId && c.deskId === deskId));
      addAuditLog('Yurt Görevlisi', 'maintenance', `${hall.shortName} · Masa ${desk.code} tekrar kullanıma açıldı.`);
      notify({ immediate: true });
      return { ok: true, closed: false, cancelledCount: 0 };
    }

    desk.maintenanceClosed = true;
    desk.maintenanceReason = reason || 'Görevli tarafından bakıma alındı';

    const cancelledCount = cancelOverlappingReservations(
      r => r.hallId === hallId && r.deskId === deskId,
      `Masa ${desk.code} yurt görevlisi tarafından bakıma kapatıldığı için randevunuz iptal edildi.`
    );
    addAuditLog('Yurt Görevlisi', 'maintenance', `${hall.shortName} · Masa ${desk.code} kapatıldı (${desk.maintenanceReason}). ${cancelledCount > 0 ? cancelledCount + ' randevu iptal edildi.' : ''}`);

    notify({ immediate: true });
    return { ok: true, closed: true, cancelledCount };
  }

  function toggleDeskOutlet(hallId, deskId) {
    const hall = state.halls.find(h => h.id === hallId);
    const desk = hall?.desks.find(d => d.id === deskId);
    if (!desk) return false;
    desk.hasOutlet = !desk.hasOutlet;
    addAuditLog('Yurt Görevlisi', 'desk_edit', `${hall.shortName} · Masa ${desk.code} priz durumu "${desk.hasOutlet ? 'Prizli' : 'Prizsiz'}" olarak güncellendi.`);
    notify();
    return true;
  }

  function regenerateDeskQr(hallId, deskId) {
    const hall = state.halls.find(h => h.id === hallId);
    const desk = hall?.desks.find(d => d.id === deskId);
    if (!desk) return { ok: false };
    const qr = global.YurtData.buildDeskQr(hall.id, desk.code);
    desk.qrCode = qr.qrCode;
    desk.qrPayload = qr.qrPayload;
    addAuditLog('Yurt Görevlisi', 'qr_regen', `${hall.shortName} · Masa ${desk.code} için yeni benzersiz QR kod üretildi (${qr.qrCode}).`);
    notify();
    return { ok: true, qrCode: qr.qrCode, qrPayload: qr.qrPayload };
  }

  function regenerateHallQrs(hallId) {
    const hall = state.halls.find(h => h.id === hallId);
    if (!hall) return { ok: false };
    hall.desks.forEach(desk => {
      const qr = global.YurtData.buildDeskQr(hall.id, desk.code);
      desk.qrCode = qr.qrCode;
      desk.qrPayload = qr.qrPayload;
    });
    addAuditLog('Yurt Görevlisi', 'qr_regen', `${hall.shortName} salonundaki ${hall.desks.length} masa için yeni benzersiz QR kodlar üretildi.`);
    notify();
    return { ok: true, count: hall.desks.length };
  }

  // Admin: Salon anlık kapat / aç
  function toggleHallMaintenance(hallId, reason) {
    const hall = state.halls.find(h => h.id === hallId);
    if (!hall) return { ok: false };
    hall.maintenanceClosed = !hall.maintenanceClosed;
    hall.maintenanceReason = hall.maintenanceClosed ? (reason || 'Temizlik / Bakım nedeniyle kapalı') : '';

    let cancelledCount = 0;
    if (hall.maintenanceClosed) {
      cancelledCount = cancelOverlappingReservations(
        r => r.hallId === hallId,
        `${hall.name} temizlik/bakım nedeniyle kapatıldığı için randevunuz iptal edildi.`
      );
      addAuditLog('Yurt Görevlisi', 'hall_close', `${hall.name} anlık olarak kapatıldı. ${cancelledCount} randevu iptal edildi.`);
    } else {
      addAuditLog('Yurt Görevlisi', 'hall_open', `${hall.name} tekrar rezervasyona açıldı.`);
    }
    notify();
    return { ok: true, closed: hall.maintenanceClosed, cancelledCount };
  }

  // Admin: Tarih & Saat aralıklı salon/masa kapatma (SG-05 & Mobil-17)
  function addScheduledClosure({ targetType, hallId, deskId, date, startHour, endHour, duration, allDay = false, reasonType = 'Temizlik', reason }) {
    const hall = state.halls.find(h => h.id === hallId);
    if (!hall) return { ok: false };

    const sHour = Number(startHour);
    let calcDuration = Number(duration);
    if (typeof endHour !== 'undefined' && endHour !== null && endHour !== '') {
      const eNorm = normalizeHour(Number(endHour));
      const sNorm = normalizeHour(sHour);
      calcDuration = Math.max(1, eNorm - sNorm);
    }

    const closure = {
      id: `cls-${Date.now()}`,
      targetType, // 'hall' | 'desk'
      hallId,
      deskId: targetType === 'desk' ? deskId : null,
      date,
      startHour: sHour,
      duration: allDay ? 24 : calcDuration,
      allDay: !!allDay,
      reasonType: reasonType || 'Temizlik',
      reason: reason || reasonType || 'Temizlik ve Bakım',
      createdAt: Date.now()
    };
    state.closures.unshift(closure);

    const desk = targetType === 'desk' ? hall.desks.find(d => d.id === deskId) : null;
    const label = targetType === 'hall' ? hall.name : `${hall.shortName} · Masa ${desk?.code || ''}`;
    const timeLabel = closure.allDay ? 'Tüm gün' : formatHourRange(closure.startHour, closure.duration);

    const cancelledCount = cancelOverlappingReservations(
      r =>
        r.hallId === hallId &&
        r.date === date &&
        (targetType === 'hall' || r.deskId === deskId) &&
        (closure.allDay || hoursOverlap(closure.startHour, closure.duration, r.startHour, r.duration)),
      `Yurt yönetimi bu saat aralığını (${timeLabel}) ${closure.reasonType.toLowerCase()} ya da bakım için kapattı, randevun iptal edildi.`
    );

    addAuditLog('Yurt Görevlisi', 'closure', `${label} · ${date} ${timeLabel} kapatıldı (${closure.reasonType}). Etkilenen ${cancelledCount} randevu iptal edildi.`);
    notify();
    return { ok: true, closure, cancelledCount };
  }

  function triggerReminderPreview(resId) {
    const res = state.reservations.find(r => r.id === resId) || state.reservations.find(r => r.studentId === state.currentUser?.id && ['pending_checkin', 'checked_in'].includes(r.status));
    const hallName = res?.hallName || 'A Blok 1. Kat Etüt Salonu';
    const deskCode = res?.deskCode || 'M18';
    const startLabel = res ? `${String(res.startHour).padStart(2, '0')}:00` : '19:00';
    state.ui.pushReminderBanner = {
      hallName,
      deskCode,
      startLabel,
      createdAt: Date.now()
    };
    if (state.currentUser) {
      pushNotification(
        state.currentUser.id,
        'reminder',
        'Randevunuz 15 dakika sonra başlayacaktır',
        `${hallName} · Masa ${deskCode} · ${startLabel}`
      );
    }
    notify();
    return true;
  }

  function removeClosure(closureId) {
    const idx = state.closures.findIndex(c => c.id === closureId);
    if (idx === -1) return false;
    const removed = state.closures[idx];
    state.closures.splice(idx, 1);
    const hall = state.halls.find(h => h.id === removed.hallId);
    addAuditLog('Yurt Görevlisi', 'closure_remove', `${hall?.shortName || ''} planlı kapatma kaydı kaldırıldı.`);
    notify();
    return true;
  }

  // Admin: Aktif öğrenci oturumunu sonlandır
  function adminForceEndReservation(resId) {
    const res = state.reservations.find(r => r.id === resId);
    if (!res) return false;
    res.status = 'cancelled_by_admin';
    res.endedAt = Date.now();
    pushNotification(
      res.studentId,
      'warning',
      'Oturum Görevli Tarafından Sonlandırıldı',
      `Masa ${res.deskCode} üzerindeki rezervasyonunuz yurt görevlisi tarafından sonlandırıldı.`
    );
    addAuditLog('Yurt Görevlisi', 'admin_end', `Masa ${res.deskCode} oturumu görevli tarafından sonlandırıldı.`);
    notify();
    return true;
  }

  function cancelOverlappingReservations(predicate, notifMessage) {
    let count = 0;
    state.reservations.forEach(r => {
      if (['pending_checkin', 'checked_in', 'on_break'].includes(r.status) && predicate(r)) {
        r.status = 'cancelled_by_admin';
        r.endedAt = Date.now();
        count++;
        if (!r.isSeed) {
          pushNotification(r.studentId, 'warning', 'Salon bu saatte kapatıldı', notifMessage);
        }
      }
    });
    return count;
  }

  function pushNotification(userId, type, title, message) {
    state.notifications.unshift({
      id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      userId,
      type,
      title,
      message,
      createdAt: Date.now(),
      read: false
    });
  }

  function markNotificationsRead(userId) {
    let changed = false;
    state.notifications.forEach(n => {
      if (n.userId === userId && !n.read) {
        n.read = true;
        changed = true;
      }
    });
    if (Array.isArray(state.deskLocks) && state.deskLocks.length > 0) {
      const beforeLocks = state.deskLocks.length;
      const myExpired = state.currentUser
        ? state.deskLocks.some(l => l && l.userId === state.currentUser.id && l.expiresAt <= now)
        : false;
      state.deskLocks = state.deskLocks.filter(l => l && l.expiresAt > now);
      if (state.deskLocks.length !== beforeLocks) {
        changed = true;
      }
      if (myExpired && state.ui.bookingStep === 'confirm') {
        state.ui.bookingStep = 'desks';
        state.ui.selectedDeskId = null;
        if (global.YurtLayout && typeof global.YurtLayout.showToast === 'function') {
          global.YurtLayout.showToast('120 saniyelik masa kilidi doldu, lütfen tekrar masa seçin.', 'info');
        }
      }
    }

    if (changed) notify();
  }

  function addAuditLog(actor, type, message) {
    state.auditLogs.unshift({
      id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      time: Date.now(),
      actor,
      type,
      message
    });
    if (state.auditLogs.length > 50) state.auditLogs.length = 50;
  }

  global.YurtStore = {
    getState,
    hydrateRemote,
    subscribe,
    resetDemo,
    updateUI,
    login,
    registerStudent,
    logout,
    clearLocalSession,
    verifySessionRemote,
    getAuthLockStatus,
    normalizeHour,
    getSessionTimestamps,
    formatHourRange,
    isSlotBlockedByCleaning,
    getStudentUsedHours,
    getStudentRemainingHours,
    getStudentWeeklyUsedHours,
    getStudentWeeklyRemainingHours,
    acquireDeskLock,
    releaseDeskLock,
    getActiveDeskLockForUser,
    addAnnouncement,
    toggleAnnouncementPin,
    deleteAnnouncement,
    submitFaultReport,
    setFaultReportInMaintenance,
    resolveFaultReport,
    getStudentPenalty,
    adminResetPenalty,
    getDeskStatusForSlot,
    getHallSummary,
    createReservation,
    verifyQrCheckIn,
    checkInReservation,
    cancelReservation,
    startBreak,
    endBreak,
    processExpirations,
    simulateTimeoutForReservation,
    triggerReminderPreview,
    toggleDeskMaintenance,
    toggleDeskOutlet,
    regenerateDeskQr,
    regenerateHallQrs,
    toggleHallMaintenance,
    addScheduledClosure,
    removeClosure,
    adminForceEndReservation,
    markNotificationsRead
  };
})(window);