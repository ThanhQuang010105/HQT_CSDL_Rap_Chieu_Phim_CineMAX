using System.Data;
using CineMax.Api.Core.ThanhToan;
using CineMax.Api.Modules.Quay.Services;
using CineMax.Api.Core.Database;
using CineMax.Api.Modules.DatVe.DTOs;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.DatVe.Repositories;

public sealed partial class ThanhToanOnlineRepository(
    ICongThanhToan cong, ILogger<ThanhToanOnlineRepository> logger)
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

    private static async Task<(int Hd, DateTime Ngay)?> DocThamChieuAsync(
        SqlConnection db, int id, int? khach, byte[]? token, CancellationToken ct)
    {
        await using var doc = LenhPhieu(db, "datve.sp_ThamChieuThanhToanOnline", id, khach, token);
        await using var reader = await doc.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct)) return null;
        return (reader.GetInt32(0), reader.GetDateTime(1));
    }

    public static async Task<IReadOnlyList<int>> DocMaPhieuDangGiuAsync(int khach, CancellationToken ct)
    {
        await using var db = DbHelper.CreateConnection();
        await using var cmd = new SqlCommand("datve.sp_DanhSachPhieuDangGiuOnline", db)
            { CommandType = CommandType.StoredProcedure };
        cmd.Parameters.Add("@MaKhachHang", SqlDbType.Int).Value = khach;
        await db.OpenAsync(ct);
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        var ids = new List<int>();
        while (await reader.ReadAsync(ct)) ids.Add(reader.GetInt32(0));
        return ids;
    }

    public async Task<bool> ChoDoiSoatAsync(int id, int? khach, byte[]? token, CancellationToken ct)
    {
        await using var db = DbHelper.CreateConnection();
        await db.OpenAsync(ct);
        var phieu = await DocThamChieuAsync(db, id, khach, token, ct);
        if (phieu is not { } p) return false;
        using var khoa = await KhoaHoaDonTrongTienTrinh.GiuAsync(p.Hd, ct);
        var thu = await cong.TimTheoThamChieuAsync(ThamChieuPhieu.Online(id, p.Hd, p.Ngay), ct);
        return thu is { DaXuLyXong: false } && thu.MaHoaDon == p.Hd;
    }

    // Xác thực trước khi tra cổng, giữ khóa chung qua cả thao tác ghi.
    // Các SP vẫn kiểm tra lại quyền, hạn và trạng thái bên trong giao tác.
    public async Task<T> SuaKhiChuaThuAsync<T>(int id, int? khach, byte[]? token,
        T tuChoi, T dangThu, Func<Task<T>> sua, CancellationToken ct)
    {
        (int Hd, DateTime Ngay)? phieu;
        await using (var db = DbHelper.CreateConnection())
        {
            await db.OpenAsync(ct);
            phieu = await DocThamChieuAsync(db, id, khach, token, ct);
        }
        if (phieu is not { } p) return tuChoi;
        using var khoa = await KhoaHoaDonTrongTienTrinh.GiuAsync(p.Hd, ct);
        if (await cong.CoKhoanThuChoAsync(ThamChieuPhieu.Online(id, p.Hd, p.Ngay), ct) ||
            await cong.CoKhoanThuChoAsync(QuayService.ThamChieuQr(p.Hd, p.Ngay), ct))
            return dangThu;
        return await sua();
    }

    public async Task<KetQuaThanhToanOnline> ThanhToanAsync(
        int maDatVe, int? maKhachHang, byte[]? tokenHash,
        string phuongThuc, string maYeuCau, CancellationToken ct)
    {
        var choDoiSoat = false;
        try
        {
            await using var db = DbHelper.CreateConnection();
            await db.OpenAsync(ct);
            var phieu = await DocThamChieuAsync(db, maDatVe, maKhachHang, tokenHash, ct);
            if (phieu is not { } p) return new("KHONG_CO_QUYEN");
            var (hd, ngay) = p;
            using var khoa = await KhoaHoaDonTrongTienTrinh.GiuAsync(hd, ct);
            var thamChieu = ThamChieuPhieu.Online(maDatVe, hd, ngay);
            var cu = await cong.TimTheoThamChieuAsync(thamChieu, ct);
            if (cu is not null)
            {
                if (cu.MaHoaDon != hd || cu.PhuongThuc != phuongThuc ||
                    (cu.MaYeuCau is not null && cu.MaYeuCau != maYeuCau))
                    return new("GIAO_DICH_KHONG_KHOP", ChoDoiSoat: cu.MaHoaDon == hd && !cu.DaXuLyXong);
                choDoiSoat = !cu.DaXuLyXong;
                // Biên nhận cũ cũng là tiền đã thu. Đóng tab không được hủy bước chốt.
                return await ChotAsync(db, maDatVe, ngay, cu, CancellationToken.None);
            }
            if (await cong.CoKhoanThuChoAsync(QuayService.ThamChieuQr(hd, ngay), ct) ||
                await cong.CoKhoanThuChoAsync(thamChieu, ct)) return new("THU_LAI");

            decimal tong;
            await using (var tx = (SqlTransaction)await db.BeginTransactionAsync(ct))
            {
                await using var cmd = LenhPhieu(db, "datve.sp_ThanhToanOnline", maDatVe, maKhachHang, tokenHash);
                cmd.Transaction = tx;
                cmd.Parameters.Add("@PhuongThuc", SqlDbType.NVarChar, 20).Value = phuongThuc;
                await using (var reader = await cmd.ExecuteReaderAsync(ct))
                {
                    if (!await reader.ReadAsync(ct)) return new("THU_LAI");
                    var kq = reader.GetString(0);
                    if (kq != "CHO_THU") return new(kq);
                    if (reader.GetInt32(2) != hd) return new("GIAO_DICH_KHONG_KHOP");
                    tong = reader.GetDecimal(1);
                }
                await tx.CommitAsync(ct);
            }
            var yc = new YeuCauThanhToanCong(thamChieu, hd, phuongThuc, tong) { MaYeuCau = maYeuCau };
            if (!await cong.ChuanBiThuAsync(yc, ct)) return new("GIAO_DICH_KHONG_KHOP");
            var thu = await cong.ThuTienAsync(yc, ct);
            if (thu.MaHoaDon != hd || thu.PhuongThuc != phuongThuc || thu.SoTienDaThu != tong ||
                thu.MaYeuCau != maYeuCau) return new("GIAO_DICH_KHONG_KHOP");
            choDoiSoat = true;
            // Cổng đã thu. Chốt SQL và xác nhận với cổng độc lập với phiên HTTP.
            return await ChotAsync(db, maDatVe, ngay, thu, CancellationToken.None);
        }
        catch (SqlException ex) when (ex.Number is 1205 or 1222 or 51205 or 51222)
        {
            return new("THU_LAI", ChoDoiSoat: choDoiSoat);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or System.Text.Json.JsonException)
        {
            return new("THU_LAI", ChoDoiSoat: choDoiSoat);
        }
    }
}
