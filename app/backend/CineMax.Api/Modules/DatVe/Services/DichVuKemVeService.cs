using CineMax.Api.Modules.DatVe.DTOs;
using CineMax.Api.Modules.DatVe.Repositories;

namespace CineMax.Api.Modules.DatVe.Services;

public sealed class DichVuKemVeService(DichVuKemVeRepository repository)
{
    public const int SoDongToiDa = 50;
    public const int SoLuongToiDaMoiDong = 99;

    public Task<DanhMucDichVuOnlineResponse> DocDanhMucMonTheoSuatAsync(
        int maSuatChieu, CancellationToken cancellationToken)
    {
        if (maSuatChieu <= 0)
            return Task.FromResult(DanhMucDichVuOnlineResponse.Loi("KHONG_TIM_THAY_SUAT"));

        return repository.DocDanhMucMonTheoSuatAsync(maSuatChieu, cancellationToken);
    }

    public Task<KetQuaThemMonKemVe> ThemMonKemVeOnlineAsync(
        int maDatVe,
        int? maKhachHang,
        byte[]? maBiMatPhienHash,
        ThemMonKemVeRequest? request,
        CancellationToken cancellationToken)
    {
        if (maDatVe <= 0)
            return Task.FromResult(new KetQuaThemMonKemVe("KHONG_TIM_THAY_PHIEU"));

        if (maKhachHang is <= 0)
            return Task.FromResult(new KetQuaThemMonKemVe("KHONG_CO_QUYEN"));

        if (maKhachHang is null && maBiMatPhienHash is not { Length: 32 })
            return Task.FromResult(new KetQuaThemMonKemVe("KHONG_CO_QUYEN"));

        if (request?.DanhSachMon is not { Count: > 0 and <= SoDongToiDa } danhSach)
            return Task.FromResult(new KetQuaThemMonKemVe("DU_LIEU_KHONG_HOP_LE"));

        var monGop = new Dictionary<(int? MaSanPham, int? MaCombo), int>();
        foreach (var item in danhSach)
        {
            if (item is null
                || item.SoLuong is <= 0 or > SoLuongToiDaMoiDong
                || item.MaSanPham is <= 0
                || item.MaCombo is <= 0
                || (item.MaSanPham is null) == (item.MaCombo is null))
            {
                return Task.FromResult(new KetQuaThemMonKemVe("DU_LIEU_KHONG_HOP_LE"));
            }

            var key = (item.MaSanPham, item.MaCombo);
            var tongSoLuong = monGop.GetValueOrDefault(key) + item.SoLuong;
            if (tongSoLuong > SoLuongToiDaMoiDong)
                return Task.FromResult(new KetQuaThemMonKemVe("DU_LIEU_KHONG_HOP_LE"));

            monGop[key] = tongSoLuong;
        }

        var danhSachHopLe = monGop
            .Select(x => new MonKemVeItemRequest(x.Key.MaSanPham, x.Key.MaCombo, x.Value))
            .ToList();

        return repository.ThemMonKemVeOnlineAsync(
            maDatVe,
            maKhachHang,
            maKhachHang is null ? maBiMatPhienHash : null,
            danhSachHopLe,
            cancellationToken);
    }
}
