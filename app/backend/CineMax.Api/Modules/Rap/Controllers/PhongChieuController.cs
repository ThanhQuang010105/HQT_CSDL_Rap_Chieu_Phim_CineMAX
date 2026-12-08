// =============================================================
// Phụ trách: TV1 - Phòng chiếu và thiết bị (KT1, KT2)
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
[Route("api/rap/phong-chieu")]
[Authorize(Roles = nameof(VaiTro.KyThuat))]
[ProducesResponseType(StatusCodes.Status401Unauthorized)]
[ProducesResponseType(StatusCodes.Status403Forbidden)]
public sealed class PhongChieuController(RapService service) : ControllerBase
{
    [HttpGet]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> Doc(CancellationToken cancellationToken)
    {
        if (!LayPhien(out var maNhanVien, out var maCumRap)) return Forbid();

        var ketQua = await service.DocPhongChieuAsync(maNhanVien, maCumRap, cancellationToken);
        return ketQua.MaKetQua switch
        {
            "OK" => Ok(ketQua.DuLieu),
            "KHONG_CO_QUYEN" => Forbid(),
            _ => Problem("Không tải được danh sách phòng chiếu.")
        };
    }

    [HttpPost("{maPhong:int}/trang-thai")]
    public async Task<IActionResult> CapNhatTrangThai(
        int maPhong, TrangThaiPhongRequest request, CancellationToken cancellationToken)
    {
        if (!LayPhien(out var maNhanVien, out var maCumRap)) return Forbid();

        return TraKetQua(await service.CapNhatTrangThaiPhongAsync(
            maNhanVien, maCumRap, maPhong, request, cancellationToken));
    }

    [HttpPost("{maPhong:int}/bao-tri")]
    public async Task<IActionResult> GhiBaoTri(
        int maPhong, BaoTriPhongRequest request, CancellationToken cancellationToken)
    {
        if (!LayPhien(out var maNhanVien, out var maCumRap)) return Forbid();

        return TraKetQua(await service.GhiBaoTriPhongAsync(
            maNhanVien, maCumRap, maPhong, request, cancellationToken));
    }

    [HttpPost("bao-tri/{maBaoTriPhong:int}/hoan-tat")]
    public async Task<IActionResult> HoanTatBaoTri(int maBaoTriPhong, CancellationToken cancellationToken)
    {
        if (!LayPhien(out var maNhanVien, out var maCumRap)) return Forbid();

        return TraKetQua(await service.HoanTatBaoTriPhongAsync(
            maNhanVien, maCumRap, maBaoTriPhong, cancellationToken));
    }

    private IActionResult TraKetQua(KetQuaPhongChieu ketQua)
    {
        var maKetQua = ketQua.MaKetQua;
        return maKetQua switch
        {
            "OK" => Ok(ketQua),
            "KHONG_CO_QUYEN" => Forbid(),
            "KHONG_TIM_THAY_PHONG" => NotFound(new { maKetQua, message = "Không tìm thấy phòng chiếu tại cụm rạp." }),
            "KHONG_TIM_THAY_PHIEU" => NotFound(new { maKetQua, message = "Không tìm thấy phiếu bảo trì tại cụm rạp." }),
            "CON_PHIEU_BAO_TRI" => Conflict(new { maKetQua, message = "Phòng còn phiếu bảo trì đang mở. Hãy hoàn tất bảo trì trước." }),
            "DA_CO_PHIEU" => Conflict(new { maKetQua, message = "Thiết bị này đang có phiếu bảo trì mở." }),
            "PHIEU_DA_HOAN_TAT" => Conflict(new { maKetQua, message = "Phiếu bảo trì đã được hoàn tất trước đó." }),
            "THU_LAI" => Conflict(new { maKetQua, message = "Phòng đang được cập nhật. Vui lòng thử lại." }),
            "THOI_GIAN_KHONG_HOP_LE" => BadRequest(new { maKetQua, message = "Thời gian bắt đầu bảo trì không được ở tương lai." }),
            "DU_LIEU_KHONG_HOP_LE" => BadRequest(new { maKetQua, message = "Kiểm tra lại trạng thái, loại thiết bị và mô tả (tối đa 300 ký tự)." }),
            _ => Problem("Không cập nhật được phòng chiếu.")
        };
    }

    private bool LayPhien(out int maNhanVien, out int maCumRap)
    {
        maCumRap = 0;
        return int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out maNhanVien) && maNhanVien > 0
            && int.TryParse(User.FindFirstValue(AuthController.ClaimMaCumRap), out maCumRap) && maCumRap > 0;
    }
}
