using System.ComponentModel.DataAnnotations;
using System.Data;
using System.Globalization;
using System.Security.Claims;
using CineMax.Api.Core.Database;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.TaiKhoan.Controllers;

public sealed record MucLuongQuanLy(
    [Range(typeof(decimal), "0.01", "9999999999999999.99")] decimal LuongCoBan,
    [Required, RegularExpression("^(Theo tháng|Theo giờ)$")] string HinhThucLuong,
    [Required, RegularExpression("^(Full-time|Part-time)$")] string LoaiHinhLamViec);
public sealed record LuongQuanLyDaXem(decimal LuongCoBan, string? HinhThucLuong, string? LoaiHinhLamViec);
public sealed record SuaLuongQuanLyRequest([Required] MucLuongQuanLy Moi, [Required] LuongQuanLyDaXem DaXem);

[ApiController]
[Route("api/quan-tri/tai-khoan-nhan-vien/{maNhanVien:int:min(1)}/luong")]
[Authorize(Roles = nameof(VaiTro.QuanTri))]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class LuongQuanLyController : ControllerBase
{
    [HttpGet]
    public Task<IActionResult> Doc(int maNhanVien, CancellationToken ct) => XuLy(maNhanVien, null, ct);

    [HttpPut]
    public Task<IActionResult> Sua(int maNhanVien, SuaLuongQuanLyRequest data, CancellationToken ct) => XuLy(maNhanVien, data, ct);

    private async Task<IActionResult> XuLy(int maNhanVien, SuaLuongQuanLyRequest? data, CancellationToken ct)
    {
        if (data is not null && Request.Headers["Sec-Fetch-Site"].ToString() is "cross-site" or "same-site") return Forbid();
        await using var db = DbHelper.CreateConnection();
        await using var cmd = new SqlCommand("dv.sp_LuongQuanLy", db) { CommandType = CommandType.StoredProcedure };
        cmd.Parameters.Add("@MaQuanTri", SqlDbType.Int).Value = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!, CultureInfo.InvariantCulture);
        cmd.Parameters.Add("@MaNhanVien", SqlDbType.Int).Value = maNhanVien;
        if (data is not null)
        {
            cmd.Parameters.Add("@CapNhat", SqlDbType.Bit).Value = true;
            foreach (var (value, suffix) in new[] { (new LuongQuanLyDaXem(data.Moi.LuongCoBan, data.Moi.HinhThucLuong, data.Moi.LoaiHinhLamViec), ""), (data.DaXem, "DaXem") })
            {
                cmd.Parameters.Add(new SqlParameter(suffix == "" ? "@LuongCoBan" : "@LuongDaXem", SqlDbType.Decimal)
                    { Precision = 18, Scale = 2, Value = value.LuongCoBan });
                cmd.Parameters.Add(suffix == "" ? "@HinhThucLuong" : "@HinhThucDaXem", SqlDbType.NVarChar, 30).Value = (object?)value.HinhThucLuong ?? DBNull.Value;
                cmd.Parameters.Add(suffix == "" ? "@LoaiHinhLamViec" : "@LoaiHinhDaXem", SqlDbType.VarChar, 20).Value = (object?)value.LoaiHinhLamViec ?? DBNull.Value;
            }
        }
        try
        {
            await db.OpenAsync(ct);
            await using var reader = await cmd.ExecuteReaderAsync(ct);
            if (!await reader.ReadAsync(ct)) return Problem("Chưa đọc được thông tin lương.");
            var maKetQua = reader.GetString(0);
            if (maKetQua == "KHONG_CO_QUYEN") return Forbid();
            if (maKetQua == "KHONG_TIM_THAY_NHAN_VIEN") return NotFound(new { message = "Không tìm thấy hồ sơ quản lý." });
            if (maKetQua == "LUONG_DA_THAY_DOI") return Conflict(new { maKetQua, message = "Lương đã thay đổi ở phiên khác. Hãy tải lại trước khi sửa." });
            if (maKetQua != "OK") return BadRequest(new { maKetQua, message = "Kiểm tra lại thông tin lương." });
            await reader.NextResultAsync(ct);
            if (!await reader.ReadAsync(ct)) return Problem("Chưa đọc được thông tin lương.");
            return Ok(new LuongQuanLyDaXem(reader.GetDecimal(0), reader.IsDBNull(1) ? null : reader.GetString(1), reader.IsDBNull(2) ? null : reader.GetString(2)));
        }
        catch (SqlException ex) when (ex.Number is 1205 or 1222)
        { return Conflict(new { message = "Hồ sơ đang được cập nhật. Vui lòng thử lại." }); }
    }
}
