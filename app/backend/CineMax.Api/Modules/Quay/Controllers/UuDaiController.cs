using System.Security.Claims;
using CineMax.Api.Modules.Quay.DTOs;
using CineMax.Api.Modules.Quay.Services;
using CineMax.Api.Modules.TaiKhoan;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CineMax.Api.Modules.Quay.Controllers
{
    // QL10: quản lý cập nhật tỷ lệ giảm theo loại thẻ + xem lịch sử.
    [ApiController]
    [Route("api/quay/uu-dai")]
    [Authorize(Roles = nameof(VaiTro.QuanLy))]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public class UuDaiController(QuayService service) : ControllerBase
    {
        [HttpGet("loai-the")]
        public async Task<IActionResult> LayDanhSachLoaiThe(CancellationToken ct) =>
            Ok((await service.LayDanhSachLoaiTheAsync(ct)).Bang(0));

        [HttpPut("loai-the/{maLoaiThe:int:min(1)}/ty-le-giam")]
        public async Task<IActionResult> CapNhatTyLeGiam(int maLoaiThe, [FromBody] CapNhatTyLeGiamRequest? request, CancellationToken ct)
        {
            if (!LayMaNhanVien(out var maNhanVien)) return Forbid();
            var kq = await service.CapNhatTyLeGiamAsync(maLoaiThe, request, maNhanVien, ct);
            return this.PhanHoi(kq, k => k.DongDau!);
        }

        [HttpGet("lich-su")]
        public async Task<IActionResult> LayLichSu(
            [FromQuery] int? maLoaiThe, [FromQuery] DateOnly? tuNgay, [FromQuery] DateOnly? denNgay, CancellationToken ct)
        {
            var kq = await service.LayLichSuTyLeGiamAsync(maLoaiThe, tuNgay, denNgay, ct);
            return this.PhanHoi(kq, k => k.Bang(0));
        }

        private bool LayMaNhanVien(out int maNhanVien) =>
            int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out maNhanVien) && maNhanVien > 0;
    }
}
