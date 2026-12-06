using Google.Cloud.Firestore;
using Microsoft.AspNetCore.Mvc;
using StudyRoomReservation.Server.Models;
using StudyRoomReservation.Server.Services;

namespace StudyRoomReservation.Server.Controllers;

[ApiController]
[Route("api/[controller]")]
public class SalonsController : ControllerBase
{
    private readonly FirestoreService _firestoreService;
    private readonly AuthHelper _authHelper;

    public SalonsController(FirestoreService firestoreService, AuthHelper authHelper)
    {
        _firestoreService = firestoreService;
        _authHelper = authHelper;
    }

    [HttpGet("/api/sessions")]
    public async Task<IActionResult> GetSessions()
    {
        var sessions = await _firestoreService.GetAllAsync<Seans>("seanslar");
        return Ok(sessions.OrderBy(s => s.BaslangicSaati).ToList());
    }

    [HttpGet]
    public async Task<IActionResult> GetSalons([FromQuery] string? tarih, [FromQuery] string? seansId)
    {
        var targetDate = string.IsNullOrWhiteSpace(tarih) ? TimeHelper.TodayString() : tarih;
        var salons = await _firestoreService.GetAllAsync<Salon>("salonlar");
        var desks = await _firestoreService.GetAllAsync<Masa>("masalar");

        List<MasaKilidi> activeLocks = new();
        if (!string.IsNullOrWhiteSpace(seansId))
        {
            var locksForDate = await _firestoreService.QueryEqualAsync<MasaKilidi>("masaKilitleri", "tarih", targetDate);
            var nowUtc = Timestamp.FromDateTime(DateTime.UtcNow);
            activeLocks = locksForDate
                .Where(l => l.SeansId == seansId &&
                            (l.Durum == "CONFIRMED" || l.Durum == "CHECKED_IN" ||
                             (l.Durum == "LOCKED" && l.BitisZamani.CompareTo(nowUtc) >= 0)))
                .ToList();
        }

        var lockedDeskIds = activeLocks.Select(l => l.MasaId).ToHashSet();

        var result = salons.Select(salon =>
        {
            var salonDesks = desks.Where(d => d.SalonId == salon.Id).ToList();
            var bakimda = salonDesks.Count(d => d.Durum == "BAKIMDA");
            var dolu = salonDesks.Count(d => d.Durum != "BAKIMDA" && lockedDeskIds.Contains(d.Id ?? ""));
            var bos = salonDesks.Count - bakimda - dolu;
            var totalActive = salonDesks.Count - bakimda;
            var doluluk = totalActive > 0 ? Math.Round((double)dolu / totalActive * 100, 1) : 0;

            return new SalonSummaryDto
            {
                Id = salon.Id ?? "",
                SalonAdi = salon.SalonAdi,
                BlokKat = salon.BlokKat,
                ToplamKapasite = salonDesks.Count > 0 ? salonDesks.Count : salon.ToplamKapasite,
                SessizSalonMu = salon.SessizSalonMu,
                AcilisSaati = salon.AcilisSaati,
                KapanisSaati = salon.KapanisSaati,
                BosMasaSayisi = bos,
                DoluMasaSayisi = dolu,
                BakimdaMasaSayisi = bakimda,
                DolulukOrani = doluluk
            };
        }).ToList();

        return Ok(result);
    }

    [HttpGet("{salonId}/desks")]
    public async Task<IActionResult> GetDesks(
        string salonId,
        [FromQuery] string? seansId,
        [FromQuery] string? tarih,
        [FromQuery] bool? priz,
        [FromQuery] bool? camKenari,
        [FromQuery] bool? grup)
    {
        var salon = await _firestoreService.GetAsync<Salon>("salonlar", salonId);
        if (salon == null)
            return NotFound(new { Message = "Salon not found." });

        var targetDate = string.IsNullOrWhiteSpace(tarih) ? TimeHelper.TodayString() : tarih;
        var desks = await _firestoreService.QueryEqualAsync<Masa>("masalar", "salonId", salonId);

        Dictionary<string, MasaKilidi> lockMap = new();
        if (!string.IsNullOrWhiteSpace(seansId))
        {
            var locks = await _firestoreService.QueryEqualAsync<MasaKilidi>("masaKilitleri", "tarih", targetDate);
            var nowUtc = Timestamp.FromDateTime(DateTime.UtcNow);
            foreach (var l in locks.Where(x => x.SalonId == salonId && x.SeansId == seansId))
            {
                if (l.Durum == "CONFIRMED" || l.Durum == "CHECKED_IN" ||
                    (l.Durum == "LOCKED" && l.BitisZamani.CompareTo(nowUtc) >= 0))
                {
                    lockMap[l.MasaId] = l;
                }
            }
        }

        var filtered = desks.AsEnumerable();
        if (priz == true) filtered = filtered.Where(d => d.PrizVarMi);
        if (camKenari == true) filtered = filtered.Where(d => d.CamKenariMi);
        if (grup == true) filtered = filtered.Where(d => d.GrupMasasiMi);

        var result = filtered
            .OrderBy(d => d.MasaKodu)
            .Select(d =>
            {
                string status = "BOS";
                if (d.Durum == "BAKIMDA")
                {
                    status = "BAKIMDA";
                }
                else if (d.Id != null && lockMap.TryGetValue(d.Id, out var lockInfo))
                {
                    status = lockInfo.Durum switch
                    {
                        "CHECKED_IN" => "KULLANIMDA",
                        "CONFIRMED" => "REZERVE",
                        "LOCKED" => "GECICI_KILITLI",
                        _ => "BOS"
                    };
                }

                return new DeskStatusDto
                {
                    Id = d.Id ?? "",
                    SalonId = d.SalonId,
                    MasaKodu = d.MasaKodu,
                    KoordinatX = d.KoordinatX,
                    KoordinatY = d.KoordinatY,
                    PrizVarMi = d.PrizVarMi,
                    CamKenariMi = d.CamKenariMi,
                    GrupMasasiMi = d.GrupMasasiMi,
                    Durum = status,
                    QrKodEtiketi = d.QrKodEtiketi
                };
            })
            .ToList();

        return Ok(result);
    }

    [HttpPost("desks/{deskId}/report-fault")]
    public async Task<IActionResult> ReportFault(string deskId, [FromBody] ReportFaultRequest request)
    {
        var (ctx, error) = await _authHelper.VerifyUserAsync(Request);
        if (error != null) return error;

        if (string.IsNullOrWhiteSpace(request.Aciklama))
            return BadRequest(new { Message = "Fault description is required." });

        var desk = await _firestoreService.GetAsync<Masa>("masalar", deskId);
        if (desk == null)
            return NotFound(new { Message = "Desk not found." });

        var report = new ArizaBildirimi
        {
            MasaId = deskId,
            OgrenciId = ctx!.UserId,
            Aciklama = request.Aciklama,
            Durum = "ACIK",
            BildirimTarihi = Timestamp.FromDateTime(DateTime.UtcNow)
        };

        var id = await _firestoreService.AddAutoIdAsync("arizaBildirimleri", report);
        return Ok(new { Id = id, Message = "Fault report submitted." });
    }
}
