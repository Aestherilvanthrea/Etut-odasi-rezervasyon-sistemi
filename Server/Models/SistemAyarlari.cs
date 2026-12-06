using Google.Cloud.Firestore;

namespace StudyRoomReservation.Server.Models;

[FirestoreData]
public class SistemAyarlari
{
    [FirestoreDocumentId]
    public string? Id { get; set; }

    [FirestoreProperty("gunlukRezervasyonKotasi")]
    public int GunlukRezervasyonKotasi { get; set; } = 2;

    [FirestoreProperty("haftalikRezervasyonKotasi")]
    public int HaftalikRezervasyonKotasi { get; set; } = 10;

    [FirestoreProperty("kilitSuresiSaniye")]
    public int KilitSuresiSaniye { get; set; } = 120;

    [FirestoreProperty("checkinToleransDakika")]
    public int CheckinToleransDakika { get; set; } = 15;

    [FirestoreProperty("iptalSinirDakika")]
    public int IptalSinirDakika { get; set; } = 30;

    [FirestoreProperty("askiCezaLimiti")]
    public int AskiCezaLimiti { get; set; } = 3;

    [FirestoreProperty("askiSuresiGun")]
    public int AskiSuresiGun { get; set; } = 7;

    [FirestoreProperty("cezaSilinmeGun")]
    public int CezaSilinmeGun { get; set; } = 14;

    [FirestoreProperty("genelToleransModu")]
    public bool GenelToleransModu { get; set; } = false;

    [FirestoreProperty("yurtWifiSsid")]
    public string? YurtWifiSsid { get; set; }
}
