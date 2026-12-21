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
[ProducesResponseType(StatusCodes.Status401Unauthorized)]
[ProducesResponseType(StatusCodes.Status403Forbidden)]
public sealed class KhoController(KhoService service) : ControllerBase
{
    [HttpGet("kiem-ke")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    [ProducesResponseType(typeof(IReadOnlyList<MucKhoKiemKe>), StatusCodes.Status200OK)]
    public async Task<IActionResult> DocKhoKiemKe(CancellationToken cancellationToken)
    {
        if (!LayCumRap(out var maCumRap) ||
            !int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var maNhanVien) || maNhanVien <= 0)
            return Forbid();

        var ketQua = await service.DocKhoKiemKeAsync(maCumRap, maNhanVien, cancellationToken);
        return ketQua.MaKetQua switch
        {
            "OK" => Ok(ketQua.CacDong),
            "KHONG_CO_QUYEN" => Forbid(),
            _ => Problem("Không tải được danh sách kiểm kê.")
        };
    }

    [HttpPost("kiem-ke")]
    [ProducesResponseType(typeof(KetQuaLuuKiemKe), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> LuuKiemKe(LuuKiemKeRequest request, CancellationToken cancellationToken)
    {
        if (!LayCumRap(out var maCumRap) ||
            !int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var maNhanVien) || maNhanVien <= 0)
            return Forbid();

        var ketQua = await service.LuuKiemKeAsync(maCumRap, maNhanVien, request, cancellationToken);
        var maKetQua = ketQua.MaKetQua;
        return maKetQua switch
        {
            "OK" => Ok(ketQua),
            "KHONG_CO_QUYEN" => Forbid(),
            "TON_DA_THAY_DOI" => Conflict(new { maKetQua, message = "Tồn kho đã thay đổi. Vui lòng tải lại và đối chiếu số đếm trước khi lưu lại." }),
            "CON_DON_CHUA_GIAO" => Conflict(new { maKetQua, message = "Có sản phẩm còn trong đơn chưa giao. Hãy hoàn tất giao món hoặc hủy đơn chưa thanh toán, rồi tải lại và đếm lại trước khi kiểm kê." }),
            "THU_LAI" => Conflict(new { maKetQua, message = "Kho đang được cập nhật. Vui lòng thử lưu lại." }),
            "DU_LIEU_KHONG_HOP_LE" => BadRequest(new { maKetQua, message = "Nhập số lượng nguyên từ 0 trở lên, mỗi sản phẩm một dòng, giữ phiên bản đã đọc và ghi chú tối đa 300 ký tự." }),
            _ => Problem("Không lưu được kiểm kê.")
        };
    }

    [HttpGet("ton-hien-tai")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public Task<IActionResult> DocTonHienTai(CancellationToken cancellationToken) =>
        DocKho(nhapDauKy: false, cancellationToken);

    [HttpGet("nhap-dau-ky")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public Task<IActionResult> DocKhoNhapDauKy(CancellationToken cancellationToken) =>
        DocKho(nhapDauKy: true, cancellationToken);

    [HttpPatch("san-pham/{maSanPham:int:min(1)}/muc-ton-toi-thieu")]
    public async Task<IActionResult> CapNhatMucTonToiThieu(
        int maSanPham, CapNhatMucTonToiThieuRequest request, CancellationToken cancellationToken)
    {
        if (!LayCumRap(out var maCumRap) ||
            !int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var maNhanVien) || maNhanVien <= 0)
            return Forbid();

        var maKetQua = await service.CapNhatMucTonToiThieuAsync(maSanPham, maCumRap, maNhanVien, request, cancellationToken);
        return maKetQua switch
        {
            "OK" => Ok(new { maSanPham, mucTonToiThieu = request.MucTonToiThieu }),
            "KHONG_CO_QUYEN" => Forbid(),
            "CHUA_KHOI_TAO" => NotFound(new { maKetQua, message = "Sản phẩm chưa được khởi tạo tồn kho tại cụm rạp đang trực." }),
            "DU_LIEU_KHONG_HOP_LE" => BadRequest(new { maKetQua, message = "Mức tồn tối thiểu phải là số nguyên từ 0 đến 2.147.483.647." }),
            _ => Problem("Không cập nhật được mức tồn tối thiểu.")
        };
    }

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
