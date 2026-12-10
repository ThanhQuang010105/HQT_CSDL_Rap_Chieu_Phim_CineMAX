using System.Data;
using CineMax.Api.Core.Database;
using CineMax.Api.Modules.DichVu.DTOs;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.DichVu.Repositories;

public sealed class ThamSoRepository
{
    public async Task<KetQuaDocThamSo> DocAsync(int maNhanVien, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = TaoLenh("dv.sp_DocThamSo", connection, maNhanVien);
        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            throw new InvalidOperationException("Thủ tục tham số chưa trả kết quả.");
        var maKetQua = reader.GetString(0);
        if (maKetQua != "OK") return new(maKetQua, []);

        if (!await reader.NextResultAsync(cancellationToken))
            throw new InvalidOperationException("Thủ tục tham số chưa trả danh sách.");
        var thamSo = new List<ThamSoHeThong>();
        while (await reader.ReadAsync(cancellationToken))
            thamSo.Add(new(
                reader.GetString(0), reader.IsDBNull(1) ? null : reader.GetString(1),
                reader.GetDecimal(2), reader.GetDateTime(3), reader.GetString(4)));

        return new(maKetQua, thamSo);
    }

    public async Task<string> CapNhatAsync(
        int maNhanVien, string tenThamSo, decimal giaTri, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = TaoLenh("dv.sp_CapNhatThamSo", connection, maNhanVien);
        command.Parameters.Add("@TenThamSo", SqlDbType.VarChar, 50).Value = tenThamSo;
        var thamSoGiaTri = command.Parameters.Add("@GiaTri", SqlDbType.Decimal);
        thamSoGiaTri.Precision = 28;
        thamSoGiaTri.Scale = 10;
        thamSoGiaTri.Value = giaTri;
        await connection.OpenAsync(cancellationToken);
        return await command.ExecuteScalarAsync(cancellationToken) as string
            ?? throw new InvalidOperationException("Thủ tục tham số chưa trả kết quả.");
    }

    private static SqlCommand TaoLenh(string tenThuTuc, SqlConnection connection, int maNhanVien)
    {
        var command = new SqlCommand(tenThuTuc, connection) { CommandType = CommandType.StoredProcedure };
        command.Parameters.Add("@MaNhanVien", SqlDbType.Int).Value = maNhanVien;
        return command;
    }
}
