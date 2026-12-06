using FirebaseAdmin.Auth;
using Microsoft.AspNetCore.Mvc;
using StudyRoomReservation.Server.Models;
using StudyRoomReservation.Server.Services;

namespace StudyRoomReservation.Server.Controllers;

[ApiController]
[Route("api/[controller]")]
public class StudentRegistrationController : ControllerBase
{
    private readonly FirebaseAuth _firebaseAuth;
    private readonly FirestoreService _firestoreService;

    public StudentRegistrationController(
        FirebaseAuth firebaseAuth,
        FirestoreService firestoreService)
    {
        _firebaseAuth = firebaseAuth;
        _firestoreService = firestoreService;
    }

    [HttpPost]
    public async Task<IActionResult> Register(
        [FromBody] StudentRegistrationRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.TcKimlikNo) ||
            string.IsNullOrWhiteSpace(request.AdSoyad) ||
            string.IsNullOrWhiteSpace(request.OgrenciNo) ||
            string.IsNullOrWhiteSpace(request.OdaNo))
        {
            return BadRequest("All student information is required.");
        }

        var authorization = Request.Headers.Authorization.ToString();

        if (!authorization.StartsWith("Bearer "))
            return Unauthorized("Missing authentication token.");

        var token = authorization.Substring("Bearer ".Length);

        try
        {
            var decodedToken = await _firebaseAuth.VerifyIdTokenAsync(token);

            var userId = decodedToken.Uid;
            var email = decodedToken.Claims.GetValueOrDefault("email")?.ToString();

            if (string.IsNullOrWhiteSpace(email))
                return BadRequest("Email information is missing.");

            var settings = await _firestoreService.GetSystemSettingsAsync();

            if (settings == null)
                return StatusCode(503, "System settings have not been configured.");

            var user = new Kullanici
            {
                TcKimlikNo = request.TcKimlikNo,
                AdSoyad = request.AdSoyad,
                Email = email,
                Rol = "Ogrenci"
            };

            var weeklyQuota = settings.HaftalikRezervasyonKotasi > 0 ? settings.HaftalikRezervasyonKotasi : 10;

            var student = new Ogrenci
            {
                KullaniciId = userId,
                OgrenciNo = request.OgrenciNo,
                OdaNo = request.OdaNo,
                GunlukKalanKota = settings.GunlukRezervasyonKotasi,
                HaftalikKalanKota = weeklyQuota,
                ToplamCezaPuani = 0,
                AskisBitisTarihi = null,
                SonKotaTarihi = TimeHelper.TodayString(),
                SonHaftaBaslangici = TimeHelper.CurrentWeekMondayString()
            };

            await _firestoreService.CreateStudentAsync(
                userId,
                user,
                student
            );

            return Ok(new
            {
                Message = "Student registration completed successfully.",
                UserId = userId
            });
        }
        catch (FirebaseAuthException)
        {
            return Unauthorized("Invalid authentication token.");
        }
    }
}
