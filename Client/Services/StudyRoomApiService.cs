using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using StudyRoomReservation.Client.Models;

namespace StudyRoomReservation.Client.Services;

public class StudyRoomApiService
{
    private readonly HttpClient _http;
    private readonly IConfiguration _configuration;
    private readonly AuthStateService _authState;

    public StudyRoomApiService(HttpClient http, IConfiguration configuration, AuthStateService authState)
    {
        _http = http;
        _configuration = configuration;
        _authState = authState;
    }

    private string BuildUrl(string relativePath)
    {
        var baseUrl = _configuration["ApiBaseUrl"];
        if (string.IsNullOrWhiteSpace(baseUrl))
            throw new InvalidOperationException("ApiBaseUrl is missing from configuration.");

        return $"{baseUrl.TrimEnd('/')}/{relativePath.TrimStart('/')}";
    }

    private async Task<T> SendAsync<T>(HttpMethod method, string relativePath, object? body = null, bool requireAuth = true)
    {
        var request = new HttpRequestMessage(method, BuildUrl(relativePath));

        if (requireAuth)
        {
            if (string.IsNullOrWhiteSpace(_authState.IdToken))
                throw new InvalidOperationException("Please sign in first.");

            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _authState.IdToken);
        }

        if (body != null)
        {
            request.Content = JsonContent.Create(body);
        }

        var response = await _http.SendAsync(request);
        if (!response.IsSuccessStatusCode)
        {
            var raw = await response.Content.ReadAsStringAsync();
            throw new Exception(ExtractErrorMessage(raw, (int)response.StatusCode));
        }

        var result = await response.Content.ReadFromJsonAsync<T>();
        if (result == null)
            throw new Exception("Empty response from server.");

        return result;
    }

    private static string ExtractErrorMessage(string raw, int statusCode)
    {
        if (string.IsNullOrWhiteSpace(raw))
            return $"Request failed with status {statusCode}.";

        try
        {
            using var doc = JsonDocument.Parse(raw);
            if (doc.RootElement.TryGetProperty("message", out var msg) ||
                doc.RootElement.TryGetProperty("Message", out msg))
            {
                return msg.GetString() ?? raw;
            }
        }
        catch
        {
            // Fallback to raw text
        }

        return raw;
    }

    // Public / Student endpoints
    public Task<List<SeansDto>> GetSessionsAsync() =>
        SendAsync<List<SeansDto>>(HttpMethod.Get, "api/sessions", requireAuth: false);

    public Task<List<SalonSummaryDto>> GetSalonsAsync(string? tarih = null, string? seansId = null)
    {
        var query = new List<string>();
        if (!string.IsNullOrWhiteSpace(tarih)) query.Add($"tarih={Uri.EscapeDataString(tarih)}");
        if (!string.IsNullOrWhiteSpace(seansId)) query.Add($"seansId={Uri.EscapeDataString(seansId)}");
        var qs = query.Count > 0 ? "?" + string.Join("&", query) : "";
        return SendAsync<List<SalonSummaryDto>>(HttpMethod.Get, $"api/Salons{qs}", requireAuth: false);
    }

    public Task<List<DeskStatusDto>> GetDesksAsync(
        string salonId,
        string? seansId = null,
        string? tarih = null,
        bool? priz = null,
        bool? camKenari = null,
        bool? grup = null)
    {
        var query = new List<string>();
        if (!string.IsNullOrWhiteSpace(seansId)) query.Add($"seansId={Uri.EscapeDataString(seansId)}");
        if (!string.IsNullOrWhiteSpace(tarih)) query.Add($"tarih={Uri.EscapeDataString(tarih)}");
        if (priz == true) query.Add("priz=true");
        if (camKenari == true) query.Add("camKenari=true");
        if (grup == true) query.Add("grup=true");
        var qs = query.Count > 0 ? "?" + string.Join("&", query) : "";
        return SendAsync<List<DeskStatusDto>>(HttpMethod.Get, $"api/Salons/{salonId}/desks{qs}", requireAuth: false);
    }

    public Task<List<DuyuruDto>> GetAnnouncementsAsync() =>
        SendAsync<List<DuyuruDto>>(HttpMethod.Get, "api/Profile/announcements", requireAuth: false);

    public Task<ProfileMeResponse> GetMyProfileAsync() =>
        SendAsync<ProfileMeResponse>(HttpMethod.Get, "api/Profile/me");

    public Task<List<CezaKaydiDto>> GetMyPenaltiesAsync() =>
        SendAsync<List<CezaKaydiDto>>(HttpMethod.Get, "api/Profile/penalties");

    public Task<List<RezervasyonDto>> GetMyReservationsAsync() =>
        SendAsync<List<RezervasyonDto>>(HttpMethod.Get, "api/Reservations/my");

    public Task<LockDeskResponse> LockDeskAsync(LockDeskRequest req) =>
        SendAsync<LockDeskResponse>(HttpMethod.Post, "api/Reservations/lock", req);

    public Task<ApiMessageResponse> ConfirmReservationAsync(ConfirmReservationRequest req) =>
        SendAsync<ApiMessageResponse>(HttpMethod.Post, "api/Reservations/confirm", req);

    public Task<ApiMessageResponse> CancelReservationAsync(string id) =>
        SendAsync<ApiMessageResponse>(HttpMethod.Delete, $"api/Reservations/{id}");

    public Task<ApiMessageResponse> StartBreakAsync(string id) =>
        SendAsync<ApiMessageResponse>(HttpMethod.Post, $"api/Reservations/{id}/break");

    public Task<ApiMessageResponse> ExtendReservationAsync(string id) =>
        SendAsync<ApiMessageResponse>(HttpMethod.Post, $"api/Reservations/{id}/extend");

    public Task<ApiMessageResponse> CheckInAsync(CheckInRequest req) =>
        SendAsync<ApiMessageResponse>(HttpMethod.Post, "api/checkin", req);

    public Task<ApiMessageResponse> CheckOutAsync(CheckOutRequest req) =>
        SendAsync<ApiMessageResponse>(HttpMethod.Post, "api/checkout", req);

    public Task<ApiMessageResponse> ReportFaultAsync(string deskId, ReportFaultRequest req) =>
        SendAsync<ApiMessageResponse>(HttpMethod.Post, $"api/Salons/desks/{deskId}/report-fault", req);

    // Admin endpoints
    public Task<ApiMessageResponse> CreateSalonAsync(SalonInputModel model) =>
        SendAsync<ApiMessageResponse>(HttpMethod.Post, "api/Admin/salons", model);

    public Task<ApiMessageResponse> UpdateSalonAsync(string id, SalonInputModel model) =>
        SendAsync<ApiMessageResponse>(HttpMethod.Put, $"api/Admin/salons/{id}", model);

    public Task<ApiMessageResponse> DeleteSalonAsync(string id) =>
        SendAsync<ApiMessageResponse>(HttpMethod.Delete, $"api/Admin/salons/{id}");

    public Task<ApiMessageResponse> CreateDeskAsync(DeskInputModel model) =>
        SendAsync<ApiMessageResponse>(HttpMethod.Post, "api/Admin/desks", model);

    public Task<ApiMessageResponse> DeleteDeskAsync(string id) =>
        SendAsync<ApiMessageResponse>(HttpMethod.Delete, $"api/Admin/desks/{id}");

    public Task<ApiMessageResponse> UpdateDeskStatusAsync(string id, UpdateDeskStatusRequest req) =>
        SendAsync<ApiMessageResponse>(HttpMethod.Put, $"api/Admin/desks/{id}/status", req);

    public Task<ApiMessageResponse> CreateSessionAsync(SessionInputModel model) =>
        SendAsync<ApiMessageResponse>(HttpMethod.Post, "api/Admin/sessions", model);

    public Task<ApiMessageResponse> DeleteSessionAsync(string id) =>
        SendAsync<ApiMessageResponse>(HttpMethod.Delete, $"api/Admin/sessions/{id}");

    public Task<SistemAyarlariDto> GetSettingsAsync() =>
        SendAsync<SistemAyarlariDto>(HttpMethod.Get, "api/Admin/settings");

    public Task<ApiMessageResponse> UpdateSettingsAsync(SistemAyarlariDto settings) =>
        SendAsync<ApiMessageResponse>(HttpMethod.Put, "api/Admin/settings", settings);

    public Task<List<AdminStudentDto>> GetStudentsAsync() =>
        SendAsync<List<AdminStudentDto>>(HttpMethod.Get, "api/Admin/students");

    public Task<ApiMessageResponse> UpdateStudentPenaltyAsync(string id, UpdatePenaltyRequest req) =>
        SendAsync<ApiMessageResponse>(HttpMethod.Put, $"api/Admin/students/{id}/penalty", req);

    public Task<ApiMessageResponse> CreateAnnouncementAsync(CreateAnnouncementRequest req) =>
        SendAsync<ApiMessageResponse>(HttpMethod.Post, "api/Admin/announcements", req);

    public Task<ApiMessageResponse> DeleteAnnouncementAsync(string id) =>
        SendAsync<ApiMessageResponse>(HttpMethod.Delete, $"api/Admin/announcements/{id}");

    public Task<List<ArizaBildirimiDto>> GetFaultsAsync() =>
        SendAsync<List<ArizaBildirimiDto>>(HttpMethod.Get, "api/Admin/faults");

    public Task<ApiMessageResponse> ResolveFaultAsync(string id) =>
        SendAsync<ApiMessageResponse>(HttpMethod.Put, $"api/Admin/faults/{id}/resolve");

    public Task<OccupancyReportDto> GetOccupancyReportAsync(string? baslangic = null, string? bitis = null)
    {
        var query = new List<string>();
        if (!string.IsNullOrWhiteSpace(baslangic)) query.Add($"baslangic={Uri.EscapeDataString(baslangic)}");
        if (!string.IsNullOrWhiteSpace(bitis)) query.Add($"bitis={Uri.EscapeDataString(bitis)}");
        var qs = query.Count > 0 ? "?" + string.Join("&", query) : "";
        return SendAsync<OccupancyReportDto>(HttpMethod.Get, $"api/Admin/reports/occupancy{qs}");
    }

    public Task<ApiMessageResponse> RunNoShowCheckAsync() =>
        SendAsync<ApiMessageResponse>(HttpMethod.Post, "api/Admin/run-noshow-check");

    public Task<ApiMessageResponse> SeedDatabaseAsync() =>
        SendAsync<ApiMessageResponse>(HttpMethod.Post, "api/Admin/seed");
}
