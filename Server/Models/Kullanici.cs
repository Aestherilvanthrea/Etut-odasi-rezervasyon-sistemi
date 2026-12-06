
using Google.Cloud.Firestore;

namespace StudyRoomReservation.Server.Models;

[FirestoreData]
public class Kullanici
{
    [FirestoreDocumentId]
    public string? Id { get; set; }

    [FirestoreProperty("tcKimlikNo")]
    public string TcKimlikNo { get; set; } = "";

    [FirestoreProperty("adSoyad")]
    public string AdSoyad { get; set; } = "";

    [FirestoreProperty("email")]
    public string Email { get; set; } = "";

    [FirestoreProperty("rol")]
    public string Rol { get; set; } = "";
}
