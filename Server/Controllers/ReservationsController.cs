using Google.Cloud.Firestore;
using Microsoft.AspNetCore.Mvc;
using StudyRoomReservation.Server.Models;
using StudyRoomReservation.Server.Services;

namespace StudyRoomReservation.Server.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ReservationsController : ControllerBase
{
    private readonly FirestoreService _firestoreService;
    private readonly AuthHelper _authHelper;

    public ReservationsController(FirestoreService firestoreService, AuthHelper authHelper)
    {
        _firestoreService = firestoreService;
        _authHelper = authHelper;
    }

    [HttpGet("my")]
    public async Task<IActionResult> GetMyReservations()
    {
        var (ctx, error) = await _authHelper.VerifyUserAsync(Request);
        if (error != null) return error;

        var list = await _firestoreService.QueryEqualAsync<Rezervasyon>("rezervasyonlar", "ogrenciId", ctx!.UserId);
        return Ok(list.OrderByDescending(r => r.RezervasyonTarihi).ToList());
    }

    [HttpPost("lock")]
    public async Task<IActionResult> LockDesk([FromBody] LockDeskRequest request)
    {
        var (ctx, error) = await _authHelper.VerifyUserAsync(Request);
        if (error != null) return error;

        if (string.IsNullOrWhiteSpace(request.MasaId) ||
            string.IsNullOrWhiteSpace(request.SeansId) ||
            string.IsNullOrWhiteSpace(request.Tarih))
        {
            return BadRequest(new { Message = "MasaId, SeansId and Tarih (yyyy-MM-dd) are required." });
        }

        var desk = await _firestoreService.GetAsync<Masa>("masalar", request.MasaId);
        if (desk == null)
            return NotFound(new { Message = "Desk not found." });

        if (desk.Durum == "BAKIMDA")
            return BadRequest(new { Code = "ERR_DESK_MAINTENANCE", Message = "Bu masa şu anda bakımdadır." });

        var seans = await _firestoreService.GetAsync<Seans>("seanslar", request.SeansId);
        if (seans == null)
            return NotFound(new { Message = "Session not found." });

        if (!TimeHelper.TryParseSessionDateTime(request.Tarih, seans.BaslangicSaati, out var sessionStartTurkey))
            return BadRequest(new { Message = "Invalid Tarih format. Use yyyy-MM-dd." });

        var nowTurkey = TimeHelper.NowTurkey();
        if (sessionStartTurkey > nowTurkey.AddHours(24))
            return BadRequest(new { Message = "Rezervasyonlar en erken seans başlangıcından 24 saat önce yapılabilir." });

        if (nowTurkey > sessionStartTurkey.AddMinutes(-5))
            return BadRequest(new { Message = "Seans başlangıcına 5 dakikadan az kaldığı için rezervasyon yapılamaz." });

        var settings = await _firestoreService.GetOrCreateDefaultSettingsAsync();
        var nowUtc = Timestamp.FromDateTime(DateTime.UtcNow);
        var today = TimeHelper.TodayString();
        var weekStart = TimeHelper.CurrentWeekMondayString();
        var defaultWeeklyQuota = settings.HaftalikRezervasyonKotasi > 0 ? settings.HaftalikRezervasyonKotasi : 10;
        var slotId = FirestoreService.BuildSlotId(request.MasaId, request.SeansId, request.Tarih);
        var kilitToken = Guid.NewGuid().ToString("N");
        var lockDuration = settings.KilitSuresiSaniye > 0 ? settings.KilitSuresiSaniye : 120;
        var expiresAt = Timestamp.FromDateTime(DateTime.UtcNow.AddSeconds(lockDuration));

        int statusCode = 200;
        string errorCode = "";
        string errorMessage = "";

        await _firestoreService.Db.RunTransactionAsync(async tx =>
        {
            var studentRef = _firestoreService.Db.Collection("ogrenciler").Document(ctx!.UserId);
            var studentSnap = await tx.GetSnapshotAsync(studentRef);
            if (!studentSnap.Exists)
            {
                statusCode = 403;
                errorMessage = "Student profile not found.";
                return;
            }

            var student = studentSnap.ConvertTo<Ogrenci>();

            if (student.AskisBitisTarihi.HasValue && student.AskisBitisTarihi.Value.CompareTo(nowUtc) > 0)
            {
                statusCode = 403;
                errorCode = "ERR_SUSPENDED";
                errorMessage = $"Hesabınız {student.AskisBitisTarihi.Value.ToDateTime():yyyy-MM-dd HH:mm} UTC tarihine kadar askıya alınmıştır.";
                return;
            }

            var quotaUpdates = new Dictionary<string, object>();
            int currentDailyQuota = student.GunlukKalanKota;
            if (student.SonKotaTarihi != today)
            {
                currentDailyQuota = settings.GunlukRezervasyonKotasi;
                quotaUpdates["gunlukKalanKota"] = currentDailyQuota;
                quotaUpdates["sonKotaTarihi"] = today;
            }

            int currentWeeklyQuota = student.HaftalikKalanKota;
            if (student.SonHaftaBaslangici != weekStart)
            {
                currentWeeklyQuota = defaultWeeklyQuota;
                quotaUpdates["haftalikKalanKota"] = currentWeeklyQuota;
                quotaUpdates["sonHaftaBaslangici"] = weekStart;
            }

            if (quotaUpdates.Count > 0)
            {
                tx.Update(studentRef, quotaUpdates);
            }

            if (currentDailyQuota <= 0)
            {
                statusCode = 403;
                errorCode = "ERR_QUOTA_EXCEEDED";
                errorMessage = "Günlük rezervasyon kotanız dolmuştur.";
                return;
            }

            if (currentWeeklyQuota <= 0)
            {
                statusCode = 403;
                errorCode = "ERR_WEEKLY_QUOTA_EXCEEDED";
                errorMessage = "Haftalık rezervasyon kotanız (20 saat) dolmuştur.";
                return;
            }

            var slotRef = _firestoreService.Db.Collection("masaKilitleri").Document(slotId);
            var slotSnap = await tx.GetSnapshotAsync(slotRef);

            if (slotSnap.Exists)
            {
                var existing = slotSnap.ConvertTo<MasaKilidi>();
                if (existing.Durum == "CONFIRMED" || existing.Durum == "CHECKED_IN")
                {
                    statusCode = 409;
                    errorCode = "ERR_COLLISION_LOCK";
                    errorMessage = "Bu masa bu seans için zaten rezerve edilmiştir.";
                    return;
                }

                if (existing.Durum == "LOCKED" &&
                    existing.BitisZamani.CompareTo(nowUtc) > 0 &&
                    existing.OgrenciId != ctx.UserId)
                {
                    statusCode = 409;
                    errorCode = "ERR_COLLISION_LOCK";
                    errorMessage = "Bu masa az önce başka bir öğrenci tarafından seçildi. Lütfen başka bir masa seçiniz.";
                    return;
                }
            }

            var newLock = new MasaKilidi
            {
                MasaId = request.MasaId,
                SalonId = desk.SalonId,
                SeansId = request.SeansId,
                Tarih = request.Tarih,
                OgrenciId = ctx.UserId,
                KilitToken = kilitToken,
                BitisZamani = expiresAt,
                Durum = "LOCKED",
                RezervasyonId = null
            };

            tx.Set(slotRef, newLock);
        });

        if (statusCode != 200)
        {
            return StatusCode(statusCode, new { Code = errorCode, Message = errorMessage });
        }

        return Ok(new
        {
            KilitToken = kilitToken,
            ExpiresAt = expiresAt.ToDateTime(),
            DurationSeconds = lockDuration,
            Message = "Masa 120 saniye boyunca sizin için kilitlendi."
        });
    }

    [HttpPost("confirm")]
    public async Task<IActionResult> ConfirmReservation([FromBody] ConfirmReservationRequest request)
    {
        var (ctx, error) = await _authHelper.VerifyUserAsync(Request);
        if (error != null) return error;

        if (string.IsNullOrWhiteSpace(request.KilitToken) ||
            string.IsNullOrWhiteSpace(request.MasaId) ||
            string.IsNullOrWhiteSpace(request.SeansId) ||
            string.IsNullOrWhiteSpace(request.Tarih))
        {
            return BadRequest(new { Message = "KilitToken, MasaId, SeansId and Tarih are required." });
        }

        var seans = await _firestoreService.GetAsync<Seans>("seanslar", request.SeansId);
        if (seans == null)
            return NotFound(new { Message = "Session not found." });

        if (!TimeHelper.TryParseSessionDateTime(request.Tarih, seans.BaslangicSaati, out var sessionStartTurkey))
            return BadRequest(new { Message = "Invalid Tarih format." });

        var settings = await _firestoreService.GetOrCreateDefaultSettingsAsync();
        var nowUtc = Timestamp.FromDateTime(DateTime.UtcNow);
        var today = TimeHelper.TodayString();
        var weekStart = TimeHelper.CurrentWeekMondayString();
        var defaultWeeklyQuota = settings.HaftalikRezervasyonKotasi > 0 ? settings.HaftalikRezervasyonKotasi : 10;
        var slotId = FirestoreService.BuildSlotId(request.MasaId, request.SeansId, request.Tarih);

        int statusCode = 201;
        string errorCode = "";
        string errorMessage = "";
        string createdReservationId = "";

        await _firestoreService.Db.RunTransactionAsync(async tx =>
        {
            var slotRef = _firestoreService.Db.Collection("masaKilitleri").Document(slotId);
            var slotSnap = await tx.GetSnapshotAsync(slotRef);

            if (!slotSnap.Exists)
            {
                statusCode = 408;
                errorCode = "ERR_TIMEOUT_120S";
                errorMessage = "Geçici masa kilidi bulunamadı veya süresi doldu.";
                return;
            }

            var lockDoc = slotSnap.ConvertTo<MasaKilidi>();
            if (lockDoc.Durum != "LOCKED" || lockDoc.OgrenciId != ctx!.UserId || lockDoc.KilitToken != request.KilitToken)
            {
                statusCode = 409;
                errorCode = "ERR_COLLISION_LOCK";
                errorMessage = "Geçersiz kilit bilgisi veya masa başka biri tarafından alınmış.";
                return;
            }

            if (lockDoc.BitisZamani.CompareTo(nowUtc) < 0)
            {
                tx.Delete(slotRef);
                statusCode = 408;
                errorCode = "ERR_TIMEOUT_120S";
                errorMessage = "120 saniyelik onay süresi doldu. Lütfen tekrar masa seçiniz.";
                return;
            }

            var studentRef = _firestoreService.Db.Collection("ogrenciler").Document(ctx.UserId);
            var studentSnap = await tx.GetSnapshotAsync(studentRef);
            if (!studentSnap.Exists)
            {
                statusCode = 403;
                errorMessage = "Student profile not found.";
                return;
            }

            var student = studentSnap.ConvertTo<Ogrenci>();
            int remainingDaily = student.SonKotaTarihi == today
                ? student.GunlukKalanKota
                : settings.GunlukRezervasyonKotasi;
            int remainingWeekly = student.SonHaftaBaslangici == weekStart
                ? student.HaftalikKalanKota
                : defaultWeeklyQuota;

            if (remainingDaily <= 0)
            {
                statusCode = 403;
                errorCode = "ERR_QUOTA_EXCEEDED";
                errorMessage = "Günlük rezervasyon kotanız dolmuştur.";
                return;
            }

            if (remainingWeekly <= 0)
            {
                statusCode = 403;
                errorCode = "ERR_WEEKLY_QUOTA_EXCEEDED";
                errorMessage = "Haftalık rezervasyon kotanız (20 saat) dolmuştur.";
                return;
            }

            var resRef = _firestoreService.Db.Collection("rezervasyonlar").Document();
            createdReservationId = resRef.Id;

            var reservation = new Rezervasyon
            {
                OgrenciId = ctx.UserId,
                MasaId = request.MasaId,
                SeansId = request.SeansId,
                SalonId = lockDoc.SalonId,
                Tarih = request.Tarih,
                RezervasyonTarihi = Timestamp.FromDateTime(TimeHelper.ToUtcFromTurkey(sessionStartTurkey)),
                Durum = "CONFIRMED"
            };

            tx.Set(resRef, reservation);
            tx.Update(slotRef, new Dictionary<string, object>
            {
                { "durum", "CONFIRMED" },
                { "rezervasyonId", createdReservationId }
            });
            tx.Update(studentRef, new Dictionary<string, object>
            {
                { "gunlukKalanKota", remainingDaily - 1 },
                { "sonKotaTarihi", today },
                { "haftalikKalanKota", remainingWeekly - 1 },
                { "sonHaftaBaslangici", weekStart }
            });
        });

        if (statusCode != 201)
        {
            return StatusCode(statusCode, new { Code = errorCode, Message = errorMessage });
        }

        return StatusCode(201, new
        {
            ReservationId = createdReservationId,
            Message = "Rezervasyon başarıyla onaylandı."
        });
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> CancelReservation(string id)
    {
        var (ctx, error) = await _authHelper.VerifyUserAsync(Request);
        if (error != null) return error;

        var res = await _firestoreService.GetAsync<Rezervasyon>("rezervasyonlar", id);
        if (res == null)
            return NotFound(new { Message = "Reservation not found." });

        if (res.OgrenciId != ctx!.UserId)
            return Forbid();

        if (res.Durum != "CONFIRMED")
            return BadRequest(new { Message = $"Only CONFIRMED reservations can be cancelled. Current status: {res.Durum}" });

        var seans = await _firestoreService.GetAsync<Seans>("seanslar", res.SeansId);
        var settings = await _firestoreService.GetOrCreateDefaultSettingsAsync();
        bool refundQuota = false;

        if (seans != null && TimeHelper.TryParseSessionDateTime(res.Tarih, seans.BaslangicSaati, out var sessionStartTurkey))
        {
            var minutesUntilStart = (sessionStartTurkey - TimeHelper.NowTurkey()).TotalMinutes;
            refundQuota = minutesUntilStart >= settings.IptalSinirDakika;
        }

        await _firestoreService.Db.RunTransactionAsync(async tx =>
        {
            var resRef = _firestoreService.Db.Collection("rezervasyonlar").Document(id);
            var slotId = FirestoreService.BuildSlotId(res.MasaId, res.SeansId, res.Tarih);
            var slotRef = _firestoreService.Db.Collection("masaKilitleri").Document(slotId);
            var slotSnap = await tx.GetSnapshotAsync(slotRef);

            DocumentReference? studentRef = null;
            DocumentSnapshot? studentSnap = null;
            if (refundQuota)
            {
                studentRef = _firestoreService.Db.Collection("ogrenciler").Document(ctx.UserId);
                studentSnap = await tx.GetSnapshotAsync(studentRef);
            }

            tx.Update(resRef, new Dictionary<string, object> { { "durum", "CANCELLED" } });

            if (slotSnap.Exists && slotSnap.ConvertTo<MasaKilidi>().RezervasyonId == id)
            {
                tx.Delete(slotRef);
            }

            if (refundQuota && studentRef != null && studentSnap != null && studentSnap.Exists)
            {
                var student = studentSnap.ConvertTo<Ogrenci>();
                tx.Update(studentRef, new Dictionary<string, object>
                {
                    { "gunlukKalanKota", student.GunlukKalanKota + 1 },
                    { "haftalikKalanKota", student.HaftalikKalanKota + 1 }
                });
            }
        });

        return Ok(new
        {
            Message = refundQuota
                ? "Rezervasyon cezasız iptal edildi ve kotanız iade edildi."
                : "Son 30 dakika içinde iptal edildiği için kota iadesi yapılmadı.",
            QuotaRefunded = refundQuota
        });
    }

    [HttpPost("{id}/break")]
    public async Task<IActionResult> StartBreak(string id)
    {
        var (ctx, error) = await _authHelper.VerifyUserAsync(Request);
        if (error != null) return error;

        var res = await _firestoreService.GetAsync<Rezervasyon>("rezervasyonlar", id);
        if (res == null) return NotFound(new { Message = "Reservation not found." });
        if (res.OgrenciId != ctx!.UserId) return Forbid();
        if (res.Durum != "CHECKED_IN")
            return BadRequest(new { Message = "Mola modu yalnızca CHECKED_IN durumundaki rezervasyonlarda başlatılabilir." });

        var now = DateTime.UtcNow;
        var breakEnd = now.AddMinutes(15);

        await _firestoreService.Db.Collection("rezervasyonlar").Document(id).UpdateAsync(new Dictionary<string, object>
        {
            { "molaBaslangicZamani", Timestamp.FromDateTime(now) },
            { "molaBitisZamani", Timestamp.FromDateTime(breakEnd) }
        });

        return Ok(new { Message = "15 dakikalık mola modu başlatıldı.", BreakEndsAt = breakEnd });
    }

    [HttpPost("{id}/extend")]
    public async Task<IActionResult> ExtendReservation(string id, [FromQuery] string nextSeansId)
    {
        var (ctx, error) = await _authHelper.VerifyUserAsync(Request);
        if (error != null) return error;

        if (string.IsNullOrWhiteSpace(nextSeansId))
            return BadRequest(new { Message = "nextSeansId is required." });

        var res = await _firestoreService.GetAsync<Rezervasyon>("rezervasyonlar", id);
        if (res == null) return NotFound(new { Message = "Reservation not found." });
        if (res.OgrenciId != ctx!.UserId) return Forbid();
        if (res.Durum != "CHECKED_IN")
            return BadRequest(new { Message = "Süre uzatma yalnızca aktif (CHECKED_IN) rezervasyonlarda yapılabilir." });

        var nextSeans = await _firestoreService.GetAsync<Seans>("seanslar", nextSeansId);
        if (nextSeans == null) return NotFound(new { Message = "Next session not found." });

        if (!TimeHelper.TryParseSessionDateTime(res.Tarih, nextSeans.BaslangicSaati, out var nextStartTurkey))
            return BadRequest(new { Message = "Invalid session date/time." });

        var settings = await _firestoreService.GetOrCreateDefaultSettingsAsync();
        var nowUtc = Timestamp.FromDateTime(DateTime.UtcNow);
        var today = TimeHelper.TodayString();
        var weekStart = TimeHelper.CurrentWeekMondayString();
        var defaultWeeklyQuota = settings.HaftalikRezervasyonKotasi > 0 ? settings.HaftalikRezervasyonKotasi : 10;
        var nextSlotId = FirestoreService.BuildSlotId(res.MasaId, nextSeansId, res.Tarih);

        int statusCode = 201;
        string errorMessage = "";
        string newResId = "";

        await _firestoreService.Db.RunTransactionAsync(async tx =>
        {
            var studentRef = _firestoreService.Db.Collection("ogrenciler").Document(ctx.UserId);
            var studentSnap = await tx.GetSnapshotAsync(studentRef);
            var student = studentSnap.ConvertTo<Ogrenci>();

            int remainingDaily = student.SonKotaTarihi == today
                ? student.GunlukKalanKota
                : settings.GunlukRezervasyonKotasi;
            int remainingWeekly = student.SonHaftaBaslangici == weekStart
                ? student.HaftalikKalanKota
                : defaultWeeklyQuota;

            if (remainingDaily <= 0 || remainingWeekly <= 0)
            {
                statusCode = 403;
                errorMessage = "Günlük veya haftalık rezervasyon kotanız dolduğu için süre uzatılamaz.";
                return;
            }

            var nextSlotRef = _firestoreService.Db.Collection("masaKilitleri").Document(nextSlotId);
            var nextSlotSnap = await tx.GetSnapshotAsync(nextSlotRef);
            if (nextSlotSnap.Exists)
            {
                var existing = nextSlotSnap.ConvertTo<MasaKilidi>();
                if (existing.Durum != "LOCKED" || existing.BitisZamani.CompareTo(nowUtc) >= 0)
                {
                    statusCode = 409;
                    errorMessage = "Bu masa sonraki seans için başka bir öğrenci tarafından ayrılmış.";
                    return;
                }
            }

            var newResRef = _firestoreService.Db.Collection("rezervasyonlar").Document();
            newResId = newResRef.Id;

            tx.Set(newResRef, new Rezervasyon
            {
                OgrenciId = ctx.UserId,
                MasaId = res.MasaId,
                SeansId = nextSeansId,
                SalonId = res.SalonId,
                Tarih = res.Tarih,
                RezervasyonTarihi = Timestamp.FromDateTime(TimeHelper.ToUtcFromTurkey(nextStartTurkey)),
                Durum = "CONFIRMED"
            });

            tx.Set(nextSlotRef, new MasaKilidi
            {
                MasaId = res.MasaId,
                SalonId = res.SalonId,
                SeansId = nextSeansId,
                Tarih = res.Tarih,
                OgrenciId = ctx.UserId,
                KilitToken = Guid.NewGuid().ToString("N"),
                BitisZamani = nowUtc,
                Durum = "CONFIRMED",
                RezervasyonId = newResId
            });

            tx.Update(studentRef, new Dictionary<string, object>
            {
                { "gunlukKalanKota", remainingDaily - 1 },
                { "sonKotaTarihi", today },
                { "haftalikKalanKota", remainingWeekly - 1 },
                { "sonHaftaBaslangici", weekStart }
            });
        });

        if (statusCode != 201)
            return StatusCode(statusCode, new { Message = errorMessage });

        return StatusCode(201, new { ReservationId = newResId, Message = "Süreniz bir sonraki seans için uzatıldı." });
    }
}
