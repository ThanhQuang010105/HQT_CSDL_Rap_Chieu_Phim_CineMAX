using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Security.Claims;
using CineMax.Api.Modules.TaiKhoan.Repositories;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.TaiKhoan.Controllers;

public sealed class DoiMatKhauRequest
{
    [Required, StringLength(100)] public string MatKhauHienTai { get; set; } = "";
    [Required, StringLength(ChinhSachMatKhau.DoDaiToiDa, MinimumLength = ChinhSachMatKhau.DoDaiToiThieu)]
    public string MatKhauMoi { get; set; } = "";
    [Required, StringLength(ChinhSachMatKhau.DoDaiToiDa), Compare(nameof(MatKhauMoi))]
    public string XacNhanMatKhau { get; set; } = "";
}

[ApiController]
[Authorize(AuthenticationSchemes = CookieAuthenticationDefaults.AuthenticationScheme)]
[Route("api/auth/nhan-vien/mat-khau")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class DoiMatKhauController(TaiKhoanRepository repository) : ControllerBase
{
    [HttpGet("chinh-sach")]
    public IActionResult ChinhSach() => Ok(new
    {
        doDaiToiThieu = ChinhSachMatKhau.DoDaiToiThieu,
        doDaiToiDa = ChinhSachMatKhau.DoDaiToiDa,
    });

    [HttpPut]
    [EnableRateLimiting("doi-mat-khau")]
    public async Task<IActionResult> Doi(DoiMatKhauRequest request, CancellationToken ct)
    {
        if (Request.Headers["Sec-Fetch-Site"].ToString() is "cross-site" or "same-site")
            return Forbid();
        if (request.MatKhauMoi == request.MatKhauHienTai)
            return BadRequest(new { field = "matKhauMoi", message = "Mật khẩu mới phải khác mật khẩu hiện tại." });
        var ma = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!, CultureInfo.InvariantCulture);
        if (!Guid.TryParse(User.FindFirstValue(AuthController.ClaimDauPhien), out var stamp))
            return Unauthorized();
        var hash = await repository.DocMatKhauCaNhanAsync(ma, stamp, ct);
        if (hash is null) return Conflict(new { message = "Tài khoản vừa thay đổi. Vui lòng đăng nhập lại." });
        var hasher = new PasswordHasher<string>();
        PasswordVerificationResult verified;
        try { verified = hasher.VerifyHashedPassword("", hash, request.MatKhauHienTai); }
        catch (FormatException) { verified = PasswordVerificationResult.Failed; }
        if (verified == PasswordVerificationResult.Failed)
            return BadRequest(new { field = "matKhauHienTai", message = "Mật khẩu hiện tại không đúng." });
        var moi = hasher.HashPassword("", request.MatKhauMoi);
        try
        {
            if (!await repository.DoiMatKhauCaNhanAsync(ma, stamp, hash, moi, ct))
                return Conflict(new { message = "Tài khoản vừa thay đổi. Vui lòng đăng nhập lại." });
        }
        catch (SqlException ex) when (ex.Number is 1205 or 1222)
        {
            return Conflict(new { message = "Tài khoản đang được cập nhật. Vui lòng thử lại." });
        }
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return Ok(new { message = "Đã đổi mật khẩu. Vui lòng đăng nhập lại.", yeuCauDangNhapLai = true });
    }
}
