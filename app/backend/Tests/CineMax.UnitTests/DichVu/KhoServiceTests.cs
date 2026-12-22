using CineMax.Api.Modules.DichVu.DTOs;
using CineMax.Api.Modules.DichVu.Repositories;
using CineMax.Api.Modules.DichVu.Services;
using Xunit;

namespace CineMax.UnitTests.DichVu;

public sealed class KhoServiceTests
{
    private readonly KhoService service = new(new KhoRepository());

    [Theory]
    [InlineData(0, 1)]
    [InlineData(-1, 1)]
    [InlineData(1, null)]
    [InlineData(1, -1)]
    public Task TuChoiDongNhapSai(int maSanPham, int? soLuong) =>
        KiemTraTuChoi(new([new(maSanPham, soLuong)]));

    [Fact]
    public async Task TuChoiDanhSachRongHoacThieu()
    {
        await KiemTraTuChoi(new(null));
        await KiemTraTuChoi(new([]));
    }

    [Fact]
    public Task TuChoiDongNull() =>
        KiemTraTuChoi(new([new(1, 0), null]));

    [Fact]
    public Task TuChoiTrungSanPham() =>
        KiemTraTuChoi(new([new(1, 0), new(1, 10)]));

    private async Task KiemTraTuChoi(NhapTonDauKyRequest request)
    {
        var result = await service.NhapDauKyAsync(1, 1, request, CancellationToken.None);
        Assert.Equal(new KetQuaNhapTonDauKy("DU_LIEU_KHONG_HOP_LE"), result);
    }
}
