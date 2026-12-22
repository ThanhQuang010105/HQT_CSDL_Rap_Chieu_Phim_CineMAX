using System.Data;
using CineMax.Api.Core.Database;
using CineMax.Api.Modules.TepAnh.DTOs;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.TepAnh.Repositories;

public sealed class TepAnhRepository
{
    public async Task<bool> TonTaiDoiTuongAsync(LoaiDoiTuongAnh loai, int ma, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("dbo.sp_KiemTraDoiTuongGanAnh", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        ThemDoiTuong(command, loai, ma);
        await connection.OpenAsync(cancellationToken);
        return await command.ExecuteScalarAsync(cancellationToken) is true;
    }

    public async Task<int?> GhiVaGanAnhAsync(
        LoaiDoiTuongAnh loai, int ma, MetadataTepAnh anh, CancellationToken cancellationToken,
        BannerRequest? banner = null, byte[]? phienBanPhim = null, int? maNguoiThucHien = null)
    {
        await using var connection = DbHelper.CreateConnection();
        await connection.OpenAsync(cancellationToken);
        await using var transaction = (SqlTransaction)await connection.BeginTransactionAsync(cancellationToken);
        await using var command = new SqlCommand(loai == LoaiDoiTuongAnh.CumRap ? "dbo.sp_GanAnhCumRap" : "dbo.sp_GanTepAnh", connection, transaction)
        {
            CommandType = CommandType.StoredProcedure
        };
        ThemDoiTuong(command, loai, ma);
        command.Parameters.Add("@Bucket", SqlDbType.VarChar, 63).Value = anh.Bucket;
        command.Parameters.Add("@ObjectKey", SqlDbType.VarChar, 512).Value = anh.ObjectKey;
        command.Parameters.Add("@LoaiMime", SqlDbType.VarChar, 100).Value = anh.LoaiMime;
        command.Parameters.Add("@DungLuongByte", SqlDbType.BigInt).Value = anh.DungLuongByte;
        command.Parameters.Add("@ChieuRongPx", SqlDbType.Int).Value = anh.ChieuRongPx;
        command.Parameters.Add("@ChieuCaoPx", SqlDbType.Int).Value = anh.ChieuCaoPx;
        command.Parameters.Add("@TenTepGoc", SqlDbType.NVarChar, 255).Value = (object?)anh.TenTepGoc ?? DBNull.Value;

        if (banner is not null) banner.AddParameters(command);
        if (phienBanPhim is not null) command.Parameters.Add("@PhienBanPhim", SqlDbType.Binary, 8).Value = phienBanPhim;
        if (loai == LoaiDoiTuongAnh.CumRap) command.Parameters.Add("@MaQuanTri", SqlDbType.Int).Value = (object?)maNguoiThucHien ?? DBNull.Value;

        var ketQua = await command.ExecuteScalarAsync(cancellationToken);
        if (ketQua is DBNull)
        {
            await transaction.RollbackAsync(CancellationToken.None);
            return null;
        }
        if (ketQua is not int maAnh)
            throw new InvalidOperationException("Thủ tục gắn ảnh không trả về mã ảnh.");

        try
        {
            await transaction.CommitAsync(CancellationToken.None);
        }
        catch (Exception error) when (error is SqlException or InvalidOperationException)
        {
            throw new CommitTepAnhKhongRoException(error);
        }
        return maAnh;
    }

    private static void ThemDoiTuong(SqlCommand command, LoaiDoiTuongAnh loai, int ma)
    {
        command.Parameters.Add("@LoaiDoiTuong", SqlDbType.TinyInt).Value = (byte)loai;
        command.Parameters.Add("@MaDoiTuong", SqlDbType.Int).Value = ma;
    }

    public async Task<List<string>> AnhCuCumRapAsync(int ma, string bucket, CancellationToken ct)
    {
        await using var db = DbHelper.CreateConnection();
        await using var cmd = new SqlCommand("dbo.sp_AnhCuCumRap", db) { CommandType = CommandType.StoredProcedure };
        cmd.Parameters.Add("@MaCumRap", SqlDbType.Int).Value = ma;
        cmd.Parameters.Add("@Bucket", SqlDbType.VarChar, 63).Value = bucket;
        await db.OpenAsync(ct);
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        var keys = new List<string>();
        while (await reader.ReadAsync(ct)) keys.Add(reader.GetString(0));
        return keys;
    }
}

internal sealed class CommitTepAnhKhongRoException(Exception innerException)
    : Exception("Chưa xác minh được kết quả lưu ảnh.", innerException);
