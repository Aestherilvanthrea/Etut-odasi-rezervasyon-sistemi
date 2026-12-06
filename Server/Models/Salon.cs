
using Google.Cloud.Firestore;

namespace StudyRoomReservation.Server.Models;

[FirestoreData]
public class Salon
{
    [FirestoreDocumentId]
    public string? Id { get; set; }

    [FirestoreProperty("salonAdi")]
    public string SalonAdi { get; set; } = "";

    [FirestoreProperty("blokKat")]
    public string BlokKat { get; set; } = "";

    [FirestoreProperty("toplamKapasite")]
    public int ToplamKapasite { get; set; }

    [FirestoreProperty("sessizSalonMu")]
    public bool SessizSalonMu { get; set; }

    [FirestoreProperty("acilisSaati")]
    public string AcilisSaati { get; set; } = "";

    [FirestoreProperty("kapanisSaati")]
    public string KapanisSaati { get; set; } = "";
}
