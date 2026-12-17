using System.Globalization;
using System.Security.Cryptography;
using System.Text.Json;
using CineMax.Api.Core.ThanhToan;
using CineMax.Api.Modules.DatVe.Repositories;
using CineMax.Api.Modules.DatVe.Services;
using CineMax.Api.Modules.TaiKhoan.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace CineMax.Api.Modules.DatVe.Controllers;

public sealed record TraHoanRequest(string? DienThoai);
public sealed record ChuanBiHoanRequest(string? MaYeuCau);

[ApiController]
[Route("api/datve/hoan-tre")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class TraCuuHoanController(IDataProtectionProvider protection, ICongThanhToan cong) : ControllerBase
{
    private sealed record QuyenDoc(int Phieu, int Hd, string ThamChieu, string YeuCau);
    private readonly ITimeLimitedDataProtector baoVe = protection.CreateProtector("datve.hoan-tre.v1").ToTimeLimitedDataProtector();
    private static readonly TimeSpan Han = TimeSpan.FromDays(30);
    private static string Ten(int id) => "cinemax.kh.hoan." + id.ToString(CultureInfo.InvariantCulture);

    [Authorize(AuthenticationSchemes = AuthController.CustomerScheme)]
    [HttpGet]
    public async Task<IActionResult> LichSu(CancellationToken ct)
    {
        if (!GuestBookingTokenHelper.LayMaKhachHangTuUser(User, out var id)) return StatusCode(403);
        return Ok(await ThanhToanOnlineRepository.HoanAsync(ct, khach: id));
    }

    // Phản hồi riêng trước khi thu để mất phản hồi thanh toán không làm mất quyền đọc.
    [HttpPost("{id:int}/chuan-bi")]
    public async Task<IActionResult> ChuanBi(int id, ChuanBiHoanRequest yc, CancellationToken ct)
    {
        var (kh, token, _) = await GuestBookingTokenHelper.DocPhienHienTaiAsync(HttpContext, id);
        if (kh != null || token == null) return StatusCode(403);
        if (yc.MaYeuCau is not { Length: > 0 and <= 50 } ma ||
            !ma.All(c => char.IsAsciiLetterOrDigit(c) || c is '-' or '_')) return BadRequest();
        var phieu = await ThanhToanOnlineRepository.ThamChieuKhachAsync(id, token, ct);
        if (phieu is not { } p) return StatusCode(403);
        var thu = await cong.TimTheoThamChieuAsync(p.ThamChieu, ct);
        // Gọi lại khi cổng đã thu không cấp mới hay kéo dài quyền tra cứu.
        if (thu != null) return thu.MaYeuCau == ma ? NoContent() : Conflict();
        var quyen = new QuyenDoc(id, p.Hd, p.ThamChieu, ma);
        var path = "/api/datve/hoan-tre/" + id.ToString(CultureInfo.InvariantCulture);
        Response.Cookies.Append(Ten(id), baoVe.Protect(JsonSerializer.Serialize(quyen), Han),
            new CookieOptions { Path = path, HttpOnly = true, SameSite = SameSiteMode.Lax, Secure = Request.IsHttps, MaxAge = Han });
        return NoContent();
    }

    [EnableRateLimiting("ho-so-khach")]
    [HttpPost("{id:int}")]
    public async Task<IActionResult> Tra(int id, TraHoanRequest yc, CancellationToken ct)
    {
        var (kh, _, _) = await GuestBookingTokenHelper.DocPhienHienTaiAsync(HttpContext, id);
        if (kh != null || Request.Cookies[Ten(id)] is not { } cookie ||
            yc.DienThoai is not { Length: 10 } sdt || !sdt.All(char.IsAsciiDigit)) return StatusCode(403);
        QuyenDoc? doc;
        try { doc = JsonSerializer.Deserialize<QuyenDoc>(baoVe.Unprotect(cookie)); }
        catch (CryptographicException) { return StatusCode(403); }
        if (doc == null || doc.Phieu != id) return StatusCode(403);
        var thu = await cong.TimTheoThamChieuAsync(doc.ThamChieu, ct);
        if (thu == null || thu.MaThamChieu != doc.ThamChieu || thu.MaHoaDon != doc.Hd || thu.MaYeuCau != doc.YeuCau)
            return StatusCode(403);
        var ds = await ThanhToanOnlineRepository.HoanAsync(ct, phieu: id, hoaDon: doc.Hd, giaoDich: thu.MaGiaoDich, sdt: sdt);
        return ds.Count == 1 && ds[0].SoTienDaThu == thu.SoTienDaThu && ds[0].PhuongThuc == thu.PhuongThuc
            ? Ok(ds) : StatusCode(403);
    }
}
