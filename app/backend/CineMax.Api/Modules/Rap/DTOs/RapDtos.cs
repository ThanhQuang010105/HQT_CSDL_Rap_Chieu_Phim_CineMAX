// =============================================================
// Phụ trách: TV1 (Rạp, Phòng, Ghế, Suất Chiếu)
// =============================================================
namespace CineMax.Api.Modules.Rap.DTOs;

public sealed record PhimLapLich(int MaPhim, string TenPhim, int ThoiLuong);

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
    string LoaiPhong, string KhungGio, string TrangThai);

public sealed record KetQuaDocLichChieu(string MaKetQua, IReadOnlyList<SuatChieuTrongNgay> CacSuat);

public sealed record TaoSuatChieuRequest(int MaPhim, int MaPhong, int MaGia, DateTime? ThoiGianBatDau);

public sealed record KetQuaTaoSuatChieu(
    string MaKetQua, int? MaSuatChieu = null, DateTime? ThoiGianKetThuc = null,
    DateTime? TrungBatDau = null, DateTime? TrungKetThuc = null);

// ---------- Sự cố suất chiếu (QL13, QL14) ----------
public sealed record SuatSapChieu(
    int MaSuatChieu, string TenPhong, string TenPhim,
    DateTime ThoiGianBatDau, DateTime ThoiGianKetThuc, int SoVe);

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
