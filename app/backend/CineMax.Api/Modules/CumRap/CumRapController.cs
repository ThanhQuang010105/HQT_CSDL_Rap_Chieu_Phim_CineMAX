using System.Data;
using System.Globalization;
using System.Security.Claims;
using System.Text.Json;
using CineMax.Api.Core.ThanhToan;
using CineMax.Api.Modules.TaiKhoan;
using CineMax.Api.Modules.TepAnh.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using static CineMax.Api.Modules.CumRap.CumRapRepository;

namespace CineMax.Api.Modules.CumRap;

[ApiController]
[Authorize(Roles = nameof(VaiTro.QuanTri))]
[Route("api/quan-tri/cum-rap")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class CumRapController(CumRapRepository repository, ICongThanhToan cong, TepAnhService anh) : ControllerBase
{
    private int QuanTri => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!, CultureInfo.InvariantCulture);

    [HttpGet]
    public Task<IActionResult> DanhSach(CancellationToken ct) => XuLy(async () =>
        Content((string?)await repository.GoiAsync("dbo.sp_DocCumRapQuanTri", QuanTri, ct) ?? "[]", "application/json"));

    [HttpGet("quan-ly")]
    public Task<IActionResult> QuanLy(CancellationToken ct) => XuLy(async () =>
        Content((string?)await repository.GoiAsync("dbo.sp_DocQuanLyCumRap", QuanTri, ct) ?? "[]", "application/json"));

    [HttpGet("{ma:int:min(1)}")]
    public Task<IActionResult> ChiTiet(int ma, CancellationToken ct) => XuLy(async () =>
    {
        var json = (string?)await repository.GoiAsync("dbo.sp_DocCumRapQuanTri", QuanTri, ct,
            p => Them(p, "@MaCumRap", SqlDbType.Int, ma)) ?? "[]";
        using var doc = JsonDocument.Parse(json);
        return doc.RootElement.GetArrayLength() == 0 ? NotFound(new { message = "Không tìm thấy cụm rạp." })
            : Content(doc.RootElement[0].GetRawText(), "application/json");
    });

    [HttpPost]
    public Task<IActionResult> Tao(CumRapRequest request, CancellationToken ct) => Luu(null, request, ct);

    [HttpPut("{ma:int:min(1)}")]
    public Task<IActionResult> Sua(int ma, CumRapRequest request, CancellationToken ct) => Luu(ma, request, ct);

    private Task<IActionResult> Luu(int? ma, CumRapRequest r, CancellationToken ct) => XuLy(async () =>
    {
        var version = ma.HasValue ? DocPhienBan(r.PhienBan) : null;
        if (ma.HasValue && version is null) return BadRequest(new { message = "Thiếu phiên bản cụm rạp. Hãy tải lại." });
        var id = await repository.GoiAsync("dbo.sp_LuuCumRapQuanTri", QuanTri, ct, p =>
        {
            Them(p, "@MaCumRap", SqlDbType.Int, ma);
            Them(p, "@TenCumRap", SqlDbType.NVarChar, r.TenCumRap.Trim(), 100);
            Them(p, "@ThanhPho", SqlDbType.NVarChar, r.ThanhPho.Trim(), 30);
            Them(p, "@DiaChi", SqlDbType.NVarChar, r.DiaChi.Trim(), 200);
            Them(p, "@DienThoai", SqlDbType.VarChar, r.DienThoai, 20);
            Them(p, "@Email", SqlDbType.NVarChar, r.Email, 254);
            Them(p, "@NgayKhaiTruong", SqlDbType.Date, r.NgayKhaiTruong?.ToDateTime(TimeOnly.MinValue));
            Them(p, "@MaQuanLy", SqlDbType.Int, r.MaQuanLy);
            Them(p, "@PhienBan", SqlDbType.Binary, version, 8);
            Them(p, "@KhoaTao", SqlDbType.UniqueIdentifier, r.KhoaTao);
        });
        return StatusCode(ma.HasValue ? 200 : 201, new { maCumRap = id });
    });

    [HttpPut("{ma:int:min(1)}/trang-thai")]
    public Task<IActionResult> TrangThai(int ma, TrangThaiCumRapRequest r, CancellationToken ct) => XuLy(async () =>
    {
        var version = DocPhienBan(r.PhienBan);
        if (version is null) return BadRequest(new { message = "Phiên bản không hợp lệ. Hãy tải lại." });
        var pending = r.TrangThai == "Đang hoạt động" ? [] : await cong.LayGiaoDichChoXuLyAsync(ct);
        await repository.GoiAsync("dbo.sp_DoiTrangThaiCumRap", QuanTri, ct, p =>
        {
            Them(p, "@MaCumRap", SqlDbType.Int, ma);
            Them(p, "@TrangThai", SqlDbType.NVarChar, r.TrangThai, 30);
            Them(p, "@PhienBan", SqlDbType.Binary, version, 8);
            Them(p, "@HoaDonCho", SqlDbType.NVarChar, JsonSerializer.Serialize(pending.Select(x => x.MaHoaDon).OfType<int>()), -1);
        });
        return NoContent();
    });

    [HttpDelete("{ma:int:min(1)}/anh")]
    public Task<IActionResult> XoaAnh(int ma, PhienBanCumRapRequest r, CancellationToken ct) => XuLy(async () =>
    {
        var version = DocPhienBan(r.PhienBan);
        if (version is null) return BadRequest(new { message = "Phiên bản không hợp lệ. Hãy tải lại." });
        await repository.GoiAsync("dbo.sp_GoAnhCumRap", QuanTri, ct, p =>
        {
            Them(p, "@MaCumRap", SqlDbType.Int, ma);
            Them(p, "@PhienBan", SqlDbType.Binary, version, 8);
        });
        await anh.DonAnhCumRapAsync(ma);
        return NoContent();
    });

    [HttpPost("{ma:int:min(1)}/phong")]
    public Task<IActionResult> TaoPhong(int ma, TaoPhongQuanTriRequest r, CancellationToken ct) => XuLy(async () =>
    {
        if (r.HangGhe.Any(row => row is null) || r.Ghe?.Any(seat => seat is null) == true)
            return BadRequest(new { message = "Hàng ghế và vị trí ghế không được để trống." });
        var version = DocPhienBan(r.PhienBan);
        if (version is null) return BadRequest(new { message = "Phiên bản không hợp lệ. Hãy tải lại." });
        var id = await repository.GoiAsync("dbo.sp_TaoPhongQuanTri", QuanTri, ct, p =>
        {
            Them(p, "@MaCumRap", SqlDbType.Int, ma);
            Them(p, "@PhienBan", SqlDbType.Binary, version, 8);
            Them(p, "@KhoaTao", SqlDbType.UniqueIdentifier, r.KhoaTao);
            Them(p, "@TenPhong", SqlDbType.NVarChar, r.TenPhong.Trim(), 50);
            Them(p, "@LoaiPhong", SqlDbType.NVarChar, r.LoaiPhong, 20);
            Them(p, "@HangGhe", SqlDbType.NVarChar, JsonSerializer.Serialize(r.HangGhe.Select(row => new { hang = row.Hang, soGhe = row.SoGhe, loaiGhe = row.LoaiGhe })), -1);
            Them(p, "@Ghe", SqlDbType.NVarChar, JsonSerializer.Serialize((r.Ghe ?? []).Select(seat => new { hang = seat.Hang, cot = seat.Cot, loaiGhe = seat.LoaiGhe })), -1);
        });
        return StatusCode(201, new { maPhong = id });
    });

    [HttpDelete("{ma:int:min(1)}/phong/{phong:int:min(1)}")]
    public Task<IActionResult> XoaPhong(int ma, int phong, XoaPhongQuanTriRequest r, CancellationToken ct) => XuLy(async () =>
    {
        var version = DocPhienBan(r.PhienBan);
        var roomVersion = DocPhienBan(r.PhienBanPhong);
        if (version is null || roomVersion is null) return BadRequest(new { message = "Phiên bản không hợp lệ. Hãy tải lại." });
        await repository.GoiAsync("dbo.sp_XoaPhongQuanTri", QuanTri, ct, p =>
        {
            Them(p, "@MaCumRap", SqlDbType.Int, ma);
            Them(p, "@MaPhong", SqlDbType.Int, phong);
            Them(p, "@PhienBan", SqlDbType.Binary, version, 8);
            Them(p, "@PhienBanPhong", SqlDbType.Binary, roomVersion, 8);
        });
        return NoContent();
    });

    private static byte[]? DocPhienBan(string? value)
    {
        var bytes = new byte[8];
        return Convert.TryFromBase64String(value ?? "", bytes, out var count) && count == 8 ? bytes : null;
    }

    private async Task<IActionResult> XuLy(Func<Task<IActionResult>> action)
    {
        if (Request.Method != "GET" && Request.Headers["Sec-Fetch-Site"].ToString() is "cross-site" or "same-site") return Forbid();
        try { return await action(); }
        catch (SqlException ex) when (ex.Number == 51201) { return Forbid(); }
        catch (SqlException ex) when (ex.Number is >= 51202 and <= 51207)
        { return StatusCode(ex.Number == 51202 ? 400 : 409, new { message = ex.Message }); }
        catch (SqlException ex) when (ex.Number is 1205 or 1222)
        { return Conflict(new { message = "Dữ liệu đang được cập nhật. Hãy tải lại và thử lại." }); }
        catch (SqlException ex) when (ex.Number is 2601 or 2627)
        { return Conflict(new { message = "Tên phòng hoặc yêu cầu khởi tạo đã tồn tại. Hãy tải lại và kiểm tra." }); }
    }
}
