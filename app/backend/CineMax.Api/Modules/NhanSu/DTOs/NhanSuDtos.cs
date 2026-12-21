using System.ComponentModel.DataAnnotations;

namespace CineMax.Api.Modules.NhanSu.DTOs;

public sealed record LuuHoSoNhanVienRequest(
    [Required, StringLength(100)] string HoTen,
    [Required] DateOnly? NgaySinh,
    [Required, StringLength(5)] string GioiTinh,
    [Required, RegularExpression("[0-9]{9}([0-9]{3})?")] string CmndCccd,
    [Required, RegularExpression("0[0-9]{9}")] string DienThoai,
    [Required, StringLength(30)] string LoaiNV,
    [Required, Range(typeof(decimal), "0.01", "9999999999999999.99")] decimal? LuongCoBan,
    [StringLength(200)] string? DiaChi,
    [StringLength(50)] string? ChucVu,
    [Required, StringLength(20)] string TrangThai = "Đang làm",
    string[]? ViTri = null,
    [RegularExpression("Full-time|Part-time")] string? LoaiHinhLamViec = null,
    [RegularExpression("Theo tháng|Theo giờ")] string? HinhThucLuong = null);

public sealed record LuuPhanCongCaRequest(
    [Required] int[] DanhSachDaTai,
    [Required] int[] DanhSachNhanVien,
    ViTriPhanCaNhap[]? ViTri = null);

public sealed record ViTriPhanCaNhap([Range(1, int.MaxValue)] int MaNhanVien,
    [Required, StringLength(20)] string MaViTri, [StringLength(20)] string? MaViTriDaTai);

public sealed record XuLyDonNghiPhepRequest([Required] bool? ChapNhan);

public sealed record MucNhanVien(int MaNhanVien, string HoTen, string LoaiNV, string? ChucVu, string TrangThai,
    string? LoaiHinhLamViec, string? HinhThucLuong);

public sealed record HoSoNhanVien(
    int MaNhanVien, int MaCumRapQuanLy, string HoTen, DateOnly NgaySinh, string GioiTinh, string CmndCccd,
    string? DiaChi, string DienThoai, string LoaiNV, string? ChucVu, decimal LuongCoBan, string TrangThai,
    string? LoaiHinhLamViec, string? HinhThucLuong)
{
    public bool CoTheSuaLuong { get; init; }
}

public sealed record CaLam(int MaCa, string TenCa, string LoaiCa, TimeOnly GioBatDau, TimeOnly GioKetThuc,
    short NghiTuPhut, short SoPhutNghi);

public sealed record PhanCongCa(
    int MaPhanCong, int MaCa, DateOnly NgayLam, int MaNhanVien, string HoTen, string LoaiNV,
    string TrangThai, int? NguoiPhanCa, string TenNguoiPhanCa, DateTime NgayPhanCong, string? MaViTri, string? TenViTri);

public sealed record LichPhanCa(IReadOnlyList<CaLam> CacCa, IReadOnlyList<PhanCongCa> PhanCong, bool DaLapTuDong);

public sealed record UngVienPhanCa(
    int MaNhanVien, string HoTen, string LoaiNV, string MaTrangThai,
    string? TenCumRapTrung, DateTime? BatDauXungDot, DateTime? KetThucXungDot);

public sealed record ViTriUngVien(int MaNhanVien, string MaViTri, string TenViTri);

public sealed record DanhSachUngVienPhanCa(DateTime BatDau, DateTime KetThuc,
    IReadOnlyList<UngVienPhanCa> NhanVien, IReadOnlyList<ViTriUngVien> ViTri);

public sealed record XungDotPhanCa(
    int MaNhanVien, string MaLyDo, string? TenCumRapTrung, DateTime? BatDauXungDot, DateTime? KetThucXungDot);

public sealed record KetQuaLuuPhanCongCa(int SoDongThayDoi, IReadOnlyList<XungDotPhanCa> XungDot);

public sealed record DonNghiPhep(
    int MaDonNghiPhep, int MaNhanVien, string HoTen, string LoaiNV, DateOnly NgayBatDau, DateOnly NgayKetThuc,
    string? LyDo, string TrangThaiDuyet, int? MaNguoiDuyet, string? TenNguoiDuyet, DateTime? NgayDuyet);

public sealed record KetQuaXuLyDonNghiPhep(int MaDonNghiPhep, string TrangThaiDuyet, DateTime NgayDuyet);
