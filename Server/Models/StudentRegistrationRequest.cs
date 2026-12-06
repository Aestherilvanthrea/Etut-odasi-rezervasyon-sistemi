namespace StudyRoomReservation.Server.Models;

public class StudentRegistrationRequest
{
    public string TcKimlikNo { get; set; } = "";
    public string AdSoyad { get; set; } = "";
    public string OgrenciNo { get; set; } = "";
    public string OdaNo { get; set; } = "";
}