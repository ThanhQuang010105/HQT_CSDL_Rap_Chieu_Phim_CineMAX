using CineMax.Api.Core.ThanhToan;
using CineMax.Api.Modules.DatVe.DTOs;
using CineMax.Api.Modules.DatVe.Repositories;
using CineMax.Api.Modules.DatVe.Services;
using Xunit;

namespace CineMax.UnitTests.DatVe;

public sealed class ThanhToanOnlineServiceTests : IDisposable
{
    private readonly DirectoryInfo folder = Directory.CreateTempSubdirectory("cinemax-f3-");
    private readonly CongThanhToanGiaLap gateway;
    private readonly ThanhToanOnlineService service;

    public ThanhToanOnlineServiceTests()
    {
        gateway = new CongThanhToanGiaLap(folder.FullName);
        service = new(new ThanhToanOnlineRepository(gateway), new DatVeService(new DatVeRepository()));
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
}
