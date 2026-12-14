using System.Data;
using System.Security.Cryptography;
using System.Text.Json;
using CineMax.Api.Core.Database;
using CineMax.Api.Modules.NhanSu.DTOs;
using CineMax.Api.Modules.NhanSu.Services;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.NhanSu.Repositories;

public sealed partial class NhanSuRepository
{
    public async Task<(string Ma, BangLuongThang? DuLieu)> DocBangLuongAsync(
        int quanLy, int cumRap, short nam, byte thang, int? maLanChot, CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        await connection.OpenAsync(ct);
        return await DocBangLuongAsync(connection, null, quanLy, cumRap, nam, thang, maLanChot, ct);
    }

    private static async Task<(string Ma, BangLuongThang? DuLieu)> DocBangLuongAsync(
        SqlConnection connection, SqlTransaction? transaction, int quanLy, int cumRap,
        short nam, byte thang, int? maLanChot, CancellationToken ct)
    {
        await using var cmd = TaoLenh(connection, "dv.sp_DocBangLuong", quanLy, cumRap);
        cmd.Transaction = transaction;
        GanKyLuong(cmd, nam, thang);
        Gan(cmd, "@MaLanChot", SqlDbType.Int, maLanChot);
        Gan(cmd, "@KhoaDeChot", SqlDbType.Bit, transaction is not null);
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        var ma = await DocMaAsync(reader, ct);
        if (ma != "OK") return (ma, null);
        var heSoTangCa = reader.IsDBNull(2) ? (decimal?)null : reader.GetDecimal(2);
        var kyDaKetThuc = reader.GetBoolean(3);
        var maDaChot = reader.IsDBNull(4) ? (int?)null : reader.GetInt32(4);
        var lanHienHanh = reader.IsDBNull(5) ? (int?)null : reader.GetInt32(5);
        if (reader.IsDBNull(1)) return (ma, new(null, heSoTangCa, kyDaKetThuc, null, null, [], [], [], [], []));

        var gioChuan = reader.GetDecimal(1);
        var lichSu = await DocTapAsync(reader, r => new LanChotLuong(
            r.GetInt32(0), r.GetString(1), r.GetDateTime(2), Chuoi(r, 3), ThoiDiem(r, 4), Chuoi(r, 5)), ct);
        if (maDaChot.HasValue)
        {
            var daChot = await DocTapAsync(reader, DocMucLuongDaChot, ct);
            return (ma, new(gioChuan, heSoTangCa, kyDaKetThuc, maDaChot, lanHienHanh, lichSu, daChot, [], [], []));
        }

        var nhanVien = await DocTapAsync(reader, r => DocMucLuong(r, gioChuan, heSoTangCa), ct);
        var donNghi = await DocTapAsync(reader,
            r => new DonNghiCuaKy(r.GetInt32(0), r.GetString(1), Ngay(r, 2), Ngay(r, 3), r.GetInt32(4)), ct);
        var gioNghi = await DocTapAsync(reader,
            r => new GioNghiCuaKy(r.GetInt32(0), Ngay(r, 1), r.GetDateTime(2), r.GetDateTime(3), r.GetBoolean(4)), ct);
        var cacCa = await DocTapAsync(reader,
            r => new CaCanDoiChieuLuong(r.GetInt32(0), r.GetInt32(1), Ngay(r, 2), r.GetInt32(3), r.GetString(4), r.GetBoolean(5)), ct);
        var duLieu = new BangLuongThang(gioChuan, heSoTangCa, kyDaKetThuc, null, null, lichSu, nhanVien, donNghi, gioNghi, cacCa);
        var phienBan = Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(new { cumRap, nam, thang, duLieu })));
        return (ma, duLieu with { PhienBan = phienBan });
    }

    public async Task<string> ChotBangLuongAsync(int quanLy, int cumRap, short nam, byte thang, string phienBan, CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        await connection.OpenAsync(ct);
        await using var transaction = (SqlTransaction)await connection.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        var (ma, bang) = await DocBangLuongAsync(connection, transaction, quanLy, cumRap, nam, thang, null, ct);
        if (bang is null) return ma;
        if (bang.MaLanChot.HasValue) return "KY_LUONG_DA_CHOT";
        if (!bang.GioCongChuan.HasValue) return "CHUA_TAO_KY_LUONG";
        if (!bang.KyDaKetThuc) return "KY_LUONG_CHUA_KET_THUC";
        if (!bang.CoTheChot) return "BANG_LUONG_CAN_XU_LY";
        if (bang.PhienBan != phienBan) return "BANG_LUONG_DA_DOI";

        await using var cmd = TaoLenh(connection, "dv.sp_GhiChotLuong", quanLy, cumRap);
        cmd.Transaction = transaction;
        GanKyLuong(cmd, nam, thang);
        var heSo = cmd.Parameters.Add("@HeSoTangCa", SqlDbType.Decimal);
        heSo.Precision = 18;
        heSo.Scale = 4;
        heSo.Value = bang.HeSoTangCa!.Value;
        Gan(cmd, "@BangLuong", SqlDbType.NVarChar, JsonSerializer.Serialize(bang.NhanVien), -1);
        await using (var reader = await cmd.ExecuteReaderAsync(ct))
            ma = await DocMaAsync(reader, ct);
        if (ma == "OK") await transaction.CommitAsync(ct);
        return ma;
    }

    public async Task<string> MoLaiBangLuongAsync(
        int quanLy, int cumRap, short nam, byte thang, int maLanChot, string lyDo, CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var cmd = TaoLenh(connection, "dv.sp_MoLaiBangLuong", quanLy, cumRap);
        GanKyLuong(cmd, nam, thang);
        Gan(cmd, "@MaLanChot", SqlDbType.Int, maLanChot);
        Gan(cmd, "@LyDo", SqlDbType.NVarChar, lyDo.Trim(), 300);
        await using var reader = await MoAsync(cmd, ct);
        return await DocMaAsync(reader, ct);
    }

    public async Task<string> LuuKyLuongAsync(
        int quanLy, int cumRap, short nam, byte thang, decimal gioChuan, CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var cmd = TaoLenh(connection, "dv.sp_LuuKyLuong", quanLy, cumRap);
        GanKyLuong(cmd, nam, thang);
        var gio = cmd.Parameters.Add("@GioCongChuan", SqlDbType.Decimal);
        gio.Precision = 6;
        gio.Scale = 2;
        gio.Value = gioChuan;
        await using var reader = await MoAsync(cmd, ct);
        return await DocMaAsync(reader, ct);
    }

    public async Task<string> LuuNghiHuongLuongAsync(
        int quanLy, int cumRap, short nam, byte thang, int maDon, DateOnly ngay, LuuNghiHuongLuongRequest? request,
        CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var cmd = TaoLenh(connection, "dv.sp_NghiHuongLuong", quanLy, cumRap);
        GanKyLuong(cmd, nam, thang);
        Gan(cmd, "@MaDonNghiPhep", SqlDbType.Int, maDon);
        Gan(cmd, "@NgayNghi", SqlDbType.Date, ngay.ToDateTime(TimeOnly.MinValue));
        Gan(cmd, "@GioBatDau", SqlDbType.Time, request?.GioBatDau?.ToTimeSpan());
        Gan(cmd, "@GioKetThuc", SqlDbType.Time, request?.GioKetThuc?.ToTimeSpan());
        Gan(cmd, "@Xoa", SqlDbType.Bit, request is null);
        await using var reader = await MoAsync(cmd, ct);
        return await DocMaAsync(reader, ct);
    }

    private static void GanKyLuong(SqlCommand cmd, short nam, byte thang)
    {
        Gan(cmd, "@Nam", SqlDbType.SmallInt, nam);
        Gan(cmd, "@Thang", SqlDbType.TinyInt, thang);
    }

    private static MucLuongNhanVien DocMucLuong(SqlDataReader r, decimal gioChuan, decimal? heSoTangCa)
    {
        var hinhThuc = Chuoi(r, 3);
        var luongCoBan = r.GetDecimal(4);
        var giayLam = r.GetInt64(5);
        var giayNghi = r.GetInt64(6);
        decimal? hoaHong = r.IsDBNull(7) ? null : r.GetDecimal(7);
        var trungGioLam = r.GetBoolean(8);
        var (tienLuong, giayVuot, giayTangCa, tienTangCa) =
            TinhTienLuong.Tinh(hinhThuc, luongCoBan, giayLam, giayNghi, gioChuan, heSoTangCa, trungGioLam);
        return new(r.GetInt32(0), r.GetString(1), r.GetString(2), hinhThuc, luongCoBan,
            giayLam, giayNghi, giayVuot, giayTangCa, tienLuong, tienTangCa, hoaHong,
            tienLuong + tienTangCa + (hoaHong ?? 0), trungGioLam, r.GetInt32(9), r.GetBoolean(10), r.GetBoolean(11));
    }

    private static MucLuongNhanVien DocMucLuongDaChot(SqlDataReader r) =>
        new(r.GetInt32(0), r.GetString(1), r.GetString(2), r.GetString(3), r.GetDecimal(4), r.GetInt64(5), r.GetInt64(6),
            r.GetInt64(7), r.GetInt64(8), r.GetDecimal(9), r.GetDecimal(10), r.IsDBNull(11) ? null : r.GetDecimal(11),
            r.GetDecimal(12), false, 0, false, false);
}
