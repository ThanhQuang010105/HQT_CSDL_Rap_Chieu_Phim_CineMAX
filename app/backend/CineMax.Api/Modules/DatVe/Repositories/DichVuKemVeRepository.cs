using System.Data;
using CineMax.Api.Core.Database;
using CineMax.Api.Modules.DatVe.DTOs;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.DatVe.Repositories;

public sealed class DichVuKemVeRepository
{
    public async Task<DanhMucDichVuOnlineResponse> DocDanhMucMonTheoSuatAsync(
        int maSuatChieu, CancellationToken cancellationToken) =>
        await DocDanhMucAsync(maSuatChieu, false, cancellationToken);

    public static Task<DanhMucDichVuOnlineResponse> DocTheoRapAsync(int maCumRap, CancellationToken ct) =>
        DocDanhMucAsync(maCumRap, true, ct);

    private static async Task<DanhMucDichVuOnlineResponse> DocDanhMucAsync(
        int id, bool theoRap, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        var sp = theoRap ? "datve.sp_DanhMucMonTheoRap" : "datve.sp_DocDanhMucMonTheoSuat";
        await using var command = new SqlCommand(sp, connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        command.Parameters.Add(theoRap ? "@MaCumRap" : "@MaSuatChieu", SqlDbType.Int).Value = id;

        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            return DanhMucDichVuOnlineResponse.Loi("KHONG_TIM_THAY_SUAT");

        var maKetQua = reader.GetString(0);
        var maCumRap = reader.IsDBNull(1) ? (int?)null : reader.GetInt32(1);
        var tenCumRap = reader.IsDBNull(2) ? null : reader.GetString(2);

        if (!string.Equals(maKetQua, "OK", StringComparison.Ordinal))
            return new DanhMucDichVuOnlineResponse(maKetQua, maCumRap, tenCumRap, []);

        var danhMuc = new List<MucDichVuOnlineDto>();
        var thanhPhanTheoCombo = new Dictionary<int, List<ThanhPhanComboOnlineDto>>();

        if (await reader.NextResultAsync(cancellationToken))
        {
            var cotSanPham = reader.GetOrdinal("MaSanPham");
            var cotCombo = reader.GetOrdinal("MaCombo");
            var cotTen = reader.GetOrdinal("Ten");
            var cotDonGia = reader.GetOrdinal("DonGia");
            var cotDonVi = reader.GetOrdinal("DonViTinh");
            var cotSoLuongBan = reader.GetOrdinal("SoLuongCoTheBan");
            var cotLoai = reader.GetOrdinal("LoaiSanPham");
            var cotObjectKey = reader.GetOrdinal("ObjectKey");

            while (await reader.ReadAsync(cancellationToken))
            {
                var maSanPham = reader.IsDBNull(cotSanPham) ? (int?)null : reader.GetInt32(cotSanPham);
                var maCombo = reader.IsDBNull(cotCombo) ? (int?)null : reader.GetInt32(cotCombo);
                IReadOnlyList<ThanhPhanComboOnlineDto> thanhPhan = Array.Empty<ThanhPhanComboOnlineDto>();
                if (maCombo is int ma)
                {
                    var cacThanhPhan = new List<ThanhPhanComboOnlineDto>();
                    thanhPhanTheoCombo.Add(ma, cacThanhPhan);
                    thanhPhan = cacThanhPhan;
                }

                danhMuc.Add(new MucDichVuOnlineDto(
                    maSanPham,
                    maCombo,
                    reader.GetString(cotTen),
                    reader.GetDecimal(cotDonGia),
                    reader.GetString(cotDonVi),
                    reader.GetString(cotLoai),
                    reader.GetInt32(cotSoLuongBan),
                    thanhPhan,
                    reader.IsDBNull(cotObjectKey) ? null : reader.GetString(cotObjectKey)));
            }
        }

        if (await reader.NextResultAsync(cancellationToken))
        {
            var cotCombo = reader.GetOrdinal("MaCombo");
            var cotSanPham = reader.GetOrdinal("MaSanPham");
            var cotTen = reader.GetOrdinal("TenSanPham");
            var cotDonVi = reader.GetOrdinal("DonViTinh");
            var cotSoLuongCan = reader.GetOrdinal("SoLuongCan");
            var cotSoLuongTon = reader.GetOrdinal("SoLuongTon");
            var cotMucTonToiThieu = reader.GetOrdinal("MucTonToiThieu");

            while (await reader.ReadAsync(cancellationToken))
            {
                var maCombo = reader.GetInt32(cotCombo);
                if (thanhPhanTheoCombo.TryGetValue(maCombo, out var danhSachThanhPhan))
                {
                    danhSachThanhPhan.Add(new ThanhPhanComboOnlineDto(
                        reader.GetInt32(cotSanPham),
                        reader.GetString(cotTen),
                        reader.GetString(cotDonVi),
                        reader.GetInt32(cotSoLuongCan),
                        reader.GetInt32(cotSoLuongTon),
                        reader.GetInt32(cotMucTonToiThieu)));
                }
            }
        }

        return new DanhMucDichVuOnlineResponse(maKetQua, maCumRap, tenCumRap, danhMuc);
    }

    public async Task<KetQuaThemMonKemVe> ThemMonKemVeOnlineAsync(
        int maDatVe,
        int? maKhachHang,
        byte[]? maBiMatPhienHash,
        IReadOnlyList<MonKemVeItemRequest> danhSachMon,
        CancellationToken cancellationToken)
    {
        using var chiTiet = new DataTable();
        chiTiet.Columns.Add("MaSanPham", typeof(int));
        chiTiet.Columns.Add("MaCombo", typeof(int));
        chiTiet.Columns.Add("SoLuong", typeof(int));
        foreach (var mon in danhSachMon)
        {
            chiTiet.Rows.Add(
                (object?)mon.MaSanPham ?? DBNull.Value,
                (object?)mon.MaCombo ?? DBNull.Value,
                mon.SoLuong);
        }

        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("datve.sp_ThemMonKemVeOnline", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        command.Parameters.Add("@MaDatVe", SqlDbType.Int).Value = maDatVe;
        command.Parameters.Add("@MaKhachHang", SqlDbType.Int).Value = (object?)maKhachHang ?? DBNull.Value;
        command.Parameters.Add("@MaBiMatPhienHash", SqlDbType.VarBinary, 32).Value = (object?)maBiMatPhienHash ?? DBNull.Value;
        command.Parameters.Add("@ChiTiet", SqlDbType.Structured)
            .Value = chiTiet;
        command.Parameters["@ChiTiet"].TypeName = "dv.ChiTietLapPhieuDichVu";

        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            throw new InvalidOperationException("Thủ tục thêm món kèm vé online chưa trả kết quả.");

        var maKetQua = reader.GetString(0);
        if (string.Equals(maKetQua, "OK", StringComparison.Ordinal))
        {
            var phieuDat = await DatVeRepository.DocChiTietTuReaderAsync(reader, cancellationToken);
            return new KetQuaThemMonKemVe("OK", phieuDat);
        }

        var chiTietLoi = reader.FieldCount > 1 && !reader.IsDBNull(1) ? reader.GetString(1) : null;
        return new KetQuaThemMonKemVe(maKetQua, null, chiTietLoi);
    }
}
