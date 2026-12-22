namespace CineMax.Api.Modules.DichVu.DTOs;

public sealed record MucKhoKiemKe(
    int MaSanPham, string TenSanPham, string DonViTinh, string TrangThaiSanPham,
    int? MaAnhDaiDien, string? ObjectKey, int SoLuongTon, int MucTonToiThieu, byte[] PhienBan);

public sealed record KetQuaDocKhoKiemKe(string MaKetQua, IReadOnlyList<MucKhoKiemKe> CacDong);
public sealed record DongKiemKe(int MaSanPham, int? SoLuongThucTe, byte[]? PhienBan, string? GhiChu = null);
public sealed record LuuKiemKeRequest(IReadOnlyList<DongKiemKe?>? CacDong);
public sealed record KetQuaLuuKiemKe(string MaKetQua, int SoDong = 0, int SoDongChenhLech = 0);
