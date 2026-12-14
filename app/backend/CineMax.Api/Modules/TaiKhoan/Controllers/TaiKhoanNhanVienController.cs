using System.ComponentModel.DataAnnotations;
using System.Data;
using System.Globalization;
using System.Security.Claims;
using CineMax.Api.Core.Database;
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
