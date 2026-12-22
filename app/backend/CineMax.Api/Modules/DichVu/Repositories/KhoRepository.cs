using System.Data;
using CineMax.Api.Core.Database;
using CineMax.Api.Modules.DichVu.DTOs;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.DichVu.Repositories;

public sealed class KhoRepository
{
    public async Task<KetQuaDocKhoKiemKe> DocKhoKiemKeAsync(
        int maCumRap, int maNhanVien, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("dv.sp_DocKhoKiemKe", connection) { CommandType = CommandType.StoredProcedure };
        command.Parameters.Add("@MaCumRap", SqlDbType.Int).Value = maCumRap;
        command.Parameters.Add("@MaNhanVien", SqlDbType.Int).Value = maNhanVien;
        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            throw new InvalidOperationException("Thủ tục đọc kho kiểm kê chưa trả kết quả.");

        var maKetQua = reader.GetString(0);
        if (maKetQua != "OK") return new(maKetQua, []);
        if (!await reader.NextResultAsync(cancellationToken))
            throw new InvalidOperationException("Thủ tục đọc kho kiểm kê chưa trả danh sách.");

        var cacDong = new List<MucKhoKiemKe>();
        while (await reader.ReadAsync(cancellationToken))
            cacDong.Add(new(
                reader.GetInt32(0), reader.GetString(1), reader.GetString(2), reader.GetString(3),
                reader.IsDBNull(4) ? null : reader.GetInt32(4),
                reader.IsDBNull(5) ? null : reader.GetString(5),
                reader.GetInt32(6), reader.GetInt32(7), reader.GetFieldValue<byte[]>(8)));
        return new(maKetQua, cacDong);
    }

    public async Task<KetQuaLuuKiemKe> LuuKiemKeAsync(
        int maCumRap, int maNhanVien, IReadOnlyList<DongKiemKe> cacDong, CancellationToken cancellationToken)
    {
        using var duLieu = new DataTable();
        duLieu.Columns.Add("MaSanPham", typeof(int));
        duLieu.Columns.Add("SoLuongThucTe", typeof(int));
        duLieu.Columns.Add("PhienBan", typeof(byte[]));
        duLieu.Columns.Add("GhiChu", typeof(string));
        foreach (var dong in cacDong)
            duLieu.Rows.Add(dong.MaSanPham, dong.SoLuongThucTe, dong.PhienBan, (object?)dong.GhiChu ?? DBNull.Value);

        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("dv.sp_LuuKiemKe", connection) { CommandType = CommandType.StoredProcedure };
        command.Parameters.Add("@MaCumRap", SqlDbType.Int).Value = maCumRap;
        command.Parameters.Add("@MaNhanVien", SqlDbType.Int).Value = maNhanVien;
        command.Parameters.Add(new SqlParameter("@CacDong", SqlDbType.Structured) { TypeName = "dv.DongKiemKe", Value = duLieu });
        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(CommandBehavior.SingleRow, cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            throw new InvalidOperationException("Thủ tục lưu kiểm kê chưa trả kết quả.");
        return new(reader.GetString(0), reader.GetInt32(1), reader.GetInt32(2));
    }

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
            danhMuc.Add(new(
                reader.GetInt32(0), reader.GetString(1), reader.GetString(2),
                reader.IsDBNull(3) ? null : reader.GetInt32(3),
                reader.IsDBNull(4) ? null : reader.GetInt32(4),
                reader.IsDBNull(5) ? null : reader.GetString(5),
                reader.IsDBNull(6) ? null : reader.GetInt32(6),
                reader.IsDBNull(7) ? null : reader.GetBoolean(7)));
        return danhMuc;
    }

    public async Task<string> CapNhatMucTonToiThieuAsync(
        int maSanPham, int maCumRap, int maNhanVien, int mucTonToiThieu, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("dv.sp_CapNhatMucTonToiThieu", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        command.Parameters.Add("@MaSanPham", SqlDbType.Int).Value = maSanPham;
        command.Parameters.Add("@MaCumRap", SqlDbType.Int).Value = maCumRap;
        command.Parameters.Add("@MaNhanVien", SqlDbType.Int).Value = maNhanVien;
        command.Parameters.Add("@MucTonToiThieu", SqlDbType.Int).Value = mucTonToiThieu;
        await connection.OpenAsync(cancellationToken);
        return (string?)await command.ExecuteScalarAsync(cancellationToken)
            ?? throw new InvalidOperationException("Thủ tục cập nhật ngưỡng chưa trả kết quả.");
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
