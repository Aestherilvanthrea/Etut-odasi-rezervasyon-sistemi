using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.JSInterop;
using StudyRoomReservation.Client.Models;

namespace StudyRoomReservation.Client.Services;

public class AuthStateService
{
    private const string TokenStorageKey = "sr_id_token";
    private const string EmailStorageKey = "sr_user_email";

    private readonly IJSRuntime _js;
    private readonly HttpClient _http;
    private readonly IConfiguration _configuration;
    private bool _initialized;

    public AuthStateService(IJSRuntime js, HttpClient http, IConfiguration configuration)
    {
        _js = js;
        _http = http;
        _configuration = configuration;
    }

    public string? IdToken { get; private set; }
    public string? Email { get; private set; }
    public UserDto? User { get; private set; }
    public StudentDto? Student { get; private set; }

    public bool IsAuthenticated => !string.IsNullOrWhiteSpace(IdToken);
    public bool IsAdmin => string.Equals(User?.Rol, "Admin", StringComparison.OrdinalIgnoreCase);

    public event Action? OnChange;

    public async Task InitializeAsync()
    {
        if (_initialized) return;
        _initialized = true;

        try
        {
            var token = await _js.InvokeAsync<string?>("localStorage.getItem", TokenStorageKey);
            var email = await _js.InvokeAsync<string?>("localStorage.getItem", EmailStorageKey);
            if (!string.IsNullOrWhiteSpace(token))
            {
                IdToken = token;
                Email = email;
                await RefreshProfileAsync();
            }
        }
        catch
        {
            // Ignore storage access errors during startup
        }

        OnChange?.Invoke();
    }

    public async Task SetSessionAsync(string idToken, string email)
    {
        IdToken = idToken;
        Email = email;
        _initialized = true;

        await _js.InvokeVoidAsync("localStorage.setItem", TokenStorageKey, idToken);
        await _js.InvokeVoidAsync("localStorage.setItem", EmailStorageKey, email);

        await RefreshProfileAsync();
        OnChange?.Invoke();
    }

    public async Task RefreshProfileAsync()
    {
        if (string.IsNullOrWhiteSpace(IdToken)) return;

        var baseUrl = _configuration["ApiBaseUrl"];
        if (string.IsNullOrWhiteSpace(baseUrl)) return;

        try
        {
            var req = new HttpRequestMessage(HttpMethod.Get, $"{baseUrl.TrimEnd('/')}/api/Profile/me");
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", IdToken);
            var resp = await _http.SendAsync(req);

            if (resp.IsSuccessStatusCode)
            {
                var profile = await resp.Content.ReadFromJsonAsync<ProfileMeResponse>();
                User = profile?.User;
                Student = profile?.Student;
                OnChange?.Invoke();
            }
            else if ((int)resp.StatusCode == 401)
            {
                await LogoutAsync();
            }
        }
        catch
        {
            // Keep token if network/cold-start temporarily fails
        }
    }

    public async Task LogoutAsync()
    {
        IdToken = null;
        Email = null;
        User = null;
        Student = null;

        try
        {
            await _js.InvokeVoidAsync("localStorage.removeItem", TokenStorageKey);
            await _js.InvokeVoidAsync("localStorage.removeItem", EmailStorageKey);
        }
        catch
        {
            // Ignore
        }

        OnChange?.Invoke();
    }
}
