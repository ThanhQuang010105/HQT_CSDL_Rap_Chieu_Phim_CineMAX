using System.Data;
using System.Globalization;
using System.Text.Json;
using CineMax.Api.Core.Database;
using CineMax.Api.Core.ThanhToan;
using CineMax.Api.Modules.DatVe.DTOs;
using CineMax.Api.Modules.Quay.Services;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.DatVe.Repositories;

public sealed partial class DonMonOnlineRepository(ICongThanhToan gateway, ILogger<DonMonOnlineRepository> logger)
{
    private static readonly JsonSerializerOptions JsonOptions = new() { PropertyNameCaseInsensitive = true };
    private static string Reference(DonMonOnlineDto row) => string.Create(CultureInfo.InvariantCulture, $"MON-{row.MaDonHang}-{row.MaHoaDon}-{row.NgayLap:yyyyMMddHHmmss}");

    public async Task<IReadOnlyList<DonMonOnlineDto>> DocAsync(int? customer, int? id, CancellationToken ct, byte[]? token = null)
    {
        await using var db = DbHelper.CreateConnection();
        await using var cmd = new SqlCommand("datve.sp_DocDonMonOnline", db) { CommandType = CommandType.StoredProcedure };
        cmd.Parameters.Add("@MaKhachHang", SqlDbType.Int).Value = (object?)customer ?? DBNull.Value;
        cmd.Parameters.Add("@MaBiMatPhienHash", SqlDbType.VarBinary, 32).Value = (object?)token ?? DBNull.Value;
        cmd.Parameters.AddWithValue("@MaDonHang", (object?)id ?? DBNull.Value);
        await db.OpenAsync(ct);
        var json = await cmd.ExecuteScalarAsync(ct) as string;
        return JsonSerializer.Deserialize<List<DonMonOnlineDto>>(json ?? "[]", JsonOptions) ?? [];
    }

    public async Task<KetQuaDonMonOnline> TaoAsync(int? customer, int cinema, Guid key, IReadOnlyList<MonKemVeItemRequest> rows, CancellationToken ct, byte[]? token = null)
    {
        using var table = new DataTable();
        table.Columns.Add("MaSanPham", typeof(int)); table.Columns.Add("MaCombo", typeof(int)); table.Columns.Add("SoLuong", typeof(int));
        foreach (var row in rows) table.Rows.Add((object?)row.MaSanPham ?? DBNull.Value, (object?)row.MaCombo ?? DBNull.Value, row.SoLuong);
        await using var db = DbHelper.CreateConnection();
        await using var cmd = new SqlCommand("datve.sp_TaoDonMonOnline", db) { CommandType = CommandType.StoredProcedure };
        cmd.Parameters.Add("@MaKhachHang", SqlDbType.Int).Value = (object?)customer ?? DBNull.Value;
        cmd.Parameters.Add("@MaBiMatPhienHash", SqlDbType.VarBinary, 32).Value = (object?)token ?? DBNull.Value;
        cmd.Parameters.AddWithValue("@MaCumRap", cinema);
        cmd.Parameters.AddWithValue("@MaYeuCau", key);
        cmd.Parameters.Add(new SqlParameter("@ChiTiet", SqlDbType.Structured) { TypeName = "dv.ChiTietLapPhieuDichVu", Value = table });
        await db.OpenAsync(ct);
        int id;
        await using (var reader = await cmd.ExecuteReaderAsync(ct))
        {
            if (!await reader.ReadAsync(ct)) return new("THU_LAI");
            var code = reader.GetString(0);
            if (code != "OK") return new(code);
            id = reader.GetInt32(1);
        }
        return await ChiTietAsync(customer, id, ct, token);
    }

    public async Task<KetQuaDonMonOnline> ChiTietAsync(int? customer, int id, CancellationToken ct, byte[]? token = null)
    {
        var row = (await DocAsync(customer, id, ct, token)).SingleOrDefault();
        if (row is null) return new("KHONG_TIM_THAY_DON");
        if (row.TrangThai == "Chờ thanh toán" && row.ThoiGianHetHan <= row.ThoiGianMayChu)
        {
            await HuyNoiBoAsync(id, true, ct);
            row = (await DocAsync(customer, id, ct, token)).Single();
        }
        var reference = Reference(row);
        var receipt = await gateway.TimTheoThamChieuAsync(reference, ct);
        var pending = receipt is { DaXuLyXong: false } || await gateway.CoKhoanThuChoAsync(reference, ct);
        return new("OK", row with { ChoDoiSoat = pending, MaYeuCauThanhToan = receipt?.MaYeuCau, PhuongThucThanhToan = receipt?.PhuongThuc }, pending);
    }

    private static async Task<string> HuyNoiBoAsync(int id, bool expired, CancellationToken ct)
    {
        await using var db = DbHelper.CreateConnection();
        await using var cmd = new SqlCommand("datve.sp_HuyDonMonOnline", db) { CommandType = CommandType.StoredProcedure };
        cmd.Parameters.AddWithValue("@MaDonHang", id); cmd.Parameters.AddWithValue("@HetHan", expired);
        var output = cmd.Parameters.Add("@MaKetQua", SqlDbType.VarChar, 32); output.Direction = ParameterDirection.Output;
        await db.OpenAsync(ct); await cmd.ExecuteNonQueryAsync(ct);
        return output.Value as string ?? "THU_LAI";
    }

    public async Task<KetQuaDonMonOnline> HuyAsync(int? customer, int id, CancellationToken ct, byte[]? token = null)
    {
        var row = (await DocAsync(customer, id, ct, token)).SingleOrDefault();
        if (row is null) return new("KHONG_TIM_THAY_DON");
        using var invoiceLock = await KhoaHoaDonTrongTienTrinh.GiuAsync(row.MaHoaDon, ct);
        if (await gateway.CoKhoanThuChoAsync(Reference(row), ct)) return new("DANG_DOI_SOAT", ChoDoiSoat: true);
        var code = await HuyNoiBoAsync(id, false, ct);
        return code == "OK" ? await ChiTietAsync(customer, id, ct, token) : new(code);
    }

    public async Task<KetQuaDonMonOnline> ThanhToanAsync(int? customer, int id, string method, string requestId, CancellationToken ct, byte[]? token = null)
    {
        var paid = false;
        try
        {
            var row = (await DocAsync(customer, id, ct, token)).SingleOrDefault();
            if (row is null) return new("KHONG_TIM_THAY_DON");
            using var invoiceLock = await KhoaHoaDonTrongTienTrinh.GiuAsync(row.MaHoaDon, ct);
            row = (await DocAsync(customer, id, ct, token)).Single();
            var reference = Reference(row);
            var receipt = await gateway.TimTheoThamChieuAsync(reference, ct);
            if (receipt is not null)
            {
                if (receipt.MaHoaDon != row.MaHoaDon || receipt.PhuongThuc != method || receipt.MaYeuCau != requestId)
                    return new("GIAO_DICH_KHONG_KHOP", ChoDoiSoat: !receipt.DaXuLyXong);
                paid = true;
                return await ChotAsync(row, receipt, CancellationToken.None);
            }
            if (row.TrangThai != "Chờ thanh toán") return new("DON_KHONG_CHO_THANH_TOAN");
            if (row.MaKhachHang is null) return new("CHUA_LUU_THONG_TIN_KHACH");
            if (row.ThoiGianHetHan <= row.ThoiGianMayChu)
            {
                await HuyNoiBoAsync(id, true, ct);
                return new("DON_HET_HAN");
            }
            if (await gateway.CoKhoanThuChoAsync(reference, ct)) return new("DANG_DOI_SOAT", ChoDoiSoat: true);
            var charge = new YeuCauThanhToanCong(reference, row.MaHoaDon, method, row.TongTien) { MaYeuCau = requestId };
            if (!await gateway.ChuanBiThuAsync(charge, ct)) return new("GIAO_DICH_KHONG_KHOP");
            paid = true; // Intent bền vững: mất phản hồi vẫn phải đối soát, không gửi lần thu mới.
            receipt = await gateway.ThuTienAsync(charge, ct);
            if (receipt.MaHoaDon != row.MaHoaDon || receipt.MaThamChieu != reference || receipt.PhuongThuc != method || receipt.MaYeuCau != requestId)
                return new("GIAO_DICH_KHONG_KHOP", ChoDoiSoat: true);
            return await ChotAsync(row, receipt, CancellationToken.None);
        }
        catch (Exception ex) when (Recoverable(ex))
        {
            LogRetry(logger, id, ex);
            return new("THU_LAI", ChoDoiSoat: paid);
        }
    }

    private async Task<KetQuaDonMonOnline> ChotAsync(DonMonOnlineDto row, KetQuaThanhToanCong receipt, CancellationToken ct)
    {
        await using var db = DbHelper.CreateConnection();
        await using var cmd = new SqlCommand("datve.sp_ChotDonMonOnline", db) { CommandType = CommandType.StoredProcedure };
        cmd.Parameters.AddWithValue("@MaDonHang", row.MaDonHang); cmd.Parameters.AddWithValue("@MaHoaDon", row.MaHoaDon);
        cmd.Parameters.Add(new SqlParameter("@NgayLap", SqlDbType.DateTime2) { Value = row.NgayLap });
        cmd.Parameters.Add(new SqlParameter("@MaGiaoDich", SqlDbType.VarChar, 50) { Value = receipt.MaGiaoDich });
        cmd.Parameters.Add(new SqlParameter("@PhuongThuc", SqlDbType.NVarChar, 20) { Value = receipt.PhuongThuc });
        cmd.Parameters.Add(new SqlParameter("@SoTien", SqlDbType.Decimal) { Precision = 18, Scale = 2, Value = receipt.SoTienDaThu });
        var output = cmd.Parameters.Add("@MaKetQua", SqlDbType.VarChar, 32); output.Direction = ParameterDirection.Output;
        await db.OpenAsync(ct); await cmd.ExecuteNonQueryAsync(ct);
        var code = output.Value as string ?? "THU_LAI";
        var done = code is "OK" or "DA_GHI_NHAN" or "DA_CHUYEN_HOAN";
        if (done) await gateway.GhiKetQuaXuLyAsync(receipt.MaGiaoDich, true, code, ct);
        return new(code, ChoDoiSoat: !done);
    }

    private static bool Recoverable(Exception ex) => ex is SqlException or IOException or UnauthorizedAccessException
        or InvalidDataException or JsonException or InvalidOperationException or TimeoutException;

    [LoggerMessage(Level = LogLevel.Warning, Message = "Chưa xử lý xong đơn bắp nước {MaDonHang}; sẽ thử lại khi đối soát.")]
    private static partial void LogRetry(ILogger logger, int maDonHang, Exception exception);

    public async Task DonDepAsync(CancellationToken ct)
    {
        // Đọc quyền sở hữu từ metadata server để phục hồi, không từ tham chiếu do client gửi.
        var owners = new List<(int Id, int? Customer, byte[]? Token)>();
        await using (var db = DbHelper.CreateConnection())
        {
            await db.OpenAsync(ct);
            await using var cmd = new SqlCommand("SELECT TOP(100) o.MaDonHang,o.MaKhachHang,o.MaBiMatPhienHash FROM datve.DON_MON_ONLINE o JOIN dbo.DON_HANG_DICH_VU d ON d.MaDonHang=o.MaDonHang WHERE d.TrangThai=N'Chờ thanh toán' ORDER BY o.ThoiGianHetHan", db);
            await using var reader = await cmd.ExecuteReaderAsync(ct);
            while (await reader.ReadAsync(ct)) owners.Add((reader.GetInt32(0), reader.IsDBNull(1) ? null : reader.GetInt32(1), reader.IsDBNull(2) ? null : (byte[])reader[2]));
        }
        foreach (var owner in owners)
        {
            try { await ChiTietAsync(owner.Customer, owner.Id, ct, owner.Token); }
            catch (Exception ex) when (Recoverable(ex)) { LogRetry(logger, owner.Id, ex); }
        }
        foreach (var invoice in await gateway.LayHoaDonDangThuAsync(ct))
        {
            try
            {
                using var invoiceLock = await KhoaHoaDonTrongTienTrinh.GiuAsync(invoice, ct);
                await gateway.DoiSoatDangThuAsync(invoice, ct);
            }
            catch (Exception ex) when (Recoverable(ex)) { LogRetry(logger, invoice, ex); }
        }
        foreach (var receipt in await gateway.LayGiaoDichChoXuLyAsync(ct))
        {
            if (!receipt.MaThamChieu.StartsWith("MON-", StringComparison.Ordinal) || receipt.MaHoaDon is not int invoice) continue;
            try
            {
                using var invoiceLock = await KhoaHoaDonTrongTienTrinh.GiuAsync(invoice, ct);
                await using var db = DbHelper.CreateConnection();
                await db.OpenAsync(ct);
                await using var cmd = new SqlCommand("SELECT o.MaKhachHang,o.MaDonHang,o.MaBiMatPhienHash FROM datve.DON_MON_ONLINE o JOIN dbo.DON_HANG_DICH_VU d ON d.MaDonHang=o.MaDonHang WHERE d.MaHoaDon=@hd", db);
                cmd.Parameters.AddWithValue("@hd", invoice);
                int? customer; int id; byte[]? token;
                await using (var reader = await cmd.ExecuteReaderAsync(ct))
                {
                    if (!await reader.ReadAsync(ct)) continue;
                    customer = reader.IsDBNull(0) ? null : reader.GetInt32(0); id = reader.GetInt32(1);
                    token = reader.IsDBNull(2) ? null : (byte[])reader[2];
                }
                var row = (await DocAsync(customer, id, ct, token)).Single();
                if (Reference(row) == receipt.MaThamChieu) await ChotAsync(row, receipt, ct);
            }
            catch (Exception ex) when (Recoverable(ex)) { LogRetry(logger, invoice, ex); }
        }
    }

    public async Task<KetQuaDonMonOnline> LuuKhachAsync(int id, byte[] token, string name, string phone, string? email, CancellationToken ct)
    {
        var row = (await DocAsync(null, id, ct, token)).SingleOrDefault();
        if (row is null) return new("KHONG_TIM_THAY_DON");
        using var invoiceLock = await KhoaHoaDonTrongTienTrinh.GiuAsync(row.MaHoaDon, ct);
        if (await gateway.CoKhoanThuChoAsync(Reference(row), ct)) return new("DANG_DOI_SOAT", ChoDoiSoat: true);
        await using var db = DbHelper.CreateConnection();
        await using var cmd = new SqlCommand("datve.sp_LuuKhachDonMonOnline", db) { CommandType = CommandType.StoredProcedure };
        cmd.Parameters.AddWithValue("@MaDonHang", id);
        cmd.Parameters.Add("@MaBiMatPhienHash", SqlDbType.VarBinary, 32).Value = token;
        cmd.Parameters.Add("@HoTen", SqlDbType.NVarChar, 100).Value = name;
        cmd.Parameters.Add("@DienThoai", SqlDbType.VarChar, 20).Value = phone;
        cmd.Parameters.Add("@Email", SqlDbType.VarChar, 100).Value = (object?)email ?? DBNull.Value;
        var output = cmd.Parameters.Add("@MaKetQua", SqlDbType.VarChar, 32); output.Direction = ParameterDirection.Output;
        await db.OpenAsync(ct); await cmd.ExecuteNonQueryAsync(ct);
        var code = output.Value as string ?? "THU_LAI";
        return code == "OK" ? await ChiTietAsync(null, id, ct, token) : new(code);
    }
}
