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
        GoiLenhSanPhamAsync("dv.sp_LuuSanPham",
            [
                new("@MaSanPham", SqlDbType.Int) { Value = (object?)maSanPham ?? DBNull.Value },
                new("@TenSanPham", SqlDbType.NVarChar, 100) { Value = request.TenSanPham.Trim() },
                new("@LoaiSanPham", SqlDbType.NVarChar, 20) { Value = request.LoaiSanPham.Trim() },
                new("@DonViTinh", SqlDbType.NVarChar, 20) { Value = request.DonViTinh.Trim() },
                new("@DonGia", SqlDbType.Decimal) { Precision = 18, Scale = 2, Value = request.DonGia }
            ], cancellationToken);

    public Task<int?> DoiTrangThaiSanPhamAsync(int maSanPham, string trangThai, CancellationToken cancellationToken) =>
        GoiLenhSanPhamAsync("dv.sp_DoiTrangThaiSanPham",
            [
                new("@MaSanPham", SqlDbType.Int) { Value = maSanPham },
                new("@TrangThai", SqlDbType.NVarChar, 20) { Value = trangThai.Trim() }
            ], cancellationToken);

    private static async Task<int?> GoiLenhSanPhamAsync(
        string tenThuTuc, SqlParameter[] thamSo, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand(tenThuTuc, connection) { CommandType = CommandType.StoredProcedure };
        command.Parameters.AddRange(thamSo);
        await connection.OpenAsync(cancellationToken);
        return (int?)await command.ExecuteScalarAsync(cancellationToken);
    }
}
