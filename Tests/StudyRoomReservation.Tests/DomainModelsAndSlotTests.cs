using StudyRoomReservation.Server.Models;
using StudyRoomReservation.Server.Services;

namespace StudyRoomReservation.Tests;

public class DomainModelsAndSlotTests
{
    [Theory]
    [InlineData("masa_a01", "seans_1", "2026-12-06", "masa_a01_seans_1_2026-12-06")]
    [InlineData("masa_b05", "seans_7", "2026-12-31", "masa_b05_seans_7_2026-12-31")]
    public void BuildSlotId_FormatsCompositeKeyDeterministically(
        string masaId,
        string seansId,
        string tarih,
        string expected)
    {
        var slotId = FirestoreService.BuildSlotId(masaId, seansId, tarih);

        Assert.Equal(expected, slotId);
    }

    [Fact]
    public void SistemAyarlari_DefaultValues_MatchExpectedBusinessRules()
    {
        var settings = new SistemAyarlari();

        Assert.Equal(2, settings.GunlukRezervasyonKotasi);
        Assert.Equal(10, settings.HaftalikRezervasyonKotasi);
        Assert.Equal(120, settings.KilitSuresiSaniye);
        Assert.Equal(15, settings.CheckinToleransDakika);
        Assert.Equal(30, settings.IptalSinirDakika);
        Assert.Equal(3, settings.AskiCezaLimiti);
        Assert.Equal(7, settings.AskiSuresiGun);
        Assert.Equal(14, settings.CezaSilinmeGun);
        Assert.False(settings.GenelToleransModu);
        Assert.Null(settings.YurtWifiSsid);
    }

    [Fact]
    public void DeskStatusDto_And_CheckInRequest_HaveExpectedDefaults()
    {
        var desk = new DeskStatusDto();
        Assert.Equal("BOS", desk.Durum);
        Assert.Equal("", desk.QrKodEtiketi);

        var checkIn = new CheckInRequest
        {
            QrKodEtiketi = "QR-SALONA1-A01",
            Latitude = 39.9042,
            Longitude = 41.2679,
            WifiSsid = "Yurt-WiFi"
        };

        Assert.Null(checkIn.RezervasyonId);
        Assert.Equal("QR-SALONA1-A01", checkIn.QrKodEtiketi);
        Assert.Equal(39.9042, checkIn.Latitude);
        Assert.Equal(41.2679, checkIn.Longitude);
        Assert.Equal("Yurt-WiFi", checkIn.WifiSsid);
    }
}
