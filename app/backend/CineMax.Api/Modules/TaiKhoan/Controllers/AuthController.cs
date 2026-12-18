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
        // Scheme cookie riêng cho khách hàng (không đổi default scheme của nhân viên).
        public const string CustomerScheme = "CineMax.KhachHang";

        // Claim riêng của CineMax (ngoài NameIdentifier, Name, Role).
        private const string ClaimCumRap = "cinemax:cum_rap";
        internal const string ClaimMaCumRap = "cinemax:ma_cum_rap";
        internal const string ClaimMaPhanCong = "cinemax:ma_phan_cong";
        internal const string ClaimDauPhien = "cinemax:dau_phien";
        internal const string ClaimTenDangNhap = "cinemax:ten_dang_nhap";
        private const string ClaimDienThoai = "cinemax:dien_thoai";
        private const string ClaimEmail = "cinemax:email";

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
            if (nguoiDung.MaPhanCong is int maPhanCong) claims.Add(new Claim(ClaimMaPhanCong, maPhanCong.ToString(CultureInfo.InvariantCulture)));
            claims.Add(new Claim(ClaimDauPhien, nguoiDung.DauPhienTaiKhoan.ToString()));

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

        // POST /api/auth/khach-hang/login  { tenDangNhap, matKhau }
        [HttpPost("khach-hang/login")]
        public async Task<IActionResult> DangNhapKhachHang([FromBody] DangNhapRequest request, CancellationToken cancellationToken)
        {
            var (ketQua, khachHang) = await authService.DangNhapKhachHangAsync(request.TenDangNhap, request.MatKhau, cancellationToken);
            if (ketQua == KetQuaDangNhap.TaiKhoanBiKhoa)
                return StatusCode(StatusCodes.Status403Forbidden,
                    new { message = "Tài khoản khách hàng đã bị khóa. Vui lòng liên hệ quầy hỗ trợ." });
            if (ketQua != KetQuaDangNhap.ThanhCong || khachHang is null)
                return Unauthorized(new { message = "Tên đăng nhập hoặc mật khẩu không đúng." });

            var claims = new List<Claim>
            {
                new(ClaimTypes.NameIdentifier, khachHang.MaKhachHang.ToString(CultureInfo.InvariantCulture)),
                new(ClaimTypes.Name, khachHang.HoTen),
                new(ClaimTenDangNhap, khachHang.TenDangNhap),
                new(ClaimDauPhien, khachHang.DauPhien),
            };
            if (khachHang.DienThoai is not null) claims.Add(new Claim(ClaimDienThoai, khachHang.DienThoai));
            if (khachHang.Email is not null) claims.Add(new Claim(ClaimEmail, khachHang.Email));

            var identity = new ClaimsIdentity(claims, CustomerScheme);
            await HttpContext.SignInAsync(CustomerScheme, new ClaimsPrincipal(identity));
            return Ok(DuLieuKhachHang(khachHang.MaKhachHang, khachHang.HoTen, khachHang.TenDangNhap, khachHang.DienThoai, khachHang.Email));
        }

        // POST /api/auth/khach-hang/logout
        [HttpPost("khach-hang/logout")]
        public async Task<IActionResult> DangXuatKhachHang()
        {
            await HttpContext.SignOutAsync(CustomerScheme);
            return NoContent();
        }

        // GET /api/auth/khach-hang/me -> 200 thông tin phiên khách hàng, 401 nếu chưa đăng nhập
        [Authorize(AuthenticationSchemes = CustomerScheme)]
        [HttpGet("khach-hang/me")]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        public IActionResult MeKhachHang() => Ok(DuLieuKhachHang(
            int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value, CultureInfo.InvariantCulture),
            User.FindFirst(ClaimTypes.Name)!.Value,
            User.FindFirst(ClaimTenDangNhap)?.Value ?? string.Empty,
            User.FindFirst(ClaimDienThoai)?.Value,
            User.FindFirst(ClaimEmail)?.Value));

        private static object DuLieuNguoiDung(int maNhanVien, string hoTen, VaiTro vaiTro, string? tenCumRap) => new
        {
            maNhanVien,
            hoTen,
            vaiTro = vaiTro.ToString(),
            tenVaiTro = AuthService.TenVaiTro(vaiTro),
            tenCumRap,
        };

        private static object DuLieuKhachHang(int maKhachHang, string hoTen, string tenDangNhap, string? dienThoai, string? email) => new
        {
            maKhachHang,
            hoTen,
            tenDangNhap,
            dienThoai,
            email,
        };
    }
}
