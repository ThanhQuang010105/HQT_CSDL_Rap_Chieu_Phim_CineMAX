// =============================================================
// Phụ trách: TV1 (Rạp, Phòng, Ghế, Suất Chiếu)
// =============================================================
namespace CineMax.Api.Modules.Rap.DTOs;

public sealed record PhimLapLich(int MaPhim, string TenPhim, int ThoiLuong, int GioiHanTuoi,
    DateOnly? BatDau = null, DateOnly? KetThuc = null, string? ObjectKey = null, string? TinhTrang = null);

public sealed record PhongLapLich(int MaPhong, string TenPhong, string LoaiPhong, string TrangThai);

public sealed record DongGia(
    int MaGia, string LoaiPhong, string KhungGio, string LoaiNgay, decimal GiaVe,
    DateOnly NgayApDung, DateOnly? NgayKetThuc);

public sealed record ThamSoLapLich(int PhutDonDep, int PhutDongBanTruocGio, int GioMoCua, int GioDongCua, int GioBatDauSuatToi);

public sealed record DuLieuLapLich(
    IReadOnlyList<PhimLapLich> Phim, IReadOnlyList<PhongLapLich> Phong,
    IReadOnlyList<DongGia> BangGia, ThamSoLapLich ThamSo);

public sealed record KetQuaDocDuLieuLapLich(string MaKetQua, DuLieuLapLich? DuLieu = null);

public sealed record SuatChieuTrongNgay(
    int MaSuatChieu, int MaPhong, string TenPhong, string TenPhim,
    DateTime ThoiGianBatDau, DateTime ThoiGianKetThuc,
    string LoaiPhong, string KhungGio, string TrangThai,
    int MaPhim = 0, string? ObjectKey = null, DateTime? HanDangKy = null, decimal? GiaVe = null);

public sealed record KetQuaDocLichChieu(string MaKetQua, IReadOnlyList<SuatChieuTrongNgay> CacSuat);

public sealed record TaoSuatChieuRequest(int MaPhim, int MaPhong, int MaGia, DateTime? ThoiGianBatDau);

public sealed record KetQuaTaoSuatChieu(
    string MaKetQua, int? MaSuatChieu = null, DateTime? ThoiGianKetThuc = null,
    DateTime? TrungBatDau = null, DateTime? TrungKetThuc = null);

// ---------- Sự cố suất chiếu (QL13, QL14) ----------
public sealed record SuatSapChieu(
    int MaSuatChieu, string TenPhong, string TenPhim,
    DateTime ThoiGianBatDau, DateTime ThoiGianKetThuc, int SoVe, int MaPhong, string TrangThaiPhong);

public sealed record PhongThayThe(int MaSuatChieu, int MaPhong, string TenPhong, string LoaiPhong, int SoGhe);

public sealed record LichSuXuLy(
    int MaLichSu, int MaSuatChieu, DateTime ThoiGianXuLy, string HoTen, string LoaiXuLy,
    string? TenPhongCu, string? TenPhongMoi, string? LyDo);

public sealed record DuLieuSuCo(
    IReadOnlyList<SuatSapChieu> CacSuat, IReadOnlyList<PhongThayThe> PhongThayThe,
    IReadOnlyList<LichSuXuLy> LichSu);

public sealed record KetQuaDocDuLieuSuCo(string MaKetQua, DuLieuSuCo? DuLieu = null);

public sealed record HuySuatRequest(string? LyDo);

public sealed record ChuyenPhongRequest(int MaPhongMoi, string? LyDo);

public sealed record KetQuaXuLySuCo(string MaKetQua, int SoVe = 0);

// ---------- Phòng chiếu và thiết bị (KT1, KT2) ----------
public sealed record PhongKyThuat(
    int MaPhong, string TenPhong, string LoaiPhong, string TrangThai, int SoGhe,
    DateTime? SuatKeTiep, string? PhimKeTiep, int SoSuatSapChieu);

public sealed record PhieuBaoTriPhong(
    int MaBaoTriPhong, int MaPhong, string TenPhong, string LoaiThietBi, DateTime ThoiGianBatDau, string? MoTa);

public sealed record DuLieuPhongChieu(
    IReadOnlyList<PhongKyThuat> Phong, IReadOnlyList<PhieuBaoTriPhong> PhieuDangMo);

public sealed record KetQuaDocPhongChieu(string MaKetQua, DuLieuPhongChieu? DuLieu = null);

public sealed record TrangThaiPhongRequest(string? TrangThai);

public sealed record BaoTriPhongRequest(string? LoaiThietBi, string? MoTa, DateTime? ThoiGianBatDau);

public sealed record KetQuaPhongChieu(string MaKetQua, int SoSuatSapChieu = 0);

// ---------- Bảo trì ghế (KT3, KT4) ----------
public sealed record PhongGhe(int MaPhong, string TenPhong, string LoaiPhong);

public sealed record GheKyThuat(int MaGhe, int MaPhong, string Hang, int Cot, string LoaiGhe, string TrangThai);

public sealed record PhieuBaoTriGhe(
    int? MaBaoTriGhe, int MaGhe, int MaPhong, DateTime? ThoiGianBaoHong, string? MoTa);

public sealed record DuLieuBaoTriGhe(
    IReadOnlyList<PhongGhe> Phong, IReadOnlyList<GheKyThuat> Ghe, IReadOnlyList<PhieuBaoTriGhe> PhieuDangMo);

public sealed record KetQuaDocBaoTriGhe(string MaKetQua, DuLieuBaoTriGhe? DuLieu = null);

public sealed record ThongTinGhe(
    int MaGhe, string Hang, int Cot, string LoaiGhe, string TrangThai, string TenPhong, string LoaiPhong,
    DateTime? ThoiGianBaoHong, string? MoTa, string? NguoiBaoHong);

public sealed record SuatCuaGhe(int MaSuatChieu, string TenPhim, DateTime ThoiGianBatDau, string TrangThaiGhe, int? MaVe);

public sealed record ChiTietGhe(ThongTinGhe Ghe, IReadOnlyList<SuatCuaGhe> Suat);

public sealed record KetQuaChiTietGhe(string MaKetQua, ChiTietGhe? DuLieu = null);

public sealed record BaoHongGheRequest(string? MoTa);

public sealed record VeBiAnhHuong(
    int? MaVe, int MaSuatChieu, string TenPhim, DateTime ThoiGianBatDau, string TrangThaiGhe);

public sealed record KetQuaBaoHongGhe(
    string MaKetQua, int SoSuatDaKhoa, IReadOnlyList<VeBiAnhHuong> VeBiAnhHuong);

public sealed record KetQuaHoanTatGhe(string MaKetQua, int SoSuatDaMo = 0);

public sealed record KetQuaCapNhatMoTaGhe(string MaKetQua);

// ---------- Bảng giá vé (AD2) ----------
public sealed record KetQuaDocBangGia(string MaKetQua, IReadOnlyList<DongGia> BangGia);

public sealed record ThemBangGiaRequest(
    string? LoaiPhong, string? KhungGio, string? LoaiNgay, decimal GiaVe,
    DateOnly? NgayApDung, DateOnly? NgayKetThuc);

public sealed record KetThucBangGiaRequest(DateOnly? NgayKetThuc);

public sealed record KetQuaBangGia(string MaKetQua, int? MaGia = null);
