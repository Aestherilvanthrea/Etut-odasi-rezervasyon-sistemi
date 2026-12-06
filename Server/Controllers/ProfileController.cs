using Microsoft.AspNetCore.Mvc;
using StudyRoomReservation.Server.Models;
using StudyRoomReservation.Server.Services;

namespace StudyRoomReservation.Server.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ProfileController : ControllerBase
{
    private readonly AuthHelper _authHelper;
    private readonly FirestoreService _firestoreService;

    public ProfileController(AuthHelper authHelper, FirestoreService firestoreService)
    {
        _authHelper = authHelper;
        _firestoreService = firestoreService;
    }

    [HttpGet("me")]
    public async Task<IActionResult> GetMe()
    {
        var (ctx, error) = await _authHelper.VerifyUserAsync(Request);
        if (error != null) return error;

        if (ctx!.User == null)
            return NotFound(new { Message = "User profile not found. Complete registration first." });

        Ogrenci? student = null;
        if (string.Equals(ctx.User.Rol, "Ogrenci", StringComparison.OrdinalIgnoreCase))
        {
            student = await _firestoreService.GetAsync<Ogrenci>("ogrenciler", ctx.UserId);
            if (student != null)
            {
                var today = TimeHelper.TodayString();
                var weekStart = TimeHelper.CurrentWeekMondayString();
                var updates = new Dictionary<string, object>();
                SistemAyarlari? settings = null;

                if (student.SonKotaTarihi != today)
                {
                    settings ??= await _firestoreService.GetOrCreateDefaultSettingsAsync();
                    student.GunlukKalanKota = settings.GunlukRezervasyonKotasi;
                    student.SonKotaTarihi = today;
                    updates["gunlukKalanKota"] = student.GunlukKalanKota;
                    updates["sonKotaTarihi"] = today;
                }

                if (student.SonHaftaBaslangici != weekStart)
                {
                    settings ??= await _firestoreService.GetOrCreateDefaultSettingsAsync();
                    var weeklyQuota = settings.HaftalikRezervasyonKotasi > 0 ? settings.HaftalikRezervasyonKotasi : 10;
                    student.HaftalikKalanKota = weeklyQuota;
                    student.SonHaftaBaslangici = weekStart;
                    updates["haftalikKalanKota"] = student.HaftalikKalanKota;
                    updates["sonHaftaBaslangici"] = weekStart;
                }

                if (updates.Count > 0)
                {
                    await _firestoreService.Db.Collection("ogrenciler").Document(ctx.UserId).UpdateAsync(updates);
                }
            }
        }

        return Ok(new
        {
            User = ctx.User,
            Student = student
        });
    }

    [HttpGet("penalties")]
    public async Task<IActionResult> GetMyPenalties()
    {
        var (ctx, error) = await _authHelper.VerifyUserAsync(Request);
        if (error != null) return error;

        var penalties = await _firestoreService.QueryEqualAsync<CezaKaydi>("cezaKayitlari", "ogrenciId", ctx!.UserId);
        var ordered = penalties.OrderByDescending(p => p.CezaTarihi).ToList();
        return Ok(ordered);
    }

    [HttpGet("announcements")]
    public async Task<IActionResult> GetAnnouncements()
    {
        var all = await _firestoreService.QueryEqualAsync<Duyuru>("duyurular", "aktifMi", true);
        return Ok(all.OrderByDescending(d => d.OlusturulmaTarihi).ToList());
    }
}
