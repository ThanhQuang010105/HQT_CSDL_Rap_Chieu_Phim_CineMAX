using System.ComponentModel.DataAnnotations;
using System.Data;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using CineMax.Api.Core.Database;
using CineMax.Api.Modules.TaiKhoan;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.Phim.Controllers;

[ApiController]
[Authorize(Roles = nameof(VaiTro.QuanTri))]
[Route("api/quan-tri/phim")]
public sealed partial class DanhMucPhimController : ControllerBase
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    [HttpGet]
    public Task<IActionResult> DanhSach(CancellationToken ct, string? tim = null, bool? suDung = null,
        [Range(0, 2)] int? congBo = null, int? tuoi = null, string sapXep = "ten",
        [Range(1, 1000000)] int trang = 1, [Range(1, 100)] int coTrang = 12, bool luuTru = false, DateOnly? tuNgay = null, DateOnly? denNgay = null) =>
        Chay("sp_DanhSachPhimQuanTri", c =>
        {
            Gan(c, "@Tim", SqlDbType.NVarChar, tim?.Trim() ?? "", 200);
            Gan(c, "@SuDung", SqlDbType.Bit, suDung);
            Gan(c, "@CongBo", SqlDbType.Int, congBo);
            Gan(c, "@Tuoi", SqlDbType.Int, tuoi);
            Gan(c, "@SapXep", SqlDbType.VarChar, sapXep is "cap-nhat" or "khoi-chieu" or "luu-tru" ? sapXep : "ten", 20);
            Gan(c, "@Trang", SqlDbType.Int, trang);
            Gan(c, "@CoTrang", SqlDbType.Int, coTrang);
            Gan(c, "@LuuTru", SqlDbType.Bit, luuTru);
            Gan(c, "@TuNgay", SqlDbType.Date, tuNgay?.ToDateTime(TimeOnly.MinValue));
            Gan(c, "@DenNgay", SqlDbType.Date, denNgay?.ToDateTime(TimeOnly.MinValue));
        }, async c => Content(await DocJson(c, ct) ?? "{\"tong\":0,\"items\":[]}", "application/json"), ct);

    [HttpGet("de-xuat-luu-tru")]
    public Task<IActionResult> DeXuatLuuTru(CancellationToken ct, [StringLength(200)] string? tim = null,
        [Range(1, 1000000)] int trang = 1, [Range(1, 100)] int coTrang = 20) =>
        Chay("sp_DeXuatLuuTruPhim", c =>
        {
            Gan(c, "@Tim", SqlDbType.NVarChar, tim?.Trim() ?? "", 200);
            Gan(c, "@Trang", SqlDbType.Int, trang);
            Gan(c, "@CoTrang", SqlDbType.Int, coTrang);
        }, async c => Content(await DocJson(c, ct) ?? "{\"tong\":0,\"items\":[]}", "application/json"), ct);

    [HttpPost("luu-tru/{tacVu}")]
    public Task<IActionResult> XuLyLuuTru(string tacVu, LuuTruPhimRequest request, CancellationToken ct)
    {
        if (tacVu is not ("kiem-tra" or "luu-tru" or "khoi-phuc"))
            return Task.FromResult<IActionResult>(NotFound());
        if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var nv) || nv <= 0)
            return Task.FromResult<IActionResult>(Forbid());
        if (request.Items is not { Count: > 0 and <= 100 } items
            || items.Any(row => row is null || row.Ma <= 0 || row.PhienBan?.Length != 8)
            || items.Select(row => row!.Ma).Distinct().Count() != items.Count)
            return Task.FromResult<IActionResult>(BadRequest(new { message = "Chọn từ 1 đến 100 phim có phiên bản hợp lệ." }));

        var ds = items.Select(row => new { ma = row!.Ma, phienBan = Convert.ToHexString(row.PhienBan!) });
        return Chay("sp_XuLyLuuTruPhim", c =>
        {
            Gan(c, "@DanhSach", SqlDbType.NVarChar, JsonSerializer.Serialize(ds), -1);
            Gan(c, "@NhanVien", SqlDbType.Int, nv);
            Gan(c, "@TacVu", SqlDbType.VarChar, tacVu, 12);
            Gan(c, "@LyDo", SqlDbType.NVarChar, request.LyDo?.Trim(), 500);
        }, async c =>
        {
            var json = await DocJson(c, ct) ?? throw new InvalidOperationException("Thiếu kết quả lưu trữ.");
            if (tacVu != "kiem-tra" && items.Count == 1)
            {
                using var doc = JsonDocument.Parse(json);
                if (doc.RootElement.GetProperty("thatBai").GetInt32() > 0)
                    return new ContentResult { Content = json, ContentType = "application/json", StatusCode = 409 };
            }
            return Content(json, "application/json");
        }, ct);
    }

    [HttpGet("{ma:int:min(1)}")]
    public Task<IActionResult> ChiTiet(int ma, CancellationToken ct) =>
        Chay("sp_ChiTietPhimQuanTri", c => Gan(c, "@Ma", SqlDbType.Int, ma),
            async c => await DocJson(c, ct) is { } json ? Content(json, "application/json") : NotFound(), ct);

    [HttpGet("{ma:int:min(1)}/anh-huong")]
    public Task<IActionResult> AnhHuong(int ma, CancellationToken ct) =>
        Chay("sp_AnhHuongNgungPhim", c => Gan(c, "@Ma", SqlDbType.Int, ma),
            async c => Ok(new { soSuatChieu = await c.ExecuteScalarAsync(ct) }), ct);

    [HttpPost]
    public Task<IActionResult> Tao(LuuPhimRequest request, CancellationToken ct) => Luu(0, request, ct);

    [HttpPut("{ma:int:min(1)}")]
    public Task<IActionResult> CapNhat(int ma, LuuPhimRequest request, CancellationToken ct) => Luu(ma, request, ct);

    [HttpPut("{ma:int:min(1)}/su-dung")]
    public Task<IActionResult> DoiSuDung(int ma, SuDungPhimRequest request, CancellationToken ct) =>
        DoiTrangThai("sp_DoiTrangThaiPhim", ma, request.PhienBan,
            c => Gan(c, "@SuDung", SqlDbType.Bit, request.DangSuDung), ct);

    [HttpPut("{ma:int:min(1)}/cong-bo")]
    public Task<IActionResult> CongBo(int ma, CongBoPhimRequest request, CancellationToken ct)
    {
        if (request.ChoPhepCongBo && request.NgayCongBo.HasValue && !GioVietNam(request.NgayCongBo))
            return Task.FromResult<IActionResult>(Loi("ngayCongBo", "Chọn ngày giờ công bố theo giờ Việt Nam."));
        return DoiTrangThai("sp_CongBoPhim", ma, request.PhienBan, c =>
        {
            Gan(c, "@CongBo", SqlDbType.Bit, request.ChoPhepCongBo);
            Gan(c, "@Ngay", SqlDbType.DateTime2, request.ChoPhepCongBo ? request.NgayCongBo : null);
        }, ct);
    }

    private Task<IActionResult> Luu(int ma, LuuPhimRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.TenPhim)) ModelState.AddModelError("tenPhim", "Nhập tên phim.");
        if (request.GioiHanTuoi is not (0 or 13 or 16 or 18)) ModelState.AddModelError("gioiHanTuoi", "Chọn phân loại hợp lệ.");
        if (request.ChoPhepCongBo && request.NgayKhoiChieu is null)
            ModelState.AddModelError("ngayKhoiChieu", "Nhập ngày khởi chiếu trước khi công bố.");
        if (request.ChoPhepCongBo && !GioVietNam(request.NgayCongBo))
            ModelState.AddModelError("ngayCongBo", "Chọn ngày giờ công bố theo giờ Việt Nam.");
        if (!string.IsNullOrWhiteSpace(request.LinkTrailer) && !TrailerYouTube().IsMatch(request.LinkTrailer.Trim()))
            ModelState.AddModelError("linkTrailer", "Nhập URL video YouTube hợp lệ.");
        if (ma == 0 && (request.KhoaTao is null || request.KhoaTao == Guid.Empty))
            ModelState.AddModelError("khoaTao", "Thiếu mã yêu cầu tạo phim.");
        if (ma > 0 && request.PhienBan?.Length != 8) ModelState.AddModelError("phienBan", "Thiếu phiên bản phim.");
        if (!ModelState.IsValid) return Task.FromResult<IActionResult>(ValidationProblem(ModelState));

        var data = request with { TenPhim = request.TenPhim.Trim(), LinkTrailer = request.LinkTrailer?.Trim() };
        return Chay("sp_LuuPhimQuanTri", c =>
        {
            Gan(c, "@Ma", SqlDbType.Int, ma);
            Gan(c, "@PhienBan", SqlDbType.Binary, request.PhienBan, 8);
            Gan(c, "@KhoaTao", SqlDbType.UniqueIdentifier, request.KhoaTao);
            Gan(c, "@DuLieu", SqlDbType.NVarChar, JsonSerializer.Serialize(data, JsonOptions), -1);
        }, async c => Content(await DocJson(c, ct) ?? throw new InvalidOperationException("Thiếu kết quả lưu phim."), "application/json"), ct);
    }

    private Task<IActionResult> DoiTrangThai(string sp, int ma, byte[]? version, Action<SqlCommand> gan, CancellationToken ct)
    {
        if (version?.Length != 8) return Task.FromResult<IActionResult>(Loi("phienBan", "Thiếu phiên bản phim."));
        return Chay(sp, c =>
        {
            Gan(c, "@Ma", SqlDbType.Int, ma);
            Gan(c, "@PhienBan", SqlDbType.Binary, version, 8);
            gan(c);
        }, async c => { await c.ExecuteNonQueryAsync(ct); return NoContent(); }, ct);
    }

    private async Task<IActionResult> Chay(string sp, Action<SqlCommand> gan,
        Func<SqlCommand, Task<IActionResult>> thucHien, CancellationToken ct)
    {
        if (!HttpMethods.IsGet(Request.Method) && Request.Headers["Sec-Fetch-Site"].ToString() is "cross-site" or "same-site")
            return Forbid();

        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("dbo." + sp, connection) { CommandType = CommandType.StoredProcedure };
        gan(command);
        await connection.OpenAsync(ct);
        try { return await thucHien(command); }
        catch (SqlException ex) when (ex.Number is 51101 or 51102)
        {
            return Conflict(new { message = ex.Message });
        }
    }

    private static async Task<string?> DocJson(SqlCommand c, CancellationToken ct)
    {
        await using var reader = await c.ExecuteReaderAsync(ct);
        var result = new StringBuilder();
        while (await reader.ReadAsync(ct))
            if (!reader.IsDBNull(0)) result.Append(reader.GetString(0));
        return result.Length == 0 ? null : result.ToString();
    }

    private static void Gan(SqlCommand c, string name, SqlDbType type, object? value, int size = 0) =>
        c.Parameters.Add(name, type, size).Value = value ?? DBNull.Value;

    private ActionResult Loi(string field, string message)
    {
        ModelState.AddModelError(field, message);
        return ValidationProblem(ModelState);
    }

    private static bool GioVietNam(DateTime? value) => value is { Kind: DateTimeKind.Unspecified };

    [GeneratedRegex(@"\Ahttps://(?:(?:www\.|m\.)?youtube\.com/(?:watch\?v=|shorts/)|youtu\.be/)[A-Za-z0-9_-]{11}(?:[?&][^\s#]*)?\z", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex TrailerYouTube();
}

public sealed record LuuPhimRequest(
    [Required, StringLength(200)] string TenPhim, [StringLength(200)] string? TenGoc,
    [Range(1, 1440)] int ThoiLuong, int GioiHanTuoi, [StringLength(100)] string? TheLoai,
    [StringLength(100)] string? DaoDien, [StringLength(10000)] string? DienVien, [StringLength(20000)] string? MoTa,
    [StringLength(200)] string? QuocGia, [StringLength(200)] string? NgonNgu, [StringLength(2048)] string? LinkTrailer,
    DateOnly? NgayKhoiChieu, bool ChoPhepCongBo, DateTime? NgayCongBo, byte[]? PhienBan, Guid? KhoaTao);

public sealed record PhimLuuTruItem(int Ma, byte[]? PhienBan);
public sealed record LuuTruPhimRequest(IReadOnlyList<PhimLuuTruItem?>? Items, [StringLength(500)] string? LyDo);

public sealed record SuDungPhimRequest(byte[]? PhienBan, bool DangSuDung);
public sealed record CongBoPhimRequest(byte[]? PhienBan, bool ChoPhepCongBo, DateTime? NgayCongBo);
