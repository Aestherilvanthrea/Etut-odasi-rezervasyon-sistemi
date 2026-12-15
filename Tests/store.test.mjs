import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function loadStoreHarness() {
  const storage = new Map();
  const context = {
    console,
    Date,
    Math,
    JSON,
    Set,
    Array,
    Object,
    String,
    Number,
    Boolean,
    setTimeout: () => 1,
    clearTimeout: () => {},
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k)
    },
    fetch: async () => ({ status: 204, ok: true, json: async () => ({}) }),
    crypto: globalThis.crypto
  };
  context.window = context;
  context.globalThis = context;
  vm.createContext(context);

  const dataSrc = fs.readFileSync('YurtEtut/wwwroot/js/core/data.js', 'utf8');
  const storeSrc = fs.readFileSync('YurtEtut/wwwroot/js/core/store.js', 'utf8');
  vm.runInContext(dataSrc, context);
  vm.runInContext(storeSrc, context);

  return { context, store: context.YurtStore };
}

function setStudent(store, id = 'stu-5', studentNo = '250710070') {
  const st = store.getState();
  st.currentUser = { id, role: 'student', username: studentNo, studentNo, name: 'Deniz Furkan Taş', initials: 'DT' };
}

test('Tomorrow booking gets scheduled checkinOpenAt/checkinDeadlineAt and is not auto-cancelled now', () => {
  const { context, store } = loadStoreHarness();
  setStudent(store);
  const dates = context.YurtData.buildDateWindow();
  const tomorrow = dates[1].iso;

  const res = store.createReservation({
    hallId: 'hall-a1',
    deskId: 'hall-a1-M01',
    date: tomorrow,
    startHour: 19,
    duration: 2
  });
  assert.equal(res.ok, true);
  assert.ok(res.reservation.checkinOpenAt > Date.now());
  assert.ok(res.reservation.checkinDeadlineAt > res.reservation.checkinOpenAt);

  // Running processExpirations right now must NOT cancel tomorrow's booking
  const changed = store.processExpirations();
  assert.equal(changed, false);
  assert.equal(res.reservation.status, 'pending_checkin');

  // Early QR check-in returns TOO_EARLY
  const desk = store.getState().halls[0].desks[0];
  const qrRes = store.verifyQrCheckIn(res.reservation.id, { scannedCode: desk.qrCode });
  assert.equal(qrRes.ok, false);
  assert.equal(qrRes.code, 'TOO_EARLY');
});

test('Weekly 20h quota is enforced across 7-day window', () => {
  const { context, store } = loadStoreHarness();
  setStudent(store);
  const dates = context.YurtData.buildDateWindow();

  // Book 4h/day across 5 days = 20h total
  for (let d = 0; d < 5; d++) {
    const r1 = store.createReservation({ hallId: 'hall-a1', deskId: 'hall-a1-M01', date: dates[d].iso, startHour: 10, duration: 2 });
    const r2 = store.createReservation({ hallId: 'hall-a1', deskId: 'hall-a1-M01', date: dates[d].iso, startHour: 14, duration: 2 });
    assert.equal(r1.ok, true);
    assert.equal(r2.ok, true);
  }

  assert.equal(store.getStudentWeeklyUsedHours('stu-5'), 20);
  assert.equal(store.getStudentWeeklyRemainingHours('stu-5'), 0);

  // Day 6 booking must fail with WEEKLY_QUOTA_EXCEEDED
  const rOver = store.createReservation({ hallId: 'hall-a1', deskId: 'hall-a1-M01', date: dates[5].iso, startHour: 10, duration: 1 });
  assert.equal(rOver.ok, false);
  assert.equal(rOver.code, 'WEEKLY_QUOTA_EXCEEDED');
});

test('Midnight-crossing closure 23:00 -> 02:00 computes duration 3 and blocks 00:00/01:00', () => {
  const { context, store } = loadStoreHarness();
  const dates = context.YurtData.buildDateWindow();
  const today = dates[0].iso;

  const clsRes = store.addScheduledClosure({
    targetType: 'hall',
    hallId: 'hall-a1',
    date: today,
    startHour: 23,
    endHour: 2,
    reasonType: 'Temizlik'
  });
  assert.equal(clsRes.ok, true);
  assert.equal(clsRes.closure.duration, 3);
  assert.equal(store.formatHourRange(23, 3), '23:00 - 02:00');

  const slot00 = store.getDeskStatusForSlot('hall-a1', 'hall-a1-M01', today, 0, 1);
  assert.equal(slot00.status, 'closed');
});

test('QR check-in rejects plain desk code in normal mode and accepts unique sticker code', () => {
  const { context, store } = loadStoreHarness();
  setStudent(store);
  const dates = context.YurtData.buildDateWindow();
  const today = dates[0].iso;

  const res = store.createReservation({ hallId: 'hall-a1', deskId: 'hall-a1-M03', date: today, startHour: 19, duration: 2 });
  assert.equal(res.ok, true);
  // Open check-in window for test
  res.reservation.checkinOpenAt = Date.now() - 60000;

  // Plain "M03" rejected in normal mode
  const plainFail = store.verifyQrCheckIn(res.reservation.id, { scannedCode: 'M03' });
  assert.equal(plainFail.ok, false);
  assert.equal(plainFail.code, 'WRONG_DESK');

  // Unique sticker code accepted
  const desk = store.getState().halls[0].desks.find(d => d.code === 'M03');
  const tokenOk = store.verifyQrCheckIn(res.reservation.id, { scannedCode: desk.qrCode });
  assert.equal(tokenOk.ok, true);
  assert.equal(res.reservation.status, 'checked_in');
});

test('15-min break, early-checkout refund, 3 penalties -> 7-day suspension, and 120s desk lock expiry', () => {
  const { context, store } = loadStoreHarness();
  setStudent(store);
  const dates = context.YurtData.buildDateWindow();
  const today = dates[0].iso;

  // 120s desk lock
  const lockRes = store.acquireDeskLock({ hallId: 'hall-a1', deskId: 'hall-a1-M02', date: today, startHour: 19, duration: 2 });
  assert.equal(lockRes.ok, true);
  assert.ok(lockRes.lock.expiresAt > Date.now());
  // Simulate lock expiry
  lockRes.lock.expiresAt = Date.now() - 1000;
  store.processExpirations();
  assert.equal(store.getActiveDeskLockForUser('stu-5'), null);

  // Booking -> check-in -> 15-min break -> early checkout refund
  const res = store.createReservation({ hallId: 'hall-a1', deskId: 'hall-a1-M02', date: today, startHour: 19, duration: 2 });
  assert.equal(res.ok, true);
  res.reservation.checkinOpenAt = Date.now() - 60000;
  store.checkInReservation(res.reservation.id);
  res.reservation.sessionEndAt = Date.now() + 110 * 60 * 1000; // 110 min remaining -> >= 90 min -> full 2h refund

  const brk = store.startBreak(res.reservation.id);
  assert.equal(brk.ok, true);
  const breakDurationMin = Math.round((res.reservation.breakDeadlineAt - res.reservation.breakStartedAt) / 60000);
  assert.equal(breakDurationMin, 15);
  store.endBreak(res.reservation.id);

  const early = store.cancelReservation(res.reservation.id);
  assert.equal(early.ok, true);
  assert.equal(early.earlyCheckout, true);
  assert.equal(early.refundedHours, 2);

  // 3 No-Show penalties -> 7-day suspension
  for (let i = 0; i < 3; i++) {
    const r = store.createReservation({ hallId: 'hall-a1', deskId: `hall-a1-M0${i + 4}`, date: today, startHour: 10 + i * 2, duration: 1 });
    assert.equal(r.ok, true);
    store.simulateTimeoutForReservation(r.reservation.id);
  }
  const pen = store.getStudentPenalty('stu-5');
  assert.equal(pen.points, 3);
  assert.equal(pen.isSuspended, true);

  const blocked = store.createReservation({ hallId: 'hall-a1', deskId: 'hall-a1-M10', date: dates[1].iso, startHour: 10, duration: 1 });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.code, 'SUSPENDED');
});
