namespace StudyRoomReservation.Server.Models;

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
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
}

public class CheckOutRequest
{
    public string RezervasyonId { get; set; } = "";
}

public class UpdateDeskStatusRequest
{
    public string YeniDurum { get; set; } = "";
    public string? Gerekce { get; set; }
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
