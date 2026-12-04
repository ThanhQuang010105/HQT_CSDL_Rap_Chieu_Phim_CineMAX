using System.Data;
using CineMax.Api.Core.Database;
using CineMax.Api.Modules.DichVu.DTOs;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.DichVu.Repositories
{
    public class PhieuDichVuRepository
    {
        public async Task<IReadOnlyList<MucDanhMucDichVu>> LayDanhMucAsync(int maCumRap, CancellationToken cancellationToken)
        {
            const string tenThuTuc = "dv.sp_LayDanhMucBanTaiQuay";
            await using var connection = DbHelper.CreateConnection();
            await using var command = new SqlCommand(tenThuTuc, connection) { CommandType = CommandType.StoredProcedure };
            command.Parameters.Add("@MaCumRap", SqlDbType.Int).Value = maCumRap;
            await connection.OpenAsync(cancellationToken);
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);

            var danhMuc = new List<MucDanhMucDichVu>();
            var thanhPhanTheoCombo = new Dictionary<int, List<ThanhPhanCombo>>();
            var cotSanPham = reader.GetOrdinal("MaSanPham");
            var cotCombo = reader.GetOrdinal("MaCombo");
            var cotTen = reader.GetOrdinal("Ten");
            var cotDonGia = reader.GetOrdinal("DonGia");
            var cotDonVi = reader.GetOrdinal("DonViTinh");
            var cotSoLuongBan = reader.GetOrdinal("SoLuongCoTheBan");

            while (await reader.ReadAsync(cancellationToken))
            {
                int? maSanPham = reader.IsDBNull(cotSanPham) ? null : reader.GetInt32(cotSanPham);
                int? maCombo = reader.IsDBNull(cotCombo) ? null : reader.GetInt32(cotCombo);
                IReadOnlyList<ThanhPhanCombo> thanhPhan = Array.Empty<ThanhPhanCombo>();
                if (maCombo is int ma)
                {
                    var cacThanhPhan = new List<ThanhPhanCombo>();
                    thanhPhanTheoCombo.Add(ma, cacThanhPhan);
                    thanhPhan = cacThanhPhan;
                }

                danhMuc.Add(new MucDanhMucDichVu(maSanPham, maCombo, reader.GetString(cotTen),
                    reader.GetDecimal(cotDonGia), reader.GetString(cotDonVi), reader.GetInt32(cotSoLuongBan), thanhPhan));
            }

            if (!await reader.NextResultAsync(cancellationToken))
                throw new InvalidOperationException($"{tenThuTuc} không trả về bảng thành phần combo.");

            cotCombo = reader.GetOrdinal("MaCombo");
            cotSanPham = reader.GetOrdinal("MaSanPham");
            cotTen = reader.GetOrdinal("TenSanPham");
            cotDonVi = reader.GetOrdinal("DonViTinh");
            var cotSoLuongCan = reader.GetOrdinal("SoLuongCan");
            var cotSoLuongTon = reader.GetOrdinal("SoLuongTon");

            while (await reader.ReadAsync(cancellationToken))
            {
                var maCombo = reader.GetInt32(cotCombo);
                thanhPhanTheoCombo[maCombo].Add(new ThanhPhanCombo(reader.GetInt32(cotSanPham), reader.GetString(cotTen),
                    reader.GetString(cotDonVi), reader.GetInt32(cotSoLuongCan), reader.GetInt32(cotSoLuongTon)));
            }

            return danhMuc;
        }

        public async Task<KetQuaPhieuDichVu> LapPhieuAsync(
            int maCumRap, int maNhanVien, IReadOnlyList<DongPhieuRequest> mon, CancellationToken cancellationToken)
        {
            using var chiTiet = new DataTable();
            chiTiet.Columns.Add("MaSanPham", typeof(int));
            chiTiet.Columns.Add("MaCombo", typeof(int));
            chiTiet.Columns.Add("SoLuong", typeof(int));
            foreach (var dong in mon)
            {
                chiTiet.Rows.Add((object?)dong.MaSanPham ?? DBNull.Value, (object?)dong.MaCombo ?? DBNull.Value, dong.SoLuong);
            }

            return await GoiThuTucAsync("dv.sp_TaoDonDichVu",
                [
                    new("@MaCumRap", SqlDbType.Int) { Value = maCumRap },
                    new("@MaNhanVien", SqlDbType.Int) { Value = maNhanVien },
                    new("@ChiTiet", SqlDbType.Structured) { TypeName = "dv.ChiTietLapPhieuDichVu", Value = chiTiet }
                ], cancellationToken);
        }

        public Task<KetQuaPhieuDichVu> HuyPhieuAsync(
            int maDonHang, int maCumRap, int maNhanVien, CancellationToken cancellationToken) =>
            GoiThuTucAsync("dv.sp_HuyPhieuDichVu",
                [
                    new("@MaDonHang", SqlDbType.Int) { Value = maDonHang },
                    new("@MaCumRap", SqlDbType.Int) { Value = maCumRap },
                    new("@MaNhanVien", SqlDbType.Int) { Value = maNhanVien }
                ], cancellationToken);

        private static async Task<KetQuaPhieuDichVu> GoiThuTucAsync(
            string tenThuTuc, SqlParameter[] thamSo, CancellationToken cancellationToken)
        {
            await using var connection = DbHelper.CreateConnection();
            await using var command = new SqlCommand(tenThuTuc, connection) { CommandType = CommandType.StoredProcedure };
            command.Parameters.AddRange(thamSo);
            await connection.OpenAsync(cancellationToken);
            await using var reader = await command.ExecuteReaderAsync(CommandBehavior.SingleRow, cancellationToken);
            if (!await reader.ReadAsync(cancellationToken))
                throw new InvalidOperationException($"{tenThuTuc} không trả về kết quả.");

            var cotMaDonHang = reader.GetOrdinal("MaDonHang");
            int? maDonHang = reader.IsDBNull(cotMaDonHang) ? null : reader.GetInt32(cotMaDonHang);
            return new KetQuaPhieuDichVu(maDonHang, reader.GetString(reader.GetOrdinal("MaKetQua")));
        }
    }
}
