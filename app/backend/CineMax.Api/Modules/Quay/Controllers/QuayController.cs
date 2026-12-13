using System.Security.Claims;
using CineMax.Api.Modules.Quay.DTOs;
using CineMax.Api.Modules.Quay.Services;
using CineMax.Api.Modules.TaiKhoan;
using CineMax.Api.Modules.TaiKhoan.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CineMax.Api.Modules.Quay.Controllers
{
    // Nhân viên bán vé tại quầy: BV1-BV8. Cụm rạp lấy từ ca đang trực trong phiên đăng nhập,
    // không nhận từ client; thủ tục SQL kiểm tra lại vai trò + ca + cụm rạp lần nữa.
    [ApiController]
    [Route("api/quay")]
    [Authorize(Roles = nameof(VaiTro.BanVe))]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public class QuayController(QuayService service) : ControllerBase
    {
        // Kiểm tra nhanh: GET /api/quay/ping
        [AllowAnonymous]
        [HttpGet("ping")]
        public IActionResult Ping() => Ok(new { module = "Quay", ok = true });

        // ---------- BV1: suất chiếu + sơ đồ ghế ----------
        [HttpGet("suat-chieu")]
        public async Task<IActionResult> LaySuatChieu([FromQuery] DateOnly? ngay, CancellationToken ct)
        {
            if (!LayPhien(out _, out var maCumRap)) return Forbid();
            return Ok((await service.LaySuatChieuAsync(maCumRap, ngay, ct)).Bang(0));
        }

        [HttpGet("suat-chieu/{maSuatChieu:int:min(1)}/so-do-ghe")]
        public async Task<IActionResult> LaySoDoGhe(int maSuatChieu, CancellationToken ct)
        {
            if (!LayPhien(out _, out var maCumRap)) return Forbid();
            var kq = await service.LaySoDoGheAsync(maSuatChieu, maCumRap, ct);
            return this.PhanHoi(kq, k => new { suat = k.DongDau, ghe = k.Bang(1) });
        }

        // ---------- BV2: khách hàng + thẻ ưu đãi ----------
        [HttpGet("khach-hang")]
        public async Task<IActionResult> TraCuuKhachHang([FromQuery] string? dienThoai, CancellationToken ct)
        {
            if (!LayPhien(out _, out _)) return Forbid();
            var kq = await service.TraCuuKhachHangAsync(dienThoai, ct);
            return this.PhanHoi(kq, k => new { khachHang = k.DongDau, the = k.Bang(1) });
        }

        // ---------- Thành viên: tìm, xem hồ sơ, đăng ký ngay tại quầy ----------
        [HttpGet("khach-hang/tim")]
        public async Task<IActionResult> TimKhachHang([FromQuery] string? tuKhoa, CancellationToken ct)
        {
            if (!LayPhien(out _, out _)) return Forbid();
            return this.PhanHoi(await service.TimKhachHangAsync(tuKhoa, ct), k => k.Bang(1));
        }

        [HttpGet("khach-hang/{maKhachHang:int:min(1)}")]
        public async Task<IActionResult> LayHoSoKhachHang(int maKhachHang, CancellationToken ct)
        {
            if (!LayPhien(out _, out _)) return Forbid();
            var kq = await service.LayHoSoKhachHangAsync(maKhachHang, ct);
            return this.PhanHoi(kq, k => new { khachHang = k.DongDau, the = k.Bang(1) });
        }

        // Thành công: trả hồ sơ (cùng dạng tra cứu) để màn hình gắn ngay vào lượt mua.
        // KHACH_DA_CO_HO_SO / DA_LA_THANH_VIEN: duLieu kèm maKhachHang, hoTenDaCo để nhân viên chọn hồ sơ có sẵn.
        [HttpPost("thanh-vien")]
        public async Task<IActionResult> DangKyThanhVien([FromBody] DangKyThanhVienRequest? request, CancellationToken ct)
        {
            if (!LayPhien(out var maNhanVien, out var maCumRap)) return Forbid();
            var kq = await service.DangKyThanhVienAsync(maNhanVien, maCumRap, request, ct);
            if (!kq.ThanhCong) return this.PhanHoi(kq, k => k.DongDau!);

            var maKhachHang = (int)kq.DongDau!["maKhachHang"]!;
            var hoSo = await service.LayHoSoKhachHangAsync(maKhachHang, ct);
            return StatusCode(StatusCodes.Status201Created,
                new { ketQua = kq.DongDau, khachHang = hoSo.DongDau, the = hoSo.Bang(1) });
        }

        // Cấp hoặc gia hạn thẻ Học sinh / Sinh viên; thành công trả lại hồ sơ mới nhất của khách.
        [HttpPost("khach-hang/{maKhachHang:int:min(1)}/the")]
        public async Task<IActionResult> CapThe(int maKhachHang, [FromBody] CapTheRequest? request, CancellationToken ct)
        {
            if (!LayPhien(out var maNhanVien, out var maCumRap)) return Forbid();
            var kq = await service.CapTheAsync(maNhanVien, maCumRap, maKhachHang, request, ct);
            if (!kq.ThanhCong) return this.PhanHoi(kq, k => k.DongDau!);

            var hoSo = await service.LayHoSoKhachHangAsync(maKhachHang, ct);
            return Ok(new { ketQua = kq.DongDau, khachHang = hoSo.DongDau, the = hoSo.Bang(1) });
        }

        // Tỷ lệ giảm hiện hành của từng loại thẻ (để báo giá ưu đãi HS/SV cho khách lẻ).
        [HttpGet("loai-the")]
        public async Task<IActionResult> LayLoaiThe(CancellationToken ct)
        {
            if (!LayPhien(out _, out _)) return Forbid();
            var kq = await service.LayDanhSachLoaiTheAsync(ct);
            return Ok(kq.Bang(0).Select(d => new { maLoaiThe = d["maLoaiThe"], tenLoaiThe = d["tenLoaiThe"], tyLeGiam = d["tyLeGiam"] }));
        }

        // ---------- BV4: danh mục món mua kèm tại cụm rạp (thủ tục của TV4) ----------
        [HttpGet("danh-muc-mon")]
        public async Task<IActionResult> LayDanhMucMon(CancellationToken ct)
        {
            if (!LayPhien(out _, out var maCumRap)) return Forbid();
            var kq = await service.LayDanhMucMonAsync(maCumRap, ct);
            return Ok(new { mon = kq.Bang(0), thanhPhanCombo = kq.Bang(1) });
        }

        // ---------- GT1: lập phiếu vé + giữ ghế + ưu đãi từng vé (BV1-BV3); món thêm ở GT2 ----------
        [HttpPost("phieu")]
        public async Task<IActionResult> LapPhieu([FromBody] LapPhieuTaiQuayRequest? request, CancellationToken ct)
        {
            if (!LayPhien(out var maNhanVien, out var maCumRap)) return Forbid();
            var kq = await service.LapPhieuAsync(maNhanVien, maCumRap, request, ct);
            return this.PhanHoi(kq, k => k.DongDau!, StatusCodes.Status201Created);
        }

        // ---------- GT2: thêm món mua kèm (BV4) ----------
        [HttpPost("phieu/{maHoaDon:int:min(1)}/mon-kem")]
        public async Task<IActionResult> ThemMonKem(int maHoaDon, [FromBody] ThemMonKemRequest? request, CancellationToken ct)
        {
            if (!LayPhien(out var maNhanVien, out var maCumRap)) return Forbid();
            var kq = await service.ThemMonKemAsync(maNhanVien, maCumRap, maHoaDon, request, ct);
            return this.PhanHoi(kq, k => k.DongDau!);
        }

        // ---------- Đọc / tra cứu phiếu ----------
        [HttpGet("phieu/cho-thanh-toan")]
        public async Task<IActionResult> LayPhieuChoThanhToan(CancellationToken ct)
        {
            if (!LayPhien(out _, out var maCumRap)) return Forbid();
            return Ok((await service.LayPhieuChoThanhToanAsync(maCumRap, ct)).Bang(0));
        }

        [HttpGet("phieu/tra-cuu")]
        public async Task<IActionResult> TraCuuPhieu([FromQuery] string? ma, CancellationToken ct)
        {
            if (!LayPhien(out _, out var maCumRap)) return Forbid();
            var kq = await service.TraCuuPhieuAsync(ma, maCumRap, ct);
            return this.PhanHoi(kq, await HoSoKemGiaoDichChoAsync(kq, ct));
        }

        [HttpGet("phieu/{maHoaDon:int:min(1)}")]
        public async Task<IActionResult> DocPhieu(int maHoaDon, CancellationToken ct)
        {
            if (!LayPhien(out _, out var maCumRap)) return Forbid();
            var kq = await service.DocPhieuAsync(maHoaDon, maCumRap, ct);
            return this.PhanHoi(kq, await HoSoKemGiaoDichChoAsync(kq, ct));
        }

        // Các khoản QR cổng đã thu nhưng chưa ghi nhận xong (chỉ hóa đơn thuộc cụm rạp đang trực).
        [HttpGet("giao-dich-cho-xu-ly")]
        public async Task<IActionResult> LayGiaoDichChoXuLy(CancellationToken ct)
        {
            if (!LayPhien(out _, out var maCumRap)) return Forbid();
            return Ok(await service.LayDanhSachGiaoDichQrChoXuLyAsync(maCumRap, ct));
        }

        // ---------- BV5: xác nhận thanh toán ----------
        // QR: backend đọc tổng tiền từ SQL, gọi cổng giả lập thu tiền rồi ghi nhận. Body chỉ có phương thức.
        [HttpPost("phieu/{maHoaDon:int:min(1)}/thanh-toan")]
        public async Task<IActionResult> ThanhToan(int maHoaDon, [FromBody] ThanhToanQuayRequest? request, CancellationToken ct)
        {
            if (!LayPhien(out var maNhanVien, out var maCumRap)) return Forbid();
            return await KetQuaThanhToanAsync(maHoaDon, maCumRap,
                await service.ThanhToanAsync(maHoaDon, maNhanVien, maCumRap, request, ct), ct);
        }

        // Xử lý lại khoản QR cổng ĐÃ thu (sau lỗi, tải lại trang, khởi động lại backend). Không tạo khoản thu mới.
        [HttpPost("phieu/{maHoaDon:int:min(1)}/xu-ly-lai-giao-dich")]
        public async Task<IActionResult> XuLyLaiGiaoDich(int maHoaDon, CancellationToken ct)
        {
            if (!LayPhien(out var maNhanVien, out var maCumRap)) return Forbid();
            return await KetQuaThanhToanAsync(maHoaDon, maCumRap,
                await service.XuLyLaiGiaoDichQrAsync(maHoaDon, maNhanVien, maCumRap, ct), ct);
        }

        private async Task<IActionResult> KetQuaThanhToanAsync(int maHoaDon, int maCumRap, KetQuaThuTuc kq, CancellationToken ct)
        {
            // DA_GHI_NHAN: giao dịch này đã ghi nhận cho phiếu (bấm lại, mất phản hồi): trả như thành công
            // với MaThanhToan cũ; thủ tục không ghi thêm thanh toán, không xuất vé lần nữa.
            if (!kq.ThanhCong && kq.MaKetQua != "DA_GHI_NHAN") return this.PhanHoi(kq, k => k.DongDau!);

            // Chỉ báo thành công khi hồ sơ phiếu đọc lại (theo cụm rạp) thực sự đã thanh toán.
            var phieu = await service.DocPhieuAsync(maHoaDon, maCumRap, ct);
            if (!phieu.ThanhCong || phieu.DongDau?.GetValueOrDefault("trangThaiHoaDon") as string != "Đã thanh toán")
                return this.PhanHoi(KetQuaThuTuc.Loi(phieu.ThanhCong ? "HO_SO_PHIEU_KHONG_HOP_LE" : phieu.MaKetQua), k => k.DongDau!);
            return Ok(new { ketQua = kq.DongDau, hoSo = HoSoPhieu(phieu) });
        }

        // Hồ sơ phiếu + khoản QR đang chờ xử lý (nếu có). Chỉ gọi sau khi thủ tục đọc phiếu đã xác minh cụm rạp.
        private async Task<Func<KetQuaThuTuc, object>> HoSoKemGiaoDichChoAsync(KetQuaThuTuc kq, CancellationToken ct)
        {
            if (!kq.ThanhCong || kq.DongDau is not { } phieu) return HoSoPhieu;
            var giaoDich = await service.LayGiaoDichQrChoXuLyAsync(phieu, ct);
            var giaoDichCho = giaoDich is null ? null : new
            {
                maGiaoDich = giaoDich.MaGiaoDich,
                soTienDaThu = giaoDich.SoTienDaThu,
                thoiGianThu = giaoDich.ThoiGianThu,
                ketQuaXuLy = giaoDich.KetQuaXuLy,
            };
            return k => new { phieu = k.DongDau, ve = k.Bang(1), mon = k.Bang(2), giaoDichCho };
        }

        // ---------- BV6: hủy phiếu chưa thanh toán ----------
        [HttpPost("phieu/{maHoaDon:int:min(1)}/huy")]
        public async Task<IActionResult> HuyPhieu(int maHoaDon, CancellationToken ct)
        {
            if (!LayPhien(out var maNhanVien, out var maCumRap)) return Forbid();
            var kq = await service.HuyPhieuAsync(maHoaDon, maNhanVien, maCumRap, ct);
            // DA_XU_LY: phiếu đã được hủy/hết hạn trước đó - với người bấm hủy, kết quả vẫn là phiếu đã hủy.
            return kq.MaKetQua == "DA_XU_LY" ? Ok(kq.DongDau) : this.PhanHoi(kq, k => k.DongDau!);
        }

        // ---------- BV8: hủy vé đã thanh toán + xác nhận hoàn tiền ----------
        [HttpPost("phieu/{maHoaDon:int:min(1)}/huy-ve")]
        public async Task<IActionResult> HuyVe(int maHoaDon, [FromBody] HuyVeRequest? request, CancellationToken ct)
        {
            if (!LayPhien(out var maNhanVien, out var maCumRap)) return Forbid();
            var kq = await service.HuyVeAsync(maHoaDon, request, maNhanVien, maCumRap, ct);
            return this.PhanHoi(kq, k => new { ketQua = k.DongDau, ve = k.Bang(1) });
        }

        [HttpPost("phieu/{maHoaDon:int:min(1)}/xac-nhan-hoan-tien")]
        public async Task<IActionResult> XacNhanDaHoanTien(int maHoaDon, [FromBody] XacNhanHoanTienRequest? request, CancellationToken ct)
        {
            if (!LayPhien(out var maNhanVien, out var maCumRap)) return Forbid();
            var kq = await service.XacNhanDaHoanTienAsync(maHoaDon, request, maNhanVien, maCumRap, ct);
            return this.PhanHoi(kq, k => k.DongDau!);
        }

        // Xin nghỉ phép đã chuyển sang NghiPhepController (api/nghi-phep) để mọi vai trò ca dùng chung.

        internal static object HoSoPhieu(KetQuaThuTuc kq) => new { phieu = kq.DongDau, ve = kq.Bang(1), mon = kq.Bang(2) };

        private bool LayPhien(out int maNhanVien, out int maCumRap)
        {
            var coNhanVien = int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out maNhanVien);
            var coCumRap = int.TryParse(User.FindFirstValue(AuthController.ClaimMaCumRap), out maCumRap);
            return coNhanVien && coCumRap && maNhanVien > 0 && maCumRap > 0;
        }
    }

    internal static class PhanHoiQuay
    {
        // Thành công: trả dữ liệu. Thất bại: mã HTTP theo mã kết quả + thông báo + dòng kết quả
        // (vd. TY_LE_GIAM_DA_DOI kèm tỷ lệ mới, GHE_DA_CO_NGUOI kèm danh sách ghế trùng).
        public static IActionResult PhanHoi(this ControllerBase controller, KetQuaThuTuc kq,
            Func<KetQuaThuTuc, object> duLieu, int trangThaiThanhCong = StatusCodes.Status200OK)
        {
            if (kq.ThanhCong) return controller.StatusCode(trangThaiThanhCong, duLieu(kq));

            var (trangThai, thongBao) = ThongBaoQuay.Lay(kq.MaKetQua);
            return controller.StatusCode(trangThai, new
            {
                maKetQua = kq.MaKetQua,
                message = thongBao,
                chiTiet = kq.DongDau?.GetValueOrDefault("chiTiet"),
                duLieu = kq.DongDau,
            });
        }
    }
}
