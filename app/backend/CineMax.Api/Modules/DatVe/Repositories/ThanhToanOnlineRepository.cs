using System.Data;
using CineMax.Api.Core.ThanhToan;
using CineMax.Api.Modules.Quay.Services;
using CineMax.Api.Core.Database;
using CineMax.Api.Modules.DatVe.DTOs;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.DatVe.Repositories;

public sealed partial class ThanhToanOnlineRepository(ICongThanhToan cong)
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


    private static SqlCommand LenhPhieu(SqlConnection db, string sp, int id, int? khach, byte[]? token)
    {
        var cmd = new SqlCommand(sp, db) { CommandType = CommandType.StoredProcedure };
        cmd.Parameters.Add("@MaDatVe", SqlDbType.Int).Value = id;
        cmd.Parameters.Add("@MaKhachHang", SqlDbType.Int).Value = (object?)khach ?? DBNull.Value;
        cmd.Parameters.Add("@MaBiMatPhienHash", SqlDbType.VarBinary, 32).Value = (object?)token ?? DBNull.Value;
        return cmd;
    }

    public async Task<KetQuaThanhToanOnline> ThanhToanAsync(
        int maDatVe, int? maKhachHang, byte[]? tokenHash,
        string phuongThuc, string maYeuCau, CancellationToken ct)
    {
        try
        {
            await using var db = DbHelper.CreateConnection();
            await db.OpenAsync(ct);
            await using var doc = LenhPhieu(db, "datve.sp_ThamChieuThanhToanOnline", maDatVe, maKhachHang, tokenHash);
            int hd;
            DateTime ngay;
            await using (var reader = await doc.ExecuteReaderAsync(ct))
            {
                if (!await reader.ReadAsync(ct)) return new("KHONG_CO_QUYEN");
                hd = reader.GetInt32(0);
                ngay = reader.GetDateTime(1);
            }

            using var khoa = await KhoaHoaDonTrongTienTrinh.GiuAsync(hd, ct);
            var thamChieu = ThamChieu(maDatVe, hd, ngay);
            var cu = await cong.TimTheoThamChieuAsync(thamChieu, ct);
            await using var tx = (SqlTransaction)await db.BeginTransactionAsync(ct);
            await using var cmd = LenhPhieu(db, "datve.sp_ThanhToanOnline", maDatVe, maKhachHang, tokenHash);
            cmd.Transaction = tx;
            cmd.Parameters.Add("@PhuongThuc", SqlDbType.NVarChar, 20).Value = phuongThuc;
            cmd.Parameters.Add("@MaYeuCau", SqlDbType.VarChar, 50).Value = maYeuCau;
            string? gd;
            decimal tong;
            await using (var reader = await cmd.ExecuteReaderAsync(ct))
            {
                if (!await reader.ReadAsync(ct)) return new("THU_LAI");
                var kq = reader.GetString(0);
                if (kq is not ("CHO_THU" or "XU_LY")) return new(kq);
                if (reader.GetInt32(3) != hd) return new("GIAO_DICH_KHONG_KHOP");
                gd = reader.IsDBNull(1) ? null : reader.GetString(1);
                tong = reader.GetDecimal(2);
            }
            if (gd is null)
            {
                if (cu is null && await cong.TimTheoThamChieuAsync(QuayService.ThamChieuQr(hd, ngay), ct) is not null)
                    return new("GIAO_DICH_KHONG_KHOP");
                var thu = cu ?? await cong.ThuTienAsync(new(thamChieu, hd, phuongThuc, tong), ct);
                if (thu.MaHoaDon != hd || thu.PhuongThuc != phuongThuc || thu.SoTienDaThu != tong ||
                    !await LuuAsync(tx, maDatVe, ngay, thu, maYeuCau, ct))
                    return new("GIAO_DICH_KHONG_KHOP");
                gd = thu.MaGiaoDich;
            }
            await tx.CommitAsync(ct);
            return await ChotAsync(db, maDatVe, gd, ct);
        }
        catch (SqlException ex) when (ex.Number is 1205 or 1222 or 51205 or 51222)
        {
            return new("THU_LAI");
        }
        catch (IOException)
        {
            return new("THU_LAI");
        }
    }
}
