# StudyRoomReservation.Tests

Bu klasör, **Etüt Odası Rezervasyon Sistemi** (`Server`) için harici Firebase veya veritabanı bağlantısı gerektirmeden yerel ortamda hızla çalışan **xUnit** birim ve API güvenlik koruma testlerini içerir.

## Test Sınıfları

* `TimeHelperTests.cs`: Seans tarih/saat doğrulama (`TryParseSessionDateTime`), Türkiye saati → UTC dönüşümü (`ToUtcFromTurkey`) ve günlük/haftalık tarih tutarlılığı testleri.
* `DomainModelsAndSlotTests.cs`: Firestore slot anahtar üretimi (`BuildSlotId`), varsayılan sistem ayarları (`SistemAyarlari`) ve DTO varsayılan değer testleri.
* `AuthAndControllerGuardTests.cs`: `AuthHelper`, öğrenci kayıt alan doğrulamaları ve tüm yetki gerektiren öğrenci/admin API uç noktalarının (`Reservations`, `CheckIn`, `Profile`, `Salons`, `Admin`, `StudentRegistration`) kimliksiz/hatalı token isteklerini `401 Unauthorized` veya `400 Bad Request` ile reddettiğini doğrulayan testler.

## Çalıştırma

Proje kök klasöründe şu komutu çalıştırmanız yeterlidir:

```bash
dotnet test
```
