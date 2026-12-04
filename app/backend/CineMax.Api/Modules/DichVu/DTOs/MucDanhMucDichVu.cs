namespace CineMax.Api.Modules.DichVu.DTOs;

public sealed record MucDanhMucDichVu(
    int? MaSanPham,
    int? MaCombo,
    string Ten,
    decimal DonGia,
    string DonViTinh,
    int SoLuongCoTheBan,
    IReadOnlyList<ThanhPhanCombo> ThanhPhan);

public sealed record ThanhPhanCombo(
    int MaSanPham,
    string TenSanPham,
    string DonViTinh,
    int SoLuongCan,
    int SoLuongTon);
