using System.Data;
using System.Security.Claims;
using CineMax.Api.Core.Database;
using CineMax.Api.Modules.TaiKhoan;
using CineMax.Api.Modules.TaiKhoan.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.Rap.Controllers;

[ApiController]
[Authorize(Roles = nameof(VaiTro.QuanLy))]
[Route("api/rap/phim")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class PhimTaiRapController : ControllerBase
{
    public sealed record KhaiThacRequest(DateOnly? BatDau, DateOnly? KetThuc, string? GhiChu, byte[]? PhienBan);

    [HttpGet]
    public Task<IActionResult> DanhSach(bool chung = false, string? tim = null, string? trangThai = null,
        int? tuoi = null, string? sapXep = null, bool lichSu = false, int trang = 1, int coTrang = 24, CancellationToken ct = default)
        => Doc(null, chung, lichSu, tim, trangThai, tuoi, sapXep, trang, coTrang, ct);

    [HttpGet("{ma:int:min(1)}")]
    public Task<IActionResult> ChiTiet(int ma, CancellationToken ct)
        => Doc(ma, true, false, null, null, null, null, 1, 1, ct);

    [HttpGet("{ma:int:min(1)}/anh-huong")]
    public Task<IActionResult> AnhHuong(int ma, CancellationToken ct) => Ghi(ma, "kiem-tra", null, ct);

    [HttpPost("{ma:int:min(1)}/{tacVu}")]
    public Task<IActionResult> ThayDoi(int ma, string tacVu, KhaiThacRequest request, CancellationToken ct)
        => tacVu is "them" or "sua" or "ngung" or "mo-lai"
            ? Ghi(ma, tacVu, request, ct)
            : Task.FromResult<IActionResult>(NotFound());

    [HttpPost("/api/rap/lich-chieu/{ma:int:min(1)}/trang-thai-nhap")]
    public async Task<IActionResult> XuLySuatNhap(int ma, [FromQuery] bool? moBan, CancellationToken ct)
    {
        if (!LayPhien(out var nv, out var rap)) return Forbid();
        if (moBan is null) return BadRequest(new { message = "Chọn mở bán hoặc hủy suất chưa mở bán." });
        await using var db = DbHelper.CreateConnection();
        await using var lenh = new SqlCommand("rap.sp_XuLySuatChuaMoBan", db) { CommandType = CommandType.StoredProcedure };
        Them(lenh, "@MaNhanVien", SqlDbType.Int, nv);
        Them(lenh, "@MaCumRap", SqlDbType.Int, rap);
        Them(lenh, "@MaSuatChieu", SqlDbType.Int, ma);
        Them(lenh, "@MoBan", SqlDbType.Bit, moBan);
        await db.OpenAsync(ct);
        return (await lenh.ExecuteScalarAsync(ct) as string) switch
        {
            "OK" => Ok(new { maKetQua = "OK" }),
            "KHONG_CO_QUYEN" => Forbid(),
            "KHONG_TIM_THAY_SUAT" => NotFound(),
            "PHONG_BAO_TRI" => Conflict(new { message = "Phòng đang bảo trì." }),
            "PHONG_CHUA_CO_GHE" => Conflict(new { message = "Phòng chiếu chưa được khai báo ghế." }),
            "PHIM_KHONG_KHAI_THAC" => Conflict(new { message = "Phim không còn đủ điều kiện khai thác." }),
            "CHUA_TOI_NGAY_KHOI_CHIEU" => Conflict(new { maKetQua = "CHUA_TOI_NGAY_KHOI_CHIEU", message = "Phim chưa tới ngày khởi chiếu, chưa thể mở bán suất chiếu." }),
            "TRUOC_NGAY_KHOI_CHIEU" => Conflict(new { maKetQua = "TRUOC_NGAY_KHOI_CHIEU", message = "Ngày chiếu không được trước ngày khởi chiếu của phim." }),
            "SUAT_DA_KET_THUC" => Conflict(new { message = "Đã qua hạn đăng ký của suất chiếu." }),
            _ => Conflict(new { message = "Suất chiếu đã thay đổi. Hãy tải lại lịch." })
        };
    }

    private bool LayPhien(out int nv, out int rap)
    {
        rap = 0;
        return int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out nv) && nv > 0
            && int.TryParse(User.FindFirstValue(AuthController.ClaimMaCumRap), out rap) && rap > 0;
    }

    private static void Them(SqlCommand lenh, string ten, SqlDbType kieu, object? giaTri, int size = 0)
        => lenh.Parameters.Add(ten, kieu, size).Value = giaTri ?? DBNull.Value;

    private async Task<IActionResult> Doc(int? ma, bool chung, bool lichSu, string? tim, string? trangThai,
        int? tuoi, string? sapXep, int trang, int coTrang, CancellationToken ct)
    {
        if (!LayPhien(out var nv, out var rap)) return Forbid();
        if (trang is < 1 or > 100000 || coTrang is < 1 or > 100 || tim?.Length > 200 || trangThai?.Length > 30
            || sapXep is not (null or "ten" or "bat-dau" or "gan-nhat" or "uu-tien"))
            return BadRequest(new { message = "Bộ lọc hoặc phân trang không hợp lệ." });

        await using var db = DbHelper.CreateConnection();
        await using var lenh = new SqlCommand("rap.sp_DocPhimTaiRap", db) { CommandType = CommandType.StoredProcedure };
        Them(lenh, "@NhanVien", SqlDbType.Int, nv);
        Them(lenh, "@Rap", SqlDbType.Int, rap);
        Them(lenh, "@Ma", SqlDbType.Int, ma);
        Them(lenh, "@Chung", SqlDbType.Bit, chung);
        Them(lenh, "@LichSu", SqlDbType.Bit, lichSu);
        Them(lenh, "@Tim", SqlDbType.NVarChar, tim?.Trim(), 200);
        Them(lenh, "@TrangThai", SqlDbType.NVarChar, trangThai, 30);
        Them(lenh, "@Tuoi", SqlDbType.Int, tuoi);
        Them(lenh, "@SapXep", SqlDbType.VarChar, sapXep, 20);
        Them(lenh, "@Trang", SqlDbType.Int, trang);
        Them(lenh, "@CoTrang", SqlDbType.Int, coTrang);
        await db.OpenAsync(ct);
        await using var reader = await lenh.ExecuteReaderAsync(CommandBehavior.SingleRow, ct);
        if (!await reader.ReadAsync(ct)) return Problem("Không tải được danh mục phim tại rạp.");
        return reader.GetString(0) switch
        {
            "OK" => Content(reader.GetString(1), "application/json"),
            "KHONG_CO_QUYEN" => Forbid(),
            _ => NotFound(new { message = "Không tìm thấy phim." })
        };
    }

    private async Task<IActionResult> Ghi(int ma, string tacVu, KhaiThacRequest? request, CancellationToken ct)
    {
        if (!LayPhien(out var nv, out var rap)) return Forbid();
        if (request?.GhiChu?.Length > 500 || request?.PhienBan is { Length: not 8 }
            || (tacVu is "sua" or "ngung" or "mo-lai" && request?.PhienBan is null))
            return BadRequest(new { message = "Thông tin khai thác hoặc phiên bản không hợp lệ." });

        await using var db = DbHelper.CreateConnection();
        await using var lenh = new SqlCommand("rap.sp_GhiPhimTaiRap", db) { CommandType = CommandType.StoredProcedure };
        Them(lenh, "@NhanVien", SqlDbType.Int, nv);
        Them(lenh, "@Rap", SqlDbType.Int, rap);
        Them(lenh, "@Ma", SqlDbType.Int, ma);
        Them(lenh, "@TacVu", SqlDbType.VarChar, tacVu, 12);
        Them(lenh, "@BatDau", SqlDbType.Date, request?.BatDau?.ToDateTime(TimeOnly.MinValue));
        Them(lenh, "@KetThuc", SqlDbType.Date, request?.KetThuc?.ToDateTime(TimeOnly.MinValue));
        Them(lenh, "@GhiChu", SqlDbType.NVarChar, request?.GhiChu?.Trim(), 500);
        Them(lenh, "@PhienBan", SqlDbType.Binary, request?.PhienBan, 8);
        await db.OpenAsync(ct);
        await using var reader = await lenh.ExecuteReaderAsync(CommandBehavior.SingleRow, ct);
        if (!await reader.ReadAsync(ct)) return Problem("Không lưu được khai thác phim.");
        var kq = reader.GetString(0);
        var soSuat = reader.GetInt32(1);
        return kq switch
        {
            "OK" => Ok(new { soSuat }),
            "KHONG_CO_QUYEN" => Forbid(),
            "KHONG_TIM_THAY" => NotFound(new { message = "Không tìm thấy hồ sơ phim." }),
            "NGAY_KHONG_HOP_LE" => BadRequest(new { message = "Chọn ngày bắt đầu và ngày kết thúc hợp lệ." }),
            "CHUA_TOI_NGAY_KHOI_CHIEU" => Conflict(new { maKetQua = kq, message = "Phim chưa tới ngày khởi chiếu, chưa thể khai thác tại rạp." }),
            "TRUOC_NGAY_KHOI_CHIEU" => BadRequest(new { maKetQua = kq, message = "Ngày bắt đầu khai thác không được trước ngày khởi chiếu của phim." }),
            "CON_SUAT_CHIEU" => Conflict(new { soSuat, message = $"Còn {soSuat} suất chiếu cần xử lý trong Lịch chiếu." }),
            "PHIM_NGUNG_SU_DUNG" => Conflict(new { message = "Phim đã lưu trữ hoặc ngừng sử dụng toàn hệ thống." }),
            "PHIM_CHUA_CONG_BO" => Conflict(new { maKetQua = kq, message = "Phim chưa được công bố hoặc chưa tới thời điểm công bố, chưa thể khai thác tại rạp." }),
            "DA_CO" => Conflict(new { message = "Phim đã có tại rạp. Hãy tải lại danh sách." }),
            _ => Conflict(new { message = "Hồ sơ đang thay đổi. Hãy tải lại trước khi thử lại." })
        };
    }
}
