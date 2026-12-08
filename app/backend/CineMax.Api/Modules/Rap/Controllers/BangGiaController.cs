// =============================================================
// Phụ trách: TV1 - Bảng giá vé (AD2)
// =============================================================
using System.Security.Claims;
using CineMax.Api.Modules.Rap.DTOs;
using CineMax.Api.Modules.Rap.Services;
using CineMax.Api.Modules.TaiKhoan;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CineMax.Api.Modules.Rap.Controllers;

[ApiController]
[Route("api/rap/bang-gia")]
[Authorize(Roles = nameof(VaiTro.QuanTri))]
[ProducesResponseType(StatusCodes.Status401Unauthorized)]
[ProducesResponseType(StatusCodes.Status403Forbidden)]
public sealed class BangGiaController(RapService service) : ControllerBase
{
    [HttpGet]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> Doc(CancellationToken cancellationToken)
    {
        if (!LayNhanVien(out var maNhanVien)) return Forbid();

        var ketQua = await service.DocBangGiaAsync(maNhanVien, cancellationToken);
        return ketQua.MaKetQua switch
        {
            "OK" => Ok(ketQua.BangGia),
            "KHONG_CO_QUYEN" => Forbid(),
            _ => Problem("Không tải được bảng giá vé.")
        };
    }

    [HttpPost]
    public async Task<IActionResult> Them(ThemBangGiaRequest request, CancellationToken cancellationToken)
    {
        if (!LayNhanVien(out var maNhanVien)) return Forbid();

        return TraKetQua(await service.ThemBangGiaAsync(maNhanVien, request, cancellationToken));
    }

    [HttpPost("{maGia:int}/ket-thuc")]
    public async Task<IActionResult> KetThuc(
        int maGia, KetThucBangGiaRequest request, CancellationToken cancellationToken)
    {
        if (!LayNhanVien(out var maNhanVien)) return Forbid();

        return TraKetQua(await service.KetThucBangGiaAsync(maNhanVien, maGia, request, cancellationToken));
    }

    private IActionResult TraKetQua(KetQuaBangGia ketQua)
    {
        var maKetQua = ketQua.MaKetQua;
        return maKetQua switch
        {
            "OK" => Ok(ketQua),
            "KHONG_CO_QUYEN" => Forbid(),
            "KHONG_TIM_THAY_GIA" => NotFound(new { maKetQua, message = "Không tìm thấy dòng giá." }),
            "TRUNG_KHOANG_NGAY" => Conflict(new { maKetQua, message = "Khoảng thời gian bị trùng với dòng giá khác cùng loại. Hãy kết thúc dòng hiện hành trước." }),
            "GIA_DA_KET_THUC" => Conflict(new { maKetQua, message = "Dòng giá này đã kết thúc." }),
            "THU_LAI" => Conflict(new { maKetQua, message = "Bảng giá đang được cập nhật. Vui lòng thử lại." }),
            "NGAY_KHONG_HOP_LE" => BadRequest(new { maKetQua, message = "Ngày kết thúc phải từ hôm qua trở đi và không trước ngày áp dụng." }),
            "DU_LIEU_KHONG_HOP_LE" => BadRequest(new { maKetQua, message = "Kiểm tra lại loại phòng, khung giờ, loại ngày, giá vé và ngày áp dụng." }),
            _ => Problem("Không cập nhật được bảng giá.")
        };
    }

    private bool LayNhanVien(out int maNhanVien) =>
        int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out maNhanVien) && maNhanVien > 0;
}
