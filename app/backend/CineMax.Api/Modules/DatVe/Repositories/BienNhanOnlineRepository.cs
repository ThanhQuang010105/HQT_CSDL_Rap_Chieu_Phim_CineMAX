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
    private static string ThamChieu(int id, int hd, DateTime ngay) =>
        string.Create(CultureInfo.InvariantCulture, $"ONLINE-{id}-{hd}-{ngay:yyyyMMddHHmmss}");

    private static async Task<bool> LuuAsync(SqlTransaction tx, int id, DateTime ngay,
        KetQuaThanhToanCong thu, string yeuCau, CancellationToken ct)
    {
        await using var cmd = new SqlCommand("datve.sp_LuuBienNhanOnline", tx.Connection, tx)
            { CommandType = CommandType.StoredProcedure };
        cmd.Parameters.Add("@MaDatVe", SqlDbType.Int).Value = id;
        cmd.Parameters.Add("@MaHoaDon", SqlDbType.Int).Value = thu.MaHoaDon;
        cmd.Parameters.Add("@NgayLap", SqlDbType.DateTime2).Value = ngay;
        cmd.Parameters.Add("@MaGiaoDich", SqlDbType.VarChar, 50).Value = thu.MaGiaoDich;
        cmd.Parameters.Add("@PhuongThuc", SqlDbType.NVarChar, 20).Value = thu.PhuongThuc;
        cmd.Parameters.Add(new SqlParameter("@SoTien", SqlDbType.Decimal) { Precision = 18, Scale = 2, Value = thu.SoTienDaThu });
        cmd.Parameters.Add("@MaYeuCau", SqlDbType.VarChar, 50).Value = yeuCau;
        return await cmd.ExecuteScalarAsync(ct) is string ma && ma == thu.MaGiaoDich;
    }

    private async Task<KetQuaThanhToanOnline> ChotAsync(SqlConnection db, int id, string gd, CancellationToken ct)
    {
        await using var cmd = new SqlCommand("datve.sp_XuLySuKienThuOnline", db)
            { CommandType = CommandType.StoredProcedure };
        cmd.Parameters.Add("@MaDatVe", SqlDbType.Int).Value = id;
        var kq = cmd.Parameters.Add("@MaKetQua", SqlDbType.VarChar, 32);
        var tt = cmd.Parameters.Add("@MaThanhToan", SqlDbType.Int);
        kq.Direction = tt.Direction = ParameterDirection.Output;
        await cmd.ExecuteNonQueryAsync(ct);
        var ma = kq.Value as string ?? "THU_LAI";
        if (ma is "OK" or "DA_GHI_NHAN" or "DA_CHUYEN_HOAN")
            await cong.GhiKetQuaXuLyAsync(gd, true, ma, ct);
        return new(ma, tt.Value as int?);
    }

    public async Task ThuLaiAsync(CancellationToken ct)
    {
        await using var db = DbHelper.CreateConnection();
        await db.OpenAsync(ct);
        // Bao gồm biên nhận F3 cũ chưa dùng cổng chung.
        await using var cmd = new SqlCommand("datve.sp_ThuLaiSuKienThuOnline", db)
            { CommandType = CommandType.StoredProcedure };
        await cmd.ExecuteNonQueryAsync(ct);

        // Nếu API dừng sau khi thu nhưng trước commit hoặc xác nhận, khôi phục từ cổng.
        foreach (var thu in await cong.LayGiaoDichChoXuLyAsync(ct))
        {
            var p = thu.MaThamChieu.Split('-');
            if (p.Length != 4 || p[0] != "ONLINE" || thu.MaHoaDon is not int hd ||
                !int.TryParse(p[1], NumberStyles.None, CultureInfo.InvariantCulture, out var id) ||
                !DateTime.TryParseExact(p[3], "yyyyMMddHHmmss", CultureInfo.InvariantCulture, DateTimeStyles.None, out var ngay) ||
                thu.MaThamChieu != ThamChieu(id, hd, ngay)) continue;
            using var khoa = await KhoaHoaDonTrongTienTrinh.GiuAsync(hd, ct);
            await using var tx = (SqlTransaction)await db.BeginTransactionAsync(ct);
            // '#' nằm ngoài bảng ký tự của mã yêu cầu từ trình duyệt.
            if (!await LuuAsync(tx, id, ngay, thu, "#" + thu.MaGiaoDich, ct)) continue;
            await tx.CommitAsync(ct);
            await ChotAsync(db, id, thu.MaGiaoDich, ct);
        }
    }
}
