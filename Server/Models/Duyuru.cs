using Google.Cloud.Firestore;

namespace StudyRoomReservation.Server.Models;

[FirestoreData]
public class Duyuru
{
    [FirestoreDocumentId]
    public string? Id { get; set; }

    [FirestoreProperty("baslik")]
    public string Baslik { get; set; } = "";

    [FirestoreProperty("icerik")]
    public string Icerik { get; set; } = "";

    [FirestoreProperty("salonId")]
    public string? SalonId { get; set; }

    [FirestoreProperty("olusturulmaTarihi")]
    public Timestamp OlusturulmaTarihi { get; set; }

    [FirestoreProperty("aktifMi")]
    public bool AktifMi { get; set; } = true;
}
