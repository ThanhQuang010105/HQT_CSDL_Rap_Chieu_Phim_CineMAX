using CineMax.Api.Modules.DatVe.DTOs;
using CineMax.Api.Modules.DatVe.Repositories;
using CineMax.Api.Modules.DatVe.Services;
using Microsoft.AspNetCore.Mvc;

namespace CineMax.Api.Modules.DatVe.Controllers;

[ApiController]
[Route("api/datve")]
public sealed class DichVuKemVeController(DichVuKemVeService service, ThanhToanOnlineRepository thanhToan) : ControllerBase
{
    [HttpGet("suat-chieu/{maSuatChieu:int}/dich-vu")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> DocDanhMucMonTheoSuat(int maSuatChieu, CancellationToken cancellationToken)
    {
        var ketQua = await service.DocDanhMucMonTheoSuatAsync(maSuatChieu, cancellationToken);
        return ketQua.MaKetQua switch
        {
            "OK" => Ok(ketQua),
            "KHONG_TIM_THAY_SUAT" => NotFound(new { maKetQua = ketQua.MaKetQua, message = "Không tìm thấy suất chiếu." }),
            "SUAT_DA_HUY" => Conflict(new { maKetQua = ketQua.MaKetQua, message = "Suất chiếu đã bị hủy." }),
            "PHONG_BAO_TRI" => Conflict(new { maKetQua = ketQua.MaKetQua, message = "Phòng chiếu hiện đang bảo trì." }),
            "SUAT_DA_DONG_BAN" => Conflict(new { maKetQua = ketQua.MaKetQua, message = "Suất chiếu đã đóng bán." }),
            _ => Problem("Không thể tải danh mục bắp nước.")
        };
    }

    // Hỗ trợ cả thành viên (cookie cinemax.kh) lẫn khách vãng lai (cookie cinemax.kh.phieu).
    [HttpPost("phieu/{maDatVe:int}/dich-vu")]
    public async Task<IActionResult> ThemMonKemVe(
        int maDatVe,
        [FromBody] ThemMonKemVeRequest? request,
        CancellationToken cancellationToken)
    {
        var (maKhachHang, guestTokenHash, _) =
            await GuestBookingTokenHelper.DocPhienHienTaiAsync(HttpContext, maDatVe);

        if (request is not null && request.YeuCauDangNhap && maKhachHang is null)
            return Unauthorized(new { maKetQua = "CHUA_DANG_NHAP", message = "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại." });

        if (maKhachHang is null && guestTokenHash is null)
        {
            return StatusCode(StatusCodes.Status403Forbidden,
                new { maKetQua = "KHONG_CO_QUYEN", message = "Phiên của bạn không có quyền thêm bắp nước cho phiếu đặt vé này." });
        }

        var ketQua = await thanhToan.SuaKhiChuaThuAsync(maDatVe, maKhachHang, guestTokenHash,
            new KetQuaThemMonKemVe("KHONG_CO_QUYEN"), new KetQuaThemMonKemVe("DANG_XU_LY_KHOAN_THU"),
            () => service.ThemMonKemVeOnlineAsync(maDatVe, maKhachHang, guestTokenHash, request, cancellationToken),
            cancellationToken);

        return ketQua.MaKetQua switch
        {
            "OK" => Ok(ketQua),
            "KHONG_DU_TON" => Conflict(new
            {
                maKetQua = ketQua.MaKetQua,
                chiTiet = ketQua.ChiTiet,
                message = string.IsNullOrWhiteSpace(ketQua.ChiTiet)
                    ? "Một số món bắp nước tại rạp không đủ tồn kho."
                    : $"Không đủ tồn kho tại rạp: {ketQua.ChiTiet}."
            }),
            "DA_CO_MON_KEM" => Conflict(new { maKetQua = ketQua.MaKetQua, message = "Phiếu đặt vé này đã chốt đơn bắp nước mua kèm." }),
            "PHIEU_HET_HAN" => Conflict(new { maKetQua = ketQua.MaKetQua, message = "Phiếu giữ chỗ đã hết hạn hoặc không còn ở trạng thái đang giữ chỗ." }),
            "PHIEU_DA_THANH_TOAN" => Conflict(new { maKetQua = ketQua.MaKetQua, message = "Phiếu đặt vé đã thanh toán, không thể thêm món kèm." }),
            "SUAT_DA_HUY" => Conflict(new { maKetQua = ketQua.MaKetQua, message = "Suất chiếu đã bị hủy." }),
            "PHONG_BAO_TRI" => Conflict(new { maKetQua = ketQua.MaKetQua, message = "Phòng chiếu hiện đang bảo trì." }),
            "THU_LAI" => Conflict(new { maKetQua = ketQua.MaKetQua, message = "Hệ thống đang xử lý nhiều yêu cầu cùng lúc. Vui lòng thử lại." }),
            "TAI_KHOAN_BI_KHOA" => StatusCode(StatusCodes.Status403Forbidden, new { maKetQua = ketQua.MaKetQua, message = "Tài khoản của bạn đang bị khóa." }),
            "DANG_XU_LY_KHOAN_THU" => Conflict(new { ketQua.MaKetQua, message = "Phiếu đang xử lý thanh toán." }),
            "KHONG_CO_QUYEN" => StatusCode(StatusCodes.Status403Forbidden, new { maKetQua = ketQua.MaKetQua, message = "Bạn không có quyền thêm bắp nước cho phiếu này." }),
            "KHONG_TIM_THAY_PHIEU" => NotFound(new { maKetQua = ketQua.MaKetQua, message = "Không tìm thấy phiếu đặt vé." }),
            "DU_LIEU_KHONG_HOP_LE" => BadRequest(new { maKetQua = ketQua.MaKetQua, message = "Danh sách món bắp nước hoặc số lượng không hợp lệ." }),
            _ => Problem("Không thể thêm bắp nước kèm phiếu đặt vé.")
        };
    }
}
