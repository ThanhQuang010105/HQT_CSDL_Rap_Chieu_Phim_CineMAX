using CineMax.Api.Modules.DichVu.DTOs;
using CineMax.Api.Modules.DichVu.Repositories;
using CineMax.Api.Modules.DichVu.Services;
using Xunit;

namespace CineMax.UnitTests.DichVu;

public sealed class KiemKeServiceTests
{
    private readonly KhoService service = new(new KhoRepository());

    [Fact]
    public async Task TuChoiDanhSachThieuRongHoacCoDongNull()
    {
        await KiemTraTuChoi(new(null));
        await KiemTraTuChoi(new([]));
        await KiemTraTuChoi(new([null]));
    }

    [Theory]
    [InlineData(0, 1)]
    [InlineData(-1, 1)]
    [InlineData(1, null)]
    [InlineData(1, -1)]
    public Task TuChoiMaHoacSoDemKhongHopLe(int maSanPham, int? soLuong) =>
        KiemTraTuChoi(new([new(maSanPham, soLuong, new byte[8])]));

    [Theory]
    [InlineData(null)]
    [InlineData(0)]
    [InlineData(7)]
    [InlineData(9)]
    public Task PhaiGuiDungPhienBanTamByte(int? doDai) =>
        KiemTraTuChoi(new([new(1, 0, doDai.HasValue ? new byte[doDai.Value] : null)]));

    [Fact]
    public Task MoiSanPhamChiDuocXuatHienMotLan() =>
        KiemTraTuChoi(new([new(1, 0, new byte[8]), new(1, 10, new byte[8])]));

    [Fact]
    public Task GhiChuToiDaBaTramKyTu() =>
        KiemTraTuChoi(new([new(1, 0, new byte[8], new string('a', 301))]));

    private async Task KiemTraTuChoi(LuuKiemKeRequest request)
    {
        var result = await service.LuuKiemKeAsync(1, 1, request, CancellationToken.None);
        Assert.Equal(new KetQuaLuuKiemKe("DU_LIEU_KHONG_HOP_LE"), result);
    }
}
