using System.ComponentModel.DataAnnotations;
using System.Data;
using System.Globalization;
using System.Security.Claims;
using CineMax.Api.Core.Database;
using CineMax.Api.Modules.TaiKhoan.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.TaiKhoan.Controllers;

public sealed record TaoTaiKhoanNhanVienRequest(
    [Required, RegularExpression(@"^[A-Za-z0-9._@-]{1,50}$")] string TenDangNhap,
    [Required, StringLength(ChinhSachMatKhau.DoDaiToiDa, MinimumLength = ChinhSachMatKhau.DoDaiToiThieu)] string MatKhau);

public sealed record HoSoTaoTaiKhoan(int MaNhanVien, string HoTen, string LoaiNV, string TrangThai,
    int? MaCumRapQuanLy, string? TenCumRap, string? TenDangNhap, string TrangThaiTaiKhoan, Guid PhienBan);

public sealed record TrangThaiTaiKhoanRequest(
    [Required, RegularExpression("^(Hoạt động|Khóa)$")] string TrangThaiDaXem,
    [Required, RegularExpression("^(Hoạt động|Khóa)$")] string TrangThaiMoi,
    [Required] Guid? PhienBanDaXem);
public sealed record CapLaiMatKhauRequest(
    [Required, RegularExpression("^(Hoạt động|Khóa)$")] string TrangThaiDaXem,
    [Required, StringLength(ChinhSachMatKhau.DoDaiToiDa, MinimumLength = ChinhSachMatKhau.DoDaiToiThieu)] string MatKhau,
    [Required] Guid? PhienBanDaXem);

[ApiController]
[Route("api/quan-tri/tai-khoan-nhan-vien")]
[Authorize(Roles = nameof(VaiTro.QuanTri))]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class TaiKhoanNhanVienController : ControllerBase
{
    [HttpPost("ho-so-quan-ly")]
    public async Task<IActionResult> TaoHoSoQuanLy(TaoHoSoQuanLyRequest r, CancellationToken ct)
    {
        if (Request.Headers["Sec-Fetch-Site"].ToString() is "cross-site" or "same-site") return Forbid();
        await using var db = DbHelper.CreateConnection();
        await using var cmd = Lenh(db, "dv.sp_TaoHoSoQuanLy");
        cmd.Parameters.Add("@KhoaTao", SqlDbType.UniqueIdentifier).Value = r.KhoaTao!.Value;
        cmd.Parameters.Add("@HoTen", SqlDbType.NVarChar, 100).Value = r.HoTen;
        cmd.Parameters.Add("@NgaySinh", SqlDbType.Date).Value = r.NgaySinh!.Value.ToDateTime(TimeOnly.MinValue);
        cmd.Parameters.Add("@GioiTinh", SqlDbType.NVarChar, 5).Value = r.GioiTinh;
        cmd.Parameters.Add("@CmndCccd", SqlDbType.VarChar, 12).Value = r.CmndCccd;
        cmd.Parameters.Add("@DienThoai", SqlDbType.VarChar, 10).Value = r.DienThoai;
        cmd.Parameters.Add(new SqlParameter("@LuongCoBan", SqlDbType.Decimal) { Precision = 18, Scale = 2, Value = r.LuongCoBan!.Value });
        cmd.Parameters.Add("@DiaChi", SqlDbType.NVarChar, 200).Value = (object?)r.DiaChi ?? DBNull.Value;
        cmd.Parameters.Add("@ChucVu", SqlDbType.NVarChar, 50).Value = (object?)r.ChucVu ?? DBNull.Value;
        cmd.Parameters.Add("@LoaiHinhLamViec", SqlDbType.VarChar, 12).Value = r.LoaiHinhLamViec;
        cmd.Parameters.Add("@HinhThucLuong", SqlDbType.NVarChar, 20).Value = r.HinhThucLuong;
        try
        {
            await db.OpenAsync(ct);
            var ma = await cmd.ExecuteScalarAsync(ct);
            return StatusCode(201, new { maNhanVien = ma });
        }
        catch (SqlException ex) when (ex.Number == 51301) { return Forbid(); }
        catch (SqlException ex) when (ex.Number == 51302) { return BadRequest(new { message = ex.Message }); }
        catch (SqlException ex) when (ex.Number is 51303 or 2601 or 2627)
        {
            const string message = "CMND / CCCD đã được sử dụng trong hồ sơ nhân viên khác.";
            return Conflict(new { maKetQua = "CCCD_DA_TON_TAI", message, errors = new Dictionary<string, string[]> { ["CmndCccd"] = [message] } });
        }
        catch (SqlException ex) when (ex.Number is 1205 or 1222)
        { return Conflict(new { message = "Hồ sơ đang được tạo ở phiên khác. Vui lòng thử lại." }); }
    }

    [HttpGet]
    public async Task<IActionResult> DanhSach([FromQuery, StringLength(100)] string? tuKhoa,
        [FromQuery, StringLength(20)] string? trangThaiTaiKhoan, CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = Lenh(connection, "dv.sp_DocHoSoTaoTaiKhoan");
        command.Parameters.Add("@TuKhoa", SqlDbType.NVarChar, 100).Value = (object?)tuKhoa ?? DBNull.Value;
        command.Parameters.Add("@TrangThaiTaiKhoan", SqlDbType.NVarChar, 20).Value = (object?)trangThaiTaiKhoan ?? DBNull.Value;
        await connection.OpenAsync(ct);
        await using var reader = await command.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct)) return Problem("Chưa đọc được danh sách hồ sơ.");
        var ma = reader.GetString(0);
        if (ma != "OK") return Loi(ma);
        await reader.NextResultAsync(ct);
        var rows = new List<HoSoTaoTaiKhoan>();
        while (await reader.ReadAsync(ct))
            rows.Add(new(reader.GetInt32(0), reader.GetString(1), reader.GetString(2), reader.GetString(3),
                reader.IsDBNull(4) ? null : reader.GetInt32(4), reader.IsDBNull(5) ? null : reader.GetString(5),
                reader.IsDBNull(6) ? null : reader.GetString(6), reader.GetString(7), reader.GetGuid(8)));
        return Ok(rows);
    }

    [HttpPost("{maNhanVien:int:min(1)}")]
    public async Task<IActionResult> Tao(int maNhanVien, TaoTaiKhoanNhanVienRequest request, CancellationToken ct)
    {
        // Chỉ chuỗi băm Identity V3 được gửi tới SQL Server.
        var hash = new PasswordHasher<string>().HashPassword("", request.MatKhau);
        await using var connection = DbHelper.CreateConnection();
        await using var command = Lenh(connection, "dv.sp_TaoTaiKhoanNhanVien");
        command.Parameters.Add("@MaNhanVien", SqlDbType.Int).Value = maNhanVien;
        command.Parameters.Add("@TenDangNhap", SqlDbType.VarChar, 100).Value = request.TenDangNhap;
        command.Parameters.Add("@MatKhauMaHoa", SqlDbType.VarChar, 1000).Value = hash;
        try
        {
            await connection.OpenAsync(ct);
            await using var reader = await command.ExecuteReaderAsync(ct);
            if (!await reader.ReadAsync(ct)) return Problem("Chưa xác nhận được kết quả tạo tài khoản.");
            var ma = reader.GetString(0);
            return ma == "OK" ? StatusCode(201, new { maNhanVien, tenDangNhap = request.TenDangNhap }) : Loi(ma);
        }
        catch (SqlException ex) when (ex.Number is 1205 or 1222)
        {
            return Conflict(new { maKetQua = "THU_LAI", message = "Hồ sơ đang được cập nhật. Vui lòng thử lại." });
        }
    }

    [HttpPut("{maNhanVien:int:min(1)}/trang-thai")]
    public Task<IActionResult> TrangThai(int maNhanVien, TrangThaiTaiKhoanRequest request, CancellationToken ct)
        => CapNhat(maNhanVien, request.TrangThaiDaXem, request.PhienBanDaXem!.Value, request.TrangThaiMoi, null, ct);

    [HttpPut("{maNhanVien:int:min(1)}/mat-khau")]
    public Task<IActionResult> MatKhau(int maNhanVien, CapLaiMatKhauRequest request, CancellationToken ct)
        => CapNhat(maNhanVien, request.TrangThaiDaXem, request.PhienBanDaXem!.Value, null,
            new PasswordHasher<string>().HashPassword("", request.MatKhau), ct);

    private async Task<IActionResult> CapNhat(int maNhanVien, string daXem, Guid phienBan, string? moi, string? hash, CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = Lenh(connection, "dv.sp_CapNhatTaiKhoanNhanVien");
        command.Parameters.Add("@MaNhanVien", SqlDbType.Int).Value = maNhanVien;
        command.Parameters.Add("@TrangThaiDaXem", SqlDbType.NVarChar, 20).Value = daXem;
        command.Parameters.Add("@PhienBanDaXem", SqlDbType.UniqueIdentifier).Value = phienBan;
        command.Parameters.Add("@TrangThaiMoi", SqlDbType.NVarChar, 20).Value = (object?)moi ?? DBNull.Value;
        command.Parameters.Add("@MatKhauMaHoa", SqlDbType.VarChar, 1000).Value = (object?)hash ?? DBNull.Value;
        try
        {
            await connection.OpenAsync(ct);
            await using var reader = await command.ExecuteReaderAsync(ct);
            if (!await reader.ReadAsync(ct)) return Problem("Chưa xác nhận được kết quả cập nhật tài khoản.");
            var ma = reader.GetString(0);
            return ma == "OK" ? Ok(new { maNhanVien, phienBan = reader.GetGuid(1) }) : Loi(ma);
        }
        catch (SqlException ex) when (ex.Number is 1205 or 1222)
        {
            return Conflict(new { maKetQua = "THU_LAI", message = "Hồ sơ đang được cập nhật. Vui lòng thử lại." });
        }
    }

    private SqlCommand Lenh(SqlConnection connection, string ten)
    {
        var command = new SqlCommand(ten, connection) { CommandType = CommandType.StoredProcedure };
        command.Parameters.Add("@MaQuanTri", SqlDbType.Int).Value = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!, CultureInfo.InvariantCulture);
        return command;
    }

    private IActionResult Loi(string maKetQua) => maKetQua switch
    {
        "KHONG_CO_QUYEN" => Forbid(),
        "KHONG_TIM_THAY_NHAN_VIEN" => NotFound(new { maKetQua, message = "Không tìm thấy hồ sơ nhân viên." }),
        "DU_LIEU_KHONG_HOP_LE" => BadRequest(new { maKetQua, message = "Kiểm tra lại thông tin đã nhập." }),
        "TEN_DANG_NHAP_DA_TON_TAI" => Conflict(new { maKetQua, message = "Tên đăng nhập đã được sử dụng." }),
        "NHAN_VIEN_DA_CO_TAI_KHOAN" => Conflict(new { maKetQua, message = "Hồ sơ này đã có tài khoản. Vui lòng tải lại danh sách." }),
        "NHAN_VIEN_DA_NGHI_VIEC" => Conflict(new { maKetQua, message = "Nhân viên đã nghỉ việc, không thể cấp mật khẩu hoặc mở tài khoản." }),
        "NHAN_VIEN_CHUA_CO_TAI_KHOAN" => Conflict(new { maKetQua, message = "Nhân viên chưa có tài khoản." }),
        "TAI_KHOAN_DA_THAY_DOI" => Conflict(new { maKetQua, message = "Tài khoản vừa được thay đổi ở nơi khác. Tải lại hồ sơ rồi thử lại." }),
        _ => Problem("Không thể tạo tài khoản nhân viên.")
    };
}
