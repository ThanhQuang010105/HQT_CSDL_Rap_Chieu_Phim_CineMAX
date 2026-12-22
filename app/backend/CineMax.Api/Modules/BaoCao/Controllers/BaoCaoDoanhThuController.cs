using System.Security.Claims;
using CineMax.Api.Modules.BaoCao.DTOs;
using CineMax.Api.Modules.BaoCao.Services;
using CineMax.Api.Modules.TaiKhoan;
using CineMax.Api.Modules.TaiKhoan.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CineMax.Api.Modules.BaoCao.Controllers;

[ApiController]
[Route("api/bao-cao/doanh-thu")]
[Authorize(Roles = nameof(VaiTro.QuanLy))]
public sealed class BaoCaoDoanhThuController(BaoCaoDoanhThuService service) : ControllerBase
{
    [HttpGet]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    [ProducesResponseType(typeof(BaoCaoDoanhThuDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> Doc(
        [FromQuery] DateOnly? tuNgay, [FromQuery] DateOnly? denNgay, [FromQuery] int? maCumRap,
        [FromQuery] bool kemXepHang,
        CancellationToken cancellationToken)
    {
        if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var maNhanVien) || maNhanVien <= 0 ||
            !int.TryParse(User.FindFirstValue(AuthController.ClaimMaCumRap), out var maCumRapTrongCa) || maCumRapTrongCa <= 0 ||
            (maCumRap is not null && maCumRap != maCumRapTrongCa))
            return Forbid();

        var (maKetQua, duLieu) = await service.DocAsync(maNhanVien, maCumRapTrongCa, tuNgay, denNgay, kemXepHang, cancellationToken);
        return maKetQua switch
        {
            "OK" when duLieu is not null => Ok(duLieu),
            "KY_KHONG_HOP_LE" => BadRequest(new { maKetQua, message = "Nhập đủ hai ngày và chọn ngày kết thúc từ ngày bắt đầu trở đi." }),
            "KHONG_CO_QUYEN" => Forbid(),
            _ => Problem("Không tải được báo cáo doanh thu.")
        };
    }
}
