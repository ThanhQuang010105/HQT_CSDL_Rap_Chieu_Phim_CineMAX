// =============================================================
// Tham số hệ thống (bảng của TV4). Chỉ Quản trị hệ thống.
// =============================================================
using System.Security.Claims;
using CineMax.Api.Modules.DichVu.DTOs;
using CineMax.Api.Modules.DichVu.Services;
using CineMax.Api.Modules.TaiKhoan;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CineMax.Api.Modules.DichVu.Controllers;

[ApiController]
[Route("api/dichvu/tham-so")]
[Authorize(Roles = nameof(VaiTro.QuanTri))]
[ProducesResponseType(StatusCodes.Status401Unauthorized)]
[ProducesResponseType(StatusCodes.Status403Forbidden)]
public sealed class ThamSoController(ThamSoService service) : ControllerBase
{
    [HttpGet]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> Doc(CancellationToken cancellationToken)
    {
        if (!LayPhien(out var maNhanVien)) return Forbid();

        var ketQua = await service.DocAsync(maNhanVien, cancellationToken);
        return ketQua.MaKetQua switch
        {
            "OK" => Ok(ketQua.ThamSo),
            "KHONG_CO_QUYEN" => Forbid(),
            _ => Problem("Không tải được tham số hệ thống.")
        };
    }

    [HttpPost("{tenThamSo}")]
    public async Task<IActionResult> CapNhat(
        string tenThamSo, CapNhatThamSoRequest request, CancellationToken cancellationToken)
    {
        if (!LayPhien(out var maNhanVien)) return Forbid();

        var maKetQua = await service.CapNhatAsync(maNhanVien, tenThamSo, request.GiaTri, cancellationToken);
        return maKetQua switch
        {
            "OK" => Ok(new { maKetQua }),
            "KHONG_CO_QUYEN" => Forbid(),
            "KHONG_TIM_THAY_THAM_SO" => NotFound(new { maKetQua, message = "Không tìm thấy tham số." }),
            "GIA_TRI_KHONG_HOP_LE" => BadRequest(new { maKetQua, message = "Giá trị nằm ngoài khoảng cho phép của tham số." }),
            "GIO_MO_CUA_KHONG_HOP_LE" => BadRequest(new { maKetQua, message = "Giờ mở cửa phải sớm hơn giờ đóng cửa." }),
            "THU_LAI" => Conflict(new { maKetQua, message = "Tham số đang được cập nhật. Vui lòng thử lại." }),
            _ => Problem("Không cập nhật được tham số.")
        };
    }

    private bool LayPhien(out int maNhanVien) =>
        int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out maNhanVien) && maNhanVien > 0;
}
