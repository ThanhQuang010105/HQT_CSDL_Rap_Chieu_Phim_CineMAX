using CineMax.Api.Modules.DatVe.DTOs;
using CineMax.Api.Modules.DatVe.Repositories;
using CineMax.Api.Modules.DatVe.Services;
using Xunit;

namespace CineMax.UnitTests.DatVe;

public sealed class DichVuKemVeServiceTests
{
    private readonly DichVuKemVeService service = new(new DichVuKemVeRepository());

    [Theory]
    [InlineData(0)]
    [InlineData(-4)]
    public async Task TuChoiDocDanhMucKhiMaSuatChieuKhongHopLe(int maSuatChieu)
    {
        var ketQua = await service.DocDanhMucMonTheoSuatAsync(maSuatChieu, CancellationToken.None);
        Assert.Equal("KHONG_TIM_THAY_SUAT", ketQua.MaKetQua);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public async Task TuChoiThemMonKhiMaDatVeKhongHopLe(int maDatVe)
    {
        var req = new ThemMonKemVeRequest([new MonKemVeItemRequest(MaSanPham: 1, SoLuong: 1)]);
        var ketQua = await service.ThemMonKemVeOnlineAsync(maDatVe, 1, null, req, CancellationToken.None);
        Assert.Equal("KHONG_TIM_THAY_PHIEU", ketQua.MaKetQua);
    }

    [Fact]
    public async Task TuChoiThemMonKhiThieuHoacSaiXacThucPhien()
    {
        var req = new ThemMonKemVeRequest([new MonKemVeItemRequest(MaSanPham: 1, SoLuong: 1)]);

        var khongCoPhien = await service.ThemMonKemVeOnlineAsync(10, null, null, req, CancellationToken.None);
        var tokenSaiDoDai = await service.ThemMonKemVeOnlineAsync(10, null, new byte[8], req, CancellationToken.None);
        var maKhachAm = await service.ThemMonKemVeOnlineAsync(10, 0, null, req, CancellationToken.None);

        Assert.Equal("KHONG_CO_QUYEN", khongCoPhien.MaKetQua);
        Assert.Equal("KHONG_CO_QUYEN", tokenSaiDoDai.MaKetQua);
        Assert.Equal("KHONG_CO_QUYEN", maKhachAm.MaKetQua);
    }

    [Fact]
    public async Task TuChoiDanhSachMonRongVuotGioiHanHoacSaiXor()
    {
        var thieuRequest = await service.ThemMonKemVeOnlineAsync(10, 1, null, null, CancellationToken.None);
        var danhSachRong = await service.ThemMonKemVeOnlineAsync(10, 1, null, new ThemMonKemVeRequest([]), CancellationToken.None);
        var caHaiNull = await service.ThemMonKemVeOnlineAsync(10, 1, null, new ThemMonKemVeRequest([new MonKemVeItemRequest(null, null, 1)]), CancellationToken.None);
        var caHaiCo = await service.ThemMonKemVeOnlineAsync(10, 1, null, new MonKemVeItemRequest(1, 1, 1) is var m ? new ThemMonKemVeRequest([m]) : null, CancellationToken.None);
        var maAm = await service.ThemMonKemVeOnlineAsync(10, 1, null, new ThemMonKemVeRequest([new MonKemVeItemRequest(MaSanPham: 0, SoLuong: 1)]), CancellationToken.None);
        var quaNhieuDong = await service.ThemMonKemVeOnlineAsync(
            10,
            1,
            null,
            new ThemMonKemVeRequest(Enumerable.Range(1, 51).Select(i => new MonKemVeItemRequest(MaSanPham: i, SoLuong: 1)).ToList()),
            CancellationToken.None);

        Assert.Equal("DU_LIEU_KHONG_HOP_LE", thieuRequest.MaKetQua);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", danhSachRong.MaKetQua);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", caHaiNull.MaKetQua);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", caHaiCo.MaKetQua);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", maAm.MaKetQua);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", quaNhieuDong.MaKetQua);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-2)]
    [InlineData(100)]
    public async Task TuChoiSoLuongBienKhongHopLe(int soLuong)
    {
        var req = new ThemMonKemVeRequest([new MonKemVeItemRequest(MaSanPham: 1, SoLuong: soLuong)]);
        var ketQua = await service.ThemMonKemVeOnlineAsync(10, 1, null, req, CancellationToken.None);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", ketQua.MaKetQua);
    }

    [Fact]
    public async Task TuChoiKhiGopDongTrungVuot99Phan()
    {
        var req = new ThemMonKemVeRequest([
            new MonKemVeItemRequest(MaSanPham: 1, SoLuong: 60),
            new MonKemVeItemRequest(MaSanPham: 1, SoLuong: 40),
        ]);
        var ketQua = await service.ThemMonKemVeOnlineAsync(10, 1, null, req, CancellationToken.None);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", ketQua.MaKetQua);
    }
}
