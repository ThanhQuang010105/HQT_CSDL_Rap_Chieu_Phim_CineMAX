using CineMax.Api.Modules.DatVe.Controllers;
using CineMax.Api.Modules.TaiKhoan.Controllers;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace CineMax.UnitTests.DatVe;

public sealed class TraCuuHoanTests
{
    [Theory]
    [InlineData(true, 12)]
    [InlineData(false, 13)]
    public async Task TuChoiCookieHetHanHoacCuaPhieuKhacTruocKhiTraCong(bool hetHan, int id)
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddAuthentication().AddCookie(AuthController.CustomerScheme);
        await using var provider = services.BuildServiceProvider();
        var context = new DefaultHttpContext { RequestServices = provider };
        var protection = new EphemeralDataProtectionProvider();
        var signer = protection.CreateProtector("datve.hoan-tre.v1").ToTimeLimitedDataProtector();
        var quyen = """{"Phieu":12,"Hd":8,"ThamChieu":"ONLINE-12-8","YeuCau":"req-1"}""";
        var token = signer.Protect(quyen, DateTimeOffset.UtcNow.AddDays(hetHan ? -1 : 30));
        context.Request.Headers.Cookie = $"cinemax.kh.hoan.{id}={token}";

        // Không khởi tạo cổng hoặc kết nối SQL. Bằng chứng không hợp lệ phải bị loại ngay.
        var controller = new TraCuuHoanController(protection, null!)
        {
            ControllerContext = new ControllerContext { HttpContext = context }
        };
        var result = await controller.Tra(id, new TraHoanRequest("0900000001"), CancellationToken.None);
        Assert.Equal(403, Assert.IsType<StatusCodeResult>(result).StatusCode);
    }
}
