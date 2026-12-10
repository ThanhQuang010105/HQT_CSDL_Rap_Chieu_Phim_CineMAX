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

    private IActionResult LoiNghiepVu(string maKetQua) => maKetQua switch
    {
        "KHONG_CO_QUYEN" => Forbid(),
        "KHONG_TIM_THAY_NHAN_VIEN" => NotFound(new { maKetQua, message = "Không tìm thấy hồ sơ nhân viên trong cụm đang trực." }),
        "KHONG_TIM_THAY_DON" => NotFound(new { maKetQua, message = "Không tìm thấy đơn nghỉ phép trong cụm đang trực." }),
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
