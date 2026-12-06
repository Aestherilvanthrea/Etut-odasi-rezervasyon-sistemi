using FirebaseAdmin.Auth;
using Microsoft.AspNetCore.Mvc;
using StudyRoomReservation.Server.Models;

namespace StudyRoomReservation.Server.Services;

public class AuthContext
{
    public string UserId { get; set; } = "";
    public string Email { get; set; } = "";
    public Kullanici? User { get; set; }
}

public class AuthHelper
{
    private readonly FirebaseAuth _firebaseAuth;
    private readonly FirestoreService _firestoreService;

    public AuthHelper(FirebaseAuth firebaseAuth, FirestoreService firestoreService)
    {
        _firebaseAuth = firebaseAuth;
        _firestoreService = firestoreService;
    }

    public async Task<(AuthContext? Context, IActionResult? Error)> VerifyUserAsync(HttpRequest request)
    {
        var authorization = request.Headers.Authorization.ToString();
        if (string.IsNullOrWhiteSpace(authorization) || !authorization.StartsWith("Bearer "))
        {
            return (null, new UnauthorizedObjectResult(new { Message = "Missing authentication token." }));
        }

        var token = authorization["Bearer ".Length..].Trim();
        if (string.IsNullOrWhiteSpace(token))
        {
            return (null, new UnauthorizedObjectResult(new { Message = "Missing authentication token." }));
        }

        try
        {
            var decodedToken = await _firebaseAuth.VerifyIdTokenAsync(token);
            var userId = decodedToken.Uid;
            var email = decodedToken.Claims.GetValueOrDefault("email")?.ToString() ?? "";
            var user = await _firestoreService.GetAsync<Kullanici>("kullanicilar", userId);

            return (new AuthContext
            {
                UserId = userId,
                Email = email,
                User = user
            }, null);
        }
        catch (FirebaseAuthException)
        {
            return (null, new UnauthorizedObjectResult(new { Message = "Invalid authentication token." }));
        }
    }

    public async Task<(AuthContext? Context, IActionResult? Error)> VerifyAdminAsync(HttpRequest request)
    {
        var (ctx, error) = await VerifyUserAsync(request);
        if (error != null)
            return (null, error);

        if (ctx!.User == null || (!string.Equals(ctx.User.Rol, "Admin", StringComparison.OrdinalIgnoreCase) &&
                                 !string.Equals(ctx.User.Rol, "Yonetici", StringComparison.OrdinalIgnoreCase)))
        {
            return (null, new ObjectResult(new { Message = "Admin privileges required." }) { StatusCode = 403 });
        }

        return (ctx, null);
    }
}
