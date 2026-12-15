# Yurt Etüt Randevu Sistemi

Atatürk Üniversitesi Yazılım Gereksinimleri dersi kapsamında **Grup Pentabyte** tarafından geliştirilen yurt etüt salonu masa rezervasyon sistemi.

## Proje Yapısı

- `YurtEtut/wwwroot/` — Ana web uygulaması (saf HTML, CSS, vanilla JavaScript; build adımı yok):
  - `index.html`, `register.html`, `404.html`, `_headers`
  - `student/` — Öğrenci sayfaları (`home.html`, `appointments.html`, `qr-checkin.html`, `profile.html`)
  - `admin/` — Yurt görevlisi sayfaları (`overview.html`, `halls.html`, `closures.html`, `qr-labels.html`, `sessions.html`, `announcements.html`, `logs.html`)
  - `js/core/` (`data.js`, `store.js`, `layout.js`), `js/components/` (`floorplan.js`, `qr-scanner.js`), `js/pages/`
- `functions/` — Cloudflare Pages Functions API (`/api/auth/*`, `/api/state`)
- `YurtEtut/worker.js` & `wrangler.worker.toml` — Cloudflare Workers + Assets giriş noktası (`icy-salad-ed73`)
- `pdfler/system analysis.pdf` — Ders gereksinimleri ve sistem analizi dokümanı
- `Server/` & `Tests/` — Eski (legacy) .NET 10 ASP.NET Core / Firebase Firestore backend'i ve xUnit testleri (`YurtEtut` şu an bu backend'e bağlı değildir; Cloudflare Pages/Workers + KV üzerinde çalışır)

## Yerel Çalıştırma (Cloudflare Pages Dev)

1. Proje kökünde `.dev.vars` dosyası oluşturun (git'e eklenmez):
   ```ini
   SESSION_SECRET=yerel-gelistirme-icin-guclu-rastgele-anahtar
   ```
2. Yerel sunucuyu başlatın (Windows PowerShell'de `npx.cmd` kullanın):
   ```powershell
   npx.cmd --yes wrangler@3 pages dev YurtEtut/wwwroot --port 8788 --ip 127.0.0.1
   ```
3. Tarayıcıda `http://127.0.0.1:8788` adresini açın.

## Cloudflare KV ve Production Ayarları

Paylaşımlı durum (`STATE_KV`), kullanıcı hesapları ve brute-force kilitleme verileri Cloudflare KV üzerinde saklanır:

1. KV namespace oluşturma (veya mevcut ID'yi kullanma):
   ```powershell
   npx.cmd wrangler kv namespace create STATE_KV
   ```
2. `wrangler.toml` (ve `wrangler.worker.toml`) içinde `[[kv_namespaces]]` bölümüne `binding = "STATE_KV"` ve `id` değerini ekleyin.
3. Cloudflare Pages Dashboard üzerinden bağlama:
   - **Settings → Functions → KV namespace bindings** → Variable name: `STATE_KV` → oluşturduğunuz namespace'i seçin.
4. Production oturum imzalama anahtarı (`SESSION_SECRET`):
   ```powershell
   npx.cmd wrangler pages secret put SESSION_SECRET
   ```
   (Cloudflare Pages Dashboard: **Settings → Environment variables** altında `SESSION_SECRET` ekleyin.)

## Demo Hesapları

- **Öğrenciler (şifre: `123456`):**
  - `250710087` — Nisanur Gündüz (A Blok · Oda 204)
  - `250710061` — Sümeyye Kazan (A Blok · Oda 112)
  - `250710033` — Furkan Samet Çayır (B Blok · Oda 308)
  - `240710073` — Seyit Mehmet Şahin (B Blok · Oda 215)
  - `250710070` — Deniz Furkan Taş (C Blok · Oda 105)
- **Yurt Görevlisi (Admin):**
  - `gorevli` / `admin123`

## Güvenlik Sınırları

- Kimlik doğrulama PBKDF2-SHA256 (per-user salt, 100.000+ iterasyon) ve HMAC-SHA256 imzalı `HttpOnly` `yurt_session` çerezi ile sunucu tarafında yapılır.
- `PUT /api/state` oturum gerektirir; öğrenci oturumlarının `halls`, `closures`, `cleaningRule` ve `announcements` gibi yönetici alanlarını değiştirmesi sunucu tarafından `403 Forbidden` ile engellenir.
- Eşzamanlı rezervasyon çakışmaları `revision` tabanlı optimistic concurrency (`409 Conflict`) ile korunur.

## Legacy .NET Backend (`Server/`) & Testler

`Server/` klasörü eski .NET 10 / Firestore API'sidir (`https://studyroom-api-erd6.onrender.com`). `YurtEtut` doğrudan Cloudflare Pages/Workers + KV kullandığı için Render servisi zorunlu değildir.

```powershell
dotnet build StudyRoomReservation.slnx -c Release
dotnet test Tests/StudyRoomReservation.Tests
```
