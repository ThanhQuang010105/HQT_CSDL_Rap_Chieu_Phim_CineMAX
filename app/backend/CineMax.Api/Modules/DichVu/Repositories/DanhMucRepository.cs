using System.Data;
using CineMax.Api.Core.Database;
using CineMax.Api.Modules.DichVu.DTOs;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.DichVu.Repositories;

public sealed class DanhMucRepository
{
    public async Task<IReadOnlyList<SanPhamDanhMucDto>> LayDanhSachSanPhamAsync(
        string? tuKhoa, string? loaiSanPham, string? trangThai, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("dv.sp_LayDanhSachSanPham", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        command.Parameters.Add("@TuKhoa", SqlDbType.NVarChar, 100).Value = (object?)tuKhoa ?? DBNull.Value;
        command.Parameters.Add("@LoaiSanPham", SqlDbType.NVarChar, 20).Value = (object?)loaiSanPham ?? DBNull.Value;
        command.Parameters.Add("@TrangThai", SqlDbType.NVarChar, 20).Value = (object?)trangThai ?? DBNull.Value;

        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var cotObjectKey = reader.GetOrdinal("ObjectKey");
        var cotSoComboDangBan = reader.GetOrdinal("SoComboDangBan");
        var sanPham = new List<SanPhamDanhMucDto>();
        while (await reader.ReadAsync(cancellationToken))
        {
            sanPham.Add(new(
                reader.GetInt32(0), reader.GetString(1), reader.GetString(2),
                reader.GetString(3), reader.GetString(4), reader.GetDecimal(5), reader.GetString(6),
                reader.IsDBNull(7) ? null : reader.GetInt32(7),
                reader.IsDBNull(cotObjectKey) ? null : reader.GetString(cotObjectKey),
                reader.GetInt32(cotSoComboDangBan)));
        }

        return sanPham;
    }

    public Task<int?> LuuSanPhamAsync(int? maSanPham, LuuSanPhamRequest request, CancellationToken cancellationToken) =>
        GoiLenhDanhMucAsync("dv.sp_LuuSanPham",
            [
                new("@MaSanPham", SqlDbType.Int) { Value = (object?)maSanPham ?? DBNull.Value },
                new("@TenSanPham", SqlDbType.NVarChar, 100) { Value = request.TenSanPham.Trim() },
                new("@LoaiSanPham", SqlDbType.NVarChar, 20) { Value = request.LoaiSanPham.Trim() },
                new("@DonViTinh", SqlDbType.NVarChar, 20) { Value = request.DonViTinh.Trim() },
                new("@DonGia", SqlDbType.Decimal) { Precision = 18, Scale = 2, Value = request.DonGia }
            ], cancellationToken);

    public Task<int?> DoiTrangThaiSanPhamAsync(int maSanPham, string trangThai, CancellationToken cancellationToken) =>
        GoiLenhDanhMucAsync("dv.sp_DoiTrangThaiSanPham",
            [
                new("@MaSanPham", SqlDbType.Int) { Value = maSanPham },
                new("@TrangThai", SqlDbType.NVarChar, 20) { Value = trangThai.Trim() }
            ], cancellationToken);

    public async Task<IReadOnlyList<ComboDanhMucDto>> LayDanhSachComboAsync(
        string? tuKhoa, string? trangThai, int? maCombo, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("dv.sp_LayDanhSachCombo", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        command.Parameters.Add("@TuKhoa", SqlDbType.NVarChar, 100).Value = (object?)tuKhoa ?? DBNull.Value;
        command.Parameters.Add("@TrangThai", SqlDbType.NVarChar, 20).Value = (object?)trangThai ?? DBNull.Value;
        command.Parameters.Add("@MaCombo", SqlDbType.Int).Value = (object?)maCombo ?? DBNull.Value;

        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var danhSach = new List<ComboDanhMucDto>();
        var thanhPhan = new List<ThanhPhanComboDto>();
        while (await reader.ReadAsync(cancellationToken))
        {
            var ma = reader.GetInt32(0);
            if (danhSach.Count == 0 || danhSach[^1].MaCombo != ma)
            {
                thanhPhan = [];
                danhSach.Add(new(ma, reader.GetString(1), reader.GetDecimal(2),
                    reader.IsDBNull(3) ? null : reader.GetString(3), reader.GetString(4),
                    reader.IsDBNull(5) ? null : reader.GetInt32(5),
                    reader.IsDBNull(6) ? null : reader.GetString(6), thanhPhan));
            }

            if (!reader.IsDBNull(7))
                thanhPhan.Add(new(reader.GetInt32(7), reader.GetString(8), reader.GetString(9), reader.GetInt32(10)));
        }

        return danhSach;
    }

    public async Task<int?> LuuComboAsync(int? maCombo, LuuComboRequest request, CancellationToken cancellationToken)
    {
        using var thanhPhan = new DataTable();
        thanhPhan.Columns.Add("MaSanPham", typeof(int));
        thanhPhan.Columns.Add("SoLuong", typeof(int));
        foreach (var dong in request.ThanhPhan)
            thanhPhan.Rows.Add(dong.MaSanPham, dong.SoLuong);

        return await GoiLenhDanhMucAsync("dv.sp_LuuCombo",
            [
                new("@MaCombo", SqlDbType.Int) { Value = (object?)maCombo ?? DBNull.Value },
                new("@TenCombo", SqlDbType.NVarChar, 100) { Value = request.TenCombo.Trim() },
                new("@GiaCombo", SqlDbType.Decimal) { Precision = 18, Scale = 2, Value = request.GiaCombo },
                new("@MoTa", SqlDbType.NVarChar, 300) { Value = (object?)request.MoTa?.Trim() ?? DBNull.Value },
                new("@ThanhPhan", SqlDbType.Structured) { TypeName = "dv.ThanhPhanCombo", Value = thanhPhan }
            ], cancellationToken);
    }

    public Task<int?> DoiTrangThaiComboAsync(int maCombo, string trangThai, CancellationToken cancellationToken) =>
        GoiLenhDanhMucAsync("dv.sp_DoiTrangThaiCombo",
            [
                new("@MaCombo", SqlDbType.Int) { Value = maCombo },
                new("@TrangThai", SqlDbType.NVarChar, 20) { Value = trangThai.Trim() }
            ], cancellationToken);

    private static async Task<int?> GoiLenhDanhMucAsync(
        string tenThuTuc, SqlParameter[] thamSo, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand(tenThuTuc, connection) { CommandType = CommandType.StoredProcedure };
        command.Parameters.AddRange(thamSo);
        await connection.OpenAsync(cancellationToken);
        return (int?)await command.ExecuteScalarAsync(cancellationToken);
    }
}
