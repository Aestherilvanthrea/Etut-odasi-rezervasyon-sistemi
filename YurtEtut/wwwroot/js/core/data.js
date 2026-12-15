(function (global) {
  'use strict';

  const TURKISH_DAYS = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  const TURKISH_DAYS_FULL = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  const TURKISH_MONTHS = [
    'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
    'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
  ];

  // Başlangıç tarihini sistem tarihine göre üretir (7 günlük pencere)
  function buildDateWindow() {
    const base = new Date();
    base.setHours(0, 0, 0, 0);
    const list = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      const iso = toLocalISODate(d);
      list.push({
        iso,
        shortDay: TURKISH_DAYS[d.getDay()],
        fullDay: TURKISH_DAYS_FULL[d.getDay()],
        dayNum: d.getDate(),
        monthName: TURKISH_MONTHS[d.getMonth()],
        year: d.getFullYear(),
        labelLong: `${d.getDate()} ${TURKISH_MONTHS[d.getMonth()]} ${d.getFullYear()}, ${TURKISH_DAYS_FULL[d.getDay()]}`
      });
    }
    return list;
  }

  function toLocalISODate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  // Tüm saat dilimleri (08:00 - 01:00; 01:00-02:00 temizlik nedeniyle kapalı)
  const TIME_SLOTS = [
    { hour: 9, label: '09:00', period: 'gunduz', cleaningLocked: false },
    { hour: 10, label: '10:00', period: 'gunduz', cleaningLocked: false },
    { hour: 11, label: '11:00', period: 'gunduz', cleaningLocked: false },
    { hour: 12, label: '12:00', period: 'gunduz', cleaningLocked: false },
    { hour: 13, label: '13:00', period: 'gunduz', cleaningLocked: false },
    { hour: 14, label: '14:00', period: 'gunduz', cleaningLocked: false },
    { hour: 15, label: '15:00', period: 'gunduz', cleaningLocked: false },
    { hour: 16, label: '16:00', period: 'gunduz', cleaningLocked: false },
    { hour: 17, label: '17:00', period: 'aksam', cleaningLocked: false },
    { hour: 18, label: '18:00', period: 'aksam', cleaningLocked: false },
    { hour: 19, label: '19:00', period: 'aksam', cleaningLocked: false },
    { hour: 20, label: '20:00', period: 'aksam', cleaningLocked: false },
    { hour: 21, label: '21:00', period: 'aksam', cleaningLocked: false },
    { hour: 22, label: '22:00', period: 'aksam', cleaningLocked: false },
    { hour: 23, label: '23:00', period: 'aksam', cleaningLocked: false },
    { hour: 0, label: '00:00', period: 'aksam', cleaningLocked: false },
    { hour: 1, label: '01:00', period: 'aksam', cleaningLocked: true }
  ];

  // Sistem kullanıcıları (yalnızca görüntüleme amaçlı; şifreler sunucuda saklanır)
  const DEMO_USERS = [
    {
      id: 'stu-1',
      role: 'student',
      username: '250710087',
      name: 'Nisanur Gündüz',
      initials: 'NG',
      studentNo: '250710087',
      block: 'A Blok · Oda 204'
    },
    {
      id: 'stu-2',
      role: 'student',
      username: '250710061',
      name: 'Sümeyye Kazan',
      initials: 'SK',
      studentNo: '250710061',
      block: 'A Blok · Oda 112'
    },
    {
      id: 'stu-3',
      role: 'student',
      username: '250710033',
      name: 'Furkan Samet Çayır',
      initials: 'FÇ',
      studentNo: '250710033',
      block: 'B Blok · Oda 308'
    },
    {
      id: 'stu-4',
      role: 'student',
      username: '240710073',
      name: 'Seyit Mehmet Şahin',
      initials: 'SŞ',
      studentNo: '240710073',
      block: 'B Blok · Oda 215'
    },
    {
      id: 'stu-5',
      role: 'student',
      username: '250710070',
      name: 'Deniz Furkan Taş',
      initials: 'DT',
      studentNo: '250710070',
      block: 'C Blok · Oda 105'
    },
    {
      id: 'admin-1',
      role: 'admin',
      username: 'gorevli',
      name: 'Yurt Görevlisi',
      initials: 'YG',
      staffNo: 'GÖREV-01',
      title: 'A-B-C Blok Salon Sorumlusu'
    }
  ];

  function createQrToken(seedStr) {
    if (global.crypto && typeof global.crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(4);
      global.crypto.getRandomValues(bytes);
      return Array.from(bytes, b => b.toString(36).toUpperCase().padStart(2, '0')).join('').slice(0, 6);
    }
    let h = 2166136261;
    const s = String(seedStr || '') + Date.now();
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36).toUpperCase().padStart(6, '0').slice(0, 6);
  }

  function buildDeskQr(hallId, deskCode, existingToken) {
    const hallTag = String(hallId || '').replace(/^hall-/i, '').toUpperCase();
    const token = existingToken || createQrToken(`${hallId}-${deskCode}`);
    const qrCode = `YE-${hallTag}-${deskCode}-${token}`;
    const qrPayload = `YURT-ETUT|${hallId}|${deskCode}|${qrCode}`;
    return { qrCode, qrPayload };
  }

  function createDesksForHall(hallId, count, outletPattern, windowCols) {
    const desks = [];
    const cols = 5;
    for (let i = 1; i <= count; i++) {
      const code = `M${String(i).padStart(2, '0')}`;
      const row = Math.floor((i - 1) / cols);
      const col = (i - 1) % cols;
      const isWindow = windowCols.includes(col);
      const hasOutlet = outletPattern(i, row, col);
      let zone = 'Orta Çalışma Alanı';
      if (col === 4) zone = 'Pencere Kenarı';
      else if (col === 0) zone = 'Duvar Priz Hattı';
      else if (row === 0) zone = 'Tahta Önü';

      const qr = buildDeskQr(hallId, code);

      desks.push({
        id: `${hallId}-${code}`,
        hallId,
        code,
        number: i,
        row,
        col,
        zone,
        hasOutlet,
        isWindow,
        qrCode: qr.qrCode,
        qrPayload: qr.qrPayload,
        maintenanceClosed: false,
        maintenanceReason: ''
      });
    }
    return desks;
  }

  // Salon tanımları (Gereksinim raporu & Figma ekranları ile birebir uyumlu)
  const INITIAL_HALLS = [
    {
      id: 'hall-a1',
      name: 'A Blok 1. Kat Etüt Salonu',
      shortName: 'A Blok · 1. Kat',
      floor: '1. Kat',
      capacity: 40,
      cols: 5,
      hasVentilationNote: '2 Pencere · Doğal Havalandırma',
      description: 'Sessiz bireysel çalışma salonu. Duvar hattı ve pencere kenarı masalarda priz bulunur.',
      maintenanceClosed: false,
      maintenanceReason: '',
      desks: createDesksForHall(
        'hall-a1',
        40,
        (i, row, col) => col === 0 || col === 4 || [3, 11, 18, 24, 28, 33, 38].includes(i),
        [4]
      )
    },
    {
      id: 'hall-b2',
      name: 'B Blok 2. Kat Etüt Salonu',
      shortName: 'B Blok · 2. Kat',
      floor: '2. Kat',
      capacity: 30,
      cols: 5,
      hasVentilationNote: 'Klima & Çift Pencere',
      description: 'Bilgisayarlı çalışma ağırlıklı salon. Masaların büyük çoğunluğu prizlidir.',
      maintenanceClosed: false,
      maintenanceReason: '',
      desks: createDesksForHall(
        'hall-b2',
        30,
        (i, row, col) => col !== 2 || row % 2 === 0,
        [4]
      )
    },
    {
      id: 'hall-c0',
      name: 'C Blok Zemin Kat Etüt Salonu',
      shortName: 'C Blok · Zemin Kat',
      floor: 'Zemin Kat',
      capacity: 40,
      cols: 5,
      hasVentilationNote: 'Geniş Çalışma Alanı',
      description: 'Yurt giriş katında yer alan yüksek kapasiteli etüt salonu.',
      maintenanceClosed: false,
      maintenanceReason: '',
      desks: createDesksForHall(
        'hall-c0',
        40,
        (i, row, col) => col === 0 || col === 3 || col === 4 || i % 4 === 0,
        [4]
      )
    }
  ];

  // A Blok M21'i Figma ekranındaki gibi varsayılan arızalı/kapalı gösterelim
  INITIAL_HALLS[0].desks.find(d => d.code === 'M21').maintenanceClosed = true;
  INITIAL_HALLS[0].desks.find(d => d.code === 'M21').maintenanceReason = 'Sandalye ayağı gevşek / Bakımda';

  // Varsayılan olarak tüm masalar boş başlar
  function buildSeedReservations() {
    return [];
  }

  global.YurtData = {
    buildDateWindow,
    toLocalISODate,
    buildDeskQr,
    TIME_SLOTS,
    DEMO_USERS,
    INITIAL_HALLS,
    buildSeedReservations
  };
})(window);
