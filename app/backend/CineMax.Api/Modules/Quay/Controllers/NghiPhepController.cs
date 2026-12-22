using System.Security.Claims;
using CineMax.Api.Modules.Quay.DTOs;
using CineMax.Api.Modules.Quay.Services;
using CineMax.Api.Modules.TaiKhoan;
using CineMax.Api.Modules.TaiKhoan.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CineMax.Api.Modules.Quay.Controllers
{
    // Xin nghỉ phép dùng chung cho nhân viên ca (Bán vé, Dịch vụ, Kỹ thuật); Quản lý không xin ở đây.
    // Nhân viên gửi đơn, quản lý duyệt ở màn Duyệt đơn nghỉ phép (QL3). Chỉ đọc và gửi đơn của chính người đăng nhập:
    // mã nhân viên và cụm rạp luôn lấy từ phiên. Thủ tục SQL kiểm tra lại vai trò + ca + cụm rạp lần nữa.
    [ApiController]
    [Route("api/nghi-phep")]
    [Authorize(Roles = nameof(VaiTro.BanVe) + "," + nameof(VaiTro.DichVu) + "," + nameof(VaiTro.KyThuat))]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public class NghiPhepController(QuayService service) : ControllerBase
    {
        [HttpGet]
        public async Task<IActionResult> LayDonNghiPhepCuaToi(CancellationToken ct)
        {
            if (!LayPhien(out var maNhanVien, out var maCumRap)) return Forbid();
            return this.PhanHoi(await service.LayDonNghiPhepCuaToiAsync(maNhanVien, maCumRap, ct), k => k.Bang(1));
        }

        [HttpPost]
        public async Task<IActionResult> GuiDonNghiPhep([FromBody] GuiDonNghiPhepRequest? request, CancellationToken ct)
        {
            if (!LayPhien(out var maNhanVien, out var maCumRap)) return Forbid();
            var kq = await service.GuiDonNghiPhepAsync(maNhanVien, maCumRap, request, ct);
            return this.PhanHoi(kq, k => k.DongDau!, StatusCodes.Status201Created);
        }

        [HttpPost("{maDonNghiPhep:int:min(1)}/thu-hoi")]
        public async Task<IActionResult> ThuHoiDonNghiPhep(int maDonNghiPhep, CancellationToken ct)
        {
            if (!LayPhien(out var maNhanVien, out var maCumRap)) return Forbid();
            var kq = await service.ThuHoiDonNghiPhepAsync(maNhanVien, maCumRap, maDonNghiPhep, ct);
            return this.PhanHoi(kq, k => k.DongDau!);
        }

        private bool LayPhien(out int maNhanVien, out int maCumRap)
        {
            var coNhanVien = int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out maNhanVien);
            var coCumRap = int.TryParse(User.FindFirstValue(AuthController.ClaimMaCumRap), out maCumRap);
            return coNhanVien && coCumRap && maNhanVien > 0 && maCumRap > 0;
        }
    }
}
