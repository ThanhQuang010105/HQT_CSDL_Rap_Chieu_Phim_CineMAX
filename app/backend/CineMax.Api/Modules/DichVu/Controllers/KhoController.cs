using System.Security.Claims;
using CineMax.Api.Modules.DichVu.DTOs;
using CineMax.Api.Modules.DichVu.Services;
using CineMax.Api.Modules.TaiKhoan;
using CineMax.Api.Modules.TaiKhoan.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CineMax.Api.Modules.DichVu.Controllers;

[ApiController]
[Route("api/dichvu/kho")]
[Authorize(Roles = nameof(VaiTro.QuanLy))]
public sealed class KhoController(KhoService service) : ControllerBase
{
    [HttpGet("ton-hien-tai")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public Task<IActionResult> DocTonHienTai(CancellationToken cancellationToken) =>
        DocKho(nhapDauKy: false, cancellationToken);

    [HttpGet("nhap-dau-ky")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public Task<IActionResult> DocKhoNhapDauKy(CancellationToken cancellationToken) =>
        DocKho(nhapDauKy: true, cancellationToken);

    [HttpPost("nhap-dau-ky")]
    public async Task<IActionResult> NhapDauKy(NhapTonDauKyRequest request, CancellationToken cancellationToken)
    {
        if (!LayCumRap(out var maCumRap) ||
            !int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var maNhanVien) || maNhanVien <= 0)
            return Forbid();

        var ketQua = await service.NhapDauKyAsync(maCumRap, maNhanVien, request, cancellationToken);
        var maKetQua = ketQua.MaKetQua;
        return maKetQua switch
        {
            "OK" => Ok(ketQua),
            "KHONG_CO_QUYEN" => Forbid(),
            "DA_CO_TON" => Conflict(new { maKetQua, message = "Một hoặc nhiều sản phẩm đã có dòng tồn kho. Danh sách sẽ được tải lại để bạn kiểm tra." }),
            "THU_LAI" => Conflict(new { maKetQua, message = "Kho đang được cập nhật. Vui lòng thử lưu lại." }),
            "DU_LIEU_KHONG_HOP_LE" => BadRequest(new { maKetQua, message = "Kiểm tra mã sản phẩm và nhập số lượng nguyên từ 0 trở lên, mỗi sản phẩm chỉ một dòng." }),
            _ => Problem("Không lưu được tồn đầu kỳ.")
        };
    }

    private async Task<IActionResult> DocKho(bool nhapDauKy, CancellationToken cancellationToken)
    {
        if (!LayCumRap(out var maCumRap)) return Forbid();
        return Ok(await service.DocKhoAsync(maCumRap, nhapDauKy, cancellationToken));
    }

    private bool LayCumRap(out int maCumRap) =>
        int.TryParse(User.FindFirstValue(AuthController.ClaimMaCumRap), out maCumRap) && maCumRap > 0;
}
