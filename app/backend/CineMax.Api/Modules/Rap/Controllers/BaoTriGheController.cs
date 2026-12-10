// =============================================================
// Phụ trách: TV1 - Bảo trì ghế (KT3, KT4)
// =============================================================
using System.Security.Claims;
using CineMax.Api.Modules.Rap.DTOs;
using CineMax.Api.Modules.Rap.Services;
using CineMax.Api.Modules.TaiKhoan;
using CineMax.Api.Modules.TaiKhoan.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CineMax.Api.Modules.Rap.Controllers;

[ApiController]
[Route("api/rap/bao-tri-ghe")]
[Authorize(Roles = nameof(VaiTro.KyThuat))]
[ProducesResponseType(StatusCodes.Status401Unauthorized)]
[ProducesResponseType(StatusCodes.Status403Forbidden)]
public sealed class BaoTriGheController(RapService service) : ControllerBase
{
    [HttpGet]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> Doc(CancellationToken cancellationToken)
    {
        if (!LayPhien(out var maNhanVien, out var maCumRap)) return Forbid();

        var ketQua = await service.DocBaoTriGheAsync(maNhanVien, maCumRap, cancellationToken);
        return ketQua.MaKetQua switch
        {
            "OK" => Ok(ketQua.DuLieu),
            "KHONG_CO_QUYEN" => Forbid(),
            _ => Problem("Không tải được sơ đồ ghế.")
        };
    }

    [HttpPost("{maGhe:int}")]
    public async Task<IActionResult> BaoHong(int maGhe, BaoHongGheRequest request, CancellationToken cancellationToken)
    {
        if (!LayPhien(out var maNhanVien, out var maCumRap)) return Forbid();

        var ketQua = await service.BaoHongGheAsync(maNhanVien, maCumRap, maGhe, request, cancellationToken);
        return ketQua.MaKetQua == "OK" ? Ok(ketQua) : TraLoi(ketQua.MaKetQua);
    }

    [HttpPost("phieu/{maBaoTriGhe:int}/hoan-tat")]
    public async Task<IActionResult> HoanTat(int maBaoTriGhe, CancellationToken cancellationToken)
    {
        if (!LayPhien(out var maNhanVien, out var maCumRap)) return Forbid();

        var ketQua = await service.HoanTatBaoTriGheAsync(maNhanVien, maCumRap, maBaoTriGhe, cancellationToken);
        return ketQua.MaKetQua == "OK" ? Ok(ketQua) : TraLoi(ketQua.MaKetQua);
    }

    private IActionResult TraLoi(string maKetQua) => maKetQua switch
    {
        "KHONG_CO_QUYEN" => Forbid(),
        "KHONG_TIM_THAY_GHE" => NotFound(new { maKetQua, message = "Không tìm thấy ghế tại cụm rạp." }),
        "KHONG_TIM_THAY_PHIEU" => NotFound(new { maKetQua, message = "Không tìm thấy phiếu bảo trì tại cụm rạp." }),
        "DA_BAO_TRI" => Conflict(new { maKetQua, message = "Ghế này đang có phiếu bảo trì mở." }),
        "PHIEU_DA_HOAN_TAT" => Conflict(new { maKetQua, message = "Phiếu bảo trì đã được hoàn tất trước đó." }),
        "THU_LAI" => Conflict(new { maKetQua, message = "Ghế đang được cập nhật. Vui lòng thử lại." }),
        "DU_LIEU_KHONG_HOP_LE" => BadRequest(new { maKetQua, message = "Nhập mô tả hư hỏng (tối đa 300 ký tự)." }),
        _ => Problem("Không cập nhật được ghế.")
    };

    private bool LayPhien(out int maNhanVien, out int maCumRap)
    {
        maCumRap = 0;
        return int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out maNhanVien) && maNhanVien > 0
            && int.TryParse(User.FindFirstValue(AuthController.ClaimMaCumRap), out maCumRap) && maCumRap > 0;
    }
}
