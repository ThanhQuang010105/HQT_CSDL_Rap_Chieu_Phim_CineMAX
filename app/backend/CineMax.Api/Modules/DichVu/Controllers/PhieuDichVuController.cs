using System.Security.Claims;
using CineMax.Api.Modules.DichVu.DTOs;
using CineMax.Api.Modules.DichVu.Services;
using CineMax.Api.Modules.TaiKhoan;
using CineMax.Api.Modules.TaiKhoan.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CineMax.Api.Modules.DichVu.Controllers
{
    [ApiController]
    [Route("api/dichvu")]
    [Authorize(Roles = nameof(VaiTro.DichVu))]
    public class PhieuDichVuController(PhieuDichVuService service) : ControllerBase
    {
        // Kiểm tra nhanh: GET /api/dichvu/ping
        [AllowAnonymous]
        [HttpGet("ping")]
        public IActionResult Ping() => Ok(new { module = "DichVu", ok = true });

        [HttpGet("danh-muc")]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        public async Task<ActionResult<IReadOnlyList<MucDanhMucDichVu>>> LayDanhMuc(CancellationToken cancellationToken)
        {
            if (!LayNhanVienTrongCa(out _, out var maCumRap)) return Forbid();

            return Ok(await service.LayDanhMucAsync(maCumRap, cancellationToken));
        }

        [HttpPost("phieu")]
        public async Task<IActionResult> LapPhieu([FromBody] LapPhieuRequest request, CancellationToken cancellationToken)
        {
            if (!LayNhanVienTrongCa(out var maNhanVien, out var maCumRap)) return Forbid();

            var ketQua = await service.LapPhieuAsync(maCumRap, maNhanVien, request, cancellationToken);
            return ketQua is { MaKetQua: "OK", MaDonHang: not null }
                ? StatusCode(StatusCodes.Status201Created, ketQua)
                : TraLoiThatBai(ketQua.MaKetQua);
        }

        [HttpPost("phieu/{maDonHang:int:min(1)}/huy")]
        public async Task<IActionResult> HuyPhieu(int maDonHang, CancellationToken cancellationToken)
        {
            if (!LayNhanVienTrongCa(out var maNhanVien, out var maCumRap)) return Forbid();

            var ketQua = await service.HuyPhieuAsync(maDonHang, maCumRap, maNhanVien, cancellationToken);
            return ketQua is { MaKetQua: "OK", MaDonHang: not null }
                ? Ok(ketQua)
                : TraLoiThatBai(ketQua.MaKetQua);
        }

        private bool LayNhanVienTrongCa(out int maNhanVien, out int maCumRap)
        {
            var coNhanVien = int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out maNhanVien);
            var coCumRap = int.TryParse(User.FindFirstValue(AuthController.ClaimMaCumRap), out maCumRap);
            return coNhanVien && coCumRap && maNhanVien > 0 && maCumRap > 0;
        }

        private IActionResult TraLoiThatBai(string maKetQua) => maKetQua switch
        {
            KetQuaPhieuDichVu.DuLieuKhongHopLe => BadRequest(new { maKetQua, message = "Món hoặc số lượng trong phiếu không hợp lệ." }),
            "KHONG_DU_TON" => Conflict(new { maKetQua, message = "Một hoặc nhiều món không đủ tồn kho." }),
            "KHONG_TIM_THAY_PHIEU" => NotFound(new { maKetQua, message = "Không tìm thấy phiếu tại cụm rạp đang trực." }),
            "PHIEU_KHONG_CHO_THANH_TOAN" => Conflict(new { maKetQua, message = "Chỉ được hủy phiếu còn chờ thanh toán." }),
            "PHIEU_DA_GAN_HOA_DON" => Conflict(new { maKetQua, message = "Phiếu này dùng hóa đơn chung với vé. Hãy xử lý hủy theo đơn vé." }),
            "BIEN_DONG_KHO_KHONG_HOP_LE" => Conflict(new { maKetQua, message = "Không thể hoàn kho từ biến động của phiếu này." }),
            _ => Problem("Không thể xử lý phiếu dịch vụ.", statusCode: StatusCodes.Status500InternalServerError)
        };
    }
}
