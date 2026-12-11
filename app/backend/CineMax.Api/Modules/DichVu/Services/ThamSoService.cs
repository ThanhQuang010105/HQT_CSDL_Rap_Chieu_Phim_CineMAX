// Khoảng hợp lệ của từng tham số nằm trong dv.sp_CapNhatThamSo.
using CineMax.Api.Modules.DichVu.DTOs;
using CineMax.Api.Modules.DichVu.Repositories;

namespace CineMax.Api.Modules.DichVu.Services;

public sealed class ThamSoService(ThamSoRepository repository)
{
    public Task<KetQuaDocThamSo> DocAsync(int maNhanVien, CancellationToken cancellationToken) =>
        repository.DocAsync(maNhanVien, cancellationToken);

    public Task<string> CapNhatAsync(
        int maNhanVien, string tenThamSo, decimal? giaTri, CancellationToken cancellationToken)
    {
        // THAM_SO_HE_THONG.TenThamSo là VARCHAR(50); chặn số quá lớn trước khi ép sang DECIMAL(28,10).
        if (tenThamSo is not { Length: > 0 and <= 50 })
            return Task.FromResult("KHONG_TIM_THAY_THAM_SO");
        if (giaTri is not { } so || so < 0 || so > 1_000_000_000m)
            return Task.FromResult("GIA_TRI_KHONG_HOP_LE");

        return repository.CapNhatAsync(maNhanVien, tenThamSo, so, cancellationToken);
    }
}
