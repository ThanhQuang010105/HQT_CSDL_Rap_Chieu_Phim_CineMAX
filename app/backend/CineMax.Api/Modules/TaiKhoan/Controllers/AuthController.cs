using System.Globalization;
using System.Security.Claims;
using CineMax.Api.Modules.TaiKhoan.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CineMax.Api.Modules.TaiKhoan.Controllers
{
    public record DangNhapRequest(string? TenDangNhap, string? MatKhau);

    [ApiController]
    [Route("api/auth")]
    public class AuthController(AuthService authService) : ControllerBase
    {
        // Claim riêng của CineMax (ngoài NameIdentifier, Name, Role).
        private const string ClaimCumRap = "cinemax:cum_rap";
        internal const string ClaimMaCumRap = "cinemax:ma_cum_rap";

        // TODO (khách hàng): POST /api/auth/khach-hang/login dùng cookie/scheme riêng.
        [HttpGet("ping")]
        public IActionResult Ping() => Ok(new { module = "Auth", ok = true });

        // POST /api/auth/nhan-vien/login  { tenDangNhap, matKhau }
        [HttpPost("nhan-vien/login")]
        public async Task<IActionResult> DangNhapNhanVien([FromBody] DangNhapRequest request)
        {
            var (ketQua, nguoiDung, thongBao) = authService.DangNhap(request.TenDangNhap, request.MatKhau);
            switch (ketQua)
            {
                case KetQuaDangNhap.TaiKhoanBiKhoa:
                    return StatusCode(StatusCodes.Status403Forbidden,
                        new { message = "Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên." });
                case KetQuaDangNhap.NgoaiCa:
                    return StatusCode(StatusCodes.Status403Forbidden, new { message = thongBao });
                case KetQuaDangNhap.DaNghiViec:
                    return StatusCode(StatusCodes.Status403Forbidden,
                        new { message = "Nhân viên đã nghỉ việc, không thể đăng nhập." });
                case KetQuaDangNhap.SaiThongTin:
                    return Unauthorized(new { message = "Tên đăng nhập hoặc mật khẩu không đúng." });
            }

            var claims = new List<Claim>
            {
                new(ClaimTypes.NameIdentifier, nguoiDung!.MaNhanVien.ToString(CultureInfo.InvariantCulture)),
                new(ClaimTypes.Name, nguoiDung.HoTen),
                new(ClaimTypes.Role, nguoiDung.VaiTro.ToString()),
            };
            if (nguoiDung.TenCumRap is not null) claims.Add(new Claim(ClaimCumRap, nguoiDung.TenCumRap));
            if (nguoiDung.MaCumRap is not null) claims.Add(new Claim(ClaimMaCumRap, nguoiDung.MaCumRap.Value.ToString(CultureInfo.InvariantCulture)));

            var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
            await HttpContext.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, new ClaimsPrincipal(identity));
            // Lưu ý: HttpContext.User của request này chưa có cookie mới, nên dựng kết quả từ nguoiDung.
            return Ok(DuLieuNguoiDung(nguoiDung.MaNhanVien, nguoiDung.HoTen, nguoiDung.VaiTro, nguoiDung.TenCumRap));
        }

        // POST /api/auth/logout
        [HttpPost("logout")]
        public async Task<IActionResult> DangXuat()
        {
            await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            return NoContent();
        }

        // GET /api/auth/me  -> 200 thông tin phiên hiện tại, 401 nếu chưa đăng nhập
        [Authorize]
        [HttpGet("me")]
        public IActionResult Me() => Ok(DuLieuNguoiDung(
            int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value, CultureInfo.InvariantCulture),
            User.FindFirst(ClaimTypes.Name)!.Value,
            Enum.Parse<VaiTro>(User.FindFirst(ClaimTypes.Role)!.Value),
            User.FindFirst(ClaimCumRap)?.Value));

        private static object DuLieuNguoiDung(int maNhanVien, string hoTen, VaiTro vaiTro, string? tenCumRap) => new
        {
            maNhanVien,
            hoTen,
            vaiTro = vaiTro.ToString(),
            tenVaiTro = AuthService.TenVaiTro(vaiTro),
            tenCumRap,
        };
    }
}
