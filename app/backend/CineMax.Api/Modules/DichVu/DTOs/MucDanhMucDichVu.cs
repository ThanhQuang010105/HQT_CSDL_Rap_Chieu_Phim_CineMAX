namespace CineMax.Api.Modules.DichVu.DTOs;

public sealed record MucDanhMucDichVu(
    int? MaSanPham,
    int? MaCombo,
    string Ten,
    decimal DonGia,
    string DonViTinh,
    string LoaiSanPham,
    int SoLuongCoTheBan,
    int? MucTonToiThieu,
    IReadOnlyList<ThanhPhanCombo> ThanhPhan,
    string? ObjectKey = null);

public sealed record ThanhPhanCombo(
    int MaSanPham,
    string TenSanPham,
    string DonViTinh,
    int SoLuongCan,
    int SoLuongTon,
    int MucTonToiThieu);
