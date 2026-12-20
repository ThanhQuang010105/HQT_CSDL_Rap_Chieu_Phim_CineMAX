namespace CineMax.Api.Modules.DatVe.DTOs;

public sealed record TaoDonMonOnlineRequest(int MaCumRap, Guid MaYeuCau, IReadOnlyList<MonKemVeItemRequest?>? DanhSachMon, bool YeuCauDangNhap = false);
public sealed record MonDaDatDto(int? MaSanPham, int? MaCombo, string Ten, int SoLuong, decimal DonGia, decimal ThanhTien);
public sealed record HoanMonOnlineDto(string MaGiaoDich, decimal SoTienDaThu, string PhuongThuc, string TrangThai, DateTime ThoiGianTiepNhan, DateTime? ThoiGianHoan);
public sealed record DonMonOnlineDto(int MaDonHang, int MaHoaDon, int MaCumRap, string TenCumRap,
    string TrangThai, decimal TongTien, DateTime ThoiGianDat, DateTime ThoiGianHetHan, string? LyDoHuy,
    DateTime ThoiGianMayChu, DateTime NgayLap, IReadOnlyList<MonDaDatDto> DanhSachMon, IReadOnlyList<HoanMonOnlineDto> HoanTien)
{
    public bool ChoDoiSoat { get; init; }
    public string? MaYeuCauThanhToan { get; init; }
    public string? PhuongThucThanhToan { get; init; }
    public int? MaKhachHang { get; init; }
    public string? TenKhachHang { get; init; }
    public string? DienThoai { get; init; }
    public string? Email { get; init; }
}
public sealed record KetQuaDonMonOnline(string MaKetQua, DonMonOnlineDto? DonHang = null, bool ChoDoiSoat = false);
