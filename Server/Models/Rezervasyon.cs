using Google.Cloud.Firestore;

namespace StudyRoomReservation.Server.Models;

[FirestoreData]
public class Rezervasyon
{
    [FirestoreDocumentId]
    public string? Id { get; set; }

    [FirestoreProperty("ogrenciId")]
    public string OgrenciId { get; set; } = "";

    [FirestoreProperty("masaId")]
    public string MasaId { get; set; } = "";

    [FirestoreProperty("seansId")]
    public string SeansId { get; set; } = "";

    [FirestoreProperty("salonId")]
    public string SalonId { get; set; } = "";

    [FirestoreProperty("tarih")]
    public string Tarih { get; set; } = "";

    [FirestoreProperty("rezervasyonTarihi")]
    public Timestamp RezervasyonTarihi { get; set; }

    [FirestoreProperty("durum")]
    public string Durum { get; set; } = "";

    [FirestoreProperty("checkinZamani")]
    public Timestamp? CheckinZamani { get; set; }

    [FirestoreProperty("checkoutZamani")]
    public Timestamp? CheckoutZamani { get; set; }

    [FirestoreProperty("molaBaslangicZamani")]
    public Timestamp? MolaBaslangicZamani { get; set; }

    [FirestoreProperty("molaBitisZamani")]
    public Timestamp? MolaBitisZamani { get; set; }
}
