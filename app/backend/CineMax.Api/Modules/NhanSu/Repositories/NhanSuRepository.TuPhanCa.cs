using System.Data;
using CineMax.Api.Core.Database;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.NhanSu.Repositories;

public sealed partial class NhanSuRepository
{
    public async Task<IReadOnlyList<(int MaCumRap, DateOnly DauTuan)>> DocCumRapCanLapLichAsync(CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("dv.sp_CumRapCanLapLichTuanTiep", connection) { CommandType = CommandType.StoredProcedure };
        await using var reader = await MoAsync(command, ct);
        var cumRap = new List<(int, DateOnly)>();
        while (await reader.ReadAsync(ct))
            cumRap.Add((reader.GetInt32(0), Ngay(reader, 1)));
        return cumRap;
    }

    public async Task TuLapLichAsync(int maCumRap, DateOnly dauTuan, CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("dv.sp_TuLapLichTuan", connection)
        {
            CommandType = CommandType.StoredProcedure,
            CommandTimeout = 120
        };
        Gan(command, "@MaCumRap", SqlDbType.Int, maCumRap);
        Gan(command, "@DauTuan", SqlDbType.Date, dauTuan.ToDateTime(TimeOnly.MinValue));
        await connection.OpenAsync(ct);
        await command.ExecuteNonQueryAsync(ct);
    }
}
