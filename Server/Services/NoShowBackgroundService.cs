using Google.Cloud.Firestore;
using StudyRoomReservation.Server.Models;

namespace StudyRoomReservation.Server.Services;

public class NoShowBackgroundService : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<NoShowBackgroundService> _logger;

    public NoShowBackgroundService(
        IServiceScopeFactory scopeFactory,
        ILogger<NoShowBackgroundService> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await Task.Delay(TimeSpan.FromSeconds(10), stoppingToken);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await ProcessExpiredLocksAndNoShowsAsync();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error in NoShowBackgroundService cycle.");
            }

            await Task.Delay(TimeSpan.FromSeconds(60), stoppingToken);
        }
    }

    public async Task ProcessExpiredLocksAndNoShowsAsync()
    {
        using var scope = _scopeFactory.CreateScope();
        var firestoreService = scope.ServiceProvider.GetRequiredService<FirestoreService>();

        var nowUtc = Timestamp.FromDateTime(DateTime.UtcNow);
        var nowTurkey = TimeHelper.NowTurkey();
        var settings = await firestoreService.GetOrCreateDefaultSettingsAsync();

        var lockedDocs = await firestoreService.QueryEqualAsync<MasaKilidi>("masaKilitleri", "durum", "LOCKED");
        foreach (var lockDoc in lockedDocs)
        {
            if (lockDoc.Id != null && lockDoc.BitisZamani.CompareTo(nowUtc) < 0)
            {
                await firestoreService.DeleteAsync("masaKilitleri", lockDoc.Id);
            }
        }

        var confirmedReservations = await firestoreService.QueryEqualAsync<Rezervasyon>("rezervasyonlar", "durum", "CONFIRMED");
        if (confirmedReservations.Count > 0)
        {
            var sessions = (await firestoreService.GetAllAsync<Seans>("seanslar"))
                .Where(s => s.Id != null)
                .ToDictionary(s => s.Id!, s => s);

            foreach (var res in confirmedReservations)
            {
                if (res.Id == null || !sessions.TryGetValue(res.SeansId, out var seans))
                    continue;

                var tarih = !string.IsNullOrWhiteSpace(res.Tarih)
                    ? res.Tarih
                    : res.RezervasyonTarihi.ToDateTime().ToString("yyyy-MM-dd");

                if (!TimeHelper.TryParseSessionDateTime(tarih, seans.BaslangicSaati, out var sessionStartTurkey))
                    continue;

                var deadline = sessionStartTurkey.AddMinutes(settings.CheckinToleransDakika);
                if (nowTurkey <= deadline)
                    continue;

                bool suspendedNow = false;
                await firestoreService.Db.RunTransactionAsync(async tx =>
                {
                    var resRef = firestoreService.Db.Collection("rezervasyonlar").Document(res.Id);
                    var resSnap = await tx.GetSnapshotAsync(resRef);
                    if (!resSnap.Exists) return;

                    var currentRes = resSnap.ConvertTo<Rezervasyon>();
                    if (currentRes.Durum != "CONFIRMED") return;

                    tx.Update(resRef, new Dictionary<string, object>
                    {
                        { "durum", "NO_SHOW" }
                    });

                    var slotId = FirestoreService.BuildSlotId(res.MasaId, res.SeansId, tarih);
                    var slotRef = firestoreService.Db.Collection("masaKilitleri").Document(slotId);
                    var slotSnap = await tx.GetSnapshotAsync(slotRef);
                    if (slotSnap.Exists)
                    {
                        var lockData = slotSnap.ConvertTo<MasaKilidi>();
                        if (lockData.RezervasyonId == res.Id)
                        {
                            tx.Delete(slotRef);
                        }
                    }

                    if (!settings.GenelToleransModu)
                    {
                        var studentRef = firestoreService.Db.Collection("ogrenciler").Document(res.OgrenciId);
                        var studentSnap = await tx.GetSnapshotAsync(studentRef);
                        if (studentSnap.Exists)
                        {
                            var student = studentSnap.ConvertTo<Ogrenci>();
                            var newPenalty = student.ToplamCezaPuani + 1;

                            var studentUpdates = new Dictionary<string, object>
                            {
                                { "toplamCezaPuani", newPenalty },
                                { "sonCezaTarihi", nowUtc }
                            };

                            if (newPenalty >= settings.AskiCezaLimiti)
                            {
                                var suspendUntil = Timestamp.FromDateTime(DateTime.UtcNow.AddDays(settings.AskiSuresiGun));
                                studentUpdates["askisBitisTarihi"] = suspendUntil;
                                suspendedNow = true;
                            }

                            tx.Update(studentRef, studentUpdates);

                            var penaltyRef = firestoreService.Db.Collection("cezaKayitlari").Document();
                            tx.Set(penaltyRef, new CezaKaydi
                            {
                                OgrenciId = res.OgrenciId,
                                RezervasyonId = res.Id,
                                EklenenPuan = 1,
                                Aciklama = $"{tarih} {seans.BaslangicSaati}-{seans.BitisSaati} seansı için 15 dk içinde check-in yapılmadı (No-Show).",
                                CezaTarihi = nowUtc
                            });
                        }
                    }
                });

                if (suspendedNow)
                {
                    await CancelFutureReservationsForSuspendedStudentAsync(firestoreService, res.OgrenciId);
                }

                _logger.LogInformation("Processed No-Show for reservation {ReservationId} (Student {StudentId}).", res.Id, res.OgrenciId);
            }
        }

        await ProcessPenaltyReductionsAsync(firestoreService, settings, nowUtc);
    }

    private async Task ProcessPenaltyReductionsAsync(
        FirestoreService firestoreService,
        SistemAyarlari settings,
        Timestamp nowUtc)
    {
        var reductionDays = settings.CezaSilinmeGun > 0 ? settings.CezaSilinmeGun : 14;
        var cutoffUtc = DateTime.UtcNow.AddDays(-reductionDays);

        var studentsSnap = await firestoreService.Db
            .Collection("ogrenciler")
            .WhereGreaterThan("toplamCezaPuani", 0)
            .GetSnapshotAsync();

        foreach (var doc in studentsSnap.Documents)
        {
            var student = doc.ConvertTo<Ogrenci>();
            if (student.ToplamCezaPuani <= 0)
                continue;

            DateTime? lastPenaltyDate = student.SonCezaTarihi?.ToDateTime();
            DateTime? lastReductionDate = student.SonCezaAzaltmaTarihi?.ToDateTime();

            if (!lastPenaltyDate.HasValue)
            {
                var penalties = await firestoreService.QueryEqualAsync<CezaKaydi>("cezaKayitlari", "ogrenciId", doc.Id);
                var latestPositive = penalties.Where(p => p.EklenenPuan > 0).OrderByDescending(p => p.CezaTarihi).FirstOrDefault();
                if (latestPositive != null)
                {
                    lastPenaltyDate = latestPositive.CezaTarihi.ToDateTime();
                }
            }

            DateTime? referenceDate = (lastPenaltyDate, lastReductionDate) switch
            {
                (DateTime p, DateTime r) => p > r ? p : r,
                (DateTime p, null) => p,
                (null, DateTime r) => r,
                _ => null
            };

            if (!referenceDate.HasValue || referenceDate.Value > cutoffUtc)
                continue;

            await firestoreService.Db.RunTransactionAsync(async tx =>
            {
                var studentRef = firestoreService.Db.Collection("ogrenciler").Document(doc.Id);
                var snap = await tx.GetSnapshotAsync(studentRef);
                if (!snap.Exists) return;

                var current = snap.ConvertTo<Ogrenci>();
                if (current.ToplamCezaPuani <= 0) return;

                tx.Update(studentRef, new Dictionary<string, object>
                {
                    { "toplamCezaPuani", current.ToplamCezaPuani - 1 },
                    { "sonCezaAzaltmaTarihi", nowUtc }
                });

                var penaltyRef = firestoreService.Db.Collection("cezaKayitlari").Document();
                tx.Set(penaltyRef, new CezaKaydi
                {
                    OgrenciId = doc.Id,
                    RezervasyonId = "",
                    EklenenPuan = -1,
                    Aciklama = $"{reductionDays} gün boyunca ihlal yapılmadığı için 1 ceza puanı silindi.",
                    CezaTarihi = nowUtc
                });
            });

            _logger.LogInformation("Reduced penalty by 1 point for student {StudentId}.", doc.Id);
        }
    }

    private static async Task CancelFutureReservationsForSuspendedStudentAsync(FirestoreService firestoreService, string ogrenciId)
    {
        var studentReservations = await firestoreService.QueryEqualAsync<Rezervasyon>("rezervasyonlar", "ogrenciId", ogrenciId);
        foreach (var r in studentReservations.Where(x => x.Durum == "CONFIRMED" && x.Id != null))
        {
            await firestoreService.Db.RunTransactionAsync(async tx =>
            {
                var rRef = firestoreService.Db.Collection("rezervasyonlar").Document(r.Id!);
                tx.Update(rRef, new Dictionary<string, object> { { "durum", "CANCELLED" } });

                var slotId = FirestoreService.BuildSlotId(r.MasaId, r.SeansId, r.Tarih);
                var slotRef = firestoreService.Db.Collection("masaKilitleri").Document(slotId);
                var slotSnap = await tx.GetSnapshotAsync(slotRef);
                if (slotSnap.Exists && slotSnap.ConvertTo<MasaKilidi>().RezervasyonId == r.Id)
                {
                    tx.Delete(slotRef);
                }
            });
        }
    }
}
