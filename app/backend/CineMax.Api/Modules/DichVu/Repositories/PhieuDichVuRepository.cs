using System.Data;
using CineMax.Api.Core.Database;
using CineMax.Api.Modules.DichVu.DTOs;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.DichVu.Repositories
{
    public class PhieuDichVuRepository
    {
        public async Task<(int DaHuy, int BoQua, int MaCuoi)> TuHuyQuaHanAsync(int sauMa, CancellationToken ct)
        {
            await using var db = DbHelper.CreateConnection();
            await using var cmd = new SqlCommand("dv.sp_TuHuyPhieuQuayQuaHan", db) { CommandType = CommandType.StoredProcedure };
            cmd.Parameters.Add("@SauMaDonHang", SqlDbType.Int).Value = sauMa;
            await db.OpenAsync(ct);
            await using var reader = await cmd.ExecuteReaderAsync(ct);
            if (!await reader.ReadAsync(ct)) throw new InvalidOperationException("Không đọc được kết quả dọn phiếu quầy.");
            return (reader.GetInt32(0), reader.GetInt32(1), reader.GetInt32(2));
        }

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
            var cotLoai = reader.GetOrdinal("LoaiSanPham");
            var cotMucTonToiThieu = reader.GetOrdinal("MucTonToiThieu");
            var cotObjectKey = reader.GetOrdinal("ObjectKey");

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
                    reader.GetDecimal(cotDonGia), reader.GetString(cotDonVi), reader.GetString(cotLoai),
                    reader.GetInt32(cotSoLuongBan), reader.IsDBNull(cotMucTonToiThieu) ? null : reader.GetInt32(cotMucTonToiThieu),
                    thanhPhan, reader.IsDBNull(cotObjectKey) ? null : reader.GetString(cotObjectKey)));
            }

            if (!await reader.NextResultAsync(cancellationToken))
                throw new InvalidOperationException($"{tenThuTuc} không trả về bảng thành phần combo.");

            cotCombo = reader.GetOrdinal("MaCombo");
            cotSanPham = reader.GetOrdinal("MaSanPham");
            cotTen = reader.GetOrdinal("TenSanPham");
            cotDonVi = reader.GetOrdinal("DonViTinh");
            var cotSoLuongCan = reader.GetOrdinal("SoLuongCan");
            var cotSoLuongTon = reader.GetOrdinal("SoLuongTon");
            cotMucTonToiThieu = reader.GetOrdinal("MucTonToiThieu");

            while (await reader.ReadAsync(cancellationToken))
            {
                var maCombo = reader.GetInt32(cotCombo);
                thanhPhanTheoCombo[maCombo].Add(new ThanhPhanCombo(reader.GetInt32(cotSanPham), reader.GetString(cotTen),
                    reader.GetString(cotDonVi), reader.GetInt32(cotSoLuongCan), reader.GetInt32(cotSoLuongTon),
                    reader.GetInt32(cotMucTonToiThieu)));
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

        public Task<KetQuaHoSoPhieu> LayPhieuThanhToanAsync(
            int maDonHang, int maCumRap, CancellationToken cancellationToken) =>
            DocHoSoAsync("dv.sp_LayPhieuThanhToanTaiQuay",
                [
                    new("@MaDonHang", SqlDbType.Int) { Value = maDonHang },
                    new("@MaCumRap", SqlDbType.Int) { Value = maCumRap }
                ], cancellationToken);

        public Task<KetQuaHoSoPhieu> XacNhanThanhToanAsync(
            int maDonHang, int maCumRap, int maNhanVien, string phuongThuc, decimal soTien,
            CancellationToken cancellationToken) =>
            DocHoSoAsync("dv.sp_XacNhanThanhToanTaiQuay",
                [
                    new("@MaDonHang", SqlDbType.Int) { Value = maDonHang },
                    new("@MaCumRap", SqlDbType.Int) { Value = maCumRap },
                    new("@MaNhanVien", SqlDbType.Int) { Value = maNhanVien },
                    new("@PhuongThuc", SqlDbType.NVarChar, 20) { Value = phuongThuc },
                    new("@SoTien", SqlDbType.Decimal) { Precision = 18, Scale = 2, Value = soTien }
                ], cancellationToken);

        public Task<KetQuaHoSoPhieu> XuLyGiaoMonAsync(
            int maHoaDon, int maCumRap, bool xacNhan, CancellationToken cancellationToken) =>
            DocHoSoAsync("dv.sp_XuLyGiaoMon",
                [
                    new("@MaHoaDon", SqlDbType.Int) { Value = maHoaDon },
                    new("@MaCumRap", SqlDbType.Int) { Value = maCumRap },
                    new("@XacNhan", SqlDbType.Bit) { Value = xacNhan }
                ], cancellationToken);

        private static async Task<KetQuaHoSoPhieu> DocHoSoAsync(
            string tenThuTuc, SqlParameter[] thamSo, CancellationToken cancellationToken)
        {
            await using var connection = DbHelper.CreateConnection();
            await using var command = new SqlCommand(tenThuTuc, connection) { CommandType = CommandType.StoredProcedure };
            command.Parameters.AddRange(thamSo);
            await connection.OpenAsync(cancellationToken);
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            if (!await reader.ReadAsync(cancellationToken))
                throw new InvalidOperationException($"{tenThuTuc} không trả về kết quả.");

            var maKetQua = reader.GetString(reader.GetOrdinal("MaKetQua"));
            if (maKetQua != "OK") return new(maKetQua);

            var cacDong = new List<DongPhieuDaLap>();
            var phieu = new HoSoPhieuDichVu(
                reader.GetInt32(reader.GetOrdinal("MaDonHang")),
                DocCotCoTheNull<int>(reader, "MaHoaDon"),
                reader.GetString(reader.GetOrdinal("TenCumRap")),
                reader.GetString(reader.GetOrdinal("TrangThai")),
                reader.GetDecimal(reader.GetOrdinal("TongTien")),
                DocCotCoTheNull<DateTime>(reader, "NgayXuat"),
                DocCotCoTheNull<DateTime>(reader, "ThoiDiemGiao"),
                reader["PhuongThuc"] as string,
                cacDong) { SoGiayConLai = DocCotCoTheNull<int>(reader, "SoGiayConLai") };

            if (!await reader.NextResultAsync(cancellationToken))
                throw new InvalidOperationException($"{tenThuTuc} không trả về các món trong phiếu.");

            var thanhPhanTheoDong = new Dictionary<int, List<ThanhPhanSoanCombo>>();
            while (await reader.ReadAsync(cancellationToken))
            {
                var maChiTiet = reader.GetInt32(0);
                var laCombo = reader.GetBoolean(4);
                IReadOnlyList<ThanhPhanSoanCombo> thanhPhan = Array.Empty<ThanhPhanSoanCombo>();
                if (laCombo)
                {
                    var cacMon = new List<ThanhPhanSoanCombo>();
                    thanhPhanTheoDong.Add(maChiTiet, cacMon);
                    thanhPhan = cacMon;
                }
                cacDong.Add(new(maChiTiet, reader.GetString(1), reader.GetInt32(2), reader.GetDecimal(3), laCombo,
                    DocCotCoTheNull<int>(reader, "MaSanPham"), DocCotCoTheNull<int>(reader, "MaCombo"),
                    reader.GetString(7), thanhPhan));
            }

            if (!await reader.NextResultAsync(cancellationToken))
                throw new InvalidOperationException($"{tenThuTuc} không trả về thành phần combo trong phiếu.");

            while (await reader.ReadAsync(cancellationToken))
                thanhPhanTheoDong[reader.GetInt32(0)].Add(
                    new(reader.GetInt32(1), reader.GetString(2), reader.GetString(3), reader.GetInt64(4)));

            return new(maKetQua, phieu);
        }

        private static T? DocCotCoTheNull<T>(SqlDataReader reader, string tenCot) where T : struct =>
            reader[tenCot] is T giaTri ? giaTri : null;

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
