namespace CineMax.Api.Modules.DichVu.DTOs;

public sealed record XacNhanThanhToanRequest(string? PhuongThuc, decimal SoTien);

public sealed record ThanhPhanSoanCombo(int MaSanPham, string TenSanPham, string DonViTinh, long SoLuong);

public sealed record DongPhieuDaLap(
    int MaChiTiet, string TenMon, int SoLuong, decimal DonGia, bool LaCombo,
    int? MaSanPham, int? MaCombo, string LoaiSanPham,
    IReadOnlyList<ThanhPhanSoanCombo> ThanhPhan);

public sealed record HoSoPhieuDichVu(
    int MaDonHang,
    int? MaHoaDon,
    string TenCumRap,
    string TrangThai,
    decimal TongTien,
    DateTime? NgayXuat,
    DateTime? ThoiDiemGiao,
    string? PhuongThuc,
    IReadOnlyList<DongPhieuDaLap> CacDong)
{
    public int? SoGiayConLai { get; init; }
}

public sealed record KetQuaHoSoPhieu(string MaKetQua, HoSoPhieuDichVu? Phieu = null);
