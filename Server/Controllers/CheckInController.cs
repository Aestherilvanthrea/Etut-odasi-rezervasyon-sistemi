using Google.Cloud.Firestore;
using Microsoft.AspNetCore.Mvc;
using StudyRoomReservation.Server.Models;
using StudyRoomReservation.Server.Services;

namespace StudyRoomReservation.Server.Controllers;

[ApiController]
[Route("api")]
public class CheckInController : ControllerBase
{
    private readonly FirestoreService _firestoreService;
    private readonly AuthHelper _authHelper;

    public CheckInController(FirestoreService firestoreService, AuthHelper authHelper)
    {
        _firestoreService = firestoreService;
        _authHelper = authHelper;
    }

    [HttpPost("checkin")]
    public async Task<IActionResult> CheckIn([FromBody] CheckInRequest request)
    {
        var (ctx, error) = await _authHelper.VerifyUserAsync(Request);
        if (error != null) return error;

        if (string.IsNullOrWhiteSpace(request.QrKodEtiketi))
            return BadRequest(new { Message = "QR kod etiketi gereklidir." });

        var settings = await _firestoreService.GetOrCreateDefaultSettingsAsync();
        if (!string.IsNullOrWhiteSpace(settings.YurtWifiSsid) &&
            !string.Equals(request.WifiSsid, settings.YurtWifiSsid, StringComparison.OrdinalIgnoreCase))
        {
            return StatusCode(403, new
            {
                Code = "ERR_LOCATION_WIFI",
                Message = "Check-in işlemi için yurt Wi-Fi ağına bağlı olmanız gerekmektedir."
            });
        }

        Rezervasyon? targetReservation = null;
        if (!string.IsNullOrWhiteSpace(request.RezervasyonId))
        {
            targetReservation = await _firestoreService.GetAsync<Rezervasyon>("rezervasyonlar", request.RezervasyonId);
            if (targetReservation == null)
                return NotFound(new { Message = "Rezervasyon bulunamadı." });
            if (targetReservation.OgrenciId != ctx!.UserId)
                return Forbid();
        }
        else
        {
            var myReservations = await _firestoreService.QueryEqualAsync<Rezervasyon>("rezervasyonlar", "ogrenciId", ctx!.UserId);
            var today = TimeHelper.TodayString();
            targetReservation = myReservations.FirstOrDefault(r => r.Durum == "CONFIRMED" && r.Tarih == today);
            if (targetReservation == null)
                return NotFound(new { Message = "Bugün için onaylı (CONFIRMED) aktif rezervasyonunuz bulunamadı." });
        }

        if (targetReservation.Durum != "CONFIRMED")
            return BadRequest(new { Message = $"Check-in yalnızca CONFIRMED durumundaki rezervasyonlarda yapılabilir. Mevcut durum: {targetReservation.Durum}" });

        var desk = await _firestoreService.GetAsync<Masa>("masalar", targetReservation.MasaId);
        if (desk == null)
            return NotFound(new { Message = "Masa bulunamadı." });

        if (!string.Equals(desk.QrKodEtiketi, request.QrKodEtiketi.Trim(), StringComparison.OrdinalIgnoreCase))
        {
            return BadRequest(new
            {
                Code = "ERR_WRONG_QR_DESK",
                Message = $"Hatalı Masa! Rezerve ettiğiniz masa: {desk.MasaKodu}. Lütfen kendi masanızdaki QR kodu okutunuz."
            });
        }

        var seans = await _firestoreService.GetAsync<Seans>("seanslar", targetReservation.SeansId);
        if (seans == null)
            return NotFound(new { Message = "Seans bulunamadı." });

        if (TimeHelper.TryParseSessionDateTime(targetReservation.Tarih, seans.BaslangicSaati, out var sessionStartTurkey))
        {
            var nowTurkey = TimeHelper.NowTurkey();
            var earliestCheckIn = sessionStartTurkey.AddMinutes(-10);
            var latestCheckIn = sessionStartTurkey.AddMinutes(settings.CheckinToleransDakika);

            if (nowTurkey < earliestCheckIn)
            {
                return BadRequest(new
                {
                    Message = $"Check-in işlemi seans başlangıcından en erken 10 dakika önce ({earliestCheckIn:HH:mm}) yapılabilir."
                });
            }

            if (nowTurkey > latestCheckIn)
            {
                return StatusCode(410, new
                {
                    Code = "ERR_NO_SHOW_15M",
                    Message = "15 dakikalık check-in süresi dolmuştur."
                });
            }
        }

        var nowUtc = Timestamp.FromDateTime(DateTime.UtcNow);
        await _firestoreService.Db.RunTransactionAsync(async tx =>
        {
            var resRef = _firestoreService.Db.Collection("rezervasyonlar").Document(targetReservation.Id!);
            tx.Update(resRef, new Dictionary<string, object>
            {
                { "durum", "CHECKED_IN" },
                { "checkinZamani", nowUtc }
            });

            var slotId = FirestoreService.BuildSlotId(targetReservation.MasaId, targetReservation.SeansId, targetReservation.Tarih);
            var slotRef = _firestoreService.Db.Collection("masaKilitleri").Document(slotId);
            var slotSnap = await tx.GetSnapshotAsync(slotRef);
            if (slotSnap.Exists)
            {
                tx.Update(slotRef, new Dictionary<string, object> { { "durum", "CHECKED_IN" } });
            }
        });

        return Ok(new
        {
            ReservationId = targetReservation.Id,
            MasaKodu = desk.MasaKodu,
            Message = "Check-in başarılı! İyi çalışmalar."
        });
    }

    [HttpPost("checkout")]
    public async Task<IActionResult> CheckOut([FromBody] CheckOutRequest request)
    {
        var (ctx, error) = await _authHelper.VerifyUserAsync(Request);
        if (error != null) return error;

        if (string.IsNullOrWhiteSpace(request.RezervasyonId))
            return BadRequest(new { Message = "RezervasyonId gereklidir." });

        var res = await _firestoreService.GetAsync<Rezervasyon>("rezervasyonlar", request.RezervasyonId);
        if (res == null)
            return NotFound(new { Message = "Rezervasyon bulunamadı." });

        if (res.OgrenciId != ctx!.UserId)
            return Forbid();

        if (res.Durum != "CHECKED_IN")
            return BadRequest(new { Message = $"Erken çıkış yalnızca CHECKED_IN durumundaki rezervasyonlarda yapılabilir. Mevcut durum: {res.Durum}" });

        var seans = await _firestoreService.GetAsync<Seans>("seanslar", res.SeansId);
        bool refundQuota = false;
        if (seans != null && TimeHelper.TryParseSessionDateTime(res.Tarih, seans.BitisSaati, out var sessionEndTurkey))
        {
            var minutesRemaining = (sessionEndTurkey - TimeHelper.NowTurkey()).TotalMinutes;
            refundQuota = minutesRemaining >= 30;
        }

        var nowUtc = Timestamp.FromDateTime(DateTime.UtcNow);
        await _firestoreService.Db.RunTransactionAsync(async tx =>
        {
            var resRef = _firestoreService.Db.Collection("rezervasyonlar").Document(res.Id!);
            tx.Update(resRef, new Dictionary<string, object>
            {
                { "durum", "CHECKED_OUT" },
                { "checkoutZamani", nowUtc }
            });

            var slotId = FirestoreService.BuildSlotId(res.MasaId, res.SeansId, res.Tarih);
            var slotRef = _firestoreService.Db.Collection("masaKilitleri").Document(slotId);
            var slotSnap = await tx.GetSnapshotAsync(slotRef);
            if (slotSnap.Exists && slotSnap.ConvertTo<MasaKilidi>().RezervasyonId == res.Id)
            {
                tx.Delete(slotRef);
            }

            if (refundQuota)
            {
                var studentRef = _firestoreService.Db.Collection("ogrenciler").Document(ctx.UserId);
                var studentSnap = await tx.GetSnapshotAsync(studentRef);
                if (studentSnap.Exists)
                {
                    var student = studentSnap.ConvertTo<Ogrenci>();
                    tx.Update(studentRef, new Dictionary<string, object>
                    {
                        { "gunlukKalanKota", student.GunlukKalanKota + 1 },
                        { "haftalikKalanKota", student.HaftalikKalanKota + 1 }
                    });
                }
            }
        });

        return Ok(new
        {
            Message = refundQuota
                ? "Erken çıkış tamamlandı, masa boşa çıkarıldı ve kotanız iade edildi."
                : "Çıkış tamamlandı ve masa boşa çıkarıldı.",
            QuotaRefunded = refundQuota
        });
    }
}
