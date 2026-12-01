namespace CineMax.Api.Modules.DichVu.DTOs;

public sealed record LapPhieuRequest(IReadOnlyList<DongPhieuRequest> Mon);
public sealed record DongPhieuRequest(int? MaSanPham, int? MaCombo, int SoLuong);
