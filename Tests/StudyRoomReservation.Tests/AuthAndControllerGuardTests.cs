using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using StudyRoomReservation.Server.Controllers;
using StudyRoomReservation.Server.Models;
using StudyRoomReservation.Server.Services;

namespace StudyRoomReservation.Tests;

public class AuthAndControllerGuardTests
{
    private static void AttachHttpContext(ControllerBase controller, string? authorizationHeader = null)
    {
        var httpContext = new DefaultHttpContext();
        if (authorizationHeader is not null)
        {
            httpContext.Request.Headers.Authorization = authorizationHeader;
        }

        controller.ControllerContext = new ControllerContext
        {
            HttpContext = httpContext
        };
    }

    private static AuthHelper CreateAuthHelper() => new(null!, null!);

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("Basic dXNlcjpwYXNz")]
    [InlineData("Bearer ")]
    [InlineData("Bearer    ")]
    public async Task AuthHelper_VerifyUserAsync_MissingOrMalformedHeader_Returns401(string? header)
    {
        var authHelper = CreateAuthHelper();
        var httpContext = new DefaultHttpContext();
        if (header is not null)
        {
            httpContext.Request.Headers.Authorization = header;
        }

        var (context, error) = await authHelper.VerifyUserAsync(httpContext.Request);

        Assert.Null(context);
        var unauthorized = Assert.IsType<UnauthorizedObjectResult>(error);
        Assert.Equal(StatusCodes.Status401Unauthorized, unauthorized.StatusCode);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("Basic abc")]
    [InlineData("Bearer   ")]
    public async Task AuthHelper_VerifyAdminAsync_MissingOrMalformedHeader_Returns401(string? header)
    {
        var authHelper = CreateAuthHelper();
        var httpContext = new DefaultHttpContext();
        if (header is not null)
        {
            httpContext.Request.Headers.Authorization = header;
        }

        var (context, error) = await authHelper.VerifyAdminAsync(httpContext.Request);

        Assert.Null(context);
        var unauthorized = Assert.IsType<UnauthorizedObjectResult>(error);
        Assert.Equal(StatusCodes.Status401Unauthorized, unauthorized.StatusCode);
    }

    [Theory]
    [InlineData("", "Test Ogrenci", "20260001", "A-101")]
    [InlineData("12345678901", "", "20260001", "A-101")]
    [InlineData("12345678901", "Test Ogrenci", "", "A-101")]
    [InlineData("12345678901", "Test Ogrenci", "20260001", "   ")]
    public async Task StudentRegistrationController_Register_MissingRequiredFields_Returns400(
        string tc,
        string adSoyad,
        string ogrenciNo,
        string odaNo)
    {
        var controller = new StudentRegistrationController(null!, null!);
        AttachHttpContext(controller);

        var result = await controller.Register(new StudentRegistrationRequest
        {
            TcKimlikNo = tc,
            AdSoyad = adSoyad,
            OgrenciNo = ogrenciNo,
            OdaNo = odaNo
        });

        var badRequest = Assert.IsType<BadRequestObjectResult>(result);
        Assert.Equal(StatusCodes.Status400BadRequest, badRequest.StatusCode);
    }

    [Fact]
    public async Task StudentRegistrationController_Register_ValidFieldsWithoutBearerToken_Returns401()
    {
        var controller = new StudentRegistrationController(null!, null!);
        AttachHttpContext(controller);

        var result = await controller.Register(new StudentRegistrationRequest
        {
            TcKimlikNo = "12345678901",
            AdSoyad = "Test Ogrenci",
            OgrenciNo = "20260001",
            OdaNo = "A-101"
        });

        var unauthorized = Assert.IsType<UnauthorizedObjectResult>(result);
        Assert.Equal(StatusCodes.Status401Unauthorized, unauthorized.StatusCode);
    }

    [Fact]
    public async Task AuthTestController_Verify_WithoutBearerToken_Returns401()
    {
        var controller = new AuthTestController(null!);
        AttachHttpContext(controller);

        var result = await controller.Verify();

        Assert.IsType<UnauthorizedObjectResult>(result);
    }

    [Fact]
    public async Task ReservationsController_AllProtectedEndpoints_RequireAuthentication()
    {
        var controller = new ReservationsController(null!, CreateAuthHelper());
        AttachHttpContext(controller);

        Assert.IsType<UnauthorizedObjectResult>(await controller.GetMyReservations());
        Assert.IsType<UnauthorizedObjectResult>(await controller.LockDesk(new LockDeskRequest()));
        Assert.IsType<UnauthorizedObjectResult>(await controller.ConfirmReservation(new ConfirmReservationRequest()));
        Assert.IsType<UnauthorizedObjectResult>(await controller.CancelReservation("res_1"));
        Assert.IsType<UnauthorizedObjectResult>(await controller.StartBreak("res_1"));
        Assert.IsType<UnauthorizedObjectResult>(await controller.ExtendReservation("res_1", "seans_2"));
    }

    [Fact]
    public async Task CheckInController_AllProtectedEndpoints_RequireAuthentication()
    {
        var controller = new CheckInController(null!, CreateAuthHelper());
        AttachHttpContext(controller);

        Assert.IsType<UnauthorizedObjectResult>(await controller.CheckIn(new CheckInRequest()));
        Assert.IsType<UnauthorizedObjectResult>(await controller.CheckOut(new CheckOutRequest()));
    }

    [Fact]
    public async Task ProfileAndSalonsControllers_ProtectedEndpoints_RequireAuthentication()
    {
        var profileController = new ProfileController(CreateAuthHelper(), null!);
        AttachHttpContext(profileController);

        Assert.IsType<UnauthorizedObjectResult>(await profileController.GetMe());
        Assert.IsType<UnauthorizedObjectResult>(await profileController.GetMyPenalties());

        var salonsController = new SalonsController(null!, CreateAuthHelper());
        AttachHttpContext(salonsController);

        Assert.IsType<UnauthorizedObjectResult>(
            await salonsController.ReportFault("masa_a01", new ReportFaultRequest { Aciklama = "Priz arızalı" }));
    }

    [Fact]
    public async Task AdminController_AllAdminEndpoints_RejectUnauthenticatedRequests()
    {
        var controller = new AdminController(null!, CreateAuthHelper(), null!, null!);
        AttachHttpContext(controller);

        Assert.IsType<UnauthorizedObjectResult>(await controller.CreateSalon(new Salon()));
        Assert.IsType<UnauthorizedObjectResult>(await controller.UpdateSalon("s1", new Salon()));
        Assert.IsType<UnauthorizedObjectResult>(await controller.DeleteSalon("s1"));
        Assert.IsType<UnauthorizedObjectResult>(await controller.CreateDesk(new Masa()));
        Assert.IsType<UnauthorizedObjectResult>(await controller.UpdateDesk("d1", new Masa()));
        Assert.IsType<UnauthorizedObjectResult>(await controller.DeleteDesk("d1"));
        Assert.IsType<UnauthorizedObjectResult>(await controller.UpdateDeskStatus("d1", new UpdateDeskStatusRequest()));
        Assert.IsType<UnauthorizedObjectResult>(await controller.CreateSession(new Seans()));
        Assert.IsType<UnauthorizedObjectResult>(await controller.DeleteSession("seans_1"));
        Assert.IsType<UnauthorizedObjectResult>(await controller.GetSettings());
        Assert.IsType<UnauthorizedObjectResult>(await controller.UpdateSettings(new SistemAyarlari()));
        Assert.IsType<UnauthorizedObjectResult>(await controller.GetStudents());
        Assert.IsType<UnauthorizedObjectResult>(await controller.UpdateStudentPenalty("u1", new UpdatePenaltyRequest()));
        Assert.IsType<UnauthorizedObjectResult>(await controller.CreateAnnouncement(new CreateAnnouncementRequest()));
        Assert.IsType<UnauthorizedObjectResult>(await controller.DeleteAnnouncement("a1"));
        Assert.IsType<UnauthorizedObjectResult>(await controller.GetFaultReports());
        Assert.IsType<UnauthorizedObjectResult>(await controller.ResolveFault("f1"));
        Assert.IsType<UnauthorizedObjectResult>(await controller.GetOccupancyReport(null, null));
        Assert.IsType<UnauthorizedObjectResult>(await controller.RunNoShowCheck());
        Assert.IsType<UnauthorizedObjectResult>(await controller.SeedDatabase());
    }
}
