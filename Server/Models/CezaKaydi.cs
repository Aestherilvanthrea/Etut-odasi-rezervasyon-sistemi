
using Google.Cloud.Firestore;

namespace StudyRoomReservation.Server.Models;

[FirestoreData]
public class CezaKaydi
{
    [FirestoreDocumentId]
    public string? Id { get; set; }

    [FirestoreProperty("ogrenciId")]
    public string OgrenciId { get; set; } = "";

    [FirestoreProperty("rezervasyonId")]
    public string RezervasyonId { get; set; } = "";

    [FirestoreProperty("eklenenPuan")]
    public int EklenenPuan { get; set; }

    [FirestoreProperty("aciklama")]
    public string Aciklama { get; set; } = "";

    [FirestoreProperty("cezaTarihi")]
    public Timestamp CezaTarihi { get; set; }
}