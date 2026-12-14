using CineMax.Api.Modules.DatVe.Repositories;

namespace CineMax.Api.Modules.DatVe.Services;

public sealed class HuyPhieuOnlineService(HuyPhieuOnlineRepository repository)
{
    public Task<string> HuyAsync(int maDatVe, int? maKhachHang, byte[]? token, bool moPhongHetHan, CancellationToken cancellationToken)
    {
        if (maDatVe <= 0 || maKhachHang is <= 0 || (maKhachHang is null && token is not { Length: 32 }))
            return Task.FromResult("KHONG_CO_QUYEN");
        return repository.HuyAsync(maDatVe, maKhachHang, maKhachHang is null ? token : null, moPhongHetHan, cancellationToken);
    }
}
