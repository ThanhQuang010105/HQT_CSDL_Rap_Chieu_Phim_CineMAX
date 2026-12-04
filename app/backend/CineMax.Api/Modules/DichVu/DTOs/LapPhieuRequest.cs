namespace CineMax.Api.Modules.DichVu.DTOs;

public sealed record LapPhieuRequest(IReadOnlyList<DongPhieuRequest> Mon);
public sealed record DongPhieuRequest(int? MaSanPham, int? MaCombo, int SoLuong);

public sealed record KetQuaPhieuDichVu(int? MaDonHang, string MaKetQua)
{
    public const string DuLieuKhongHopLe = "DU_LIEU_KHONG_HOP_LE";
}
