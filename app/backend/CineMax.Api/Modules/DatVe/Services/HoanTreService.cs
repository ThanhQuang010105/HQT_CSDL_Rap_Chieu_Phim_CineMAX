using System.Data;
using System.Text.Json;
using CineMax.Api.Core.Database;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.DatVe.Services;

public sealed record KhoanHoanTre(string MaGiaoDich, int MaHoaDon, string PhuongThuc, decimal SoTienDaThu,
    string TrangThai, DateTime ThoiGianTiepNhan, DateTime? ThoiGianDuyet, DateTime? ThoiGianHoan, string? NguoiDuyet);

internal sealed partial class HoanTreService(ICongHoanVe cong, ILogger<HoanTreService> logger)
{
    internal static async Task<(string MaKetQua, List<KhoanHoanTre> DanhSach)> QuanTriAsync(int quanTri, string? giaoDich, CancellationToken ct)
    {
        await using var db = DbHelper.CreateConnection();
        await using var cmd = new SqlCommand("quay.sp_QuanTriHoanTre", db) { CommandType = CommandType.StoredProcedure };
        cmd.Parameters.Add("@MaQuanTri", SqlDbType.Int).Value = quanTri;
        cmd.Parameters.Add("@MaGiaoDich", SqlDbType.VarChar, 50).Value = (object?)giaoDich ?? DBNull.Value;
        await db.OpenAsync(ct);
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct)) throw new InvalidDataException("Thiếu kết quả duyệt hoàn trễ.");
        var ma = reader.GetString(0);
        var rows = new List<KhoanHoanTre>();
        if (ma == "OK" && await reader.NextResultAsync(ct))
            while (await reader.ReadAsync(ct))
                rows.Add(new(reader.GetString(0), reader.GetInt32(1), reader.GetString(2), reader.GetDecimal(3), reader.GetString(4),
                    reader.GetDateTime(5), reader.IsDBNull(6) ? null : reader.GetDateTime(6),
                    reader.IsDBNull(7) ? null : reader.GetDateTime(7), reader.IsDBNull(8) ? null : reader.GetString(8)));
        return (ma, rows);
    }

    internal async Task DoiSoatAsync(CancellationToken ct)
    {
        var rows = new List<(string Ma, int HoaDon, string PhuongThuc, decimal SoTien)>();
        await using (var db = DbHelper.CreateConnection())
        {
            await using var cmd = new SqlCommand("""
                SELECT MaGiaoDich,MaHoaDon,PhuongThuc,SoTienDaThu FROM dbo.HOAN_GIAO_DICH_TRE
                WHERE TrangThai=N'Chờ cổng xác nhận' ORDER BY ThoiGianDuyet,MaGiaoDich
                """, db);
            await db.OpenAsync(ct);
            await using var reader = await cmd.ExecuteReaderAsync(ct);
            while (await reader.ReadAsync(ct)) rows.Add((reader.GetString(0), reader.GetInt32(1), reader.GetString(2), reader.GetDecimal(3)));
        }
        foreach (var row in rows)
        {
            ct.ThrowIfCancellationRequested();
            try
            {
                var lucHoan = await cong.HoanTreAsync(row.Ma, row.HoaDon, row.PhuongThuc, row.SoTien, ct);
                await using var db = DbHelper.CreateConnection();
                await using var cmd = new SqlCommand("quay.sp_XacNhanHoanTre", db) { CommandType = CommandType.StoredProcedure };
                cmd.Parameters.Add("@MaGiaoDich", SqlDbType.VarChar, 50).Value = row.Ma;
                cmd.Parameters.Add("@MaHoaDon", SqlDbType.Int).Value = row.HoaDon;
                cmd.Parameters.Add("@PhuongThuc", SqlDbType.NVarChar, 20).Value = row.PhuongThuc;
                cmd.Parameters.Add(new SqlParameter("@SoTien", SqlDbType.Decimal) { Precision = 18, Scale = 2, Value = row.SoTien });
                cmd.Parameters.Add("@ThoiGianHoan", SqlDbType.DateTime2).Value = lucHoan.ToOffset(TimeSpan.FromHours(7)).DateTime;
                await db.OpenAsync(ct);
                await cmd.ExecuteNonQueryAsync(ct);
            }
            catch (Exception ex) when (LaLoiThuLai(ex)) { LogChoHoan(logger, ex, row.Ma); }
        }
    }

    internal static bool LaLoiThuLai(Exception ex) => ex is SqlException or IOException or InvalidDataException
        or UnauthorizedAccessException or JsonException or TimeoutException;

    [LoggerMessage(Level = LogLevel.Warning, Message = "Khoản thu trễ {MaGiaoDich} đang chờ đối soát hoàn tiền.")]
    private static partial void LogChoHoan(ILogger logger, Exception ex, string maGiaoDich);
}

internal sealed partial class HoanTreBackgroundService(IServiceScopeFactory scopes, ILogger<HoanTreBackgroundService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(30));
        try
        {
            do
            {
                try
                {
                    using var scope = scopes.CreateScope();
                    await scope.ServiceProvider.GetRequiredService<HoanTreService>().DoiSoatAsync(stoppingToken);
                }
                catch (Exception ex) when (HoanTreService.LaLoiThuLai(ex)) { LogThuLai(logger, ex); }
            } while (await timer.WaitForNextTickAsync(stoppingToken));
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { }
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "Chưa đối soát xong hoàn giao dịch trễ, sẽ thử lại ở lượt sau.")]
    private static partial void LogThuLai(ILogger logger, Exception ex);
}
