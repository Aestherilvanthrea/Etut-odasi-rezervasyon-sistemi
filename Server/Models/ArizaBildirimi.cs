using Google.Cloud.Firestore;

namespace StudyRoomReservation.Server.Models;

[FirestoreData]
public class ArizaBildirimi
{
    [FirestoreDocumentId]
    public string? Id { get; set; }

    [FirestoreProperty("masaId")]
    public string MasaId { get; set; } = "";

    [FirestoreProperty("ogrenciId")]
    public string OgrenciId { get; set; } = "";

    [FirestoreProperty("aciklama")]
    public string Aciklama { get; set; } = "";

    [FirestoreProperty("durum")]
    public string Durum { get; set; } = "ACIK";

    [FirestoreProperty("bildirimTarihi")]
    public Timestamp BildirimTarihi { get; set; }
}
