namespace CineMax.Api.Modules.DichVu.DTOs;

public sealed record MucKhoDauKy(int MaSanPham, string TenSanPham, string DonViTinh, int? SoLuongTon);
public sealed record DongNhapTonDauKy(int MaSanPham, int? SoLuong);
public sealed record NhapTonDauKyRequest(IReadOnlyList<DongNhapTonDauKy?>? CacDong);
public sealed record KetQuaNhapTonDauKy(string MaKetQua, int SoDong = 0);
