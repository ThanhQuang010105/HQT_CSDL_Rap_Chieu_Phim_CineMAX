using System.Data;
using CineMax.Api.Core.Database;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.DatVe.Repositories;

public sealed class HuyPhieuOnlineRepository
{
    public async Task<string> HuyAsync(int maDatVe, int? maKhachHang, byte[]? token, bool moPhongHetHan, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("datve.sp_HuyPhieuOnline", connection) { CommandType = CommandType.StoredProcedure };
        command.Parameters.Add("@MaDatVe", SqlDbType.Int).Value = maDatVe;
        command.Parameters.Add("@MaKhachHang", SqlDbType.Int).Value = (object?)maKhachHang ?? DBNull.Value;
        command.Parameters.Add("@MaBiMatPhienHash", SqlDbType.VarBinary, 32).Value = (object?)token ?? DBNull.Value;
        command.Parameters.Add("@MoPhongHetHan", SqlDbType.Bit).Value = moPhongHetHan;
        await connection.OpenAsync(cancellationToken);
        return (string?)await command.ExecuteScalarAsync(cancellationToken)
            ?? throw new InvalidOperationException("Thủ tục hủy phiếu chưa trả kết quả.");
    }
}
