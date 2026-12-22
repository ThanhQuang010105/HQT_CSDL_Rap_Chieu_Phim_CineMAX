using System.Data;
using CineMax.Api.Core.Database;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.DatVe.Repositories;

public sealed record PhimCongKhai(int MaPhim, string TenPhim, int ThoiLuong, int GioiHanTuoi, string? TheLoai,
    string? ObjectKey, string? LinkTrailer, string? MoTa, string? DaoDien, string? DienVien, string? NgonNgu, string? QuocGia);
public sealed record RapCongKhai(int MaCumRap, string TenCumRap, string? ObjectKey);

internal static class DanhMucKhachRepository
{
    internal static async Task<string?> ChiTietRapAsync(int ma, CancellationToken ct)
    {
        await using var db = DbHelper.CreateConnection();
        await using var cmd = new SqlCommand("datve.sp_ChiTietRapCongKhai", db) { CommandType = CommandType.StoredProcedure };
        cmd.Parameters.Add("@MaCumRap", SqlDbType.Int).Value = ma;
        await db.OpenAsync(ct);
        return await cmd.ExecuteScalarAsync(ct) as string;
    }

    internal static async Task<List<PhimCongKhai>> PhimAsync(int? ma, CancellationToken ct)
    {
        await using var db = DbHelper.CreateConnection();
        await using var cmd = new SqlCommand("datve.sp_PhimCongKhai", db) { CommandType = CommandType.StoredProcedure };
        cmd.Parameters.Add("@MaPhim", SqlDbType.Int).Value = (object?)ma ?? DBNull.Value;
        await db.OpenAsync(ct);
        await using var r = await cmd.ExecuteReaderAsync(ct);
        var ds = new List<PhimCongKhai>();
        string? Doc(int i) => r.IsDBNull(i) ? null : r.GetString(i);
        while (await r.ReadAsync(ct))
            ds.Add(new(r.GetInt32(0), r.GetString(1), r.GetInt32(2), r.GetInt32(3),
                Doc(4), Doc(5), Doc(6), Doc(7), Doc(8), Doc(9), Doc(10), Doc(11)));
        return ds;
    }

    internal static async Task<List<RapCongKhai>> RapAsync(CancellationToken ct)
    {
        await using var db = DbHelper.CreateConnection();
        await using var cmd = new SqlCommand("datve.sp_DanhMucMonTheoRap", db) { CommandType = CommandType.StoredProcedure };
        await db.OpenAsync(ct);
        await using var r = await cmd.ExecuteReaderAsync(ct);
        var ds = new List<RapCongKhai>();
        while (await r.ReadAsync(ct)) ds.Add(new(r.GetInt32(0), r.GetString(1), r.IsDBNull(2) ? null : r.GetString(2)));
        return ds;
    }
}
