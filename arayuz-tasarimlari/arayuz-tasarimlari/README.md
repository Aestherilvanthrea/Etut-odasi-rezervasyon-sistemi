# Yurt Etüt Rezervasyon Uygulaması — Arayüz Tasarımları

Pentabyte grubu · Atatürk Üniversitesi · Yazılım Gereksinimleri ve Analizi

Bu klasör **arayüz (UI) tasarımlarını** içerir. Dosyalar tasarım çıktısıdır (SVG/PDF), çalışan kod değildir.
Frontend geliştirme bu ekranlara bakılarak yapılır.

- **Figma linki:** (buraya Figma "Share" linki yapıştırılacak — Anyone with the link → can view)

## Klasörler (mobil ve masaüstü birbirine karışmaz)

| Klasör | Ölçü | Dosya adı | İçerik |
|---|---|---|---|
| `mobil/` | **440 x 956 px** (en az 360 px genişlikte de çalışmalı) | `mobil-...` ile başlar | Tüm mobil ekranlar, görevli paneli ve QR check-in akışı |
| `masaustu/` | **1440 x 1024 px** | `masaustu-...` ile başlar | Aynı ekranların masaüstü hâli, yönetici (QR etiketi) ekranı dahil |
| `qr-etiket/` | — | — | Masaya yapıştırılacak QR etiketleri ve `masa_qr_uret.py` |
| `pdf/` | — | — | Mobil ve masaüstü ekranların ayrı PDF'leri |

**Numara kuralı:** `mobil-05-...` ile `masaustu-05-...` aynı ekranın iki hâlidir.
`QR-01 … QR-07` mobil QR akışı, `masaustu-QR-01 … 05` masaüstü karşılıklarıdır.

## Tasarım değerleri

| Rol | Renk |
|---|---|
| Arka plan | `#0B1F3A` |
| Kart | `#14305C` |
| Çizgi / kenarlık | `#2A4A7A` |
| İkincil yazı | `#A9B7CC` |
| Ana vurgu / buton | `#F2B01E` |
| Boş masa / başarı | `#22C55E` |
| Dolu masa / hata | `#EF4444` |
| Molada | `#38BDF8` |
| Kapalı / pasif | `#94A3B8` |

- **Font:** Inter. Geri sayımlar için sabit genişlikli font (JetBrains Mono / Roboto Mono).
- **Köşe yuvarlaklığı:** kart 16 px, buton 14 px, kutu ve chip 12 px.
- **Mobil kenar boşluğu:** 24 px.

## Ekran listesi

| Kod | Ekran | İlgili madde (Sistem Analizi PDF) |
|---|---|---|
| 01 / 02 / 03 | Giriş, hatalı şifre, kilitli hesap | FR-01 |
| 04 | Ana sayfa (salon listesi, doluluk) | FR-03, FR-04 |
| 05 / 06 | Tarih ve saat, günlük kota doldu | FR-08, FR-10 |
| 07 / 07b / 07c | Masa seçimi, priz filtresi, uygun masa yok | FR-05, FR-06, FR-07 |
| 08 / 08b | Randevu onayı, masa başkası tarafından alındı | UC-01 (A1) |
| 09 | Aktif randevu | UC-02 |
| 10 / 11 | Masadasın, moladasın | FR-13 |
| 12 | Profil | FR-03 |
| 13 / 14 | Otomatik iptal, oturum sonlandı | FR-17 |
| 15 | Hatırlatma bildirimi | Bildirim servisi |
| 16 | Salon kapatıldı, randevu iptali | FR-21, UC-04 |
| 17 / 17b | Görevli / yönetici paneli | FR-21 |
| QR-01 … QR-07 | QR ile check-in akışı | FR-14, FR-15, UC-02, NFR-04, BR-03 |
| masaustu-QR-02 | Yönetici: masa ekle ve QR etiketi üret | UC-04 (A1) |

## Frontend / Backend için notlar

- **QR içeriği** bir HASH'tir (`qr_kod_etiketi`). Etiketlerdeki kodlar örnektir, gerçeğini backend üretir.
- QR, **uygulama içi kamerayla** okutulur.
- Masa kodu biçimi raporda `B-03` (sıra harfi + numara). Bazı ekranlarda örnek olarak `M18` yazıyor, backend verisine göre değişecek.
- Salon adları, masa sayıları, seans saatleri ve kaç gün ileri randevu alınacağı **örnek veridir**.
- Mola süresi ve 120 sn geçici kilit gibi konular rapordaki son karara göre güncellenecek.
