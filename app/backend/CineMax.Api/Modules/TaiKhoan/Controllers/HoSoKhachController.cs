using System.Security.Claims;
using CineMax.Api.Modules.DatVe.Services;
using CineMax.Api.Modules.TaiKhoan.Repositories;
using CineMax.Api.Modules.TaiKhoan.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace CineMax.Api.Modules.TaiKhoan.Controllers;

[ApiController]
[Route("api/auth/khach-hang")]
[EnableRateLimiting("ho-so-khach")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class HoSoKhachController(HoSoKhachService service, TaiKhoanRepository repository) : ControllerBase
{
    private async Task<TaiKhoanKhachHang?> ChuPhienAsync(CancellationToken ct)
    {
        var auth = await HttpContext.AuthenticateAsync(AuthController.CustomerScheme);
        var ten = auth.Principal?.FindFirstValue(AuthController.ClaimTenDangNhap);
        if (ten is null || !GuestBookingTokenHelper.LayMaKhachHangTuUser(auth.Principal, out var id)) return null;
        var kh = await repository.LayKhachHangTheoTenDangNhapAsync(ten, ct);
        return kh is { TrangThaiTaiKhoan: "Hoạt động" } && kh.MaKhachHang == id &&
            KhachHangDto.TaoDau(kh.MatKhauMaHoa) == auth.Principal?.FindFirstValue(AuthController.ClaimDauPhien)
            ? kh : null;
    }

    [HttpPost("otp")]
    public async Task<IActionResult> Gui(YeuCauMa yc, CancellationToken ct)
    {
        var kh = yc.MucDich == "ho-so" ? await ChuPhienAsync(ct) : null;
        var kq = await service.GuiAsync(yc, kh, ct);
        return kq == "OK" ? Ok(new { message = "Nếu email hợp lệ, mã sẽ được gửi. Hãy kiểm tra hộp thư hoặc thử lại sau 60 giây." }) : Loi(kq);
    }

    [HttpPost("dang-ky")]
    public async Task<IActionResult> DangKy(HoSoKhach yc, CancellationToken ct)
    {
        if (yc.MaKhachHang.HasValue) return StatusCode(403);
        var (_, token, _) = await GuestBookingTokenHelper.DocPhienHienTaiAsync(HttpContext, yc.MaDatVe ?? 0);
        if (yc.MaDatVe.HasValue && token is null) return StatusCode(403);
        var kq = await service.LuuAsync(yc, null, token, ct);
        return kq == "OK" ? NoContent() : Loi(kq);
    }

    [Authorize(AuthenticationSchemes = AuthController.CustomerScheme)]
    [HttpPut("ho-so")]
    public async Task<IActionResult> CapNhat(HoSoKhach yc, CancellationToken ct)
    {
        var kh = await ChuPhienAsync(ct);
        if (kh is null) return Unauthorized();
        if (yc.MaKhachHang.HasValue && yc.MaKhachHang != kh.MaKhachHang ||
            yc.TenDangNhap != null && yc.TenDangNhap != kh.TenDangNhap || yc.MaDatVe.HasValue) return StatusCode(403);
        return await KetThucAsync(await service.LuuAsync(yc, kh, null, ct));
    }

    [Authorize(AuthenticationSchemes = AuthController.CustomerScheme)]
    [HttpPost("doi-mat-khau")]
    public async Task<IActionResult> Doi(MatKhauKhach yc, CancellationToken ct)
    {
        var kh = await ChuPhienAsync(ct);
        if (kh is null) return Unauthorized();
        if (yc.MaKhachHang.HasValue && yc.MaKhachHang != kh.MaKhachHang) return StatusCode(403);
        return await KetThucAsync(await service.DoiAsync(yc, kh, ct));
    }

    [HttpPost("quen-mat-khau")]
    public async Task<IActionResult> DatLai(MatKhauKhach yc, CancellationToken ct)
    {
        if (yc.MaKhachHang.HasValue) return StatusCode(403);
        var kq = await service.DoiAsync(yc, null, ct);
        return kq == "OK" ? NoContent() : Loi(kq);
    }

    private async Task<IActionResult> KetThucAsync(string kq)
    {
        if (kq != "OK") return Loi(kq);
        await HttpContext.SignOutAsync(AuthController.CustomerScheme);
        return NoContent();
    }

    private ObjectResult Loi(string kq)
    {
        var (status, message) = kq switch
        {
            "KHONG_CO_QUYEN" => (403, "Phiên hiện tại không có quyền liên kết phiếu này."),
            "CHUA_CO_EMAIL" => (503, "Chưa gửi được email xác minh. Vui lòng thử lại sau."),
            "PHIEN_DA_DOI" => (401, "Phiên đã thay đổi. Vui lòng đăng nhập lại."),
            "SAI_MA" => (400, "Mã xác minh không đúng hoặc đã hết hạn."),
            "MAT_KHAU_MOI" => (400, "Dùng mật khẩu mới từ 8 đến 100 ký tự và nhập lại trùng khớp."),
            "SAI_MAT_KHAU" => (400, "Mật khẩu hiện tại không đúng."),
            "CAN_XAC_MINH" => (409, "Có hồ sơ vãng lai. Vui lòng liên hệ quầy nếu không thể xác minh toàn bộ lịch sử."),
            "TRUNG_THONG_TIN" => (409, "Tên đăng nhập, email hoặc số điện thoại đã được sử dụng."),
            "THU_LAI" => (409, "Hệ thống đang bận. Vui lòng thử lại."),
            _ => (400, "Hãy kiểm tra lại thông tin đã nhập.")
        };
        return StatusCode(status, new { maKetQua = kq, message });
    }
}
