using System.Data;
using CineMax.Api.Core.Database;
using CineMax.Api.Core.ThanhToan;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.DatVe.Repositories;

public sealed record HoanTre(int MaDatVe, string MaGiaoDich, decimal SoTienDaThu, string PhuongThuc,
    string TrangThai, DateTime ThoiGianTiepNhan, DateTime? ThoiGianDuyet, DateTime? ThoiGianHoan);

public sealed partial class ThanhToanOnlineRepository
{
    internal static async Task<(int Hd, string ThamChieu)?> ThamChieuKhachAsync(int id, byte[] token, CancellationToken ct)
    {
        await using var db = DbHelper.CreateConnection();
        await db.OpenAsync(ct);
        var p = await DocThamChieuAsync(db, id, null, token, ct);
        return p is { } row ? (row.Hd, ThamChieuPhieu.Online(id, row.Hd, row.Ngay)) : null;
    }

    internal static async Task<List<HoanTre>> HoanAsync(CancellationToken ct, int? khach = null,
        int? phieu = null, int? hoaDon = null, string? giaoDich = null, string? sdt = null)
    {
        await using var db = DbHelper.CreateConnection();
        await using var cmd = new SqlCommand("datve.sp_TraCuuHoanTre", db) { CommandType = CommandType.StoredProcedure };
        cmd.Parameters.Add("@MaKhachHang", SqlDbType.Int).Value = (object?)khach ?? DBNull.Value;
        cmd.Parameters.Add("@MaDatVe", SqlDbType.Int).Value = (object?)phieu ?? DBNull.Value;
        cmd.Parameters.Add("@MaHoaDon", SqlDbType.Int).Value = (object?)hoaDon ?? DBNull.Value;
        cmd.Parameters.Add("@MaGiaoDich", SqlDbType.VarChar, 50).Value = (object?)giaoDich ?? DBNull.Value;
        cmd.Parameters.Add("@DienThoai", SqlDbType.VarChar, 20).Value = (object?)sdt ?? DBNull.Value;
        await db.OpenAsync(ct);
        await using var r = await cmd.ExecuteReaderAsync(ct);
        var ds = new List<HoanTre>();
        while (await r.ReadAsync(ct))
            ds.Add(new(r.GetInt32(0), r.GetString(1), r.GetDecimal(2), r.GetString(3), r.GetString(4),
                r.GetDateTime(5), r.IsDBNull(6) ? null : r.GetDateTime(6), r.IsDBNull(7) ? null : r.GetDateTime(7)));
        return ds;
    }
}
