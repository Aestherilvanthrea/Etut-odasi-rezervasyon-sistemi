# Yurt Etüt Rezervasyon Sistemi

Son gönderdiğin HTML/CSS/JavaScript arayüzü, onu karşılayan ASP.NET Core backend ile birlikte çalışır. Salonlar, masalar, rezervasyonlar, duyurular ve yönetim ekranındaki değişiklikler sunucudaki `data/state.json` dosyasında saklanır. Giriş kontrolü `/api/auth/login` üzerinden yapılır.

## Çalıştırma

1. .NET 10 SDK kurulu olmalı.
2. PowerShell'de bu klasöre gir:

   ```powershell
   cd YurtEtut
   dotnet run
   ```

3. Tarayıcıda `http://localhost:5177` adresini aç.

## Demo hesapları

| Rol | Kullanıcı adı | Şifre |
|---|---|---|
| Öğrenci | `240710666` | `123456` |
| Öğrenci | `250710061` | `123456` |
| Öğrenci | `250710033` | `123456` |
| Görevli | `gorevli` | `admin123` |

## API

- `GET /api/health` — servis durumu
- `POST /api/auth/login` — demo hesabı doğrulama
- `GET /api/state` — arayüzün ortak uygulama verisi
- `PUT /api/state` — arayüz değişikliklerini sunucuya kaydetme

Bu sürüm, gönderdiğin statik arayüzün demo akışlarını hızlıca backend'e taşımak için JSON dosyasıyla kalıcı saklama kullanır. Gerçek kullanıcılarla internete açmadan önce giriş sistemini Firebase/JWT ile değiştirmek ve tüm rezervasyon kurallarını sunucuda doğrulayan ayrı uçlar eklemek gerekir; bu demo girişini üretim kimlik doğrulaması gibi kullanma.
