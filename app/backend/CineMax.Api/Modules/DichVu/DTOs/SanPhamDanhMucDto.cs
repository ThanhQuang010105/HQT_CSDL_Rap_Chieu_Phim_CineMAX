using System.Globalization;

namespace CineMax.Api.Modules.DichVu.DTOs;

public sealed record SanPhamDanhMucDto(
    int MaSanPham,
    string MaHienThi,
    string TenSanPham,
    string LoaiSanPham,
    string DonViTinh,
    decimal DonGia,
    string TrangThai,
    int? MaAnhDaiDien,
    string? ObjectKey,
    int SoComboDangBan)
{
    public string DonGiaVanBan => DonGia.ToString(CultureInfo.InvariantCulture);
}
