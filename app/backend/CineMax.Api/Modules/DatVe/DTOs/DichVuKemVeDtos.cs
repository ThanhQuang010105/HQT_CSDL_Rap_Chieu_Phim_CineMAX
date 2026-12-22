namespace CineMax.Api.Modules.DatVe.DTOs;

public sealed record ThanhPhanComboOnlineDto(
    int MaSanPham,
    string TenSanPham,
    string DonViTinh,
    int SoLuongCan,
    int SoLuongTon,
    int MucTonToiThieu);

public sealed record MucDichVuOnlineDto(
    int? MaSanPham,
    int? MaCombo,
    string Ten,
    decimal DonGia,
    string DonViTinh,
    string LoaiSanPham,
    int SoLuongCoTheBan,
    IReadOnlyList<ThanhPhanComboOnlineDto> ThanhPhan,
    string? ObjectKey = null);

public sealed record DanhMucDichVuOnlineResponse(
    string MaKetQua,
    int? MaCumRap,
    string? TenCumRap,
    IReadOnlyList<MucDichVuOnlineDto> DanhSachMon)
{
    public static DanhMucDichVuOnlineResponse Loi(string maKetQua) =>
        new(maKetQua, null, null, []);
}

public sealed record MonKemVeItemRequest(
    int? MaSanPham = null,
    int? MaCombo = null,
    int SoLuong = 0);

public sealed record ThemMonKemVeRequest(
    IReadOnlyList<MonKemVeItemRequest>? DanhSachMon,
    bool YeuCauDangNhap = false);

public sealed record DongDichVuTrongPhieuDto(
    int MaChiTiet,
    int? MaSanPham,
    int? MaCombo,
    string TenMon,
    bool LaCombo,
    int SoLuong,
    decimal DonGia,
    decimal ThanhTien);

public sealed record DonDichVuTrongPhieuDto(
    int MaDonHang,
    string TrangThai,
    decimal TongTien,
    IReadOnlyList<DongDichVuTrongPhieuDto> DanhSachMon);

public sealed record KetQuaThemMonKemVe(
    string MaKetQua,
    ChiTietPhieuDatDto? PhieuDat = null,
    string? ChiTiet = null);
