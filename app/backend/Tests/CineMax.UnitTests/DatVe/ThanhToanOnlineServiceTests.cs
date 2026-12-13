using CineMax.Api.Core.ThanhToan;
using CineMax.Api.Modules.DatVe.DTOs;
using CineMax.Api.Modules.DatVe.Repositories;
using CineMax.Api.Modules.DatVe.Services;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace CineMax.UnitTests.DatVe;

public sealed class ThanhToanOnlineServiceTests : IDisposable
{
    private readonly DirectoryInfo folder = Directory.CreateTempSubdirectory("cinemax-f3-");
    private readonly CongThanhToanGiaLap gateway;
    private readonly ThanhToanOnlineService service;
    private readonly ThanhToanOnlineRepository repository;

    public ThanhToanOnlineServiceTests()
    {
        gateway = new CongThanhToanGiaLap(folder.FullName);
        repository = new ThanhToanOnlineRepository(gateway, NullLogger<ThanhToanOnlineRepository>.Instance);
        service = new(repository, new DatVeService(new DatVeRepository()));
    }

    public void Dispose()
    {
        gateway.Dispose();
        folder.Delete(recursive: true);
    }

    [Fact]
    public async Task TuChoiKhiKhongCoPhienHopLe()
    {
        var request = new ThanhToanOnlineRequest("QR", "GD-123");
        Assert.Equal("KHONG_CO_QUYEN", (await service.ThanhToanAsync(1, null, null, request, CancellationToken.None)).MaKetQua);
        Assert.Equal("KHONG_CO_QUYEN", (await service.ThanhToanAsync(1, null, new byte[8], request, CancellationToken.None)).MaKetQua);
        Assert.Equal("KHONG_CO_QUYEN", (await service.ThanhToanAsync(1, 0, null, request, CancellationToken.None)).MaKetQua);
    }

    [Theory]
    [InlineData("Tiền mặt", "GD-123")]
    [InlineData("QR", "")]
    [InlineData("QR", "wrong value")]
    [InlineData("QR", "012345678901234567890123456789012345678901234567890")]
    public async Task TuChoiPhuongThucHoacMaGiaoDichSai(string phuongThuc, string maGiaoDich)
    {
        var request = new ThanhToanOnlineRequest(phuongThuc, maGiaoDich);
        var result = await service.ThanhToanAsync(1, 1, null, request, CancellationToken.None);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", result.MaKetQua);
    }

    [Fact]
    public async Task DoiSoatSaiMaYeuCauKhongChanHoaDonKeTiep()
    {
        var ct = CancellationToken.None;
        var dau = new YeuCauThanhToanCong("ONLINE-1-41-20261212144500", 41, "QR", 80000m) { MaYeuCau = "YC1" };
        var sau = new YeuCauThanhToanCong("ONLINE-2-42-20261212144501", 42, "QR", 80000m) { MaYeuCau = "YC2" };
        Assert.True(await gateway.ChuanBiThuAsync(dau, ct));
        Assert.True(await gateway.ChuanBiThuAsync(sau, ct));
        // Mô phỏng dấu chờ và biên nhận không khớp. Không chốt hóa đơn này.
        await gateway.ThuTienAsync(dau with { MaYeuCau = "YC-KHAC" }, ct);
        await Assert.ThrowsAsync<InvalidDataException>(() => gateway.DoiSoatDangThuAsync(41, ct));

        await repository.ThuLaiAsync(ct);

        Assert.Equal(41, Assert.Single(await gateway.LayHoaDonDangThuAsync(ct)));
        Assert.Equal(41, Assert.Single(await gateway.LayGiaoDichChoXuLyAsync(ct)).MaHoaDon);
        Assert.False(await gateway.CoKhoanThuChoAsync(sau.MaThamChieu, ct));
    }

    [Fact]
    public async Task JobVanTonTrongLenhDungMayChu()
    {
        using var dung = new CancellationTokenSource();
        dung.Cancel();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => repository.ThuLaiAsync(dung.Token));
    }
}
