using Google.Cloud.Firestore;
using StudyRoomReservation.Server.Services;
using FirebaseAdmin;
using FirebaseAdmin.Auth;
using Google.Apis.Auth.OAuth2;

var builder = WebApplication.CreateBuilder(args);

var port = Environment.GetEnvironmentVariable("PORT");
if (!string.IsNullOrEmpty(port))
{
    builder.WebHost.UseUrls($"http://0.0.0.0:{port}");
}

var extraOrigins = (Environment.GetEnvironmentVariable("CORS_ALLOWED_ORIGINS") ?? string.Empty)
    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
    .Select(o => o.TrimEnd('/'));

var allowedOrigins = new HashSet<string>(
    new[]
    {
        "https://etut-7145f.web.app",
        "https://etut-7145f.firebaseapp.com",
        "http://localhost:5129"
    }.Concat(extraOrigins),
    StringComparer.OrdinalIgnoreCase);

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowClient", policy =>
    {
        policy.SetIsOriginAllowed(origin =>
                allowedOrigins.Contains(origin) ||
                (Uri.TryCreate(origin, UriKind.Absolute, out var uri) &&
                 uri.Scheme == Uri.UriSchemeHttps &&
                 (uri.Host.EndsWith(".pages.dev", StringComparison.OrdinalIgnoreCase) ||
                  uri.Host.EndsWith(".workers.dev", StringComparison.OrdinalIgnoreCase))))
              .AllowAnyHeader()
              .AllowAnyMethod();
    });
});

var projectId = builder.Configuration["Firebase:ProjectId"]
    ?? throw new InvalidOperationException("Firebase Project ID is missing.");

var credentialsJson = Environment.GetEnvironmentVariable("FIREBASE_CREDENTIALS_JSON");
var credential = !string.IsNullOrWhiteSpace(credentialsJson)
    ? CredentialFactory.FromJson<ServiceAccountCredential>(credentialsJson).ToGoogleCredential()
    : GoogleCredential.GetApplicationDefault();

var firebaseApp = FirebaseApp.Create(new AppOptions
{
    Credential = credential,
    ProjectId = projectId
});

builder.Services.AddSingleton(FirebaseAuth.GetAuth(firebaseApp));

builder.Services.AddSingleton(_ => new FirestoreDbBuilder
{
    ProjectId = projectId,
    Credential = credential
}.Build());

builder.Services.AddScoped<FirestoreService>();
builder.Services.AddScoped<AuthHelper>();
builder.Services.AddScoped<DatabaseSeedService>();
builder.Services.AddSingleton<NoShowBackgroundService>();
builder.Services.AddHostedService(sp => sp.GetRequiredService<NoShowBackgroundService>());

builder.Services.AddControllers();
builder.Services.AddOpenApi();

var app = builder.Build();
app.UseCors("AllowClient");
app.UseExceptionHandler(errorApp =>
{
    errorApp.Run(async context =>
    {
        context.Response.StatusCode = StatusCodes.Status500InternalServerError;
        context.Response.ContentType = "application/json";
        await context.Response.WriteAsJsonAsync(new { Message = "Sunucu hatası oluştu. Lütfen tekrar deneyin." });
    });
});

using (var scope = app.Services.CreateScope())
{
    var seeder = scope.ServiceProvider.GetRequiredService<DatabaseSeedService>();
    await seeder.SeedIfEmptyAsync();
}

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseAuthorization();

app.MapControllers();
app.MapMethods("/health", new[] { "GET", "HEAD" }, () => Results.Ok(new { status = "ok" }));

app.Run();
