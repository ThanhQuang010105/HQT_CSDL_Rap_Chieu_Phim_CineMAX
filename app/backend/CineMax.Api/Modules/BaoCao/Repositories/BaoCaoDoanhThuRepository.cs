using System.Data;
using CineMax.Api.Core.Database;
using CineMax.Api.Modules.BaoCao.DTOs;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.BaoCao.Repositories;

public sealed class BaoCaoDoanhThuRepository
{
    public async Task<(string MaKetQua, string? TenCumRap, IReadOnlyList<DoanhThuTheoNgay> CacDong, XepHangDoanhThu? XepHang)> DocAsync(
        int maNhanVien, int maCumRap, DateOnly tuNgay, DateOnly denNgay, bool kemXepHang, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("dv.sp_BaoCaoDoanhThu", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        command.Parameters.Add("@MaNhanVien", SqlDbType.Int).Value = maNhanVien;
        command.Parameters.Add("@MaCumRap", SqlDbType.Int).Value = maCumRap;
        command.Parameters.Add("@TuNgay", SqlDbType.Date).Value = tuNgay.ToDateTime(TimeOnly.MinValue);
        command.Parameters.Add("@DenNgay", SqlDbType.Date).Value = denNgay.ToDateTime(TimeOnly.MinValue);

        command.Parameters.Add("@KemXepHang", SqlDbType.Bit).Value = kemXepHang;

        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            throw new InvalidOperationException("Thủ tục báo cáo doanh thu chưa trả kết quả.");

        var maKetQua = reader.GetString(0);
        if (maKetQua != "OK") return (maKetQua, null, [], null);

        var tenCumRap = reader.GetString(1);
        if (!await reader.NextResultAsync(cancellationToken))
            throw new InvalidOperationException("Thủ tục báo cáo doanh thu chưa trả dữ liệu theo ngày.");

        var cacDong = new List<DoanhThuTheoNgay>();
        while (await reader.ReadAsync(cancellationToken))
            cacDong.Add(new(DateOnly.FromDateTime(reader.GetDateTime(0)), reader.GetDecimal(1), reader.GetDecimal(2)));

        var xepHang = kemXepHang ? await DocXepHangAsync(reader, cancellationToken) : null;
        return (maKetQua, tenCumRap, cacDong, xepHang);
    }

    private static async Task<XepHangDoanhThu> DocXepHangAsync(SqlDataReader reader, CancellationToken cancellationToken)
    {
        if (!await reader.NextResultAsync(cancellationToken))
            throw new InvalidOperationException("Thủ tục báo cáo doanh thu chưa trả xếp hạng.");

        var topPhim = new List<MucDoanhThu>();
        var topDichVu = new List<MucDoanhThu>();
        while (await reader.ReadAsync(cancellationToken))
        {
            var loai = reader.GetString(0);
            var muc = new MucDoanhThu(loai, reader.GetInt32(1), reader.GetString(2), reader.GetDecimal(3));
            (loai == "Phim" ? topPhim : topDichVu).Add(muc);
        }

        if (!await reader.NextResultAsync(cancellationToken) || !await reader.ReadAsync(cancellationToken))
            throw new InvalidOperationException("Thủ tục báo cáo doanh thu chưa trả số tiền dịch vụ chưa phân bổ.");

        return new(topPhim, topDichVu, reader.GetDecimal(0));
    }
}
