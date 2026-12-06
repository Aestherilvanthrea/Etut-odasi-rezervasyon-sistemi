namespace StudyRoomReservation.Server.Services;

public static class TimeHelper
{
    private static readonly TimeZoneInfo TurkeyTimeZone = GetTurkeyTimeZone();

    private static TimeZoneInfo GetTurkeyTimeZone()
    {
        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById("Turkey Standard Time");
        }
        catch
        {
            try
            {
                return TimeZoneInfo.FindSystemTimeZoneById("Europe/Istanbul");
            }
            catch
            {
                return TimeZoneInfo.CreateCustomTimeZone("TRT", TimeSpan.FromHours(3), "Turkey Time", "Turkey Time");
            }
        }
    }

    public static DateTime NowTurkey()
    {
        return TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, TurkeyTimeZone);
    }

    public static string TodayString()
    {
        return NowTurkey().ToString("yyyy-MM-dd");
    }

    public static string CurrentWeekMondayString()
    {
        var today = NowTurkey().Date;
        int diff = (7 + (today.DayOfWeek - DayOfWeek.Monday)) % 7;
        return today.AddDays(-diff).ToString("yyyy-MM-dd");
    }

    public static bool TryParseSessionDateTime(string tarih, string saat, out DateTime turkeyDateTime)
    {
        turkeyDateTime = default;
        if (!DateOnly.TryParseExact(tarih, "yyyy-MM-dd", out var date))
            return false;
        if (!TimeOnly.TryParseExact(saat, "HH:mm", out var time))
            return false;

        turkeyDateTime = date.ToDateTime(time);
        return true;
    }

    public static DateTime ToUtcFromTurkey(DateTime turkeyDateTime)
    {
        var unspecified = DateTime.SpecifyKind(turkeyDateTime, DateTimeKind.Unspecified);
        return TimeZoneInfo.ConvertTimeToUtc(unspecified, TurkeyTimeZone);
    }
}
