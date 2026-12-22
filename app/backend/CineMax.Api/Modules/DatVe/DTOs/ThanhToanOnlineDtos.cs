namespace CineMax.Api.Modules.DatVe.DTOs;

public sealed record ThanhToanOnlineRequest(
    string? PhuongThuc,
    string? MaYeuCau,
    bool YeuCauDangNhap = false);

public sealed record KetQuaThanhToanOnline(
    string MaKetQua,
    int? MaThanhToan = null,
    ChiTietPhieuDatDto? PhieuDat = null,
    bool ChoDoiSoat = false);

public sealed record VeDaXuatTomTat(int MaDatVe, int MaHoaDon, string TenPhim, DateTime ThoiGianBatDau);
