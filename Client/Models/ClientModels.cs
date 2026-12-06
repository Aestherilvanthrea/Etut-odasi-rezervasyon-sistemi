namespace StudyRoomReservation.Client.Models;

public class FirestoreTimestamp
{
    public long Seconds { get; set; }
    public int Nanoseconds { get; set; }

    public DateTimeOffset ToDateTimeOffset() =>
        DateTimeOffset.FromUnixTimeSeconds(Seconds).ToLocalTime();

    public string FormatLocal(string format = "dd.MM.yyyy HH:mm") =>
        Seconds > 0 ? ToDateTimeOffset().ToString(format) : "-";
}

public class UserDto
{
    public string? Id { get; set; }
    public string AdSoyad { get; set; } = "";
    public string Email { get; set; } = "";
    public string Rol { get; set; } = "";
}

public class StudentDto
{
    public string? Id { get; set; }
    public string KullaniciId { get; set; } = "";
    public string OgrenciNo { get; set; } = "";
    public string OdaNo { get; set; } = "";
    public int GunlukKalanKota { get; set; }
    public int HaftalikKalanKota { get; set; }
    public int ToplamCezaPuani { get; set; }
    public FirestoreTimestamp? AskisBitisTarihi { get; set; }
}

public class ProfileMeResponse
{
    public UserDto? User { get; set; }
    public StudentDto? Student { get; set; }
}

public class SalonSummaryDto
{
    public string Id { get; set; } = "";
    public string SalonAdi { get; set; } = "";
    public string BlokKat { get; set; } = "";
    public int ToplamKapasite { get; set; }
    public bool SessizSalonMu { get; set; }
    public string AcilisSaati { get; set; } = "";
    public string KapanisSaati { get; set; } = "";
    public int BosMasaSayisi { get; set; }
    public int DoluMasaSayisi { get; set; }
    public int BakimdaMasaSayisi { get; set; }
    public double DolulukOrani { get; set; }
}

public class DeskStatusDto
{
    public string Id { get; set; } = "";
    public string SalonId { get; set; } = "";
    public string MasaKodu { get; set; } = "";
    public double KoordinatX { get; set; }
    public double KoordinatY { get; set; }
    public bool PrizVarMi { get; set; }
    public bool CamKenariMi { get; set; }
    public bool GrupMasasiMi { get; set; }
    public string Durum { get; set; } = "BOS";
    public string QrKodEtiketi { get; set; } = "";
}

public class SeansDto
{
    public string? Id { get; set; }
    public string SeansAdi { get; set; } = "";
    public string BaslangicSaati { get; set; } = "";
    public string BitisSaati { get; set; } = "";
}

public class RezervasyonDto
{
    public string? Id { get; set; }
    public string OgrenciId { get; set; } = "";
    public string MasaId { get; set; } = "";
    public string SeansId { get; set; } = "";
    public string SalonId { get; set; } = "";
    public string Tarih { get; set; } = "";
    public FirestoreTimestamp? RezervasyonTarihi { get; set; }
    public string Durum { get; set; } = "";
    public FirestoreTimestamp? CheckinZamani { get; set; }
    public FirestoreTimestamp? CheckoutZamani { get; set; }
    public FirestoreTimestamp? MolaBaslangicZamani { get; set; }
    public FirestoreTimestamp? MolaBitisZamani { get; set; }
}

public class CezaKaydiDto
{
    public string? Id { get; set; }
    public string OgrenciId { get; set; } = "";
    public string RezervasyonId { get; set; } = "";
    public string CezaNedeni { get; set; } = "";
    public int CezaPuani { get; set; }
    public FirestoreTimestamp? CezaTarihi { get; set; }
}

public class DuyuruDto
{
    public string? Id { get; set; }
    public string Baslik { get; set; } = "";
    public string Icerik { get; set; } = "";
    public string? SalonId { get; set; }
    public FirestoreTimestamp? OlusturulmaTarihi { get; set; }
    public bool AktifMi { get; set; }
}

public class ArizaBildirimiDto
{
    public string? Id { get; set; }
    public string MasaId { get; set; } = "";
    public string OgrenciId { get; set; } = "";
    public string Aciklama { get; set; } = "";
    public string Durum { get; set; } = "";
    public FirestoreTimestamp? BildirimTarihi { get; set; }
}

public class SistemAyarlariDto
{
    public string? Id { get; set; }
    public int GunlukRezervasyonKotasi { get; set; } = 2;
    public int HaftalikRezervasyonKotasi { get; set; } = 10;
    public int KilitSuresiSaniye { get; set; } = 120;
    public int CheckinToleransDakika { get; set; } = 15;
    public int IptalSinirDakika { get; set; } = 30;
    public int AskiCezaLimiti { get; set; } = 3;
    public int AskiSuresiGun { get; set; } = 7;
    public int CezaSilinmeGun { get; set; } = 14;
    public bool GenelToleransModu { get; set; }
    public string? YurtWifiSsid { get; set; }
}

public class AdminStudentDto
{
    public string? Id { get; set; }
    public string KullaniciId { get; set; } = "";
    public string AdSoyad { get; set; } = "";
    public string Email { get; set; } = "";
    public string OgrenciNo { get; set; } = "";
    public string OdaNo { get; set; } = "";
    public int GunlukKalanKota { get; set; }
    public int HaftalikKalanKota { get; set; }
    public int ToplamCezaPuani { get; set; }
    public DateTime? AskisBitisTarihi { get; set; }
}

public class OccupancyReportDto
{
    public string? Baslangic { get; set; }
    public string? Bitis { get; set; }
    public int ToplamRezervasyon { get; set; }
    public int TamamlananVeyaAktif { get; set; }
    public int BekleyenOnayli { get; set; }
    public int NoShowSayisi { get; set; }
    public int IptalSayisi { get; set; }
    public double NoShowOraniYuzde { get; set; }
}

public class LockDeskResponse
{
    public string KilitToken { get; set; } = "";
    public DateTime ExpiresAt { get; set; }
    public int DurationSeconds { get; set; }
    public string Message { get; set; } = "";
}

public class ApiMessageResponse
{
    public string? Id { get; set; }
    public string? Message { get; set; }
    public string? ReservationId { get; set; }
    public string? MasaKodu { get; set; }
    public string? QrKodEtiketi { get; set; }
}

public class LockDeskRequest
{
    public string MasaId { get; set; } = "";
    public string SeansId { get; set; } = "";
    public string Tarih { get; set; } = "";
}

public class ConfirmReservationRequest
{
    public string KilitToken { get; set; } = "";
    public string MasaId { get; set; } = "";
    public string SeansId { get; set; } = "";
    public string Tarih { get; set; } = "";
}

public class CheckInRequest
{
    public string? RezervasyonId { get; set; }
    public string QrKodEtiketi { get; set; } = "";
    public string? WifiSsid { get; set; }
}

public class CheckOutRequest
{
    public string RezervasyonId { get; set; } = "";
}

public class ReportFaultRequest
{
    public string Aciklama { get; set; } = "";
}

public class CreateAnnouncementRequest
{
    public string Baslik { get; set; } = "";
    public string Icerik { get; set; } = "";
    public string? SalonId { get; set; }
}

public class UpdatePenaltyRequest
{
    public int ToplamCezaPuani { get; set; }
    public bool AskiyiKaldir { get; set; }
}

public class UpdateDeskStatusRequest
{
    public string YeniDurum { get; set; } = "";
    public string? Gerekce { get; set; }
}

public class SalonInputModel
{
    public string SalonAdi { get; set; } = "";
    public string BlokKat { get; set; } = "";
    public int ToplamKapasite { get; set; } = 20;
    public bool SessizSalonMu { get; set; }
    public string AcilisSaati { get; set; } = "08:00";
    public string KapanisSaati { get; set; } = "23:00";
}

public class DeskInputModel
{
    public string SalonId { get; set; } = "";
    public string MasaKodu { get; set; } = "";
    public double KoordinatX { get; set; }
    public double KoordinatY { get; set; }
    public bool PrizVarMi { get; set; }
    public bool CamKenariMi { get; set; }
    public bool GrupMasasiMi { get; set; }
    public string Durum { get; set; } = "BOS";
    public string QrKodEtiketi { get; set; } = "";
}

public class SessionInputModel
{
    public string SeansAdi { get; set; } = "";
    public string BaslangicSaati { get; set; } = "09:00";
    public string BitisSaati { get; set; } = "12:00";
}
