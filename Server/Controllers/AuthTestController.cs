
using FirebaseAdmin.Auth;
using Microsoft.AspNetCore.Mvc;

namespace StudyRoomReservation.Server.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthTestController : ControllerBase
{
    private readonly FirebaseAuth _firebaseAuth;

    public AuthTestController(FirebaseAuth firebaseAuth)
    {
        _firebaseAuth = firebaseAuth;
    }

    [HttpPost("verify")]
    public async Task<IActionResult> Verify()
    {
        var authorization = Request.Headers.Authorization.ToString();

        if (!authorization.StartsWith("Bearer "))
            return Unauthorized("Missing authentication token.");

        var token = authorization.Substring("Bearer ".Length);

        try
        {
            var decodedToken = await _firebaseAuth.VerifyIdTokenAsync(token);

            return Ok(new
            {
                Message = "Token verified successfully.",
                UserId = decodedToken.Uid,
                Email = decodedToken.Claims.GetValueOrDefault("email")
            });
        }
        catch (FirebaseAuthException)
        {
            return Unauthorized("Invalid authentication token.");
        }
    }
}
