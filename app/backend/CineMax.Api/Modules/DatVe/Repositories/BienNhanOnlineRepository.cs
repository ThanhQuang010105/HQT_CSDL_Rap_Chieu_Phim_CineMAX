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
        return new(ma, tt.Value as int?);
    }

    public async Task ThuLaiAsync(CancellationToken ct)
    {
        await using var db = DbHelper.CreateConnection();
        await db.OpenAsync(ct);
        foreach (var maHoaDon in await cong.LayHoaDonDangThuAsync(ct))
        {
            using var khoa = await KhoaHoaDonTrongTienTrinh.GiuAsync(maHoaDon, ct);
            await cong.DoiSoatDangThuAsync(maHoaDon, ct);
        }

        // Chỉ phục hồi khoản đã thu. Không gọi ThuTienAsync trong job.
        foreach (var thu in await cong.LayGiaoDichChoXuLyAsync(ct))
        {
            var p = thu.MaThamChieu.Split('-');
            if (p.Length != 4 || p[0] != "ONLINE" || thu.MaHoaDon is not int hd ||
                !int.TryParse(p[1], NumberStyles.None, CultureInfo.InvariantCulture, out var id) ||
                !DateTime.TryParseExact(p[3], "yyyyMMddHHmmss", CultureInfo.InvariantCulture, DateTimeStyles.None, out var ngay) ||
                thu.MaThamChieu != ThamChieuPhieu.Online(id, hd, ngay)) continue;
            using var khoa = await KhoaHoaDonTrongTienTrinh.GiuAsync(hd, ct);
            await ChotAsync(db, id, ngay, thu, ct);
        }
    }
}
