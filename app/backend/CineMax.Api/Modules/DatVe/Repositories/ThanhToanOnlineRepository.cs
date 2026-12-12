using System.Data;
using CineMax.Api.Core.Database;
using CineMax.Api.Modules.DatVe.DTOs;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.DatVe.Repositories;

public sealed class ThanhToanOnlineRepository
{
    public async Task<IReadOnlyList<VeDaXuatTomTat>> DocVeDaXuatAsync(int maKhachHang, CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("datve.sp_DanhSachVeDaXuat", connection) { CommandType = CommandType.StoredProcedure };
        command.Parameters.Add("@MaKhachHang", SqlDbType.Int).Value = maKhachHang;
        await connection.OpenAsync(ct);
        await using var reader = await command.ExecuteReaderAsync(ct);
        var result = new List<VeDaXuatTomTat>();
        while (await reader.ReadAsync(ct))
            result.Add(new(reader.GetInt32(0), reader.GetInt32(1), reader.GetString(2), reader.GetDateTime(3)));
        return result;
    }

    public async Task ThuLaiAsync(CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("datve.sp_ThuLaiSuKienThuOnline", connection) { CommandType = CommandType.StoredProcedure };
        await connection.OpenAsync(cancellationToken);
        await command.ExecuteNonQueryAsync(cancellationToken);
    }

    public async Task<KetQuaThanhToanOnline> ThanhToanAsync(
        int maDatVe, int? maKhachHang, byte[]? tokenHash,
        string phuongThuc, string maYeuCau, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("datve.sp_ThanhToanOnline", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        command.Parameters.Add("@MaDatVe", SqlDbType.Int).Value = maDatVe;
        command.Parameters.Add("@MaKhachHang", SqlDbType.Int).Value = (object?)maKhachHang ?? DBNull.Value;
        command.Parameters.Add("@MaBiMatPhienHash", SqlDbType.VarBinary, 32).Value = (object?)tokenHash ?? DBNull.Value;
        command.Parameters.Add("@PhuongThuc", SqlDbType.NVarChar, 20).Value = phuongThuc;
        command.Parameters.Add("@MaYeuCau", SqlDbType.VarChar, 50).Value = maYeuCau;

        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            throw new InvalidOperationException("Thủ tục thanh toán không trả kết quả.");

        var maKetQua = reader.GetString(reader.GetOrdinal("MaKetQua"));
        var cotThanhToan = reader.GetOrdinal("MaThanhToan");
        var maThanhToan = reader.IsDBNull(cotThanhToan) ? (int?)null : reader.GetInt32(cotThanhToan);
        return new KetQuaThanhToanOnline(maKetQua, maThanhToan);
    }
}
