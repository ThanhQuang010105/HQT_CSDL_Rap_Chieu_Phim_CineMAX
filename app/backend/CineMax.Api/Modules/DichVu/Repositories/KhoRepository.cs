using System.Data;
using CineMax.Api.Core.Database;
using CineMax.Api.Modules.DichVu.DTOs;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.DichVu.Repositories;

public sealed class KhoRepository
{
    public async Task<IReadOnlyList<MucKhoDauKy>> DocKhoAsync(int maCumRap, bool nhapDauKy, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        var tenThuTuc = nhapDauKy ? "dv.sp_DocKhoNhapDauKy" : "dv.sp_DocTonHienTai";
        await using var command = new SqlCommand(tenThuTuc, connection) { CommandType = CommandType.StoredProcedure };
        command.Parameters.Add("@MaCumRap", SqlDbType.Int).Value = maCumRap;
        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var danhMuc = new List<MucKhoDauKy>();
        while (await reader.ReadAsync(cancellationToken))
            danhMuc.Add(new(reader.GetInt32(0), reader.GetString(1), reader.GetString(2), reader.IsDBNull(3) ? null : reader.GetInt32(3)));
        return danhMuc;
    }

    public async Task<KetQuaNhapTonDauKy> NhapDauKyAsync(
        int maCumRap, int maNhanVien, IReadOnlyList<DongNhapTonDauKy> cacDong, CancellationToken cancellationToken)
    {
        using var duLieu = new DataTable();
        duLieu.Columns.Add("MaSanPham", typeof(int));
        duLieu.Columns.Add("SoLuong", typeof(int));
        foreach (var dong in cacDong) duLieu.Rows.Add(dong.MaSanPham, dong.SoLuong);

        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("dv.sp_NhapTonDauKy", connection) { CommandType = CommandType.StoredProcedure };
        command.Parameters.Add("@MaCumRap", SqlDbType.Int).Value = maCumRap;
        command.Parameters.Add("@MaNhanVien", SqlDbType.Int).Value = maNhanVien;
        command.Parameters.Add(new SqlParameter("@CacDong", SqlDbType.Structured) { TypeName = "dv.DongNhapTonDauKy", Value = duLieu });
        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(CommandBehavior.SingleRow, cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            throw new InvalidOperationException("Thủ tục nhập tồn đầu kỳ chưa trả kết quả.");
        return new(reader.GetString(0), reader.GetInt32(1));
    }
}
