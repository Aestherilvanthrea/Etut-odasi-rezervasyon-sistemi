using StudyRoomReservation.Server.Models;

namespace StudyRoomReservation.Server.Services;

public class DatabaseSeedService
{
    private readonly FirestoreService _firestoreService;
    private readonly ILogger<DatabaseSeedService> _logger;

    public DatabaseSeedService(FirestoreService firestoreService, ILogger<DatabaseSeedService> logger)
    {
        _firestoreService = firestoreService;
        _logger = logger;
    }

    public async Task SeedIfEmptyAsync()
    {
        try
        {
            await _firestoreService.GetOrCreateDefaultSettingsAsync();

            var existingSessions = await _firestoreService.GetAllAsync<Seans>("seanslar");
            if (existingSessions.Count == 0)
            {
                var sessions = new List<(string Id, Seans Data)>
                {
                    ("seans_1", new Seans { SeansAdi = "Sabah 1 (08:00 - 10:00)", BaslangicSaati = "08:00", BitisSaati = "10:00" }),
                    ("seans_2", new Seans { SeansAdi = "Sabah 2 (10:00 - 12:00)", BaslangicSaati = "10:00", BitisSaati = "12:00" }),
                    ("seans_3", new Seans { SeansAdi = "Öğle (12:00 - 14:00)", BaslangicSaati = "12:00", BitisSaati = "14:00" }),
                    ("seans_4", new Seans { SeansAdi = "Öğleden Sonra 1 (14:00 - 16:00)", BaslangicSaati = "14:00", BitisSaati = "16:00" }),
                    ("seans_5", new Seans { SeansAdi = "Öğleden Sonra 2 (16:00 - 18:00)", BaslangicSaati = "16:00", BitisSaati = "18:00" }),
                    ("seans_6", new Seans { SeansAdi = "Akşam 1 (18:00 - 20:00)", BaslangicSaati = "18:00", BitisSaati = "20:00" }),
                    ("seans_7", new Seans { SeansAdi = "Akşam 2 (20:00 - 22:00)", BaslangicSaati = "20:00", BitisSaati = "22:00" })
                };

                foreach (var (id, data) in sessions)
                    await _firestoreService.AddAsync("seanslar", id, data);
            }

            var existingSalons = await _firestoreService.GetAllAsync<Salon>("salonlar");
            if (existingSalons.Count == 0)
            {
                var salonA = new Salon
                {
                    SalonAdi = "A Blok 1. Kat Sessiz Etüt Salonu",
                    BlokKat = "A Blok - 1. Kat",
                    ToplamKapasite = 8,
                    SessizSalonMu = true,
                    AcilisSaati = "08:00",
                    KapanisSaati = "22:00"
                };

                var salonB = new Salon
                {
                    SalonAdi = "B Blok 2. Kat Grup Çalışma Salonu",
                    BlokKat = "B Blok - 2. Kat",
                    ToplamKapasite = 6,
                    SessizSalonMu = false,
                    AcilisSaati = "08:00",
                    KapanisSaati = "22:00"
                };

                await _firestoreService.AddAsync("salonlar", "salon_a1", salonA);
                await _firestoreService.AddAsync("salonlar", "salon_b2", salonB);

                var desks = new List<(string Id, Masa Data)>
                {
                    ("masa_a01", new Masa { SalonId = "salon_a1", MasaKodu = "A-01", KoordinatX = 1, KoordinatY = 1, PrizVarMi = true, CamKenariMi = true, GrupMasasiMi = false, Durum = "BOS", QrKodEtiketi = "QR-SALONA1-A01" }),
                    ("masa_a02", new Masa { SalonId = "salon_a1", MasaKodu = "A-02", KoordinatX = 2, KoordinatY = 1, PrizVarMi = true, CamKenariMi = true, GrupMasasiMi = false, Durum = "BOS", QrKodEtiketi = "QR-SALONA1-A02" }),
                    ("masa_a03", new Masa { SalonId = "salon_a1", MasaKodu = "A-03", KoordinatX = 3, KoordinatY = 1, PrizVarMi = false, CamKenariMi = true, GrupMasasiMi = false, Durum = "BOS", QrKodEtiketi = "QR-SALONA1-A03" }),
                    ("masa_a04", new Masa { SalonId = "salon_a1", MasaKodu = "A-04", KoordinatX = 4, KoordinatY = 1, PrizVarMi = true, CamKenariMi = true, GrupMasasiMi = false, Durum = "BOS", QrKodEtiketi = "QR-SALONA1-A04" }),
                    ("masa_a05", new Masa { SalonId = "salon_a1", MasaKodu = "A-05", KoordinatX = 1, KoordinatY = 2, PrizVarMi = true, CamKenariMi = false, GrupMasasiMi = false, Durum = "BOS", QrKodEtiketi = "QR-SALONA1-A05" }),
                    ("masa_a06", new Masa { SalonId = "salon_a1", MasaKodu = "A-06", KoordinatX = 2, KoordinatY = 2, PrizVarMi = false, CamKenariMi = false, GrupMasasiMi = false, Durum = "BOS", QrKodEtiketi = "QR-SALONA1-A06" }),
                    ("masa_a07", new Masa { SalonId = "salon_a1", MasaKodu = "A-07", KoordinatX = 3, KoordinatY = 2, PrizVarMi = true, CamKenariMi = false, GrupMasasiMi = false, Durum = "BOS", QrKodEtiketi = "QR-SALONA1-A07" }),
                    ("masa_a08", new Masa { SalonId = "salon_a1", MasaKodu = "A-08", KoordinatX = 4, KoordinatY = 2, PrizVarMi = false, CamKenariMi = false, GrupMasasiMi = false, Durum = "BOS", QrKodEtiketi = "QR-SALONA1-A08" }),

                    ("masa_b01", new Masa { SalonId = "salon_b2", MasaKodu = "B-01", KoordinatX = 1, KoordinatY = 1, PrizVarMi = true, CamKenariMi = true, GrupMasasiMi = true, Durum = "BOS", QrKodEtiketi = "QR-SALONB2-B01" }),
                    ("masa_b02", new Masa { SalonId = "salon_b2", MasaKodu = "B-02", KoordinatX = 2, KoordinatY = 1, PrizVarMi = true, CamKenariMi = true, GrupMasasiMi = true, Durum = "BOS", QrKodEtiketi = "QR-SALONB2-B02" }),
                    ("masa_b03", new Masa { SalonId = "salon_b2", MasaKodu = "B-03", KoordinatX = 3, KoordinatY = 1, PrizVarMi = true, CamKenariMi = false, GrupMasasiMi = false, Durum = "BOS", QrKodEtiketi = "QR-SALONB2-B03" }),
                    ("masa_b04", new Masa { SalonId = "salon_b2", MasaKodu = "B-04", KoordinatX = 1, KoordinatY = 2, PrizVarMi = false, CamKenariMi = false, GrupMasasiMi = false, Durum = "BOS", QrKodEtiketi = "QR-SALONB2-B04" }),
                    ("masa_b05", new Masa { SalonId = "salon_b2", MasaKodu = "B-05", KoordinatX = 2, KoordinatY = 2, PrizVarMi = true, CamKenariMi = false, GrupMasasiMi = true, Durum = "BOS", QrKodEtiketi = "QR-SALONB2-B05" }),
                    ("masa_b06", new Masa { SalonId = "salon_b2", MasaKodu = "B-06", KoordinatX = 3, KoordinatY = 2, PrizVarMi = false, CamKenariMi = false, GrupMasasiMi = false, Durum = "BOS", QrKodEtiketi = "QR-SALONB2-B06" })
                };

                foreach (var (id, data) in desks)
                    await _firestoreService.AddAsync("masalar", id, data);
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Database seeding skipped or failed.");
        }
    }
}
