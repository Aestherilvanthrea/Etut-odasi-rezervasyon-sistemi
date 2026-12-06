using Google.Cloud.Firestore;

namespace StudyRoomReservation.Server.Models;

[FirestoreData]
public class MasaKilidi
{
    [FirestoreDocumentId]
    public string? Id { get; set; }

    [FirestoreProperty("masaId")]
    public string MasaId { get; set; } = "";

    [FirestoreProperty("salonId")]
    public string SalonId { get; set; } = "";

    [FirestoreProperty("seansId")]
    public string SeansId { get; set; } = "";

    [FirestoreProperty("tarih")]
    public string Tarih { get; set; } = "";

    [FirestoreProperty("ogrenciId")]
    public string OgrenciId { get; set; } = "";

    [FirestoreProperty("kilitToken")]
    public string KilitToken { get; set; } = "";

    [FirestoreProperty("bitisZamani")]
    public Timestamp BitisZamani { get; set; }

    [FirestoreProperty("durum")]
    public string Durum { get; set; } = "LOCKED";

    [FirestoreProperty("rezervasyonId")]
    public string? RezervasyonId { get; set; }
}
