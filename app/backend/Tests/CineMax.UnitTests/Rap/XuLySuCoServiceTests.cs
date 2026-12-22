using CineMax.Api.Modules.Rap.Repositories;
using CineMax.Api.Modules.Rap.Services;
using Xunit;

namespace CineMax.UnitTests.Rap;

public sealed class XuLySuCoServiceTests
{
    private readonly RapService service = new(new RapRepository());

    [Theory]
    [InlineData(1, null)]
    [InlineData(1, "   ")]
    [InlineData(0, "Mất điện")]
    public async Task HuySuatTuChoiDuLieuThieu(int maSuatChieu, string? lyDo)
    {
        var ketQua = await service.HuySuatAsync(1, 1, maSuatChieu, new(lyDo), CancellationToken.None);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", ketQua.MaKetQua);
    }

    [Theory]
    [InlineData(0, 2, "Máy chiếu hỏng")]
    [InlineData(1, 0, "Máy chiếu hỏng")]
    [InlineData(1, 2, "")]
    public async Task ChuyenPhongTuChoiDuLieuThieu(int maSuatChieu, int maPhongMoi, string lyDo)
    {
        var ketQua = await service.ChuyenPhongAsync(1, 1, maSuatChieu, new(maPhongMoi, lyDo), CancellationToken.None);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", ketQua.MaKetQua);
    }

    [Fact]
    public async Task TuChoiLyDoDaiHon300KyTu()
    {
        var ketQua = await service.HuySuatAsync(1, 1, 1, new(new string('a', 301)), CancellationToken.None);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", ketQua.MaKetQua);
    }
}
