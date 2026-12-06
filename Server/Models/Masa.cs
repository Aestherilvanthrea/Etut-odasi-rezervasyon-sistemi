using Google.Cloud.Firestore;

namespace StudyRoomReservation.Server.Models;

[FirestoreData]
public class Masa
{
    [FirestoreDocumentId]
    public string? Id { get; set; }

    [FirestoreProperty("salonId")]
    public string SalonId { get; set; } = "";

    [FirestoreProperty("masaKodu")]
    public string MasaKodu { get; set; } = "";

    [FirestoreProperty("koordinatX")]
    public double KoordinatX { get; set; }

    [FirestoreProperty("koordinatY")]
    public double KoordinatY { get; set; }

    [FirestoreProperty("prizVarMi")]
    public bool PrizVarMi { get; set; }

    [FirestoreProperty("camKenariMi")]
    public bool CamKenariMi { get; set; }

    [FirestoreProperty("grupMasasiMi")]
    public bool GrupMasasiMi { get; set; }

    [FirestoreProperty("durum")]
    public string Durum { get; set; } = "BOS";

    [FirestoreProperty("qrKodEtiketi")]
    public string QrKodEtiketi { get; set; } = "";
}
