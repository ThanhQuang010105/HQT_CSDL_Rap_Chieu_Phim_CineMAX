using System.Data;
using CineMax.Api.Core.Database;
using CineMax.Api.Modules.NhanSu.DTOs;

namespace CineMax.Api.Modules.NhanSu.Repositories;

public sealed partial class NhanSuRepository
{
    public async Task<(string Ma, BangHoaHongThang? DuLieu)> TinhHoaHongAsync(
        int quanLy, int cumRap, short nam, byte thang, decimal? tyLeDaXem, CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var cmd = TaoLenh(connection, "dv.sp_TinhHoaHongThang", quanLy, cumRap);
        Gan(cmd, "@Nam", SqlDbType.SmallInt, nam);
        Gan(cmd, "@Thang", SqlDbType.TinyInt, thang);
        Gan(cmd, "@Chot", SqlDbType.Bit, tyLeDaXem.HasValue);
        var tyLe = cmd.Parameters.Add("@TyLeDaXem", SqlDbType.Decimal);
        tyLe.Precision = 5;
        tyLe.Scale = 4;
        tyLe.Value = (object?)tyLeDaXem ?? DBNull.Value;

        await using var reader = await MoAsync(cmd, ct);
        var ma = await DocMaAsync(reader, ct);
        if (ma != "OK") return (ma, null);

        var tyLeHienTai = reader.GetDecimal(1);
        var kyDaKetThuc = reader.GetBoolean(2);
        var rows = await DocTapAsync(reader, r => new MucHoaHong(r.GetInt32(0), r.GetString(1), r.GetString(2),
            r.GetDecimal(3), r.GetDecimal(4), r.GetDecimal(5), r.GetBoolean(6)), ct);
        return (ma, new(tyLeHienTai, kyDaKetThuc, rows));
    }
}
