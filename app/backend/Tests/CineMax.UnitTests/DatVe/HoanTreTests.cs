using CineMax.Api.Core.ThanhToan;
using CineMax.Api.Modules.DatVe.DTOs;
using CineMax.Api.Modules.DatVe.Services;
using Xunit;

namespace CineMax.UnitTests.DatVe;

public sealed class HoanTreTests
{
    [Fact]
    public async Task HoanTreDoiChieuThuChongTrungVaKhoiDongLai()
    {
        var folder = Path.Combine(Path.GetTempPath(), "cinemax-late-refund-" + Guid.NewGuid().ToString("N"));
        try
        {
            using var gateway = new CongThanhToanGiaLap(folder);
            var charge = await gateway.ThuTienAsync(new("LATE-1", 42, "QR", 180000), default);
            using var refund = new CongHoanVeGiaLap(gateway, folder);
            await Assert.ThrowsAsync<InvalidDataException>(() => refund.HoanTreAsync(charge.MaGiaoDich, 43, "QR", 180000, default));
            await Assert.ThrowsAsync<InvalidDataException>(() => refund.HoanTreAsync(charge.MaGiaoDich, 42, "Thẻ", 180000, default));
            await Assert.ThrowsAsync<InvalidDataException>(() => refund.HoanTreAsync(charge.MaGiaoDich, 42, "QR", 1, default));
            var results = await Task.WhenAll(Enumerable.Range(0, 5).Select(_ => refund.HoanTreAsync(charge.MaGiaoDich, 42, "QR", 180000, default)));
            Assert.All(results, value => Assert.Equal(results[0], value));
            using var restarted = new CongHoanVeGiaLap(gateway, folder);
            Assert.Equal(results[0], await restarted.HoanTreAsync(charge.MaGiaoDich, 42, "QR", 180000, default));
            Assert.Single(System.Text.Json.JsonDocument.Parse(await File.ReadAllTextAsync(Path.Combine(folder, "hoan-ve.json"))).RootElement.EnumerateArray());
        }
        finally { if (Directory.Exists(folder)) Directory.Delete(folder, true); }
    }

    [Fact]
    public async Task KhongHoanTreTrungVoiKhoanHoanVeDaCo()
    {
        var folder = Path.Combine(Path.GetTempPath(), "cinemax-refund-conflict-" + Guid.NewGuid().ToString("N"));
        try
        {
            using var gateway = new CongThanhToanGiaLap(folder);
            var date = new DateTime(2026, 12, 1);
            var reference = ThamChieuPhieu.Online(7, 42, date);
            var charge = await gateway.ThuTienAsync(new(reference, 42, "QR", 180000), default);
            using var refund = new CongHoanVeGiaLap(gateway, folder);
            var original = new KhoanThuVe(7, 42, date, 1, charge.MaGiaoDich, "QR", 180000);
            await refund.HoanAsync(new(original, 1, 90000), default);
            await Assert.ThrowsAsync<InvalidDataException>(() => refund.HoanTreAsync(charge.MaGiaoDich, 42, "QR", 180000, default));
            var other = await gateway.ThuTienAsync(new(ThamChieuPhieu.Online(8, 43, date), 43, "QR", 100000), default);
            await refund.HoanTreAsync(other.MaGiaoDich, 43, "QR", 100000, default);
            await Assert.ThrowsAsync<InvalidDataException>(() => refund.HoanAsync(
                new(new(8, 43, date, 2, other.MaGiaoDich, "QR", 100000), 2, 1000), default));
        }
        finally { if (Directory.Exists(folder)) Directory.Delete(folder, true); }
    }
}
