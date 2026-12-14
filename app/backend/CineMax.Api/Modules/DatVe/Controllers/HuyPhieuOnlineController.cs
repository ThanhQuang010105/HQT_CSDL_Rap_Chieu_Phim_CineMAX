using CineMax.Api.Modules.DatVe.DTOs;
using CineMax.Api.Modules.DatVe.Repositories;
using CineMax.Api.Modules.DatVe.Services;
using Microsoft.AspNetCore.Mvc;

namespace CineMax.Api.Modules.DatVe.Controllers;

[ApiController]
[Route("api/datve/phieu")]
public sealed class HuyPhieuOnlineController(HuyPhieuOnlineService service, IConfiguration configuration, ThanhToanOnlineRepository thanhToan) : ControllerBase
{
    [HttpPost("{maDatVe:int}/huy")]
    public async Task<IActionResult> HuyPhieu(int maDatVe, HuyPhieuOnlineRequest request, CancellationToken cancellationToken)
    {
        var (khach, token, _) = await GuestBookingTokenHelper.DocPhienHienTaiAsync(HttpContext, maDatVe);
        if (request.YeuCauDangNhap && khach is null)
            return Unauthorized(new { maKetQua = "CHUA_DANG_NHAP", message = "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại." });
        if (request.MoPhongHetHan && !configuration.GetValue<bool>("DatVe:ChoPhepMoPhongHetHan")) return NotFound();
        var maKetQua = request.MoPhongHetHan
            ? await service.HuyAsync(maDatVe, khach, token, true, cancellationToken)
            : await thanhToan.SuaKhiChuaThuAsync(maDatVe, khach, token, "KHONG_CO_QUYEN", "DANG_XU_LY_KHOAN_THU",
                () => service.HuyAsync(maDatVe, khach, token, false, cancellationToken), cancellationToken);
        return maKetQua switch
        {
            "OK" => Ok(new { maKetQua }),
            "DANG_XU_LY_KHOAN_THU" => Conflict(new { maKetQua, message = "Phiếu đang xử lý thanh toán." }),
            "KHONG_CO_QUYEN" => StatusCode(403, new { maKetQua, message = "Bạn không có quyền hủy phiếu này." }),
            "PHIEU_DA_THANH_TOAN" => Conflict(new { maKetQua, message = "Phiếu đã thanh toán, không thể hủy phiếu giữ chỗ." }),
            "DON_MON_KHONG_CHO_THANH_TOAN" => Conflict(new { maKetQua, message = "Món đã thanh toán hoặc đã giao, không thể hủy phiếu." }),
            _ => Conflict(new { maKetQua, message = "Chưa thể hủy phiếu. Ghế và kho được giữ nguyên; vui lòng thử lại." })
        };
    }
}
