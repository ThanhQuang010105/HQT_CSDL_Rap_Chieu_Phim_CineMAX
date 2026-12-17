// =============================================================
// Phụ trách: TV1
// Mô tả: Data Access Layer cho schema [rap] - chỉ gọi stored procedure
// =============================================================
using System.Data;
using CineMax.Api.Core.Database;
using CineMax.Api.Modules.Rap.DTOs;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.Rap.Repositories;

public sealed class RapRepository
{
    public async Task<KetQuaDocDuLieuLapLich> DocDuLieuLapLichAsync(
        int maNhanVien, int maCumRap, CancellationToken cancellationToken, DateOnly? ngay = null)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = TaoLenh("rap.sp_DocDuLieuLapLich", connection, maNhanVien, maCumRap);
        command.Parameters.Add("@Ngay", SqlDbType.Date).Value = (object?)ngay?.ToDateTime(TimeOnly.MinValue) ?? DBNull.Value;
        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var maKetQua = await DocMaKetQuaAsync(reader, cancellationToken);
        if (maKetQua != "OK") return new(maKetQua);

        await SangTapKeTiepAsync(reader, cancellationToken);
        var phim = new List<PhimLapLich>();
        while (await reader.ReadAsync(cancellationToken))
            phim.Add(new(reader.GetInt32(0), reader.GetString(1), reader.GetInt32(2), reader.GetInt32(3),
                DateOnly.FromDateTime(reader.GetDateTime(4)), reader.IsDBNull(5) ? null : DateOnly.FromDateTime(reader.GetDateTime(5)),
                reader.IsDBNull(6) ? null : reader.GetString(6), reader.GetString(7)));

        await SangTapKeTiepAsync(reader, cancellationToken);
        var phong = new List<PhongLapLich>();
        while (await reader.ReadAsync(cancellationToken))
            phong.Add(new(reader.GetInt32(0), reader.GetString(1), reader.GetString(2), reader.GetString(3)));

        await SangTapKeTiepAsync(reader, cancellationToken);
        var bangGia = new List<DongGia>();
        while (await reader.ReadAsync(cancellationToken))
            bangGia.Add(new(
                reader.GetInt32(0), reader.GetString(1), reader.GetString(2), reader.GetString(3), reader.GetDecimal(4),
                DateOnly.FromDateTime(reader.GetDateTime(5)),
                reader.IsDBNull(6) ? null : DateOnly.FromDateTime(reader.GetDateTime(6))));

        await SangTapKeTiepAsync(reader, cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            throw new InvalidOperationException("Thủ tục lập lịch chưa trả tham số.");
        var thamSo = new ThamSoLapLich(reader.GetInt32(0), reader.GetInt32(1), reader.GetInt32(2), reader.GetInt32(3), reader.GetInt32(4));

        return new(maKetQua, new(phim, phong, bangGia, thamSo));
    }

    public async Task<KetQuaDocLichChieu> DocLichChieuNgayAsync(
        int maNhanVien, int maCumRap, DateOnly ngay, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = TaoLenh("rap.sp_DocLichChieuNgay", connection, maNhanVien, maCumRap);
        command.Parameters.Add("@Ngay", SqlDbType.Date).Value = ngay.ToDateTime(TimeOnly.MinValue);
        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var maKetQua = await DocMaKetQuaAsync(reader, cancellationToken);
        if (maKetQua != "OK") return new(maKetQua, []);

        await SangTapKeTiepAsync(reader, cancellationToken);
        var cacSuat = new List<SuatChieuTrongNgay>();
        while (await reader.ReadAsync(cancellationToken))
            cacSuat.Add(new(
                reader.GetInt32(0), reader.GetInt32(1), reader.GetString(2), reader.GetString(3),
                reader.GetDateTime(4), reader.GetDateTime(5),
                reader.GetString(6), reader.GetString(7), reader.GetString(8), reader.GetInt32(9),
                reader.IsDBNull(10) ? null : reader.GetString(10), reader.GetDateTime(11), reader.GetDecimal(12)));
        return new(maKetQua, cacSuat);
    }

    public async Task<KetQuaTaoSuatChieu> TaoSuatChieuAsync(
        int maNhanVien, int maCumRap, TaoSuatChieuRequest request, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = TaoLenh("rap.sp_TaoSuatChieu", connection, maNhanVien, maCumRap);
        command.Parameters.Add("@MaPhim", SqlDbType.Int).Value = request.MaPhim;
        command.Parameters.Add("@MaPhong", SqlDbType.Int).Value = request.MaPhong;
        command.Parameters.Add("@MaGia", SqlDbType.Int).Value = request.MaGia;
        command.Parameters.Add("@ThoiGianBatDau", SqlDbType.DateTime2).Value = request.ThoiGianBatDau!.Value;
        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            throw new InvalidOperationException("Thủ tục tạo suất chiếu chưa trả kết quả.");
        return new(
            reader.GetString(0),
            reader.IsDBNull(1) ? null : reader.GetInt32(1),
            reader.IsDBNull(2) ? null : reader.GetDateTime(2),
            reader.IsDBNull(3) ? null : reader.GetDateTime(3),
            reader.IsDBNull(4) ? null : reader.GetDateTime(4));
    }

    public async Task<KetQuaDocDuLieuSuCo> DocDuLieuSuCoAsync(
        int maNhanVien, int maCumRap, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = TaoLenh("rap.sp_DocDuLieuSuCo", connection, maNhanVien, maCumRap);
        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var maKetQua = await DocMaKetQuaAsync(reader, cancellationToken);
        if (maKetQua != "OK") return new(maKetQua);

        await SangTapKeTiepAsync(reader, cancellationToken);
        var cacSuat = new List<SuatSapChieu>();
        while (await reader.ReadAsync(cancellationToken))
            cacSuat.Add(new(
                reader.GetInt32(0), reader.GetString(1), reader.GetString(2),
                reader.GetDateTime(3), reader.GetDateTime(4), reader.GetInt32(5), reader.GetInt32(6), reader.GetString(7)));

        await SangTapKeTiepAsync(reader, cancellationToken);
        var phong = new List<PhongThayThe>();
        while (await reader.ReadAsync(cancellationToken))
            phong.Add(new(
                reader.GetInt32(0), reader.GetInt32(1), reader.GetString(2), reader.GetString(3), reader.GetInt32(4)));

        await SangTapKeTiepAsync(reader, cancellationToken);
        var lichSu = new List<LichSuXuLy>();
        while (await reader.ReadAsync(cancellationToken))
            lichSu.Add(new(
                reader.GetInt32(0), reader.GetInt32(1), reader.GetDateTime(2), reader.GetString(3), reader.GetString(4),
                reader.IsDBNull(5) ? null : reader.GetString(5),
                reader.IsDBNull(6) ? null : reader.GetString(6),
                reader.IsDBNull(7) ? null : reader.GetString(7)));

        return new(maKetQua, new(cacSuat, phong, lichSu));
    }

    public async Task<KetQuaXuLySuCo> HuySuatAsync(
        int maNhanVien, int maCumRap, int maSuatChieu, string lyDo, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = TaoLenh("rap.sp_HuySuat", connection, maNhanVien, maCumRap);
        return await XuLySuCoAsync(connection, command, maSuatChieu, lyDo, cancellationToken);
    }

    public async Task<KetQuaXuLySuCo> ChuyenPhongAsync(
        int maNhanVien, int maCumRap, int maSuatChieu, int maPhongMoi, string lyDo, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = TaoLenh("rap.sp_ChuyenPhong", connection, maNhanVien, maCumRap);
        command.Parameters.Add("@MaPhongMoi", SqlDbType.Int).Value = maPhongMoi;
        return await XuLySuCoAsync(connection, command, maSuatChieu, lyDo, cancellationToken);
    }

    private static async Task<KetQuaXuLySuCo> XuLySuCoAsync(
        SqlConnection connection, SqlCommand command, int maSuatChieu, string lyDo, CancellationToken cancellationToken)
    {
        command.Parameters.Add("@MaSuatChieu", SqlDbType.Int).Value = maSuatChieu;
        command.Parameters.Add("@LyDo", SqlDbType.NVarChar, -1).Value = lyDo;
        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            throw new InvalidOperationException("Thủ tục xử lý sự cố chưa trả kết quả.");
        return new(reader.GetString(0), reader.GetInt32(1));
    }

    public async Task<KetQuaDocPhongChieu> DocPhongChieuAsync(
        int maNhanVien, int maCumRap, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = TaoLenh("rap.sp_DocPhongChieu", connection, maNhanVien, maCumRap);
        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var maKetQua = await DocMaKetQuaAsync(reader, cancellationToken);
        if (maKetQua != "OK") return new(maKetQua);

        await SangTapKeTiepAsync(reader, cancellationToken);
        var phong = new List<PhongKyThuat>();
        while (await reader.ReadAsync(cancellationToken))
            phong.Add(new(
                reader.GetInt32(0), reader.GetString(1), reader.GetString(2), reader.GetString(3), reader.GetInt32(4),
                reader.IsDBNull(5) ? null : reader.GetDateTime(5),
                reader.IsDBNull(6) ? null : reader.GetString(6),
                reader.GetInt32(7)));

        await SangTapKeTiepAsync(reader, cancellationToken);
        var phieu = new List<PhieuBaoTriPhong>();
        while (await reader.ReadAsync(cancellationToken))
            phieu.Add(new(
                reader.GetInt32(0), reader.GetInt32(1), reader.GetString(2), reader.GetString(3), reader.GetDateTime(4),
                reader.IsDBNull(5) ? null : reader.GetString(5)));

        return new(maKetQua, new(phong, phieu));
    }

    public async Task<KetQuaPhongChieu> CapNhatTrangThaiPhongAsync(
        int maNhanVien, int maCumRap, int maPhong, string trangThai, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = TaoLenh("rap.sp_CapNhatTrangThaiPhong", connection, maNhanVien, maCumRap);
        command.Parameters.Add("@MaPhong", SqlDbType.Int).Value = maPhong;
        command.Parameters.Add("@TrangThai", SqlDbType.NVarChar, 20).Value = trangThai;
        return await DocKetQuaPhongAsync(connection, command, cancellationToken);
    }

    public async Task<KetQuaPhongChieu> GhiBaoTriPhongAsync(
        int maNhanVien, int maCumRap, int maPhong, string loaiThietBi, string? moTa, DateTime? thoiGianBatDau,
        CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = TaoLenh("rap.sp_GhiBaoTriPhong", connection, maNhanVien, maCumRap);
        command.Parameters.Add("@MaPhong", SqlDbType.Int).Value = maPhong;
        command.Parameters.Add("@LoaiThietBi", SqlDbType.NVarChar, -1).Value = loaiThietBi;
        command.Parameters.Add("@MoTa", SqlDbType.NVarChar, -1).Value = (object?)moTa ?? DBNull.Value;
        command.Parameters.Add("@ThoiGianBatDau", SqlDbType.DateTime2).Value = (object?)thoiGianBatDau ?? DBNull.Value;
        return await DocKetQuaPhongAsync(connection, command, cancellationToken);
    }

    public async Task<KetQuaPhongChieu> HoanTatBaoTriPhongAsync(
        int maNhanVien, int maCumRap, int maBaoTriPhong, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = TaoLenh("rap.sp_HoanTatBaoTriPhong", connection, maNhanVien, maCumRap);
        command.Parameters.Add("@MaBaoTriPhong", SqlDbType.Int).Value = maBaoTriPhong;
        return await DocKetQuaPhongAsync(connection, command, cancellationToken);
    }

    private static async Task<KetQuaPhongChieu> DocKetQuaPhongAsync(
        SqlConnection connection, SqlCommand command, CancellationToken cancellationToken)
    {
        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            throw new InvalidOperationException("Thủ tục phòng chiếu chưa trả kết quả.");
        return new(reader.GetString(0), reader.GetInt32(1));
    }

    public async Task<KetQuaDocBaoTriGhe> DocBaoTriGheAsync(
        int maNhanVien, int maCumRap, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = TaoLenh("rap.sp_DocBaoTriGhe", connection, maNhanVien, maCumRap);
        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var maKetQua = await DocMaKetQuaAsync(reader, cancellationToken);
        if (maKetQua != "OK") return new(maKetQua);

        await SangTapKeTiepAsync(reader, cancellationToken);
        var phong = new List<PhongGhe>();
        while (await reader.ReadAsync(cancellationToken))
            phong.Add(new(reader.GetInt32(0), reader.GetString(1), reader.GetString(2)));

        await SangTapKeTiepAsync(reader, cancellationToken);
        var ghe = new List<GheKyThuat>();
        while (await reader.ReadAsync(cancellationToken))
            ghe.Add(new(
                reader.GetInt32(0), reader.GetInt32(1), reader.GetString(2), reader.GetInt32(3),
                reader.GetString(4), reader.GetString(5)));

        await SangTapKeTiepAsync(reader, cancellationToken);
        var phieu = new List<PhieuBaoTriGhe>();
        while (await reader.ReadAsync(cancellationToken))
            phieu.Add(new(
                reader.IsDBNull(0) ? null : reader.GetInt32(0), reader.GetInt32(1), reader.GetInt32(2),
                reader.IsDBNull(3) ? null : reader.GetDateTime(3),
                reader.IsDBNull(4) ? null : reader.GetString(4)));

        return new(maKetQua, new(phong, ghe, phieu));
    }

    public async Task<KetQuaChiTietGhe> ChiTietGheAsync(
        int maNhanVien, int maCumRap, int maGhe, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = TaoLenh("rap.sp_ChiTietGhe", connection, maNhanVien, maCumRap);
        command.Parameters.Add("@MaGhe", SqlDbType.Int).Value = maGhe;
        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var maKetQua = await DocMaKetQuaAsync(reader, cancellationToken);
        if (maKetQua != "OK") return new(maKetQua);

        await SangTapKeTiepAsync(reader, cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            throw new InvalidOperationException("Thủ tục chi tiết ghế chưa trả thông tin ghế.");
        var ghe = new ThongTinGhe(
            reader.GetInt32(0), reader.GetString(1), reader.GetInt32(2), reader.GetString(3), reader.GetString(4),
            reader.GetString(5), reader.GetString(6),
            reader.IsDBNull(7) ? null : reader.GetDateTime(7),
            reader.IsDBNull(8) ? null : reader.GetString(8),
            reader.IsDBNull(9) ? null : reader.GetString(9));

        await SangTapKeTiepAsync(reader, cancellationToken);
        var suat = new List<SuatCuaGhe>();
        while (await reader.ReadAsync(cancellationToken))
            suat.Add(new(
                reader.GetInt32(0), reader.GetString(1), reader.GetDateTime(2), reader.GetString(3),
                reader.IsDBNull(4) ? null : reader.GetInt32(4)));

        return new(maKetQua, new(ghe, suat));
    }

    public async Task<KetQuaBaoHongGhe> BaoHongGheAsync(
        int maNhanVien, int maCumRap, int maGhe, string moTa, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = TaoLenh("rap.sp_BaoTriGhe", connection, maNhanVien, maCumRap);
        command.Parameters.Add("@MaGhe", SqlDbType.Int).Value = maGhe;
        command.Parameters.Add("@MoTa", SqlDbType.NVarChar, -1).Value = moTa;
        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            throw new InvalidOperationException("Thủ tục bảo trì ghế chưa trả kết quả.");
        var maKetQua = reader.GetString(0);
        var soSuatDaKhoa = reader.GetInt32(1);
        var ve = new List<VeBiAnhHuong>();
        if (maKetQua != "OK") return new(maKetQua, 0, ve);

        await SangTapKeTiepAsync(reader, cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
            ve.Add(new(
                reader.IsDBNull(0) ? null : reader.GetInt32(0), reader.GetInt32(1), reader.GetString(2),
                reader.GetDateTime(3), reader.GetString(4)));

        return new(maKetQua, soSuatDaKhoa, ve);
    }

    public async Task<KetQuaCapNhatMoTaGhe> CapNhatMoTaBaoTriGheAsync(
        int maNhanVien, int maCumRap, int maGhe, string moTa, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = TaoLenh("rap.sp_CapNhatMoTaBaoTriGhe", connection, maNhanVien, maCumRap);
        command.Parameters.Add("@MaGhe", SqlDbType.Int).Value = maGhe;
        command.Parameters.Add("@MoTa", SqlDbType.NVarChar, -1).Value = moTa;
        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        return new(await DocMaKetQuaAsync(reader, cancellationToken));
    }

    public async Task<KetQuaHoanTatGhe> HoanTatBaoTriGheAsync(
        int maNhanVien, int maCumRap, int maGhe, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = TaoLenh("rap.sp_HoanTatBaoTriGhe", connection, maNhanVien, maCumRap);
        command.Parameters.Add("@MaGhe", SqlDbType.Int).Value = maGhe;
        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            throw new InvalidOperationException("Thủ tục bảo trì ghế chưa trả kết quả.");
        return new(reader.GetString(0), reader.GetInt32(1));
    }

    public async Task<KetQuaDocBangGia> DocBangGiaAsync(int maNhanVien, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = TaoLenhQuanTri("rap.sp_DocBangGia", connection, maNhanVien);
        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var maKetQua = await DocMaKetQuaAsync(reader, cancellationToken);
        if (maKetQua != "OK") return new(maKetQua, []);

        await SangTapKeTiepAsync(reader, cancellationToken);
        var bangGia = new List<DongGia>();
        while (await reader.ReadAsync(cancellationToken))
            bangGia.Add(new(
                reader.GetInt32(0), reader.GetString(1), reader.GetString(2), reader.GetString(3), reader.GetDecimal(4),
                DateOnly.FromDateTime(reader.GetDateTime(5)),
                reader.IsDBNull(6) ? null : DateOnly.FromDateTime(reader.GetDateTime(6))));

        return new(maKetQua, bangGia);
    }

    public async Task<KetQuaBangGia> ThemBangGiaAsync(
        int maNhanVien, ThemBangGiaRequest request, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = TaoLenhQuanTri("rap.sp_ThemBangGia", connection, maNhanVien);
        command.Parameters.Add("@LoaiPhong", SqlDbType.NVarChar, 20).Value = request.LoaiPhong;
        command.Parameters.Add("@KhungGio", SqlDbType.NVarChar, 20).Value = request.KhungGio;
        command.Parameters.Add("@LoaiNgay", SqlDbType.NVarChar, 20).Value = request.LoaiNgay;
        var gia = command.Parameters.Add("@GiaVe", SqlDbType.Decimal);
        gia.Precision = 18;
        gia.Scale = 2;
        gia.Value = request.GiaVe;
        command.Parameters.Add("@NgayApDung", SqlDbType.Date).Value = request.NgayApDung!.Value.ToDateTime(TimeOnly.MinValue);
        command.Parameters.Add("@NgayKetThuc", SqlDbType.Date).Value =
            (object?)request.NgayKetThuc?.ToDateTime(TimeOnly.MinValue) ?? DBNull.Value;
        return await DocKetQuaGiaAsync(connection, command, cancellationToken);
    }

    public async Task<KetQuaBangGia> KetThucBangGiaAsync(
        int maNhanVien, int maGia, DateOnly ngayKetThuc, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = TaoLenhQuanTri("rap.sp_KetThucBangGia", connection, maNhanVien);
        command.Parameters.Add("@MaGia", SqlDbType.Int).Value = maGia;
        command.Parameters.Add("@NgayKetThuc", SqlDbType.Date).Value = ngayKetThuc.ToDateTime(TimeOnly.MinValue);
        return await DocKetQuaGiaAsync(connection, command, cancellationToken);
    }

    private static async Task<KetQuaBangGia> DocKetQuaGiaAsync(
        SqlConnection connection, SqlCommand command, CancellationToken cancellationToken)
    {
        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            throw new InvalidOperationException("Thủ tục bảng giá chưa trả kết quả.");
        return new(reader.GetString(0), reader.IsDBNull(1) ? null : reader.GetInt32(1));
    }

    private static SqlCommand TaoLenhQuanTri(string tenThuTuc, SqlConnection connection, int maNhanVien)
    {
        var command = new SqlCommand(tenThuTuc, connection) { CommandType = CommandType.StoredProcedure };
        command.Parameters.Add("@MaNhanVien", SqlDbType.Int).Value = maNhanVien;
        return command;
    }

    private static SqlCommand TaoLenh(string tenThuTuc, SqlConnection connection, int maNhanVien, int maCumRap)
    {
        var command = new SqlCommand(tenThuTuc, connection) { CommandType = CommandType.StoredProcedure };
        command.Parameters.Add("@MaNhanVien", SqlDbType.Int).Value = maNhanVien;
        command.Parameters.Add("@MaCumRap", SqlDbType.Int).Value = maCumRap;
        return command;
    }

    private static async Task<string> DocMaKetQuaAsync(SqlDataReader reader, CancellationToken cancellationToken) =>
        await reader.ReadAsync(cancellationToken)
            ? reader.GetString(0)
            : throw new InvalidOperationException("Thủ tục lịch chiếu chưa trả kết quả.");

    private static async Task SangTapKeTiepAsync(SqlDataReader reader, CancellationToken cancellationToken)
    {
        if (!await reader.NextResultAsync(cancellationToken))
            throw new InvalidOperationException("Thủ tục lịch chiếu chưa trả đủ dữ liệu.");
    }
}
