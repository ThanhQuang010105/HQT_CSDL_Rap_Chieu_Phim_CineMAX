using CineMax.Api.Modules.Rap.DTOs;
using CineMax.Api.Modules.Rap.Repositories;
using CineMax.Api.Modules.Rap.Services;
using Xunit;

namespace CineMax.UnitTests.Rap;

public sealed class TaoSuatChieuServiceTests
{
    private static readonly DateTime GioHopLe = new(2030, 1, 1, 19, 0, 0, DateTimeKind.Unspecified);
    private readonly RapService service = new(new RapRepository());

    [Theory]
    [InlineData(0, 1, 1)]
    [InlineData(1, 0, 1)]
    [InlineData(1, 1, -1)]
    public Task TuChoiMaKhongHopLe(int maPhim, int maPhong, int maGia) =>
        KiemTraTuChoi(new(maPhim, maPhong, maGia, GioHopLe));

    [Fact]
    public async Task TuChoiThieuGioHoacGioKemMuiGio()
    {
        await KiemTraTuChoi(new(1, 1, 1, null));
        await KiemTraTuChoi(new(1, 1, 1, DateTime.SpecifyKind(GioHopLe, DateTimeKind.Utc)));
    }

    private async Task KiemTraTuChoi(TaoSuatChieuRequest request)
    {
        var ketQua = await service.TaoSuatChieuAsync(1, 1, request, CancellationToken.None);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", ketQua.MaKetQua);
    }
}
