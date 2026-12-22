using System.Data;
using CineMax.Api.Core.Database;
using CineMax.Api.Modules.NhanSu.DTOs;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.NhanSu.Repositories;

public sealed partial class NhanSuRepository
{
    public async Task<(string MaKetQua, IReadOnlyList<MucNhanVien>? DuLieu)> DocNhanVienAsync(
        int quanLy, int cumRap, string? tuKhoa, string? loai, string? trangThai, CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var cmd = TaoLenh(connection, "dv.sp_DocHoSoNhanVien", quanLy, cumRap);
        Gan(cmd, "@TuKhoa", SqlDbType.NVarChar, tuKhoa, 100);
        Gan(cmd, "@LoaiNV", SqlDbType.NVarChar, loai, 30);
        Gan(cmd, "@TrangThai", SqlDbType.NVarChar, trangThai, 20);
        await using var reader = await MoAsync(cmd, ct);
        var ma = await DocMaAsync(reader, ct);
        return (ma, ma == "OK" ? await DocTapAsync(reader, r =>
            new MucNhanVien(r.GetInt32(0), r.GetString(1), r.GetString(2), Chuoi(r, 3), r.GetString(4),
                Chuoi(r, 5), Chuoi(r, 6)), ct) : null);
    }

    public async Task<(string MaKetQua, HoSoNhanVien? DuLieu)> DocHoSoAsync(
        int quanLy, int cumRap, int nhanVien, CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var cmd = TaoLenh(connection, "dv.sp_DocHoSoNhanVien", quanLy, cumRap);
        Gan(cmd, "@MaNhanVien", SqlDbType.Int, nhanVien);
        await using var reader = await MoAsync(cmd, ct);
        var ma = await DocMaAsync(reader, ct);
        if (ma != "OK") return (ma, null);
        var rows = await DocTapAsync(reader, r => new HoSoNhanVien(
            r.GetInt32(0), r.GetInt32(1), r.GetString(2), Ngay(r, 3), r.GetString(4), r.GetString(5),
            Chuoi(r, 6), r.GetString(7), r.GetString(8), Chuoi(r, 9), r.GetDecimal(10), r.GetString(11),
            Chuoi(r, 12), Chuoi(r, 13)), ct);
        return rows.Count == 1 ? (ma, rows[0] with { CoTheSuaLuong = nhanVien != quanLy && rows[0].LoaiNV != "Quản lý" }) : ("KHONG_TIM_THAY_NHAN_VIEN", null);
    }

    public async Task<(string MaKetQua, int? MaNhanVien)> LuuHoSoAsync(
        int quanLy, int cumRap, int? nhanVien, LuuHoSoNhanVienRequest data, CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var cmd = TaoLenh(connection, "dv.sp_LuuHoSoNhanVien", quanLy, cumRap);
        Gan(cmd, "@MaNhanVien", SqlDbType.Int, nhanVien);
        Gan(cmd, "@HoTen", SqlDbType.NVarChar, data.HoTen, 300);
        Gan(cmd, "@NgaySinh", SqlDbType.Date, data.NgaySinh?.ToDateTime(TimeOnly.MinValue));
        Gan(cmd, "@GioiTinh", SqlDbType.NVarChar, data.GioiTinh, 20);
        Gan(cmd, "@CMND_CCCD", SqlDbType.VarChar, data.CmndCccd, 30);
        Gan(cmd, "@DienThoai", SqlDbType.VarChar, data.DienThoai, 30);
        Gan(cmd, "@LoaiNV", SqlDbType.NVarChar, data.LoaiNV, 30);
        var luong = cmd.Parameters.Add("@LuongCoBan", SqlDbType.Decimal);
        luong.Precision = 18;
        luong.Scale = 2;
        luong.Value = (object?)data.LuongCoBan ?? DBNull.Value;
        Gan(cmd, "@DiaChi", SqlDbType.NVarChar, data.DiaChi, 400);
        Gan(cmd, "@ChucVu", SqlDbType.NVarChar, data.ChucVu, 100);
        Gan(cmd, "@TrangThai", SqlDbType.NVarChar, data.TrangThai, 20);
        Gan(cmd, "@LoaiHinhLamViec", SqlDbType.VarChar, data.LoaiHinhLamViec, 20);
        Gan(cmd, "@HinhThucLuong", SqlDbType.NVarChar, data.HinhThucLuong, 30);
        using var viTri = TaoDanhSachViTri(data.ViTri ?? []);
        cmd.Parameters.Add(new SqlParameter("@ViTri", SqlDbType.Structured) { TypeName = "dv.DanhSachViTri", Value = viTri });
        Gan(cmd, "@TuChonViTri", SqlDbType.Bit, data.ViTri is not null);
        await using var reader = await MoAsync(cmd, ct);
        var ma = await DocMaAsync(reader, ct);
        return (ma, ma == "OK" ? reader.GetInt32(1) : null);
    }

    public async Task<(string MaKetQua, LichPhanCa? DuLieu)> DocLichAsync(
        int quanLy, int cumRap, DateOnly tuNgay, CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var cmd = TaoLenh(connection, "dv.sp_DocLichPhanCa", quanLy, cumRap);
        Gan(cmd, "@TuNgay", SqlDbType.Date, tuNgay.ToDateTime(TimeOnly.MinValue));
        await using var reader = await MoAsync(cmd, ct);
        var ma = await DocMaAsync(reader, ct);
        if (ma != "OK") return (ma, null);
        var daLapTuDong = reader.GetBoolean(1);
        var ca = await DocTapAsync(reader, r => new CaLam(r.GetInt32(0), r.GetString(1), r.GetString(2),
            TimeOnly.FromTimeSpan(r.GetTimeSpan(3)), TimeOnly.FromTimeSpan(r.GetTimeSpan(4)), r.GetInt16(5), r.GetInt16(6)), ct);
        var phanCong = await DocTapAsync(reader, r => new PhanCongCa(r.GetInt32(0), r.GetInt32(1), Ngay(r, 2),
            r.GetInt32(3), r.GetString(4), r.GetString(5), r.GetString(6), r.IsDBNull(7) ? null : r.GetInt32(7), r.GetString(8), r.GetDateTime(9),
            Chuoi(r, 10), Chuoi(r, 11)), ct);
        return (ma, new(ca, phanCong, daLapTuDong));
    }

    public async Task<(string MaKetQua, DanhSachUngVienPhanCa? DuLieu)> DocUngVienAsync(
        int quanLy, int cumRap, DateOnly ngayLam, int maCa, string? tuKhoa, string? loai, CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var cmd = TaoLenh(connection, "dv.sp_DocNhanVienCoThePhanCa", quanLy, cumRap);
        Gan(cmd, "@NgayLam", SqlDbType.Date, ngayLam.ToDateTime(TimeOnly.MinValue));
        Gan(cmd, "@MaCa", SqlDbType.Int, maCa);
        Gan(cmd, "@TuKhoa", SqlDbType.NVarChar, tuKhoa, 100);
        Gan(cmd, "@LoaiNV", SqlDbType.NVarChar, loai, 30);
        await using var reader = await MoAsync(cmd, ct);
        var ma = await DocMaAsync(reader, ct);
        if (ma != "OK") return (ma, null);
        var batDau = reader.GetDateTime(1);
        var ketThuc = reader.GetDateTime(2);
        var ungVien = await DocTapAsync(reader, r => new UngVienPhanCa(r.GetInt32(0), r.GetString(1), r.GetString(2),
            r.GetString(3), Chuoi(r, 4), ThoiDiem(r, 5), ThoiDiem(r, 6)), ct);
        var viTri = await DocTapAsync(reader, r => new ViTriUngVien(r.GetInt32(0), r.GetString(1), r.GetString(2)), ct);
        return (ma, new(batDau, ketThuc, ungVien, viTri));
    }

    public async Task<(string MaKetQua, KetQuaLuuPhanCongCa? DuLieu)> LuuLichAsync(
        int quanLy, int cumRap, DateOnly ngayLam, int maCa, LuuPhanCongCaRequest data, CancellationToken ct)
    {
        using var daTai = DanhSach(data.DanhSachDaTai);
        using var nhanVien = DanhSach(data.DanhSachNhanVien);
        using var viTri = new DataTable();
        viTri.Columns.Add("MaNhanVien", typeof(int));
        viTri.Columns.Add("MaViTri", typeof(string));
        viTri.Columns.Add("MaViTriDaTai", typeof(string));
        foreach (var row in data.ViTri ?? [])
            viTri.Rows.Add(row.MaNhanVien, row.MaViTri, (object?)row.MaViTriDaTai ?? DBNull.Value);
        await using var connection = DbHelper.CreateConnection();
        await using var cmd = TaoLenh(connection, "dv.sp_LuuPhanCongCa", quanLy, cumRap);
        Gan(cmd, "@NgayLam", SqlDbType.Date, ngayLam.ToDateTime(TimeOnly.MinValue));
        Gan(cmd, "@MaCa", SqlDbType.Int, maCa);
        cmd.Parameters.Add(new SqlParameter("@DanhSachDaTai", SqlDbType.Structured) { TypeName = "dv.DanhSachNhanVienPhanCa", Value = daTai });
        cmd.Parameters.Add(new SqlParameter("@DanhSachNhanVien", SqlDbType.Structured) { TypeName = "dv.DanhSachNhanVienPhanCa", Value = nhanVien });
        cmd.Parameters.Add(new SqlParameter("@ViTri", SqlDbType.Structured) { TypeName = "dv.ViTriPhanCa", Value = viTri });
        await using var reader = await MoAsync(cmd, ct);
        var ma = await DocMaAsync(reader, ct);
        if (ma is not ("OK" or "XUNG_DOT_PHAN_CA")) return (ma, null);
        var soDong = reader.GetInt32(1);
        var xungDot = await DocTapAsync(reader, r => new XungDotPhanCa(r.GetInt32(0), r.GetString(1),
            Chuoi(r, 2), ThoiDiem(r, 3), ThoiDiem(r, 4)), ct);
        return (ma, new(soDong, xungDot));
    }

    public async Task<(string MaKetQua, IReadOnlyList<DonNghiPhep>? DuLieu)> DocDonAsync(
        int quanLy, int cumRap, int? maDon, string? tuKhoa, string? trangThai, CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var cmd = TaoLenh(connection, "dv.sp_DocDonNghiPhep", quanLy, cumRap);
        Gan(cmd, "@MaDonNghiPhep", SqlDbType.Int, maDon);
        Gan(cmd, "@TuKhoa", SqlDbType.NVarChar, tuKhoa, 100);
        Gan(cmd, "@TrangThaiDuyet", SqlDbType.NVarChar, trangThai, 20);
        await using var reader = await MoAsync(cmd, ct);
        var ma = await DocMaAsync(reader, ct);
        return (ma, ma == "OK" ? await DocTapAsync(reader, r => new DonNghiPhep(
            r.GetInt32(0), r.GetInt32(1), r.GetString(2), r.GetString(3), Ngay(r, 4), Ngay(r, 5),
            Chuoi(r, 6), r.GetString(7), r.IsDBNull(8) ? null : r.GetInt32(8), Chuoi(r, 9), ThoiDiem(r, 10)), ct) : null);
    }

    public async Task<(string MaKetQua, KetQuaXuLyDonNghiPhep? DuLieu)> XuLyDonAsync(
        int quanLy, int cumRap, int maDon, bool chapNhan, CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var cmd = TaoLenh(connection, "dv.sp_XuLyDonNghiPhep", quanLy, cumRap);
        Gan(cmd, "@MaDonNghiPhep", SqlDbType.Int, maDon);
        Gan(cmd, "@ChapNhan", SqlDbType.Bit, chapNhan);
        await using var reader = await MoAsync(cmd, ct);
        var ma = await DocMaAsync(reader, ct);
        return (ma, ma == "OK" ? new(reader.GetInt32(1), reader.GetString(2), reader.GetDateTime(3)) : null);
    }

    private static SqlCommand TaoLenh(SqlConnection connection, string ten, int quanLy, int cumRap)
    {
        var cmd = new SqlCommand(ten, connection) { CommandType = CommandType.StoredProcedure };
        Gan(cmd, "@MaQuanLy", SqlDbType.Int, quanLy);
        Gan(cmd, "@MaCumRap", SqlDbType.Int, cumRap);
        return cmd;
    }

    private static async Task<SqlDataReader> MoAsync(SqlCommand cmd, CancellationToken ct)
    {
        var connection = cmd.Connection!;
        await connection.OpenAsync(ct);
        return await cmd.ExecuteReaderAsync(ct);
    }

    private static void Gan(SqlCommand cmd, string name, SqlDbType type, object? value, int length = 0) =>
        cmd.Parameters.Add(name, type, length).Value = value ?? DBNull.Value;

    private static async Task<string> DocMaAsync(SqlDataReader reader, CancellationToken ct) =>
        await reader.ReadAsync(ct) ? reader.GetString(0) : throw new InvalidOperationException("Thủ tục nhân sự chưa trả mã kết quả.");

    private static async Task<IReadOnlyList<T>> DocTapAsync<T>(SqlDataReader reader, Func<SqlDataReader, T> map, CancellationToken ct)
    {
        if (!await reader.NextResultAsync(ct))
            throw new InvalidOperationException("Thủ tục nhân sự chưa trả tập dữ liệu.");
        var rows = new List<T>();
        while (await reader.ReadAsync(ct)) rows.Add(map(reader));
        return rows;
    }

    private static DataTable DanhSach(IEnumerable<int> ids)
    {
        var table = new DataTable();
        table.Columns.Add("MaNhanVien", typeof(int));
        foreach (var id in ids) table.Rows.Add(id);
        return table;
    }

    private static DateOnly Ngay(SqlDataReader r, int i) => DateOnly.FromDateTime(r.GetDateTime(i));
    private static string? Chuoi(SqlDataReader r, int i) => r.IsDBNull(i) ? null : r.GetString(i);
    private static DateTime? ThoiDiem(SqlDataReader r, int i) => r.IsDBNull(i) ? null : r.GetDateTime(i);
}
