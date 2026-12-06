using Microsoft.AspNetCore.Components.Web;
using Microsoft.AspNetCore.Components.WebAssembly.Hosting;
using StudyRoomReservation.Client;
using StudyRoomReservation.Client.Services;

var builder = WebAssemblyHostBuilder.CreateDefault(args);

builder.RootComponents.Add<App>("#app");
builder.RootComponents.Add<HeadOutlet>("head::after");

builder.Services.AddScoped(sp => new HttpClient
{
    BaseAddress = new Uri(builder.HostEnvironment.BaseAddress)
});

builder.Services.AddScoped<FirebaseAuthService>();
builder.Services.AddScoped<AuthStateService>();
builder.Services.AddScoped<StudyRoomApiService>();

await builder.Build().RunAsync();