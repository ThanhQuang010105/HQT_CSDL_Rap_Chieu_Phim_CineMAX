using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using CineMax.Api.Modules.NhanSu.DTOs;
using CineMax.Api.Modules.NhanSu.Repositories;
using CineMax.Api.Modules.TaiKhoan;
using CineMax.Api.Modules.TaiKhoan.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.NhanSu.Controllers;

[ApiController]
[Route("api/nhan-su")]
[Authorize(Roles = nameof(VaiTro.QuanLy))]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
[ProducesResponseType(StatusCodes.Status400BadRequest)]
[ProducesResponseType(StatusCodes.Status401Unauthorized)]
[ProducesResponseType(StatusCodes.Status403Forbidden)]
public sealed class NhanSuController(NhanSuRepository repository) : ControllerBase
{
    [HttpGet("nhan-vien")]
    [ProducesResponseType(typeof(IReadOnlyList<MucNhanVien>), StatusCodes.Status200OK)]
    public Task<IActionResult> DocNhanVien(
        [FromQuery, StringLength(100)] string? tuKhoa, [FromQuery, StringLength(30)] string? loaiNV,
        [FromQuery, StringLength(20)] string? trangThai, CancellationToken ct) =>
        ThucHienAsync(async (quanLy, cumRap) =>
        {
            var (ma, duLieu) = await repository.DocNhanVienAsync(quanLy, cumRap, tuKhoa, loaiNV, trangThai, ct);
            return ma == "OK" ? Ok(duLieu) : LoiNghiepVu(ma);
        });

    [HttpGet("nhan-vien/{maNhanVien:int:min(1)}")]
    [ProducesResponseType(typeof(HoSoNhanVien), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<IActionResult> DocHoSo(int maNhanVien, CancellationToken ct) =>
        ThucHienAsync(async (quanLy, cumRap) =>
        {
            var (ma, duLieu) = await repository.DocHoSoAsync(quanLy, cumRap, maNhanVien, ct);
            return ma == "OK" ? Ok(duLieu) : LoiNghiepVu(ma);
        });

    [HttpPost("nhan-vien")]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public Task<IActionResult> ThemNhanVien(LuuHoSoNhanVienRequest request, CancellationToken ct) =>
        LuuHoSo(null, request, ct);

    [HttpPut("nhan-vien/{maNhanVien:int:min(1)}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public Task<IActionResult> SuaNhanVien(int maNhanVien, LuuHoSoNhanVienRequest request, CancellationToken ct) =>
        LuuHoSo(maNhanVien, request, ct);

    [HttpGet("phan-ca")]
    [ProducesResponseType(typeof(LichPhanCa), StatusCodes.Status200OK)]
    public Task<IActionResult> DocLich([FromQuery, Required] DateOnly? tuNgay, CancellationToken ct) =>
        ThucHienAsync(async (quanLy, cumRap) =>
        {
            var (ma, duLieu) = await repository.DocLichAsync(quanLy, cumRap, tuNgay.GetValueOrDefault(), ct);
            return ma == "OK" ? Ok(duLieu) : LoiNghiepVu(ma);
        });

    [HttpGet("cham-cong")]
    [ProducesResponseType(typeof(IReadOnlyList<MucChamCong>), StatusCodes.Status200OK)]
    public Task<IActionResult> DocChamCong([FromQuery, Required] DateOnly? ngayLam, CancellationToken ct) =>
        ThucHienAsync(async (quanLy, cumRap) =>
        {
            var (ma, duLieu) = await repository.DocChamCongAsync(quanLy, cumRap, ngayLam.GetValueOrDefault(), ct);
            return ma == "OK" ? Ok(duLieu) : LoiNghiepVu(ma);
        });

    [HttpPut("cham-cong/{maPhanCong:int:min(1)}/xac-nhan")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public Task<IActionResult> XacNhanChamCong(int maPhanCong, XacNhanChamCongRequest request, CancellationToken ct) =>
        ThucHienAsync(async (quanLy, cumRap) =>
        {
            var ma = await repository.XacNhanChamCongAsync(quanLy, cumRap, maPhanCong, request, ct);
            return ma == "OK" ? NoContent() : LoiNghiepVu(ma);
        });

    [HttpPut("cham-cong/{ngayLam}/{maCa:int:min(1)}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public Task<IActionResult> XacNhanChamCongTheoCa(
        DateOnly ngayLam, int maCa, XacNhanChamCongTheoCaRequest request, CancellationToken ct) =>
        ThucHienAsync(async (quanLy, cumRap) =>
        {
            if (request.DanhSach.Any(muc => muc is null) ||
                !DanhSachHopLe(request.DanhSach.Select(muc => muc.MaPhanCong).ToArray()))
                return LoiNghiepVu("DU_LIEU_KHONG_HOP_LE");

            var (ma, maPhanCong) = await repository.XacNhanChamCongTheoCaAsync(quanLy, cumRap, ngayLam, maCa, request.DanhSach, ct);
            return ma == "OK" ? NoContent() : LoiNghiepVu(ma, maPhanCong);
        });

    [HttpGet("hoa-hong")]
    [ProducesResponseType(typeof(BangHoaHongThang), StatusCodes.Status200OK)]
    public Task<IActionResult> DocHoaHong(
        [FromQuery, Range(1900, 9998)] short nam, [FromQuery, Range(1, 12)] byte thang, CancellationToken ct) =>
        DocHoacChotHoaHong(nam, thang, null, ct);

    [HttpPut("hoa-hong/{nam:int:range(1900,9998)}/{thang:int:range(1,12)}")]
    [ProducesResponseType(typeof(BangHoaHongThang), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public Task<IActionResult> ChotHoaHong(short nam, byte thang, ChotHoaHongRequest request, CancellationToken ct) =>
        DocHoacChotHoaHong(nam, thang, request.TyLeDaXem, ct);

    [HttpGet("luong")]
    [ProducesResponseType(typeof(BangLuongThang), StatusCodes.Status200OK)]
    public Task<IActionResult> DocBangLuong(
        [FromQuery, Range(1900, 9998)] short nam, [FromQuery, Range(1, 12)] byte thang,
        [FromQuery, Range(1, int.MaxValue)] int? maLanChot, CancellationToken ct) =>
        ThucHienAsync(async (quanLy, cumRap) =>
        {
            var (ma, duLieu) = await repository.DocBangLuongAsync(quanLy, cumRap, nam, thang, maLanChot, ct);
            return ma == "OK" ? Ok(duLieu) : LoiNghiepVu(ma);
        });

    [HttpPost("luong/{nam:int:range(1900,9998)}/{thang:int:range(1,12)}/chot")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public Task<IActionResult> ChotBangLuong(short nam, byte thang, ChotBangLuongRequest request, CancellationToken ct) =>
        ThucHienAsync(async (quanLy, cumRap) =>
        {
            var ma = await repository.ChotBangLuongAsync(quanLy, cumRap, nam, thang, request.PhienBan, ct);
            return ma == "OK" ? NoContent() : LoiNghiepVu(ma);
        });

    [HttpPost("luong/{nam:int:range(1900,9998)}/{thang:int:range(1,12)}/mo-lai/{maLanChot:int:min(1)}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public Task<IActionResult> MoLaiBangLuong(short nam, byte thang, int maLanChot, MoLaiBangLuongRequest request, CancellationToken ct) =>
        ThucHienAsync(async (quanLy, cumRap) =>
        {
            var ma = await repository.MoLaiBangLuongAsync(quanLy, cumRap, nam, thang, maLanChot, request.LyDo, ct);
            return ma == "OK" ? NoContent() : LoiNghiepVu(ma);
        });

    [HttpPut("luong/{nam:int:range(1900,9998)}/{thang:int:range(1,12)}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public Task<IActionResult> LuuKyLuong(short nam, byte thang, LuuKyLuongRequest request, CancellationToken ct) =>
        ThucHienAsync(async (quanLy, cumRap) =>
        {
            var ma = await repository.LuuKyLuongAsync(quanLy, cumRap, nam, thang, request.GioCongChuan!.Value, ct);
            return ma == "OK" ? NoContent() : LoiNghiepVu(ma);
        });

    [HttpPut("luong/{nam:int:range(1900,9998)}/{thang:int:range(1,12)}/nghi-huong-luong/{maDon:int:min(1)}/{ngay}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public Task<IActionResult> LuuNghiHuongLuong(
        short nam, byte thang, int maDon, DateOnly ngay, LuuNghiHuongLuongRequest request, CancellationToken ct) =>
        ThucHienAsync(async (quanLy, cumRap) =>
        {
            var ma = await repository.LuuNghiHuongLuongAsync(quanLy, cumRap, nam, thang, maDon, ngay, request, ct);
            return ma == "OK" ? NoContent() : LoiNghiepVu(ma);
        });

    [HttpDelete("luong/{nam:int:range(1900,9998)}/{thang:int:range(1,12)}/nghi-huong-luong/{maDon:int:min(1)}/{ngay}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public Task<IActionResult> XoaNghiHuongLuong(short nam, byte thang, int maDon, DateOnly ngay, CancellationToken ct) =>
        ThucHienAsync(async (quanLy, cumRap) =>
        {
            var ma = await repository.LuuNghiHuongLuongAsync(quanLy, cumRap, nam, thang, maDon, ngay, null, ct);
            return ma == "OK" ? NoContent() : LoiNghiepVu(ma);
        });

    private Task<IActionResult> DocHoacChotHoaHong(short nam, byte thang, decimal? tyLeDaXem, CancellationToken ct) =>
        ThucHienAsync(async (quanLy, cumRap) =>
        {
            var (ma, duLieu) = await repository.TinhHoaHongAsync(quanLy, cumRap, nam, thang, tyLeDaXem, ct);
            return ma == "OK" ? Ok(duLieu) : LoiNghiepVu(ma);
        });

    [HttpGet("nhan-vien/vi-tri")]
    [HttpGet("nhan-vien/{id:int:min(1)}/vi-tri")]
    public Task<IActionResult> DocViTri([FromRoute] int? id, [FromQuery, StringLength(30)] string? loaiNV, CancellationToken ct) =>
        ThucHienAsync(async (quanLy, cumRap) =>
        {
            var (ma, duLieu) = await repository.DocViTriAsync(quanLy, cumRap, id, loaiNV, ct);
            return ma == "OK" ? Ok(duLieu) : LoiNghiepVu(ma);
        });

    [HttpPut("nhan-vien/{id:int:min(1)}/vi-tri")]
    public Task<IActionResult> LuuViTri(int id, LuuViTriRequest request, CancellationToken ct) =>
        ThucHienAsync(async (quanLy, cumRap) =>
        {
            if (!ViTriHopLe(request.ViTri))
                return LoiNghiepVu("DU_LIEU_KHONG_HOP_LE");

            var ma = await repository.LuuViTriAsync(quanLy, cumRap, id, request, ct);
            return ma == "OK" ? NoContent() : LoiNghiepVu(ma);
        });

    [HttpGet("phan-ca/ung-vien")]
    [ProducesResponseType(typeof(DanhSachUngVienPhanCa), StatusCodes.Status200OK)]
    public Task<IActionResult> DocUngVien(
        [FromQuery, Required] DateOnly? ngayLam, [FromQuery, Range(1, int.MaxValue)] int maCa,
        [FromQuery, StringLength(100)] string? tuKhoa, [FromQuery, StringLength(30)] string? loaiNV,
        CancellationToken ct) =>
        ThucHienAsync(async (quanLy, cumRap) =>
        {
            var (ma, duLieu) = await repository.DocUngVienAsync(quanLy, cumRap, ngayLam.GetValueOrDefault(), maCa, tuKhoa, loaiNV, ct);
            return ma == "OK" ? Ok(duLieu) : LoiNghiepVu(ma);
        });

    [HttpGet("phan-ca/de-xuat")]
    [ProducesResponseType(typeof(DeXuatNhanSuCa), StatusCodes.Status200OK)]
    public Task<IActionResult> DocDeXuat(
        [FromQuery, Required] DateOnly? ngayLam, [FromQuery, Range(1, int.MaxValue)] int maCa, CancellationToken ct) =>
        ThucHienAsync(async (quanLy, cumRap) =>
        {
            var (ma, duLieu) = await repository.DocDeXuatAsync(quanLy, cumRap, ngayLam.GetValueOrDefault(), maCa, ct);
            return ma == "OK" ? Ok(duLieu) : LoiNghiepVu(ma);
        });

    [HttpPut("phan-ca/{ngayLam}/{maCa:int:min(1)}")]
    [ProducesResponseType(typeof(KetQuaLuuPhanCongCa), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public Task<IActionResult> LuuPhanCong(DateOnly ngayLam, int maCa, LuuPhanCongCaRequest request, CancellationToken ct) =>
        ThucHienAsync(async (quanLy, cumRap) =>
        {
            if (!DanhSachHopLe(request.DanhSachDaTai) || !DanhSachHopLe(request.DanhSachNhanVien) ||
                (request.ViTri is { } viTri && (viTri.Any(row => row is null || !request.DanhSachNhanVien.Contains(row.MaNhanVien)) ||
                    !DanhSachHopLe(viTri.Select(row => row.MaNhanVien).ToArray()))))
                return BadRequest(new { maKetQua = "DU_LIEU_KHONG_HOP_LE", message = "Mỗi danh sách phải gồm mã nhân viên hợp lệ và không trùng." });

            var (ma, duLieu) = await repository.LuuLichAsync(quanLy, cumRap, ngayLam, maCa, request, ct);
            return ma switch
            {
                "OK" => Ok(duLieu),
                "XUNG_DOT_PHAN_CA" => Conflict(new
                {
                    maKetQua = ma, message = "Một số nhân viên không thể được phân vào ca này.", xungDot = duLieu?.XungDot
                }),
                _ => LoiNghiepVu(ma)
            };
        });

    [HttpGet("nghi-phep")]
    [ProducesResponseType(typeof(IReadOnlyList<DonNghiPhep>), StatusCodes.Status200OK)]
    public Task<IActionResult> DocDanhSachDon(
        [FromQuery, StringLength(100)] string? tuKhoa, [FromQuery, StringLength(20)] string? trangThaiDuyet,
        CancellationToken ct) =>
        ThucHienAsync(async (quanLy, cumRap) =>
        {
            var (ma, duLieu) = await repository.DocDonAsync(quanLy, cumRap, null, tuKhoa, trangThaiDuyet, ct);
            return ma == "OK" ? Ok(duLieu) : LoiNghiepVu(ma);
        });

    [HttpGet("nghi-phep/{maDon:int:min(1)}")]
    [ProducesResponseType(typeof(DonNghiPhep), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<IActionResult> DocDon(int maDon, CancellationToken ct) =>
        ThucHienAsync(async (quanLy, cumRap) =>
        {
            var (ma, duLieu) = await repository.DocDonAsync(quanLy, cumRap, maDon, null, null, ct);
            if (ma != "OK") return LoiNghiepVu(ma);
            return duLieu is { Count: 1 } ? Ok(duLieu[0]) : LoiNghiepVu("KHONG_TIM_THAY_DON");
        });

    [HttpPatch("nghi-phep/{maDon:int:min(1)}/quyet-dinh")]
    [ProducesResponseType(typeof(KetQuaXuLyDonNghiPhep), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public Task<IActionResult> XuLyDon(int maDon, XuLyDonNghiPhepRequest request, CancellationToken ct) =>
        ThucHienAsync(async (quanLy, cumRap) =>
        {
            var (ma, duLieu) = await repository.XuLyDonAsync(quanLy, cumRap, maDon, request.ChapNhan.GetValueOrDefault(), ct);
            return ma == "OK" ? Ok(duLieu) : LoiNghiepVu(ma);
        });

    private Task<IActionResult> LuuHoSo(int? maNhanVien, LuuHoSoNhanVienRequest request, CancellationToken ct) =>
        ThucHienAsync(async (quanLy, cumRap) =>
        {
            if (request.ViTri is { } viTri && (maNhanVien.HasValue || !ViTriHopLe(viTri)))
                return LoiNghiepVu("DU_LIEU_KHONG_HOP_LE");

            var (ma, id) = await repository.LuuHoSoAsync(quanLy, cumRap, maNhanVien, request, ct);
            if (ma != "OK") return LoiNghiepVu(ma);
            var data = new { maNhanVien = id };
            return maNhanVien.HasValue ? Ok(data) : CreatedAtAction(nameof(DocHoSo), new { maNhanVien = id }, data);
        });

    private async Task<IActionResult> ThucHienAsync(Func<int, int, Task<IActionResult>> action)
    {
        if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var quanLy) || quanLy <= 0 ||
            !int.TryParse(User.FindFirstValue(AuthController.ClaimMaCumRap), out var cumRap) || cumRap <= 0)
            return Forbid();

        try { return await action(quanLy, cumRap); }
        catch (SqlException ex) when (ex.Number is 1205 or 1222) { return LoiNghiepVu("THU_LAI"); }
    }

    private IActionResult LoiNghiepVu(string maKetQua, int? maPhanCong = null) => maKetQua switch
    {
        "KHONG_CO_QUYEN" => Forbid(),
        "LUONG_QUAN_LY_CHI_QUAN_TRI" => StatusCode(StatusCodes.Status403Forbidden, new { maKetQua, message = "Chỉ quản trị viên được thiết lập lương hoặc thay đổi vai trò quản lý." }),
        "KHONG_DUOC_TU_SUA_LUONG" => StatusCode(StatusCodes.Status403Forbidden, new { maKetQua, message = "Bạn không được tự thay đổi mức lương, hình thức lương hoặc loại hình làm việc của chính mình." }),
        "KHONG_TIM_THAY_NHAN_VIEN" => NotFound(new { maKetQua, message = "Không tìm thấy hồ sơ nhân viên trong cụm đang trực." }),
        "KHONG_TIM_THAY_DON" => NotFound(new { maKetQua, message = "Không tìm thấy đơn nghỉ phép trong cụm đang trực." }),
        "KHONG_TIM_THAY_PHAN_CONG" => NotFound(new { maKetQua, maPhanCong, message = "Không tìm thấy phân công trong ca hoặc cụm rạp đã chọn." }),
        "GIO_CHAM_CONG_KHONG_HOP_LE" => BadRequest(new { maKetQua, maPhanCong, message = "Kiểm tra giờ vào, giờ ra và phút nghỉ. Thời gian làm phải giao với ca đã phân và giờ ra không được ở tương lai." }),
        "PHAN_CONG_DA_HUY" => Conflict(new { maKetQua, maPhanCong, message = "Phân công đã bị hủy." }),
        "CA_CHUA_KET_THUC" => Conflict(new { maKetQua, maPhanCong, message = "Có thể xác nhận chấm công sau khi ca theo lịch kết thúc." }),
        "CA_DA_XAC_NHAN" => Conflict(new { maKetQua, maPhanCong, message = "Phân công đã được xác nhận với số liệu khác. Hãy tải lại danh sách để xem." }),
        "KY_HOA_HONG_TUONG_LAI" => BadRequest(new { maKetQua, message = "Chọn tháng hiện tại hoặc một tháng đã qua." }),
        "KY_HOA_HONG_CHUA_KET_THUC" => Conflict(new { maKetQua, message = "Có thể chốt hoa hồng sau khi tháng kết thúc." }),
        "TY_LE_HOA_HONG_DA_DOI" => Conflict(new { maKetQua, message = "Tỷ lệ hoa hồng vừa thay đổi. Hãy tải lại để kiểm tra số tiền trước khi chốt." }),
        "TY_LE_HOA_HONG_KHONG_HOP_LE" => Conflict(new { maKetQua, message = "Kiểm tra tham số tỷ lệ hoa hồng trong Quản trị hệ thống." }),
        "KY_LUONG_TUONG_LAI" => BadRequest(new { maKetQua, message = "Chọn tháng hiện tại hoặc một tháng đã qua." }),
        "KY_LUONG_CHUA_KET_THUC" => Conflict(new { maKetQua, message = "Chỉ chốt được kỳ lương sau khi tháng kết thúc." }),
        "KY_LUONG_DA_CHOT" => Conflict(new { maKetQua, message = "Kỳ lương đã chốt. Mở lại kỳ nếu cần điều chỉnh." }),
        "BANG_LUONG_CAN_XU_LY" => Conflict(new { maKetQua, message = "Hãy xử lý các mục còn thiếu hoặc sai trước khi chốt lương." }),
        "BANG_LUONG_DA_DOI" => Conflict(new { maKetQua, message = "Dữ liệu bảng lương đã thay đổi. Hãy kiểm tra lại trước khi xác nhận." }),
        "KHONG_TIM_THAY_LAN_CHOT" => NotFound(new { maKetQua, message = "Không tìm thấy lần chốt trong kỳ lương này." }),
        "CHUA_TAO_KY_LUONG" => Conflict(new { maKetQua, message = "Hãy tạo kỳ lương trước khi nhập giờ nghỉ hưởng lương." }),
        "GIO_NGHI_CHUA_KET_THUC" => Conflict(new { maKetQua, message = "Chỉ ghi nhận thời gian nghỉ đã kết thúc." }),
        "GIO_NGHI_TRUNG_CHAM_CONG" => Conflict(new { maKetQua, message = "Khoảng nghỉ trùng với chấm công đã xác nhận." }),
        "TRUNG_GIO_NGHI_HUONG_LUONG" => Conflict(new { maKetQua, message = "Khoảng nghỉ trùng với giờ nghỉ hưởng lương đã ghi nhận." }),
        "DU_LIEU_KHONG_HOP_LE" => BadRequest(new { maKetQua, message = "Kiểm tra lại các trường dữ liệu đã nhập." }),
        "CCCD_DA_TON_TAI" => Conflict(new { maKetQua, message = "Số CMND hoặc CCCD đã được sử dụng." }),
        "LOAI_NV_DA_GAN_TAI_KHOAN" => Conflict(new { maKetQua, message = "Hồ sơ đã có tài khoản nên không thể đổi loại nhân viên tại đây." }),
        "LICH_CA_DA_THAY_DOI" => Conflict(new { maKetQua, message = "Lịch ca đã thay đổi. Vui lòng tải lại trước khi lưu." }),
        "CA_DA_KET_THUC" => Conflict(new { maKetQua, message = "Ca đã kết thúc." }),
        "DON_DA_XU_LY" => Conflict(new { maKetQua, message = "Đơn nghỉ phép đã được xử lý." }),
        "CON_CA_TRONG_KY_NGHI" => Conflict(new { maKetQua, message = "Nhân viên vẫn còn ca trong kỳ nghỉ. Hãy xử lý lịch ca trước khi duyệt." }),
        "TRUNG_KY_NGHI_PHEP" => Conflict(new { maKetQua, message = "Kỳ nghỉ trùng với đơn đã duyệt." }),
        "VI_TRI_DANG_CO_CA" => Conflict(new { maKetQua, message = "Vị trí vẫn còn ca đã phân công. Hãy xử lý các ca trước khi bỏ vị trí." }),
        "THU_LAI" => Conflict(new { maKetQua, message = "Dữ liệu đang được cập nhật. Vui lòng thử lại." }),
        _ => Problem("Không thể xử lý yêu cầu nhân sự.")
    };

    private static bool DanhSachHopLe(int[] ids) => ids.All(id => id > 0) && ids.Distinct().Count() == ids.Length;

    private static bool ViTriHopLe(string[] viTri) =>
        viTri.All(v => v is "BOX_OFFICE" or "CONCESSION" or "FLOOR" or "TECHNICAL" or "MANAGER") &&
        viTri.Distinct(StringComparer.Ordinal).Count() == viTri.Length;
}
