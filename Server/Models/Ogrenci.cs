using Google.Cloud.Firestore;

namespace StudyRoomReservation.Server.Models;

[FirestoreData]
public class Ogrenci
{
    [FirestoreDocumentId]
    public string? Id { get; set; }

    [FirestoreProperty("kullaniciId")]
    public string KullaniciId { get; set; } = "";

    [FirestoreProperty("ogrenciNo")]
    public string OgrenciNo { get; set; } = "";

    [FirestoreProperty("odaNo")]
    public string OdaNo { get; set; } = "";

    [FirestoreProperty("gunlukKalanKota")]
    public int GunlukKalanKota { get; set; }

    [FirestoreProperty("haftalikKalanKota")]
    public int HaftalikKalanKota { get; set; }

    [FirestoreProperty("toplamCezaPuani")]
    public int ToplamCezaPuani { get; set; }

    [FirestoreProperty("askisBitisTarihi")]
    public Timestamp? AskisBitisTarihi { get; set; }

    [FirestoreProperty("sonKotaTarihi")]
    public string? SonKotaTarihi { get; set; }

    [FirestoreProperty("sonHaftaBaslangici")]
    public string? SonHaftaBaslangici { get; set; }

    [FirestoreProperty("sonCezaTarihi")]
    public Timestamp? SonCezaTarihi { get; set; }

    [FirestoreProperty("sonCezaAzaltmaTarihi")]
    public Timestamp? SonCezaAzaltmaTarihi { get; set; }
}
