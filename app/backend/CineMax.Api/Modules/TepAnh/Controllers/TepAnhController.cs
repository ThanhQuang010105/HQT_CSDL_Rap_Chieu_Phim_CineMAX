using CineMax.Api.Modules.TaiKhoan;
using System.Globalization;
using System.Security.Claims;
using CineMax.Api.Modules.TepAnh.DTOs;
using CineMax.Api.Modules.TepAnh.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CineMax.Api.Modules.TepAnh.Controllers;

[ApiController]
[Route("api/tep-anh")]
[Authorize]
[Consumes("multipart/form-data")]
[RequestSizeLimit(GioiHanRequest)]
[RequestFormLimits(MultipartBodyLengthLimit = GioiHanRequest)]
[ProducesResponseType<AnhDaTaiDto>(StatusCodes.Status200OK)]
[ProducesResponseType(StatusCodes.Status401Unauthorized)]
[ProducesResponseType(StatusCodes.Status403Forbidden)]
public sealed class TepAnhController(TepAnhService service) : ControllerBase
{
    private const long GioiHanRequest = TepAnhService.GioiHanTep + 64 * 1024;

    [HttpPost("san-pham/{ma:int:min(1)}")]
    [Authorize(Roles = nameof(VaiTro.QuanLy))]
    public Task<IActionResult> TaiAnhSanPham(int ma, IFormFile? file, CancellationToken cancellationToken) =>
        TaiAnh(LoaiDoiTuongAnh.SanPham, ma, file, cancellationToken);

    [HttpPost("combo/{ma:int:min(1)}")]
    [Authorize(Roles = nameof(VaiTro.QuanLy))]
    public Task<IActionResult> TaiAnhCombo(int ma, IFormFile? file, CancellationToken cancellationToken) =>
        TaiAnh(LoaiDoiTuongAnh.Combo, ma, file, cancellationToken);

    [HttpPut("combo/{ma:int:min(1)}")]
    [Authorize(Roles = nameof(VaiTro.QuanLy))]
    public Task<IActionResult> CapNhatAnhCombo(int ma, IFormFile? file, CancellationToken cancellationToken) =>
        TaiAnh(LoaiDoiTuongAnh.Combo, ma, file, cancellationToken);

    [HttpPost("phim/{ma:int:min(1)}/poster")]
    [Authorize(Roles = nameof(VaiTro.QuanLy) + "," + nameof(VaiTro.QuanTri))]
    public Task<IActionResult> TaiPoster(int ma, IFormFile? file, [FromForm] string? phienBan, CancellationToken cancellationToken)
    {
        var version = new byte[8];
        if (file is not null && (!Convert.TryFromBase64String(phienBan ?? "", version, out var length) || length != version.Length))
            return Task.FromResult<IActionResult>(BadRequest(new { message = "Thiếu phiên bản phim. Hãy tải lại thông tin." }));
        return TaiAnh(LoaiDoiTuongAnh.Phim, ma, file, cancellationToken, phienBanPhim: version);
    }

    [HttpPost("banner")]
    [Authorize(Roles = nameof(VaiTro.QuanTri))]
    public Task<IActionResult> TaoBanner([FromForm] BannerRequest banner, IFormFile? file, CancellationToken cancellationToken) =>
        TaiAnh(LoaiDoiTuongAnh.Banner, 0, file, cancellationToken, banner);

    [HttpPut("cum-rap/{ma:int:min(1)}")]
    [Authorize(Roles = nameof(VaiTro.QuanTri))]
    public Task<IActionResult> AnhCumRap(int ma, IFormFile? file, [FromForm] string? phienBan, CancellationToken cancellationToken)
    {
        var version = new byte[8];
        if (!Convert.TryFromBase64String(phienBan ?? "", version, out var count) || count != 8)
            return Task.FromResult<IActionResult>(BadRequest(new { message = "Thiếu phiên bản cụm rạp. Hãy tải lại." }));
        return TaiAnh(LoaiDoiTuongAnh.CumRap, ma, file, cancellationToken, phienBanPhim: version);
    }

    [HttpPut("banner/{ma:int:min(1)}")]
    [Authorize(Roles = nameof(VaiTro.QuanTri))]
    public Task<IActionResult> TaiAnhBanner(int ma, IFormFile? file, CancellationToken cancellationToken) =>
        TaiAnh(LoaiDoiTuongAnh.Banner, ma, file, cancellationToken);

    private async Task<IActionResult> TaiAnh(
        LoaiDoiTuongAnh loai, int ma, IFormFile? file, CancellationToken cancellationToken,
        BannerRequest? banner = null, byte[]? phienBanPhim = null)
    {
        // Cookie nội bộ dùng trên cùng origin, kể cả khi đi qua proxy Vite.
        if (Request.Headers["Sec-Fetch-Site"].ToString() is "cross-site" or "same-site")
            return StatusCode(StatusCodes.Status403Forbidden);

        var ketQua = await service.TaiAnhAsync(loai, ma, file, cancellationToken, banner, phienBanPhim,
            loai == LoaiDoiTuongAnh.CumRap ? int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!, CultureInfo.InvariantCulture) : null);
        if (ketQua.Anh is { } anh) return Ok(anh);

        var (status, message) = ketQua.MaKetQua switch
        {
            MaKetQuaTaiAnh.ThieuTep => (400, "Chọn một file ảnh để tải lên."),
            MaKetQuaTaiAnh.TepQuaLon => (413, "File ảnh vượt quá 5 MiB."),
            MaKetQuaTaiAnh.DinhDangKhongHoTro => (415, "Chỉ hỗ trợ ảnh tĩnh JPEG, PNG hoặc WebP."),
            MaKetQuaTaiAnh.AnhKhongHopLe => (400, "File ảnh bị lỗi hoặc không đọc được."),
            MaKetQuaTaiAnh.TyLePosterKhongHopLe => (400, "Chọn poster dọc có tỷ lệ gần 2:3."),
            MaKetQuaTaiAnh.XungDotPhienBan => (409, "Dữ liệu đã được cập nhật. Hãy tải lại thông tin."),
            MaKetQuaTaiAnh.KichThuocKhongHopLe => (400, "Mỗi cạnh tối đa 4.096 px và tổng kích thước tối đa 12 triệu điểm ảnh."),
            MaKetQuaTaiAnh.KhongTimThay => (404, "Đối tượng gắn ảnh không còn tồn tại."),
            MaKetQuaTaiAnh.ChuaCauHinhR2 => (503, "Máy chủ chưa cấu hình nơi lưu ảnh R2."),
            MaKetQuaTaiAnh.LoiTaiLenR2 => (502, "Không tải được ảnh lên R2. Vui lòng thử lại."),
            MaKetQuaTaiAnh.ChuaXacNhanLuu => (503, "Chưa xác minh được kết quả lưu ảnh. Kiểm tra ảnh hiện tại trước khi tải lại."),
            _ => (500, "Không lưu được thông tin ảnh.")
        };
        return StatusCode(status, new { maKetQua = ketQua.MaKetQua.ToString(), message });
    }
}
