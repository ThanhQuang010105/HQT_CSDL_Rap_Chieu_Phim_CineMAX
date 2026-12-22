using CineMax.Api.Modules.DichVu.DTOs;
using CineMax.Api.Modules.DichVu.Repositories;

namespace CineMax.Api.Modules.DichVu.Services;

public sealed class KhoService(KhoRepository repository)
{
    public Task<KetQuaDocKhoKiemKe> DocKhoKiemKeAsync(
        int maCumRap, int maNhanVien, CancellationToken cancellationToken) =>
        repository.DocKhoKiemKeAsync(maCumRap, maNhanVien, cancellationToken);

    public Task<KetQuaLuuKiemKe> LuuKiemKeAsync(
        int maCumRap, int maNhanVien, LuuKiemKeRequest request, CancellationToken cancellationToken)
    {
        var cacDong = request.CacDong;
        if (cacDong is not { Count: > 0 } ||
            cacDong.Any(dong => dong is not { MaSanPham: > 0, SoLuongThucTe: >= 0, PhienBan.Length: 8 }
                || dong.GhiChu?.Length > 300) ||
            cacDong.Select(dong => dong!.MaSanPham).Distinct().Count() != cacDong.Count)
            return Task.FromResult(new KetQuaLuuKiemKe("DU_LIEU_KHONG_HOP_LE"));

        return repository.LuuKiemKeAsync(maCumRap, maNhanVien, cacDong.OfType<DongKiemKe>().ToArray(), cancellationToken);
    }

    public Task<string> CapNhatMucTonToiThieuAsync(
        int maSanPham, int maCumRap, int maNhanVien, CapNhatMucTonToiThieuRequest request, CancellationToken cancellationToken) =>
        request.MucTonToiThieu is >= 0
            ? repository.CapNhatMucTonToiThieuAsync(maSanPham, maCumRap, maNhanVien, request.MucTonToiThieu.Value, cancellationToken)
            : Task.FromResult("DU_LIEU_KHONG_HOP_LE");

    public Task<IReadOnlyList<MucKhoDauKy>> DocKhoAsync(int maCumRap, bool nhapDauKy, CancellationToken cancellationToken) =>
        repository.DocKhoAsync(maCumRap, nhapDauKy, cancellationToken);

    public Task<KetQuaNhapTonDauKy> NhapDauKyAsync(
        int maCumRap, int maNhanVien, NhapTonDauKyRequest request, CancellationToken cancellationToken)
    {
        var cacDong = request.CacDong;
        if (cacDong is not { Count: > 0 } ||
            cacDong.Any(dong => dong is not { MaSanPham: > 0, SoLuong: >= 0 }) ||
            cacDong.Select(dong => dong!.MaSanPham).Distinct().Count() != cacDong.Count)
            return Task.FromResult(new KetQuaNhapTonDauKy("DU_LIEU_KHONG_HOP_LE"));
        return repository.NhapDauKyAsync(maCumRap, maNhanVien, cacDong.OfType<DongNhapTonDauKy>().ToArray(), cancellationToken);
    }
}
