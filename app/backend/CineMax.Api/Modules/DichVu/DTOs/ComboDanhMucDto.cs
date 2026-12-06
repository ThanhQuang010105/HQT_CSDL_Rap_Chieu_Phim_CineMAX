using System.Globalization;

namespace CineMax.Api.Modules.DichVu.DTOs;

public sealed record ComboDanhMucDto(
    int MaCombo,
    string TenCombo,
    decimal GiaCombo,
    string? MoTa,
    string TrangThai,
    int? MaAnhDaiDien,
    string? ObjectKey,
    IReadOnlyList<ThanhPhanComboDto> ThanhPhan)
{
    public string GiaComboVanBan => GiaCombo.ToString(CultureInfo.InvariantCulture);
}

public sealed record ThanhPhanComboDto(int MaSanPham, string TenSanPham, string DonViTinh, int SoLuong);
