using System.Collections.Concurrent;
using System.Text.Json;
using System.Text.Json.Nodes;

var builder = WebApplication.CreateBuilder(args);
builder.WebHost.UseUrls(Environment.GetEnvironmentVariable("ASPNETCORE_URLS") ?? "http://localhost:5177");
builder.Services.AddSingleton<StateStore>();
var app = builder.Build();

app.UseDefaultFiles();
app.UseStaticFiles();
app.MapGet("/api/health", () => Results.Ok(new { status = "ok" }));
app.MapPost("/api/auth/login", (LoginRequest input) =>
{
    var key = input.Username.Trim().ToLowerInvariant();
    var user = DemoUsers.All.FirstOrDefault(x => x.Username == key && x.Password == input.Password);
    if (user is null) return (IResult)Results.Json(new { message = "Kullanıcı adı veya şifre hatalı." }, statusCode: 401);
    return Results.Ok(new { user = new { user.Id, user.Role, user.Username, user.Name, user.Initials, user.StudentNo, user.Block, user.StaffNo, user.Title } });
});
app.MapGet("/api/state", async (StateStore store) =>
{
    var state = await store.ReadAsync();
    if (state is null) return (IResult)Results.NoContent();
    return Results.Json(state);
});
app.MapPut("/api/state", async (JsonObject state, StateStore store) =>
{
    // UI session data belongs to this browser; shared bookings and admin changes are persisted by the server.
    state.Remove("currentUser");
    state.Remove("authSecurity");
    await store.WriteAsync(state);
    return Results.NoContent();
});
app.MapFallbackToFile("index.html");
app.Run();

record LoginRequest(string Username, string Password);
record DemoUser(string Id, string Role, string Username, string Password, string Name, string Initials,
    string? StudentNo = null, string? Block = null, string? StaffNo = null, string? Title = null);
static class DemoUsers
{
    public static readonly DemoUser[] All =
    [
        new("stu-1", "student", "240710666", "123456", "Nisanur Gündüz", "NG", "240710666", "A Blok · Oda 204"),
        new("stu-2", "student", "250710061", "123456", "Sümeyye Kazan", "SK", "250710061", "A Blok · Oda 112"),
        new("stu-3", "student", "250710033", "123456", "Furkan Samet Çayır", "FÇ", "250710033", "B Blok · Oda 308"),
        new("admin-1", "admin", "gorevli", "admin123", "Yurt Görevlisi", "YG", StaffNo: "GÖREV-01", Title: "A-B-C Blok Salon Sorumlusu")
    ];
}
sealed class StateStore(IWebHostEnvironment env)
{
    private readonly SemaphoreSlim _gate = new(1, 1);
    private string FilePath => Path.Combine(env.ContentRootPath, "data", "state.json");
    public async Task<JsonObject?> ReadAsync()
    {
        await _gate.WaitAsync();
        try
        {
            if (!File.Exists(FilePath)) return null;
            return JsonNode.Parse(await File.ReadAllTextAsync(FilePath)) as JsonObject;
        }
        finally { _gate.Release(); }
    }
    public async Task WriteAsync(JsonObject state)
    {
        await _gate.WaitAsync();
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(FilePath)!);
            var temp = FilePath + ".tmp";
            await File.WriteAllTextAsync(temp, state.ToJsonString(new JsonSerializerOptions { WriteIndented = true }));
            File.Move(temp, FilePath, true);
        }
        finally { _gate.Release(); }
    }
}
