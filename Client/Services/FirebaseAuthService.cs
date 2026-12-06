
using System.Net.Http.Json;
using System.Text.Json;

namespace StudyRoomReservation.Client.Services;

public class FirebaseAuthService
{
    private readonly HttpClient _http;
    private readonly IConfiguration _configuration;

    public FirebaseAuthService(HttpClient http, IConfiguration configuration)
    {
        _http = http;
        _configuration = configuration;
    }

    private string GetApiUrl(string relativePath)
    {
        var baseUrl = _configuration["ApiBaseUrl"];
        if (string.IsNullOrWhiteSpace(baseUrl))
            throw new InvalidOperationException("ApiBaseUrl is missing from configuration.");

        return $"{baseUrl.TrimEnd('/')}/{relativePath.TrimStart('/')}";
    }

    public async Task<JsonElement> RegisterAsync(string email, string password)
    {
        var apiKey = _configuration["Firebase:ApiKey"];

        if (string.IsNullOrWhiteSpace(apiKey))
            throw new InvalidOperationException("Firebase API key is missing.");

        var url = $"https://identitytoolkit.googleapis.com/v1/accounts:signUp?key={apiKey}";

        var request = new
        {
            email,
            password,
            returnSecureToken = true
        };

        var response = await _http.PostAsJsonAsync(url, request);
        var result = await response.Content.ReadFromJsonAsync<JsonElement>();

        if (!response.IsSuccessStatusCode)
        {
            var errorMessage = result
                .GetProperty("error")
                .GetProperty("message")
                .GetString();

            throw new Exception($"Firebase registration failed: {errorMessage}");
        }

        return result;
    }

    public async Task<string> VerifyTokenAsync(string idToken)
    {
        var request = new HttpRequestMessage(
            HttpMethod.Post,
            GetApiUrl("api/AuthTest/verify")
        );

        request.Headers.Authorization =
            new System.Net.Http.Headers.AuthenticationHeaderValue(
                "Bearer",
                idToken
            );

        var response = await _http.SendAsync(request);
        var result = await response.Content.ReadAsStringAsync();

        if (!response.IsSuccessStatusCode)
            throw new Exception($"Token verification failed: {result}");

        return result;
    }

    public async Task<JsonElement> LoginAsync(string email, string password)
    {
        var apiKey = _configuration["Firebase:ApiKey"];

        var url = $"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key={apiKey}";

        var request = new
        {
            email,
            password,
            returnSecureToken = true
        };

        var response = await _http.PostAsJsonAsync(url, request);
        var result = await response.Content.ReadFromJsonAsync<JsonElement>();

        if (!response.IsSuccessStatusCode)
        {
            var errorMessage = result
                .GetProperty("error")
                .GetProperty("message")
                .GetString();

            throw new Exception($"Firebase login failed: {errorMessage}");
        }

        return result;
    }

    public async Task<string> CompleteStudentRegistrationAsync(
        string idToken,
        string tcKimlikNo,
        string adSoyad,
        string ogrenciNo,
        string odaNo)
    {
        var request = new HttpRequestMessage(
            HttpMethod.Post,
            GetApiUrl("api/StudentRegistration")
        );

        request.Headers.Authorization =
            new System.Net.Http.Headers.AuthenticationHeaderValue(
                "Bearer",
                idToken
            );

        request.Content = JsonContent.Create(new
        {
            tcKimlikNo,
            adSoyad,
            ogrenciNo,
            odaNo
        });

        var response = await _http.SendAsync(request);
        var result = await response.Content.ReadAsStringAsync();

        if (!response.IsSuccessStatusCode)
            throw new Exception($"Student registration failed: {result}");

        return result;
    }
}
