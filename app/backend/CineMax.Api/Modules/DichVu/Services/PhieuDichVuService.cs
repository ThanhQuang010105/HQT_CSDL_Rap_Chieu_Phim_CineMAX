using CineMax.Api.Modules.DichVu.DTOs;
using CineMax.Api.Modules.DichVu.Repositories;

namespace CineMax.Api.Modules.DichVu.Services
{
    public class PhieuDichVuService(PhieuDichVuRepository repository)
    {
        public Task<IReadOnlyList<MucDanhMucDichVu>> LayDanhMucAsync(int maCumRap, CancellationToken cancellationToken) =>
            repository.LayDanhMucAsync(maCumRap, cancellationToken);

        public Task<KetQuaPhieuDichVu> LapPhieuAsync(
            int maCumRap, int maNhanVien, LapPhieuRequest request, CancellationToken cancellationToken)
        {
            if (request.Mon is not { Count: > 0 } || request.Mon.Any(dong => dong is null))
                return Task.FromResult(new KetQuaPhieuDichVu(null, KetQuaPhieuDichVu.DuLieuKhongHopLe));

            return repository.LapPhieuAsync(maCumRap, maNhanVien, request.Mon, cancellationToken);
        }

        public Task<KetQuaPhieuDichVu> HuyPhieuAsync(
            int maDonHang, int maCumRap, int maNhanVien, CancellationToken cancellationToken) =>
            repository.HuyPhieuAsync(maDonHang, maCumRap, maNhanVien, cancellationToken);
    }
}
