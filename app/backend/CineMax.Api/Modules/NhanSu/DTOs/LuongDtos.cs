using System.ComponentModel.DataAnnotations;

namespace CineMax.Api.Modules.NhanSu.DTOs;

public sealed record LuuKyLuongRequest(
    [Required, Range(typeof(decimal), "0.01", "744")] decimal? GioCongChuan) : IValidatableObject
{
    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (GioCongChuan is { } gio && decimal.Round(gio, 2) != gio)
            yield return new("Giờ công chuẩn có tối đa hai chữ số thập phân.", [nameof(GioCongChuan)]);
    }
}

public sealed record LuuNghiHuongLuongRequest([Required] TimeOnly? GioBatDau, [Required] TimeOnly? GioKetThuc);
public sealed record ChotBangLuongRequest([Required, RegularExpression("^[0-9A-F]{64}$")] string PhienBan);
public sealed record MoLaiBangLuongRequest([Required, StringLength(300)] string LyDo);

public sealed record MucLuongNhanVien(
    int MaNhanVien, string HoTen, string TrangThaiNhanVien, string? HinhThucLuong, decimal LuongCoBan,
    long SoGiayLam, long SoGiayNghi, long SoGiayVuotDinhMuc, long SoGiayTangCa, decimal? TienLuong,
    decimal? TienTangCa, decimal? TienHoaHong, decimal? TongDuTinh, bool TrungGioLam,
    int SoCaChuaXacNhan, bool NghiTrungCong, bool HoaHongChuaChot)
{
    public bool CanXuLy => !TongDuTinh.HasValue || SoCaChuaXacNhan > 0 || NghiTrungCong || HoaHongChuaChot;
}

public sealed record DonNghiCuaKy(int MaDonNghiPhep, string HoTen, DateOnly NgayBatDau, DateOnly NgayKetThuc, int MaNhanVien);

public sealed record CaCanDoiChieuLuong(int MaPhanCong, int MaNhanVien, DateOnly NgayLam, int MaCa, string TenCa, bool TrungGio);

public sealed record GioNghiCuaKy(int MaDonNghiPhep, DateOnly NgayNghi, DateTime BatDau, DateTime KetThuc, bool TrungChamCong);

public sealed record LanChotLuong(
    int MaLanChot, string TenNguoiChot, DateTime ThoiGianChot,
    string? TenNguoiMoLai, DateTime? ThoiGianMoLai, string? LyDoMoLai);

public sealed record BangLuongThang(decimal? GioCongChuan, decimal? HeSoTangCa, bool KyDaKetThuc,
    int? MaLanChot, int? LanHienHanh, IReadOnlyList<LanChotLuong> LichSu, IReadOnlyList<MucLuongNhanVien> NhanVien,
    IReadOnlyList<DonNghiCuaKy> DonNghi, IReadOnlyList<GioNghiCuaKy> GioNghi,
    IReadOnlyList<CaCanDoiChieuLuong> CaCanDoiChieu, string? PhienBan = null)
{
    public bool CoTheChot => KyDaKetThuc && MaLanChot is null && HeSoTangCa.HasValue
        && NhanVien.Count > 0 && NhanVien.All(row => !row.CanXuLy);
}
