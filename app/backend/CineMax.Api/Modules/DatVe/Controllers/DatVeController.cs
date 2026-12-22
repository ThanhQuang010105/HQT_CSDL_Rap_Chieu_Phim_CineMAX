using CineMax.Api.Modules.DatVe.DTOs;
using CineMax.Api.Modules.DatVe.Repositories;
using CineMax.Api.Modules.DatVe.Services;
using CineMax.Api.Modules.TaiKhoan.Controllers;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace CineMax.Api.Modules.DatVe.Controllers;

[ApiController]
[Route("api/datve")]
public sealed class DatVeController(DatVeService service, ThanhToanOnlineRepository thanhToan) : ControllerBase
{
    // Kiểm tra nhanh: GET /api/datve/ping
    [HttpGet("ping")]
    public IActionResult Ping([FromServices] IConfiguration configuration) => Ok(new { module = "DatVe", ok = true, moPhongHetHan = configuration.GetValue<bool>("DatVe:ChoPhepMoPhongHetHan") });

    [HttpGet("suat-chieu")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> DocDanhSachSuatMoBan(
        [FromQuery] int? maCumRap,
        [FromQuery] int? maPhim,
        CancellationToken cancellationToken) =>
        Ok(await service.DocDanhSachSuatMoBanAsync(maCumRap, maPhim, cancellationToken));

    [HttpGet("suat-chieu/{maSuatChieu:int}/so-do-ghe")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> DocSuatVaSoDoGhe(int maSuatChieu, CancellationToken cancellationToken)
    {
        var ketQua = await service.DocSuatVaSoDoGheAsync(maSuatChieu, cancellationToken);
        if (string.Equals(ketQua.MaKetQua, "KHONG_TIM_THAY_SUAT", StringComparison.Ordinal))
            return NotFound(new { maKetQua = ketQua.MaKetQua, message = "Không tìm thấy suất chiếu." });

        return Ok(ketQua);
    }

    [Authorize(AuthenticationSchemes = AuthController.CustomerScheme)]
    [HttpGet("the-uu-dai")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> DocTheUuDai(CancellationToken cancellationToken)
    {
        if (!GuestBookingTokenHelper.LayMaKhachHangTuUser(User, out var maKhachHang))
            return Forbid();

        return Ok(await service.DocTheUuDaiConHieuLucAsync(maKhachHang, cancellationToken));
    }

    // Hỗ trợ cả khách đã đăng nhập (cookie cinemax.kh) lẫn khách vãng lai online.
    [HttpPost("phieu")]
    public async Task<IActionResult> TaoPhieuDat(
        [FromBody] TaoPhieuDatRequest request,
        CancellationToken cancellationToken)
    {
        int? maKhachHang = null;
        var auth = await HttpContext.AuthenticateAsync(AuthController.CustomerScheme);
        if (auth.Succeeded && GuestBookingTokenHelper.LayMaKhachHangTuUser(auth.Principal, out var id))
            maKhachHang = id;

        if (request is not null && request.YeuCauDangNhap && maKhachHang is null)
            return Unauthorized(new { maKetQua = "CHUA_DANG_NHAP", message = "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại." });

        string? guestToken = null;
        byte[]? guestTokenHash = null;
        if (maKhachHang is null)
            (guestToken, guestTokenHash) = GuestBookingTokenHelper.TaoTokenMoi();

        var ketQua = await service.TaoPhieuDatOnlineAsync(maKhachHang, request, cancellationToken, guestTokenHash);
        var maKetQua = ketQua.MaKetQua;
        if (string.Equals(maKetQua, "OK", StringComparison.Ordinal)
            && guestToken is not null
            && ketQua.PhieuDat is not null)
        {
            Response.Cookies.Append(
                GuestBookingTokenHelper.TenCookie(ketQua.PhieuDat.MaDatVe),
                GuestBookingTokenHelper.DongGoiCookie(ketQua.PhieuDat.MaDatVe, guestToken),
                new CookieOptions
                {
                    HttpOnly = true,
                    SameSite = SameSiteMode.Lax,
                    Secure = Request.IsHttps,
                    Path = "/api", // Đăng ký liên kết phiếu cũng cần xác thực ở /api/auth.
                    MaxAge = TimeSpan.FromMinutes(30),
                    IsEssential = true
                });
        }

        return maKetQua switch
        {
            "OK" => Ok(ketQua),
            "GHE_DA_CO_NGUOI" => Conflict(new
            {
                maKetQua,
                cacGheTrung = ketQua.CacGheTrung,
                message = ketQua.CacGheTrung is { Count: > 0 }
                    ? $"Ghế {string.Join(", ", ketQua.CacGheTrung)} vừa được người khác giữ hoặc đã bán. Vui lòng chọn ghế khác."
                    : "Một hoặc nhiều ghế bạn chọn không còn trống. Vui lòng tải lại sơ đồ ghế."
            }),
            "GHE_BAO_TRI" => Conflict(new
            {
                maKetQua,
                cacGheTrung = ketQua.CacGheTrung,
                message = ketQua.CacGheTrung is { Count: > 0 }
                    ? $"Ghế {string.Join(", ", ketQua.CacGheTrung)} đang bảo trì, không thể đặt."
                    : "Có ghế đang bảo trì, không thể đặt."
            }),
            "VUOT_HAN_MUC_VE" => Conflict(new
            {
                maKetQua,
                soVeDaDatHomNay = ketQua.SoVeDaDatHomNay,
                veToiDaMoiNgay = ketQua.VeToiDaMoiNgay,
                message = ketQua.SoVeDaDatHomNay is int daDat && ketQua.VeToiDaMoiNgay is int toiDa
                    ? $"Bạn đã đặt {daDat}/{toiDa} vé cho ngày chiếu đã chọn. Mỗi khách được đặt tối đa {toiDa} vé Online cho ngày chiếu này."
                    : "Số vé Online vượt quá hạn mức cho ngày chiếu đã chọn."
            }),
            "SUAT_DA_DONG_BAN" => Conflict(new { maKetQua, message = "Suất chiếu đã đóng bán (phải đặt trước giờ chiếu ít nhất 15 phút)." }),
            "SUAT_DA_HUY" => Conflict(new { maKetQua, message = "Suất chiếu đã bị hủy." }),
            "PHONG_BAO_TRI" => Conflict(new { maKetQua, message = "Phòng chiếu hiện đang bảo trì." }),
            "EMAIL_DA_CO_TAI_KHOAN" => Conflict(new { maKetQua, message = "Email này đã thuộc về một tài khoản CineMax. Vui lòng đăng nhập để đặt vé." }),
            "EMAIL_DA_DUOC_SU_DUNG" => Conflict(new { maKetQua, message = "Email này đã được dùng với số điện thoại khác. Vui lòng kiểm tra lại." }),
            "THU_LAI" => Conflict(new { maKetQua, message = "Hệ thống đang xử lý nhiều yêu cầu cùng lúc. Vui lòng thử lại." }),
            "TAI_KHOAN_BI_KHOA" => StatusCode(StatusCodes.Status403Forbidden, new { maKetQua, message = "Tài khoản của bạn đang bị khóa, không thể đặt vé." }),
            "KHONG_CO_QUYEN" => StatusCode(StatusCodes.Status403Forbidden, new { maKetQua, message = "Bạn không có quyền thực hiện thao tác này." }),
            "KHONG_TIM_THAY_SUAT" => NotFound(new { maKetQua, message = "Không tìm thấy suất chiếu." }),
            "KHONG_TIM_THAY_KHACH_HANG" => NotFound(new { maKetQua, message = "Không tìm thấy thông tin khách hàng." }),
            "THE_UU_DAI_KHONG_HOP_LE" => BadRequest(new { maKetQua, message = "Thẻ ưu đãi không tồn tại, đã hết hạn hoặc không thuộc tài khoản của bạn." }),
            "GHE_KHONG_HOP_LE" => BadRequest(new { maKetQua, cacGheTrung = ketQua.CacGheTrung, message = "Ghế chọn không thuộc phòng của suất chiếu này." }),
            "THONG_TIN_KHACH_KHONG_HOP_LE" => BadRequest(new { maKetQua, message = "Vui lòng nhập đầy đủ họ tên và số điện thoại hợp lệ (10 chữ số bắt đầu bằng 0)." }),
            "DU_LIEU_KHONG_HOP_LE" => BadRequest(new { maKetQua, message = "Vui lòng chọn suất chiếu và ít nhất một ghế hợp lệ (không trùng ghế)." }),
            _ => Problem("Không thể lập phiếu đặt vé.")
        };
    }

    [HttpPut("phieu/{maDatVe:int}/ghe/{maGhe:int}")]
    public async Task<IActionResult> CapNhatGheGiu(int maDatVe, int maGhe,
        [FromBody] CapNhatGheGiuRequest request, CancellationToken ct)
    {
        if (maDatVe <= 0 || maGhe <= 0 || request.Giu is null)
            return BadRequest(new { maKetQua = "DU_LIEU_KHONG_HOP_LE", message = "Vui lòng chọn ghế và thao tác giữ hoặc trả ghế." });
        var (khach, token, coPhien) = await GuestBookingTokenHelper.DocPhienHienTaiAsync(HttpContext, maDatVe);
        if (request.YeuCauDangNhap && khach is null) return Unauthorized();
        if (khach is null && token is null) return coPhien ? Forbid() : Unauthorized();
        var result = await thanhToan.SuaKhiChuaThuAsync(maDatVe, khach, token,
            new KetQuaTaoPhieuDat("KHONG_CO_QUYEN"), new KetQuaTaoPhieuDat("PHIEU_DANG_THANH_TOAN"),
            () => service.CapNhatGheGiuAsync(maDatVe, maGhe, request.Giu.Value, khach, token, ct), ct);
        var code = result.MaKetQua;
        if (code is "OK" or "DA_HUY") return Ok(result);
        if (code == "KHONG_CO_QUYEN") return Forbid();
        var message = code switch
        {
            "GHE_DA_CO_NGUOI" => "Ghế vừa được người khác giữ. Vui lòng chọn ghế khác.",
            "PHIEU_DANG_THANH_TOAN" => "Phiếu đang thanh toán, không thể thay đổi ghế.",
            "DA_CO_MON_KEM" => "Phiếu đã xác nhận bắp nước. Vui lòng hủy phiếu trước khi chọn lại ghế.",
            "VUOT_HAN_MUC_VE" => "Số vé Online vượt quá hạn mức cho ngày chiếu đã chọn.",
            "PHIEU_HET_HAN" => "Phiếu giữ ghế đã hết hạn hoặc không còn hiệu lực.",
            "PHIEU_DA_THANH_TOAN" => "Phiếu đã thanh toán, không thể thay đổi ghế.",
            "SUAT_DA_DONG_BAN" => "Suất chiếu đã đóng bán.",
            "THE_UU_DAI_KHONG_HOP_LE" => "Thẻ ưu đãi không còn hiệu lực.",
            _ => "Không thể thay đổi ghế. Vui lòng tải lại sơ đồ và thử lại."
        };
        return Conflict(new { maKetQua = code, cacGheTrung = result.CacGheTrung, message });
    }

    // Khách vãng lai bổ sung thông tin nhận vé tại Bước 3 (xác minh đúng phiên đã tạo phiếu qua cookie cinemax.kh.phieu).
    [HttpPut("phieu/{maDatVe:int}/khach-vang-lai")]
    public async Task<IActionResult> CapNhatKhachVangLaiPhieuDat(
        int maDatVe,
        [FromBody] CapNhatKhachVangLaiRequest request,
        CancellationToken cancellationToken)
    {
        var (maKhachHang, tokenHash, _) = await GuestBookingTokenHelper.DocPhienHienTaiAsync(HttpContext, maDatVe);
        if (maKhachHang is not null || tokenHash is null)
            return StatusCode(StatusCodes.Status403Forbidden,
                new { maKetQua = "KHONG_CO_QUYEN", message = "Phiên của bạn không có quyền cập nhật thông tin người nhận cho phiếu này." });

        var ketQua = await thanhToan.SuaKhiChuaThuAsync(maDatVe, null, tokenHash,
            new KetQuaTaoPhieuDat("KHONG_CO_QUYEN"), new KetQuaTaoPhieuDat("PHIEU_DANG_THANH_TOAN"),
            () => service.CapNhatKhachVangLaiPhieuDatAsync(maDatVe, tokenHash, request, cancellationToken), cancellationToken);
        var maKetQua = ketQua.MaKetQua;
        return maKetQua switch
        {
            "OK" => Ok(ketQua),
            "PHIEU_DANG_THANH_TOAN" => Conflict(new { maKetQua, message = "Phiếu đang xử lý thanh toán. Bạn không thể đổi thông tin nhận vé." }),
            "PHIEU_HET_HAN" => Conflict(new { maKetQua, message = "Phiếu giữ chỗ đã hết hạn hoặc không còn ở trạng thái đang giữ chỗ." }),
            "VUOT_HAN_MUC_VE" => Conflict(new
            {
                maKetQua,
                soVeDaDatHomNay = ketQua.SoVeDaDatHomNay,
                veToiDaMoiNgay = ketQua.VeToiDaMoiNgay,
                message = ketQua.SoVeDaDatHomNay is int daDat && ketQua.VeToiDaMoiNgay is int toiDa
                    ? $"Số điện thoại này đã đặt {daDat}/{toiDa} vé cho ngày chiếu đã chọn. Mỗi khách được đặt tối đa {toiDa} vé Online cho ngày chiếu này."
                    : "Số vé Online vượt quá hạn mức cho ngày chiếu đã chọn."
            }),
            "EMAIL_DA_CO_TAI_KHOAN" => Conflict(new { maKetQua, message = "Email này đã thuộc về một tài khoản CineMax. Vui lòng đăng nhập để đặt vé." }),
            "EMAIL_DA_DUOC_SU_DUNG" => Conflict(new { maKetQua, message = "Email này đã được dùng với số điện thoại khác. Vui lòng kiểm tra lại." }),
            "THU_LAI" => Conflict(new { maKetQua, message = "Hệ thống đang xử lý nhiều yêu cầu cùng lúc. Vui lòng thử lại." }),
            "TAI_KHOAN_BI_KHOA" => StatusCode(StatusCodes.Status403Forbidden, new { maKetQua, message = "Tài khoản này đang bị khóa, không thể đặt vé." }),
            "KHONG_CO_QUYEN" => StatusCode(StatusCodes.Status403Forbidden, new { maKetQua, message = "Không thể cập nhật thông tin vãng lai cho phiếu này." }),
            "KHONG_TIM_THAY_PHIEU" => NotFound(new { maKetQua, message = "Không tìm thấy phiếu đặt vé." }),
            "THONG_TIN_KHACH_KHONG_HOP_LE" => BadRequest(new { maKetQua, message = "Vui lòng nhập đầy đủ họ tên và số điện thoại hợp lệ (10 chữ số bắt đầu bằng 0)." }),
            _ => Problem("Không thể cập nhật thông tin người nhận vé.")
        };
    }

    [Authorize(AuthenticationSchemes = AuthController.CustomerScheme)]
    [HttpGet("phieu/dang-giu")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> PhieuDangGiu(CancellationToken ct)
    {
        if (!GuestBookingTokenHelper.LayMaKhachHangTuUser(User, out var id)) return Forbid();
        return Ok(await ThanhToanOnlineRepository.DocMaPhieuDangGiuAsync(id, ct));
    }

    // Tra cứu trên web cần cả phiên gốc và số đã lưu ở bước 3. Không đưa SĐT vào URL.
    [HttpPost("phieu/{maDatVe:int}/tra-cuu-ve")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> TraCuuVeVangLai(int maDatVe, [FromBody] TraCuuVeVangLaiRequest request, CancellationToken ct)
    {
        var (khach, token, coPhien) = await GuestBookingTokenHelper.DocPhienHienTaiAsync(HttpContext, maDatVe);
        if (!coPhien) return Unauthorized();
        if (khach != null || token == null) return Forbid();
        if (request.DienThoai is not { Length: 10 } sdt || sdt[0] != '0' || !sdt.All(char.IsAsciiDigit))
            return BadRequest(new { message = "Số điện thoại cần có 10 chữ số và bắt đầu bằng 0." });

        var kq = await service.DocChiTietPhieuDatAsync(maDatVe, null, token, ct);
        if (kq.MaKetQua != "OK" || kq.PhieuDat is null || kq.PhieuDat.DienThoai != sdt)
            return Forbid();
        return Ok(await BoSungDoiSoatAsync(kq.PhieuDat, null, token, ct));
    }

    [HttpGet("phieu/{maDatVe:int}")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> DocChiTietPhieuDat(int maDatVe, CancellationToken cancellationToken, [FromQuery] bool yeuCauDangNhap = false)
    {
        var (maKhachHang, guestTokenHash, coCookiePhien) =
            await GuestBookingTokenHelper.DocPhienHienTaiAsync(HttpContext, maDatVe);

        if (yeuCauDangNhap && maKhachHang is null)
            return Unauthorized(new { maKetQua = "CHUA_DANG_NHAP" });
        if (maKhachHang is null && guestTokenHash is null)
            return coCookiePhien ? Forbid() : Unauthorized();

        var ketQua = await service.DocChiTietPhieuDatAsync(maDatVe, maKhachHang, guestTokenHash, cancellationToken);
        return ketQua.MaKetQua switch
        {
            "OK" when ketQua.PhieuDat is { } phieu => Ok(await BoSungDoiSoatAsync(
                phieu, maKhachHang, guestTokenHash, cancellationToken)),
            "KHONG_CO_QUYEN" => Forbid(),
            "KHONG_TIM_THAY_PHIEU" => NotFound(new { maKetQua = ketQua.MaKetQua, message = "Không tìm thấy phiếu đặt vé." }),
            _ => Problem("Không thể đọc chi tiết phiếu đặt vé.")
        };
    }

    // Cả GET chi tiết và POST tra cứu F5 chỉ đọc biên nhận sau khi xác minh chủ phiếu.
    private async Task<ChiTietPhieuDatDto> BoSungDoiSoatAsync(
        ChiTietPhieuDatDto phieu, int? maKhachHang, byte[]? token, CancellationToken ct)
    {
        if (phieu.TrangThaiPhieu != "Đang giữ chỗ") return phieu;
        return phieu with { ChoDoiSoat = await thanhToan.ChoDoiSoatAsync(
            phieu.MaDatVe, maKhachHang, token, ct) };
    }
}
