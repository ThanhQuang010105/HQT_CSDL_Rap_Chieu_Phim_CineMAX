using System.Data;
using CineMax.Api.Core.Database;
using CineMax.Api.Modules.NhanSu.DTOs;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.NhanSu.Repositories;

public sealed partial class NhanSuRepository
{
    public async Task<(string Ma, DeXuatNhanSuCa? DuLieu)> DocDeXuatAsync(
        int quanLy, int cumRap, DateOnly ngayLam, int maCa, CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var cmd = TaoLenh(connection, "dv.sp_DeXuatNhanSuCa", quanLy, cumRap);
        Gan(cmd, "@NgayLam", SqlDbType.Date, ngayLam.ToDateTime(TimeOnly.MinValue));
        Gan(cmd, "@MaCa", SqlDbType.Int, maCa);
        await using var reader = await MoAsync(cmd, ct);
        var ma = await DocMaAsync(reader, ct);
        if (ma != "OK") return (ma, null);
        var caoDiem = reader.GetBoolean(1);
        var soPhong = reader.GetInt32(2);
        var viTri = await DocTapAsync(reader, r => new DinhMucViTri(r.GetString(0), r.GetString(1), r.GetInt32(2)), ct);
        return (ma, new(caoDiem, soPhong, viTri));
    }

    public async Task<(string Ma, HoSoViTri? DuLieu)> DocViTriAsync(int quanLy, int cumRap, int? id, string? loaiNV, CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var cmd = TaoLenh(connection, "dv.sp_ViTriNhanVien", quanLy, cumRap);
        Gan(cmd, "@MaNhanVien", SqlDbType.Int, id);
        Gan(cmd, "@LoaiNV", SqlDbType.NVarChar, loaiNV, 30);
        await using var reader = await MoAsync(cmd, ct);
        var ma = await DocMaAsync(reader, ct);
        if (ma != "OK") return (ma, null);
        var rows = await DocTapAsync(reader, r => new ViTriNhanVienMuc(r.GetString(0), r.GetString(1), r.GetBoolean(2)), ct);
        return (ma, new(rows));
    }

    public async Task<string> LuuViTriAsync(int quanLy, int cumRap, int id, LuuViTriRequest request, CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var cmd = TaoLenh(connection, "dv.sp_LuuViTriNhanVien", quanLy, cumRap);
        Gan(cmd, "@MaNhanVien", SqlDbType.Int, id);
        using var rows = TaoDanhSachViTri(request.ViTri);
        cmd.Parameters.Add(new SqlParameter("@ViTri", SqlDbType.Structured) { TypeName = "dv.DanhSachViTri", Value = rows });
        await using var reader = await MoAsync(cmd, ct);
        return await DocMaAsync(reader, ct);
    }

    private static DataTable TaoDanhSachViTri(IEnumerable<string> viTri)
    {
        var rows = new DataTable();
        rows.Columns.Add("MaViTri", typeof(string));
        foreach (var ma in viTri) rows.Rows.Add(ma);
        return rows;
    }
}
