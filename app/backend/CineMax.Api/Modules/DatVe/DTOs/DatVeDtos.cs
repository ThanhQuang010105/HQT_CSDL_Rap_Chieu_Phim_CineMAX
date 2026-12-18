namespace CineMax.Api.Modules.DatVe.DTOs;

public sealed record SuatChieuMoBanDto(
    int MaSuatChieu,
    int MaPhim,
    string TenPhim,
    int ThoiLuong,
    int GioiHanTuoi,
    string? TheLoai,
    int MaCumRap,
    string TenCumRap,
    int MaPhong,
    string TenPhong,
    string LoaiPhong,
    DateTime ThoiGianBatDau,
    DateTime ThoiGianKetThuc,
    DateTime ThoiGianHetHanDangKy,
    decimal GiaVeCoBan,
    decimal PhuThuGheVIP,
    decimal HeSoGheDoi,
    int SoGheTrong,
    int TongSoGhe,
    string ThanhPho,
    string? ObjectKey = null,
    string? TenGoc = null,
    string? DaoDien = null,
    string? DienVien = null,
    string? MoTa = null,
    string? QuocGia = null,
    string? NgonNgu = null,
    string? LinkTrailer = null,
    DateTime? NgayKhoiChieu = null,
    string? DiaChiCumRap = null);

public sealed record GheSoDoDto(
    int MaGhe,
    string Hang,
    int Cot,
    string MaGheHienThi,
    string LoaiGhe,
    int TrangThaiGhe,
    string TrangThaiGheGoc,
    decimal GiaGhe);

public sealed record SoDoGheResponse(
    string MaKetQua,
    int MaSuatChieu,
    int MaPhim,
    string TenPhim,
    int ThoiLuong,
    int GioiHanTuoi,
    int MaCumRap,
    string TenCumRap,
    int MaPhong,
    string TenPhong,
    string LoaiPhong,
    string TrangThaiPhong,
    DateTime ThoiGianBatDau,
    DateTime ThoiGianKetThuc,
    DateTime ThoiGianHetHanDangKy,
    string TrangThaiSuat,
    decimal GiaVeCoBan,
    decimal PhuThuGheVIP,
    decimal HeSoGheDoi,
    int ThoiGianGiuGhePhut,
    int VeToiDaMoiNgay,
    bool DangMoBan,
    IReadOnlyList<GheSoDoDto> DanhSachGhe)
{
    public static SoDoGheResponse KhongTimThay(int maSuatChieu) => new(
        "KHONG_TIM_THAY_SUAT", maSuatChieu, 0, string.Empty, 0, 0, 0, string.Empty, 0,
        string.Empty, string.Empty, string.Empty, default, default, default, string.Empty,
        0, 0, 0, 0, 0, false, []);
}

public sealed record TheUuDaiDto(
    int MaThe,
    int MaLoaiThe,
    string TenLoaiThe,
    decimal TyLeGiam,
    DateTime NgayBatDau,
    DateTime NgayKetThuc);

public sealed record TaoPhieuDatRequest(
    int MaSuatChieu,
    IReadOnlyList<int>? DanhSachMaGhe,
    int? MaThe = null,
    string? HoTenKhachVangLai = null,
    string? DienThoaiKhachVangLai = null,
    string? EmailKhachVangLai = null,
    bool YeuCauDangNhap = false);

public sealed record CapNhatKhachVangLaiRequest(
    string? HoTenKhachVangLai,
    string? DienThoaiKhachVangLai,
    string? EmailKhachVangLai = null);

public sealed record VeTrongPhieuDto(
    int MaVe,
    int MaGhe,
    string Hang,
    int Cot,
    string MaGheHienThi,
    string LoaiGhe,
    decimal GiaVeApDung,
    decimal TienThucTra,
    string TrangThai,
    HoanTienVeDto? HoanTien = null,
    bool CoTheHuy = false);

public sealed record ThanhToanTrongPhieuDto(
    int MaThanhToan,
    string PhuongThuc,
    string? MaGiaoDich,
    decimal SoTien,
    DateTime ThoiGianThanhToan);

public sealed record ChiTietPhieuDatDto(
    int MaDatVe,
    int MaHoaDon,
    int? MaKhachHang,
    string? TenKhachHang,
    string? DienThoai,
    string? Email,
    int? MaNhanVien,
    string KenhDat,
    string TrangThaiPhieu,
    string TrangThaiHoaDon,
    DateTime ThoiGianDat,
    DateTime ThoiGianHetHan,
    int SoGiayConLai,
    int? MaThe,
    string? TenLoaiThe,
    decimal TyLeGiam,
    decimal TongTienGoc,
    decimal TongGiam,
    decimal TongThanhToan,
    int MaSuatChieu,
    string TenPhim,
    string TenCumRap,
    string TenPhong,
    string LoaiPhong,
    DateTime ThoiGianBatDau,
    DateTime ThoiGianKetThuc,
    IReadOnlyList<VeTrongPhieuDto> DanhSachVe,
    DonDichVuTrongPhieuDto? DonDichVu = null,
    ThanhToanTrongPhieuDto? ThanhToan = null,
    bool ChoDoiSoat = false);

public sealed record KetQuaTaoPhieuDat(
    string MaKetQua,
    ChiTietPhieuDatDto? PhieuDat = null,
    IReadOnlyList<string>? CacGheTrung = null,
    int? SoVeDaDatHomNay = null,
    int? VeToiDaMoiNgay = null);

public sealed record KetQuaDocChiTietPhieuDat(
    string MaKetQua,
    ChiTietPhieuDatDto? PhieuDat = null);

public sealed record HuyPhieuOnlineRequest(bool YeuCauDangNhap = false, bool MoPhongHetHan = false);

public sealed record CapNhatGheGiuRequest(bool? Giu, bool YeuCauDangNhap = false);
