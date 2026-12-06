using StudyRoomReservation.Server.Services;

namespace StudyRoomReservation.Tests;

public class TimeHelperTests
{
    [Theory]
    [InlineData("2026-12-06", "08:00", 2026, 12, 6, 8, 0)]
    [InlineData("2026-12-06", "14:00", 2026, 12, 6, 14, 0)]
    [InlineData("2026-12-06", "20:00", 2026, 12, 6, 20, 0)]
    [InlineData("2026-01-01", "22:00", 2026, 1, 1, 22, 0)]
    public void TryParseSessionDateTime_ValidInputs_ReturnsExpectedTurkeyDateTime(
        string tarih,
        string saat,
        int expectedYear,
        int expectedMonth,
        int expectedDay,
        int expectedHour,
        int expectedMinute)
    {
        var ok = TimeHelper.TryParseSessionDateTime(tarih, saat, out var result);

        Assert.True(ok);
        Assert.Equal(new DateTime(expectedYear, expectedMonth, expectedDay, expectedHour, expectedMinute, 0), result);
    }

    [Theory]
    [InlineData("", "08:00")]
    [InlineData("06-12-2026", "08:00")]
    [InlineData("2026/12/06", "08:00")]
    [InlineData("2026-02-30", "08:00")]
    [InlineData("gecersiz", "08:00")]
    [InlineData("2026-12-06", "")]
    [InlineData("2026-12-06", "8:00")]
    [InlineData("2026-12-06", "24:00")]
    [InlineData("2026-12-06", "10:60")]
    [InlineData("2026-12-06", "invalid")]
    public void TryParseSessionDateTime_InvalidInputs_ReturnsFalse(string tarih, string saat)
    {
        var ok = TimeHelper.TryParseSessionDateTime(tarih, saat, out _);

        Assert.False(ok);
    }

    [Fact]
    public void ToUtcFromTurkey_ConvertsTrtToUtcWithThreeHourOffset()
    {
        var turkeyTime = new DateTime(2026, 12, 6, 8, 0, 0);

        var utcTime = TimeHelper.ToUtcFromTurkey(turkeyTime);

        Assert.Equal(DateTimeKind.Utc, utcTime.Kind);
        Assert.Equal(new DateTime(2026, 12, 6, 5, 0, 0, DateTimeKind.Utc), utcTime);
    }

    [Fact]
    public void TodayString_And_CurrentWeekMondayString_ReturnValidConsistentDates()
    {
        var todayStr = TimeHelper.TodayString();
        var mondayStr = TimeHelper.CurrentWeekMondayString();

        Assert.True(DateOnly.TryParseExact(todayStr, "yyyy-MM-dd", out var today));
        Assert.True(DateOnly.TryParseExact(mondayStr, "yyyy-MM-dd", out var monday));
        Assert.Equal(DayOfWeek.Monday, monday.DayOfWeek);

        var dayDiff = today.DayNumber - monday.DayNumber;
        Assert.InRange(dayDiff, 0, 6);
    }
}
