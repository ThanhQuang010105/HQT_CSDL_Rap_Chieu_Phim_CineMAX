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
    public class PhieuDichVuController(PhieuDichVuService service, IWebHostEnvironment environment) : ControllerBase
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

        [HttpGet("phieu/{maDonHang:int:min(1)}/thanh-toan")]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        public async Task<IActionResult> LayPhieuThanhToan(int maDonHang, CancellationToken cancellationToken)
        {
            if (!LayNhanVienTrongCa(out _, out var maCumRap)) return Forbid();

            var ketQua = await service.LayPhieuThanhToanAsync(maDonHang, maCumRap, cancellationToken);
            return ketQua.Phieu is {} phieu
                ? Ok(new { phieu, choPhepQrGiaLap = environment.IsDevelopment() })
                : TraLoiThatBai(ketQua.MaKetQua);
        }

        [HttpPost("phieu/{maDonHang:int:min(1)}/thanh-toan")]
        public async Task<IActionResult> XacNhanThanhToan(
            int maDonHang, [FromBody] XacNhanThanhToanRequest request, CancellationToken cancellationToken)
        {
            if (!LayNhanVienTrongCa(out var maNhanVien, out var maCumRap)) return Forbid();

            var ketQua = await service.XacNhanThanhToanAsync(
                maDonHang, maCumRap, maNhanVien, request, environment.IsDevelopment(), cancellationToken);
            return TraLoiHoSo(ketQua);
        }

        [HttpGet("hoa-don/{maHoaDon:int:min(1)}/giao-mon")]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        public async Task<IActionResult> LayDonGiaoMon(int maHoaDon, CancellationToken cancellationToken)
        {
            if (!LayNhanVienTrongCa(out _, out var maCumRap)) return Forbid();

            return TraLoiHoSo(await service.XuLyGiaoMonAsync(maHoaDon, maCumRap, false, cancellationToken));
        }

        [HttpPost("hoa-don/{maHoaDon:int:min(1)}/giao-mon")]
        public async Task<IActionResult> XacNhanGiaoMon(int maHoaDon, CancellationToken cancellationToken)
        {
            if (!LayNhanVienTrongCa(out _, out var maCumRap)) return Forbid();

            return TraLoiHoSo(await service.XuLyGiaoMonAsync(maHoaDon, maCumRap, true, cancellationToken));
        }

        private IActionResult TraLoiHoSo(KetQuaHoSoPhieu ketQua) =>
            ketQua.Phieu is {} phieu ? Ok(phieu) : TraLoiThatBai(ketQua.MaKetQua);

        private bool LayNhanVienTrongCa(out int maNhanVien, out int maCumRap)
        {
            var coNhanVien = int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out maNhanVien);
            var coCumRap = int.TryParse(User.FindFirstValue(AuthController.ClaimMaCumRap), out maCumRap);
            return coNhanVien && coCumRap && maNhanVien > 0 && maCumRap > 0;
        }

        private ObjectResult TraLoiThatBai(string maKetQua) => maKetQua switch
        {
            KetQuaPhieuDichVu.DuLieuKhongHopLe => BadRequest(new { maKetQua, message = "Món hoặc số lượng trong phiếu không hợp lệ." }),
            "KHONG_DU_TON" => Conflict(new { maKetQua, message = "Một hoặc nhiều món không đủ tồn kho." }),
            "RAP_KHONG_HOAT_DONG" => Conflict(new { maKetQua, message = "Cụm rạp hiện không nhận đơn bắp nước mới." }),
            "KHONG_TIM_THAY_PHIEU" => NotFound(new { maKetQua, message = "Không tìm thấy phiếu tại cụm rạp đang trực." }),
            "PHIEU_KHONG_CHO_THANH_TOAN" => Conflict(new { maKetQua, message = "Chỉ được hủy phiếu còn chờ thanh toán." }),
            "PHIEU_DA_GAN_HOA_DON" => Conflict(new { maKetQua, message = "Phiếu này dùng hóa đơn chung với vé. Hãy xử lý hủy theo đơn vé." }),
            "BIEN_DONG_KHO_KHONG_HOP_LE" => Conflict(new { maKetQua, message = "Không thể hoàn kho từ biến động của phiếu này." }),
            "THANH_TOAN_KHONG_HOP_LE" => BadRequest(new { maKetQua, message = "Phương thức hoặc số tiền thanh toán không hợp lệ." }),
            "CHUA_CO_CONG_QR" => Conflict(new { maKetQua, message = "Môi trường này chưa hỗ trợ chuyển khoản QR." }),
            "SO_TIEN_KHONG_KHOP" => Conflict(new { maKetQua, message = "Số tiền không khớp với phiếu. Tải lại phiếu để kiểm tra." }),
            "PHIEU_DA_HET_HAN" => Conflict(new { maKetQua, message = "Phiếu đã hết hạn giữ hàng 10 phút và được hủy, hoàn kho. Vui lòng lập phiếu mới." }),
            "PHIEU_DA_THANH_TOAN" => Conflict(new { maKetQua, message = "Phiếu đã được thanh toán. Tải lại phiếu để xem hóa đơn." }),
            "PHIEU_KHONG_THUOC_QUAY_DICH_VU" => Conflict(new { maKetQua, message = "Phiếu này thuộc một luồng thanh toán khác." }),
            "KHONG_CO_MON_TAI_RAP" => NotFound(new { maKetQua, message = "Không tìm thấy món giao theo hóa đơn tại cụm rạp đang trực." }),
            "PHIEU_CHUA_THANH_TOAN" => Conflict(new { maKetQua, message = "Chỉ giao món khi hóa đơn và phiếu dịch vụ đã thanh toán." }),
            _ => Problem("Không thể xử lý phiếu dịch vụ.", statusCode: StatusCodes.Status500InternalServerError)
        };
    }
}
