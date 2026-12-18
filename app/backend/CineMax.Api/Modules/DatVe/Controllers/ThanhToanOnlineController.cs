using CineMax.Api.Modules.DatVe.DTOs;
using CineMax.Api.Modules.DatVe.Services;
using CineMax.Api.Modules.DatVe.Repositories;
using CineMax.Api.Modules.TaiKhoan.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CineMax.Api.Modules.DatVe.Controllers;

[ApiController]
[Route("api/datve/phieu")]
public sealed class ThanhToanOnlineController(ThanhToanOnlineService service) : ControllerBase
{
    [Authorize(AuthenticationSchemes = AuthController.CustomerScheme)]
    [HttpGet("~/api/datve/ve-da-xuat")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> DocVeDaXuat([FromServices] ThanhToanOnlineRepository repository, CancellationToken ct)
    {
        if (!GuestBookingTokenHelper.LayMaKhachHangTuUser(User, out var kh)) return Forbid();
        return Ok(await repository.DocVeDaXuatAsync(kh, ct));
    }

    [HttpPost("{maDatVe:int}/thanh-toan")]
    public async Task<IActionResult> ThanhToan(
        int maDatVe, [FromBody] ThanhToanOnlineRequest? request, CancellationToken cancellationToken)
    {
        var (khach, token, _) = await GuestBookingTokenHelper.DocPhienHienTaiAsync(HttpContext, maDatVe);
        if (request?.YeuCauDangNhap == true && khach is null)
            return Unauthorized(new { maKetQua = "CHUA_DANG_NHAP", message = "Phiên đăng nhập đã hết hạn." });

        var ketQua = await service.ThanhToanAsync(maDatVe, khach, token, request, cancellationToken);
        return ketQua.MaKetQua switch
        {
            "OK" or "DA_GHI_NHAN" => Ok(ketQua),
            "KHONG_CO_QUYEN" => StatusCode(403, new { ketQua.MaKetQua, message = "Bạn không có quyền thanh toán phiếu này." }),
            "DU_LIEU_KHONG_HOP_LE" => BadRequest(new { ketQua.MaKetQua, message = "Phương thức hoặc mã giao dịch không hợp lệ." }),
            "CHUA_LUU_THONG_TIN_KHACH" => Conflict(new { ketQua.MaKetQua, message = "Vui lòng lưu thông tin nhận vé trước khi thanh toán." }),
            "CONTRACT_CHUA_SAN_SANG" => StatusCode(503, new { ketQua.MaKetQua, message = "Chức năng thanh toán chưa sẵn sàng." }),
            "DA_CHUYEN_HOAN" => Conflict(new { ketQua.MaKetQua,
                message = "Khoản đã thu đã được chuyển sang xử lý hoàn. Không thanh toán lại. Xem Lịch sử hoàn tiền hoặc Tra cứu vé." }),
            _ when ketQua.ChoDoiSoat => Conflict(new { ketQua.MaKetQua, ketQua.ChoDoiSoat,
                message = "Cổng đã thu tiền. CineMax đang đối soát. Không thanh toán thêm. Hãy kiểm tra lại trạng thái phiếu." }),
            "PHIEU_HET_HAN" or "PHIEU_DA_HUY" or "PHIEU_DA_THANH_TOAN" or "THU_LAI" or "GIAO_DICH_KHONG_KHOP" =>
                Conflict(new { ketQua.MaKetQua, message = "Chưa thể hoàn tất thanh toán. Vui lòng kiểm tra lại trạng thái phiếu." }),
            _ => Problem("Không thể xử lý thanh toán.")
        };
    }
}
