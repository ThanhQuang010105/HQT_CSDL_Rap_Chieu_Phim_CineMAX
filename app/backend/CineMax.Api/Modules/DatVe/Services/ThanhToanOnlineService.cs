using CineMax.Api.Modules.DatVe.DTOs;
using CineMax.Api.Modules.DatVe.Repositories;

namespace CineMax.Api.Modules.DatVe.Services;

public sealed class ThanhToanOnlineService(ThanhToanOnlineRepository repository, DatVeService datVeService)
{
    public async Task<KetQuaThanhToanOnline> ThanhToanAsync(
        int maDatVe, int? maKhachHang, byte[]? tokenHash,
        ThanhToanOnlineRequest? request, CancellationToken cancellationToken)
    {
        if (maDatVe <= 0 || maKhachHang is <= 0 || (maKhachHang is null && tokenHash is not { Length: 32 }))
            return new KetQuaThanhToanOnline("KHONG_CO_QUYEN");

        var phuongThuc = request?.PhuongThuc?.Trim();
        var maYeuCau = request?.MaYeuCau?.Trim();
        if (phuongThuc is not ("Ví điện tử" or "Thẻ" or "QR") ||
            string.IsNullOrEmpty(maYeuCau) || maYeuCau.Length > 50 ||
            !maYeuCau.All(c => char.IsAsciiLetterOrDigit(c) || c is '-' or '_'))
            return new KetQuaThanhToanOnline("DU_LIEU_KHONG_HOP_LE");

        var ketQua = await repository.ThanhToanAsync(
            maDatVe, maKhachHang, maKhachHang is null ? tokenHash : null,
            phuongThuc, maYeuCau, cancellationToken);

        if (ketQua.MaKetQua is not ("OK" or "DA_GHI_NHAN"))
            return ketQua;

        var chiTiet = await datVeService.DocChiTietPhieuDatAsync(
            maDatVe, maKhachHang, maKhachHang is null ? tokenHash : null, cancellationToken);
        if (chiTiet.MaKetQua != "OK" || chiTiet.PhieuDat is null)
            return new KetQuaThanhToanOnline(chiTiet.MaKetQua, ketQua.MaThanhToan);

        return ketQua with { PhieuDat = chiTiet.PhieuDat };
    }
}
