using Google.Cloud.Firestore;
using Microsoft.AspNetCore.Mvc;
using StudyRoomReservation.Server.Models;
using StudyRoomReservation.Server.Services;

namespace StudyRoomReservation.Server.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AdminController : ControllerBase
{
    private readonly FirestoreService _firestoreService;
    private readonly AuthHelper _authHelper;
    private readonly NoShowBackgroundService _noShowService;
    private readonly DatabaseSeedService _seedService;

    public AdminController(
        FirestoreService firestoreService,
        AuthHelper authHelper,
        NoShowBackgroundService noShowService,
        DatabaseSeedService seedService)
    {
        _firestoreService = firestoreService;
        _authHelper = authHelper;
        _noShowService = noShowService;
        _seedService = seedService;
    }

    [HttpPost("salons")]
    public async Task<IActionResult> CreateSalon([FromBody] Salon salon)
    {
        var (_, error) = await _authHelper.VerifyAdminAsync(Request);
        if (error != null) return error;

        if (string.IsNullOrWhiteSpace(salon.SalonAdi))
            return BadRequest(new { Message = "SalonAdi is required." });

        salon.Id = null;
        var id = await _firestoreService.AddAutoIdAsync("salonlar", salon);
        return StatusCode(201, new { Id = id, Message = "Salon created." });
    }

    [HttpPut("salons/{id}")]
    public async Task<IActionResult> UpdateSalon(string id, [FromBody] Salon salon)
    {
        var (_, error) = await _authHelper.VerifyAdminAsync(Request);
        if (error != null) return error;

        var existing = await _firestoreService.GetAsync<Salon>("salonlar", id);
        if (existing == null) return NotFound(new { Message = "Salon not found." });

        salon.Id = id;
        await _firestoreService.UpdateAsync("salonlar", id, salon);
        return Ok(new { Message = "Salon updated." });
    }

    [HttpDelete("salons/{id}")]
    public async Task<IActionResult> DeleteSalon(string id)
    {
        var (_, error) = await _authHelper.VerifyAdminAsync(Request);
        if (error != null) return error;

        await _firestoreService.DeleteAsync("salonlar", id);
        return Ok(new { Message = "Salon deleted." });
    }

    [HttpPost("desks")]
    public async Task<IActionResult> CreateDesk([FromBody] Masa desk)
    {
        var (_, error) = await _authHelper.VerifyAdminAsync(Request);
        if (error != null) return error;

        if (string.IsNullOrWhiteSpace(desk.SalonId) || string.IsNullOrWhiteSpace(desk.MasaKodu))
            return BadRequest(new { Message = "SalonId and MasaKodu are required." });

        if (string.IsNullOrWhiteSpace(desk.QrKodEtiketi))
            desk.QrKodEtiketi = $"QR-{desk.SalonId}-{desk.MasaKodu}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}";

        if (string.IsNullOrWhiteSpace(desk.Durum))
            desk.Durum = "BOS";

        desk.Id = null;
        var id = await _firestoreService.AddAutoIdAsync("masalar", desk);
        return StatusCode(201, new { Id = id, QrKodEtiketi = desk.QrKodEtiketi, Message = "Desk created." });
    }

    [HttpPut("desks/{id}")]
    public async Task<IActionResult> UpdateDesk(string id, [FromBody] Masa desk)
    {
        var (_, error) = await _authHelper.VerifyAdminAsync(Request);
        if (error != null) return error;

        var existing = await _firestoreService.GetAsync<Masa>("masalar", id);
        if (existing == null) return NotFound(new { Message = "Desk not found." });

        desk.Id = id;
        if (string.IsNullOrWhiteSpace(desk.QrKodEtiketi))
            desk.QrKodEtiketi = existing.QrKodEtiketi;

        await _firestoreService.UpdateAsync("masalar", id, desk);
        return Ok(new { Message = "Desk updated." });
    }

    [HttpDelete("desks/{id}")]
    public async Task<IActionResult> DeleteDesk(string id)
    {
        var (_, error) = await _authHelper.VerifyAdminAsync(Request);
        if (error != null) return error;

        await _firestoreService.DeleteAsync("masalar", id);
        return Ok(new { Message = "Desk deleted." });
    }

    [HttpPut("desks/{id}/status")]
    public async Task<IActionResult> UpdateDeskStatus(string id, [FromBody] UpdateDeskStatusRequest request)
    {
        var (_, error) = await _authHelper.VerifyAdminAsync(Request);
        if (error != null) return error;

        if (request.YeniDurum != "BOS" && request.YeniDurum != "BAKIMDA")
            return BadRequest(new { Message = "YeniDurum must be 'BOS' or 'BAKIMDA'." });

        var desk = await _firestoreService.GetAsync<Masa>("masalar", id);
        if (desk == null) return NotFound(new { Message = "Desk not found." });

        await _firestoreService.Db.Collection("masalar").Document(id)
            .UpdateAsync(new Dictionary<string, object> { { "durum", request.YeniDurum } });

        int cancelledCount = 0;
        if (request.YeniDurum == "BAKIMDA")
        {
            var deskReservations = await _firestoreService.QueryEqualAsync<Rezervasyon>("rezervasyonlar", "masaId", id);
            var activeOnes = deskReservations.Where(r => r.Durum == "CONFIRMED" && r.Id != null).ToList();

            foreach (var res in activeOnes)
            {
                await _firestoreService.Db.RunTransactionAsync(async tx =>
                {
                    var resRef = _firestoreService.Db.Collection("rezervasyonlar").Document(res.Id!);
                    tx.Update(resRef, new Dictionary<string, object> { { "durum", "CANCELLED" } });

                    var slotId = FirestoreService.BuildSlotId(res.MasaId, res.SeansId, res.Tarih);
                    var slotRef = _firestoreService.Db.Collection("masaKilitleri").Document(slotId);
                    var slotSnap = await tx.GetSnapshotAsync(slotRef);
                    if (slotSnap.Exists)
                        tx.Delete(slotRef);

                    var studentRef = _firestoreService.Db.Collection("ogrenciler").Document(res.OgrenciId);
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
                });
                cancelledCount++;
            }
        }

        return Ok(new
        {
            Message = $"Masa durumu '{request.YeniDurum}' olarak güncellendi.",
            CancelledReservationsAndRefunded = cancelledCount
        });
    }

    [HttpPost("sessions")]
    public async Task<IActionResult> CreateSession([FromBody] Seans seans)
    {
        var (_, error) = await _authHelper.VerifyAdminAsync(Request);
        if (error != null) return error;

        if (string.IsNullOrWhiteSpace(seans.SeansAdi) ||
            string.IsNullOrWhiteSpace(seans.BaslangicSaati) ||
            string.IsNullOrWhiteSpace(seans.BitisSaati))
        {
            return BadRequest(new { Message = "SeansAdi, BaslangicSaati, and BitisSaati are required." });
        }

        seans.Id = null;
        var id = await _firestoreService.AddAutoIdAsync("seanslar", seans);
        return StatusCode(201, new { Id = id, Message = "Session created." });
    }

    [HttpDelete("sessions/{id}")]
    public async Task<IActionResult> DeleteSession(string id)
    {
        var (_, error) = await _authHelper.VerifyAdminAsync(Request);
        if (error != null) return error;

        await _firestoreService.DeleteAsync("seanslar", id);
        return Ok(new { Message = "Session deleted." });
    }

    [HttpGet("settings")]
    public async Task<IActionResult> GetSettings()
    {
        var (_, error) = await _authHelper.VerifyAdminAsync(Request);
        if (error != null) return error;

        var settings = await _firestoreService.GetOrCreateDefaultSettingsAsync();
        return Ok(settings);
    }

    [HttpPut("settings")]
    public async Task<IActionResult> UpdateSettings([FromBody] SistemAyarlari settings)
    {
        var (_, error) = await _authHelper.VerifyAdminAsync(Request);
        if (error != null) return error;

        settings.Id = "genel";
        await _firestoreService.UpdateAsync("sistemAyarlari", "genel", settings);
        return Ok(new { Message = "System settings updated.", Settings = settings });
    }

    [HttpGet("students")]
    public async Task<IActionResult> GetStudents()
    {
        var (_, error) = await _authHelper.VerifyAdminAsync(Request);
        if (error != null) return error;

        var users = await _firestoreService.GetAllAsync<Kullanici>("kullanicilar");
        var students = await _firestoreService.GetAllAsync<Ogrenci>("ogrenciler");

        var userMap = users.Where(u => u.Id != null).ToDictionary(u => u.Id!, u => u);
        var result = students.Select(s =>
        {
            userMap.TryGetValue(s.KullaniciId, out var u);
            return new
            {
                s.Id,
                s.KullaniciId,
                AdSoyad = u?.AdSoyad ?? "",
                Email = u?.Email ?? "",
                s.OgrenciNo,
                s.OdaNo,
                s.GunlukKalanKota,
                s.HaftalikKalanKota,
                s.ToplamCezaPuani,
                AskisBitisTarihi = s.AskisBitisTarihi?.ToDateTime()
            };
        }).ToList();

        return Ok(result);
    }

    [HttpPut("students/{id}/penalty")]
    public async Task<IActionResult> UpdateStudentPenalty(string id, [FromBody] UpdatePenaltyRequest request)
    {
        var (_, error) = await _authHelper.VerifyAdminAsync(Request);
        if (error != null) return error;

        var student = await _firestoreService.GetAsync<Ogrenci>("ogrenciler", id);
        if (student == null) return NotFound(new { Message = "Student not found." });

        var updates = new Dictionary<string, object>
        {
            { "toplamCezaPuani", Math.Max(0, request.ToplamCezaPuani) }
        };

        if (request.AskiyiKaldir)
        {
            updates["askisBitisTarihi"] = null!;
        }

        await _firestoreService.Db.Collection("ogrenciler").Document(id).UpdateAsync(updates);
        return Ok(new { Message = "Student penalty updated." });
    }

    [HttpPost("announcements")]
    public async Task<IActionResult> CreateAnnouncement([FromBody] CreateAnnouncementRequest request)
    {
        var (_, error) = await _authHelper.VerifyAdminAsync(Request);
        if (error != null) return error;

        if (string.IsNullOrWhiteSpace(request.Baslik) || string.IsNullOrWhiteSpace(request.Icerik))
            return BadRequest(new { Message = "Baslik and Icerik are required." });

        var duyuru = new Duyuru
        {
            Baslik = request.Baslik,
            Icerik = request.Icerik,
            SalonId = request.SalonId,
            OlusturulmaTarihi = Timestamp.FromDateTime(DateTime.UtcNow),
            AktifMi = true
        };

        var id = await _firestoreService.AddAutoIdAsync("duyurular", duyuru);
        return StatusCode(201, new { Id = id, Message = "Announcement published." });
    }

    [HttpDelete("announcements/{id}")]
    public async Task<IActionResult> DeleteAnnouncement(string id)
    {
        var (_, error) = await _authHelper.VerifyAdminAsync(Request);
        if (error != null) return error;

        await _firestoreService.DeleteAsync("duyurular", id);
        return Ok(new { Message = "Announcement deleted." });
    }

    [HttpGet("faults")]
    public async Task<IActionResult> GetFaultReports()
    {
        var (_, error) = await _authHelper.VerifyAdminAsync(Request);
        if (error != null) return error;

        var faults = await _firestoreService.GetAllAsync<ArizaBildirimi>("arizaBildirimleri");
        return Ok(faults.OrderByDescending(f => f.BildirimTarihi).ToList());
    }

    [HttpPut("faults/{id}/resolve")]
    public async Task<IActionResult> ResolveFault(string id)
    {
        var (_, error) = await _authHelper.VerifyAdminAsync(Request);
        if (error != null) return error;

        await _firestoreService.Db.Collection("arizaBildirimleri").Document(id)
            .UpdateAsync(new Dictionary<string, object> { { "durum", "COZULDU" } });
        return Ok(new { Message = "Fault marked as resolved." });
    }

    [HttpGet("reports/occupancy")]
    public async Task<IActionResult> GetOccupancyReport([FromQuery] string? baslangic, [FromQuery] string? bitis)
    {
        var (_, error) = await _authHelper.VerifyAdminAsync(Request);
        if (error != null) return error;

        var allReservations = await _firestoreService.GetAllAsync<Rezervasyon>("rezervasyonlar");

        var filtered = allReservations.AsEnumerable();
        if (!string.IsNullOrWhiteSpace(baslangic))
            filtered = filtered.Where(r => string.Compare(r.Tarih, baslangic, StringComparison.Ordinal) >= 0);
        if (!string.IsNullOrWhiteSpace(bitis))
            filtered = filtered.Where(r => string.Compare(r.Tarih, bitis, StringComparison.Ordinal) <= 0);

        var list = filtered.ToList();
        var total = list.Count;
        var checkedIn = list.Count(r => r.Durum == "CHECKED_IN" || r.Durum == "CHECKED_OUT");
        var noShow = list.Count(r => r.Durum == "NO_SHOW");
        var cancelled = list.Count(r => r.Durum == "CANCELLED");
        var confirmed = list.Count(r => r.Durum == "CONFIRMED");

        return Ok(new
        {
            Baslangic = baslangic,
            Bitis = bitis,
            ToplamRezervasyon = total,
            TamamlananVeyaAktif = checkedIn,
            BekleyenOnayli = confirmed,
            NoShowSayisi = noShow,
            IptalSayisi = cancelled,
            NoShowOraniYuzde = total > 0 ? Math.Round((double)noShow / total * 100, 1) : 0
        });
    }

    [HttpPost("run-noshow-check")]
    public async Task<IActionResult> RunNoShowCheck()
    {
        var (_, error) = await _authHelper.VerifyAdminAsync(Request);
        if (error != null) return error;

        await _noShowService.ProcessExpiredLocksAndNoShowsAsync();
        return Ok(new { Message = "No-Show and lock expiration check executed." });
    }

    [HttpPost("seed")]
    public async Task<IActionResult> SeedDatabase()
    {
        var (_, error) = await _authHelper.VerifyAdminAsync(Request);
        if (error != null) return error;

        await _seedService.SeedIfEmptyAsync();
        return Ok(new { Message = "Database seed check completed." });
    }
}
