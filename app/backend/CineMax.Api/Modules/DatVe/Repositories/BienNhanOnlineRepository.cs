using System.Data;
using System.Globalization;
using CineMax.Api.Core.Database;
using CineMax.Api.Core.ThanhToan;
using CineMax.Api.Modules.DatVe.DTOs;
using CineMax.Api.Modules.Quay.Services;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.DatVe.Repositories;

public sealed partial class ThanhToanOnlineRepository
{
    private async Task<KetQuaThanhToanOnline> ChotAsync(SqlConnection db, int id, DateTime ngay,
        KetQuaThanhToanCong thu, CancellationToken ct)
    {
        await using var cmd = new SqlCommand("datve.sp_ChotThanhToanOnline", db)
            { CommandType = CommandType.StoredProcedure };
        cmd.Parameters.Add("@MaDatVe", SqlDbType.Int).Value = id;
        cmd.Parameters.Add("@MaHoaDon", SqlDbType.Int).Value = thu.MaHoaDon;
        cmd.Parameters.Add("@NgayLap", SqlDbType.DateTime2).Value = ngay;
        cmd.Parameters.Add("@MaGiaoDich", SqlDbType.VarChar, 50).Value = thu.MaGiaoDich;
        cmd.Parameters.Add("@PhuongThuc", SqlDbType.NVarChar, 20).Value = thu.PhuongThuc;
        cmd.Parameters.Add(new SqlParameter("@SoTien", SqlDbType.Decimal) { Precision = 18, Scale = 2, Value = thu.SoTienDaThu });
        var kq = cmd.Parameters.Add("@MaKetQua", SqlDbType.VarChar, 32);
        var tt = cmd.Parameters.Add("@MaThanhToan", SqlDbType.Int);
        kq.Direction = tt.Direction = ParameterDirection.Output;
        await cmd.ExecuteNonQueryAsync(ct);
        var ma = kq.Value as string ?? "THU_LAI";
        if (ma is "OK" or "DA_GHI_NHAN" or "DA_CHUYEN_HOAN")
            await cong.GhiKetQuaXuLyAsync(thu.MaGiaoDich, true, ma, ct);
        return new(ma, tt.Value as int?, ChoDoiSoat: !thu.DaXuLyXong &&
            ma is not ("OK" or "DA_GHI_NHAN" or "DA_CHUYEN_HOAN"));
    }

    [LoggerMessage(Level = LogLevel.Warning,
        Message = "Không thể đối soát khoản đang thu của hóa đơn {MaHoaDon}. Sẽ thử lại ở lượt sau.")]
    private static partial void LogLoiDoiSoat(ILogger logger, int maHoaDon, Exception exception);

    [LoggerMessage(Level = LogLevel.Warning,
        Message = "Không thể chốt giao dịch Online {MaGiaoDich} của hóa đơn {MaHoaDon}. Sẽ thử lại ở lượt sau.")]
    private static partial void LogLoiChot(ILogger logger, string maGiaoDich, int maHoaDon, Exception exception);

    private static bool LoiXuLyKhoanThu(Exception ex) =>
        ex is SqlException or IOException or UnauthorizedAccessException or InvalidDataException
            or System.Text.Json.JsonException or InvalidOperationException or TimeoutException;

    public async Task ThuLaiAsync(CancellationToken ct)
    {
        var loiDoiSoat = new HashSet<int>();
        foreach (var maHoaDon in await cong.LayHoaDonDangThuAsync(ct))
        {
            ct.ThrowIfCancellationRequested();
            try
            {
                using var khoa = await KhoaHoaDonTrongTienTrinh.GiuAsync(maHoaDon, ct);
                await cong.DoiSoatDangThuAsync(maHoaDon, ct);
            }
            catch (Exception ex) when (LoiXuLyKhoanThu(ex))
            {
                // Không chốt biên nhận của hóa đơn chưa đối chiếu được ở lượt này.
                loiDoiSoat.Add(maHoaDon);
                LogLoiDoiSoat(logger, maHoaDon, ex);
            }
        }

        // Chỉ phục hồi khoản đã thu. Không gọi ThuTienAsync trong job.
        foreach (var thu in await cong.LayGiaoDichChoXuLyAsync(ct))
        {
            ct.ThrowIfCancellationRequested();
            if (thu.MaHoaDon is not int hd || loiDoiSoat.Contains(hd)) continue;
            var p = thu.MaThamChieu.Split('-');
            if (p.Length != 4 || p[0] != "ONLINE" ||
                !int.TryParse(p[1], NumberStyles.None, CultureInfo.InvariantCulture, out var id) ||
                !DateTime.TryParseExact(p[3], "yyyyMMddHHmmss", CultureInfo.InvariantCulture, DateTimeStyles.None, out var ngay) ||
                thu.MaThamChieu != ThamChieuPhieu.Online(id, hd, ngay)) continue;

            try
            {
                using var khoa = await KhoaHoaDonTrongTienTrinh.GiuAsync(hd, ct);
                // Mỗi lần chốt dùng kết nối riêng để lỗi SQL không ảnh hưởng khoản sau.
                await using var db = DbHelper.CreateConnection();
                await db.OpenAsync(ct);
                await ChotAsync(db, id, ngay, thu, ct);
            }
            catch (Exception ex) when (LoiXuLyKhoanThu(ex))
            {
                LogLoiChot(logger, thu.MaGiaoDich, hd, ex);
            }
        }
    }
}
