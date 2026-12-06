
using Google.Cloud.Firestore;

namespace StudyRoomReservation.Server.Models;

[FirestoreData]
public class Seans
{
    [FirestoreDocumentId]
    public string? Id { get; set; }

    [FirestoreProperty("seansAdi")]
    public string SeansAdi { get; set; } = "";

    [FirestoreProperty("baslangicSaati")]
    public string BaslangicSaati { get; set; } = "";

    [FirestoreProperty("bitisSaati")]
    public string BitisSaati { get; set; } = "";
}
