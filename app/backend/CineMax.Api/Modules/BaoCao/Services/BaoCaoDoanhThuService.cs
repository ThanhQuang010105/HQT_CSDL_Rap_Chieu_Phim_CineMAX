using CineMax.Api.Modules.BaoCao.DTOs;
using CineMax.Api.Modules.BaoCao.Repositories;

namespace CineMax.Api.Modules.BaoCao.Services;

public sealed class BaoCaoDoanhThuService(BaoCaoDoanhThuRepository repository)
{
    public async Task<(string MaKetQua, BaoCaoDoanhThuDto? DuLieu)> DocAsync(
        int maNhanVien, int maCumRap, DateOnly? tuNgay, DateOnly? denNgay, bool kemXepHang, CancellationToken cancellationToken)
    {
        if (tuNgay is not DateOnly batDau || denNgay is not DateOnly ketThuc || batDau > ketThuc)
            return ("KY_KHONG_HOP_LE", null);

        var (maKetQua, tenCumRap, cacDong, xepHang) = await repository.DocAsync(
            maNhanVien, maCumRap, batDau, ketThuc, kemXepHang, cancellationToken);
        if (maKetQua != "OK" || tenCumRap is null) return (maKetQua, null);

        var tongQuan = new TongQuanDoanhThu(cacDong.Sum(dong => dong.DoanhThuVe), cacDong.Sum(dong => dong.DoanhThuDichVu));
        return (maKetQua, new(maCumRap, tenCumRap, batDau, ketThuc, tongQuan, cacDong, xepHang));
    }
}
