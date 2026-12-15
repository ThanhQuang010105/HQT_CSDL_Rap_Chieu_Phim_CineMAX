using System.Data;
using CineMax.Api.Core.Database;
using CineMax.Api.Modules.NhanSu.DTOs;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.NhanSu.Repositories;

public sealed partial class NhanSuRepository
{
    public async Task<(string Ma, IReadOnlyList<MucChamCong>? DuLieu)> DocChamCongAsync(
        int quanLy, int cumRap, DateOnly ngayLam, CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var cmd = TaoLenh(connection, "dv.sp_DocChamCong", quanLy, cumRap);
        Gan(cmd, "@NgayLam", SqlDbType.Date, ngayLam.ToDateTime(TimeOnly.MinValue));
        await using var reader = await MoAsync(cmd, ct);
        var ma = await DocMaAsync(reader, ct);
        if (ma != "OK") return (ma, null);

        var rows = await DocTapAsync(reader, r => new MucChamCong(
            r.GetInt32(0), r.GetInt32(1), r.GetString(2), r.GetString(3), r.GetDateTime(4), r.GetDateTime(5), r.GetString(6),
            ThoiDiem(r, 7), ThoiDiem(r, 8), r.IsDBNull(9) ? null : r.GetInt16(9), r.IsDBNull(10) ? null : r.GetInt64(10),
            Chuoi(r, 11), ThoiDiem(r, 12), r.GetBoolean(13), r.GetInt32(14), r.GetInt16(15)), ct);
        return (ma, rows);
    }

    public async Task<string> XacNhanChamCongAsync(
        int quanLy, int cumRap, int maPhanCong, XacNhanChamCongRequest request, CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var cmd = TaoLenh(connection, "dv.sp_XacNhanChamCong", quanLy, cumRap);
        GanGioChamCong(cmd, maPhanCong, request);
        await using var reader = await MoAsync(cmd, ct);
        return await DocMaAsync(reader, ct);
    }

    public async Task<(string Ma, int? MaPhanCong)> XacNhanChamCongTheoCaAsync(
        int quanLy, int cumRap, DateOnly ngayLam, int maCa, IReadOnlyList<MucXacNhanChamCong> danhSach, CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        await connection.OpenAsync(ct);
        await using var transaction = (SqlTransaction)await connection.BeginTransactionAsync(ct);

        // Khóa cùng thứ tự cho các lần xác nhận đồng thời. Hủy cả lượt nếu bất kỳ phân công nào có lỗi.
        foreach (var muc in danhSach.OrderBy(item => item.MaPhanCong))
        {
            await using var cmd = TaoLenh(connection, "dv.sp_XacNhanChamCong", quanLy, cumRap);
            cmd.Transaction = transaction;
            Gan(cmd, "@NgayLam", SqlDbType.Date, ngayLam.ToDateTime(TimeOnly.MinValue));
            Gan(cmd, "@MaCa", SqlDbType.Int, maCa);
            GanGioChamCong(cmd, muc.MaPhanCong, muc.GioThucTe);
            await using var reader = await cmd.ExecuteReaderAsync(ct);
            var ma = await DocMaAsync(reader, ct);
            if (ma != "OK") return (ma, muc.MaPhanCong);
        }

        await transaction.CommitAsync(ct);
        return ("OK", null);
    }

    private static void GanGioChamCong(SqlCommand cmd, int maPhanCong, XacNhanChamCongRequest request)
    {
        Gan(cmd, "@MaPhanCong", SqlDbType.Int, maPhanCong);
        Gan(cmd, "@GioVaoThucTe", SqlDbType.DateTime2, request.GioVaoThucTe);
        Gan(cmd, "@GioRaThucTe", SqlDbType.DateTime2, request.GioRaThucTe);
        Gan(cmd, "@SoPhutNghiThucTe", SqlDbType.SmallInt, request.SoPhutNghiThucTe);
    }
}
