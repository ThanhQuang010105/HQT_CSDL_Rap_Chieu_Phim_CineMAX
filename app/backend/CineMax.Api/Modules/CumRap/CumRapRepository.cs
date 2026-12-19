using System.Data;
using CineMax.Api.Core.Database;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.CumRap;

public sealed class CumRapRepository
{
    public async Task<object?> GoiAsync(string thuTuc, int quanTri, CancellationToken ct,
        Action<SqlParameterCollection>? thamSo = null)
    {
        await using var db = DbHelper.CreateConnection();
        await using var cmd = new SqlCommand(thuTuc, db) { CommandType = CommandType.StoredProcedure };
        cmd.Parameters.Add("@MaQuanTri", SqlDbType.Int).Value = quanTri;
        thamSo?.Invoke(cmd.Parameters);
        await db.OpenAsync(ct);
        return await cmd.ExecuteScalarAsync(ct);
    }

    public static void Them(SqlParameterCollection p, string ten, SqlDbType loai, object? giaTri, int doDai = 0)
    {
        var value = doDai == 0 ? p.Add(ten, loai) : p.Add(ten, loai, doDai);
        value.Value = giaTri ?? DBNull.Value;
    }
}
