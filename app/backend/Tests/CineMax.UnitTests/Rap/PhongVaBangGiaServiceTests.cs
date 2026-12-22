using CineMax.Api.Modules.Rap.Repositories;
using CineMax.Api.Modules.Rap.Services;
using Xunit;

namespace CineMax.UnitTests.Rap;

public sealed class PhongVaBangGiaServiceTests
{
    private readonly RapService service = new(new RapRepository());

    [Theory]
    [InlineData(0, "Bảo trì")]
    [InlineData(1, "Đóng cửa")]
    [InlineData(1, null)]
    public async Task TuChoiTrangThaiPhongSai(int maPhong, string? trangThai)
    {
        var ketQua = await service.CapNhatTrangThaiPhongAsync(1, 1, maPhong, new(trangThai), CancellationToken.None);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", ketQua.MaKetQua);
    }

    [Theory]
    [InlineData("   ", "Mất hình")]
    [InlineData(null, null)]
    public async Task TuChoiPhieuBaoTriThieuThietBi(string? thietBi, string? moTa)
    {
        var ketQua = await service.GhiBaoTriPhongAsync(1, 1, 1, new(thietBi, moTa, null), CancellationToken.None);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", ketQua.MaKetQua);
    }

    [Theory]
    [InlineData("4D", "Suất tối", "Lễ", 90000)]
    [InlineData("3D", "Suất khuya", "Lễ", 90000)]
    [InlineData("3D", "Suất tối", "Tết", 90000)]
    [InlineData("3D", "Suất tối", "Lễ", 0)]
    public async Task TuChoiDongGiaSai(string loaiPhong, string khungGio, string loaiNgay, int giaVe)
    {
        var ketQua = await service.ThemBangGiaAsync(
            1, new(loaiPhong, khungGio, loaiNgay, giaVe, new DateOnly(2027, 1, 1), null), CancellationToken.None);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", ketQua.MaKetQua);
    }

    [Fact]
    public async Task TuChoiNgayKetThucTruocNgayApDung()
    {
        var ketQua = await service.ThemBangGiaAsync(
            1, new("3D", "Suất tối", "Lễ", 90000, new DateOnly(2027, 1, 2), new DateOnly(2027, 1, 1)), CancellationToken.None);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", ketQua.MaKetQua);
    }
}
