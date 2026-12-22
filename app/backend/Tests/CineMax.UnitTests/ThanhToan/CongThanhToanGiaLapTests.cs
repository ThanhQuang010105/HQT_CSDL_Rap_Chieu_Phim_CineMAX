using System.Text.RegularExpressions;
using CineMax.Api.Core.ThanhToan;
using Xunit;

namespace CineMax.UnitTests.ThanhToan;

// Cổng thanh toán giả lập dùng chung: mỗi test một thư mục dữ liệu tạm riêng.
public sealed class CongThanhToanGiaLapTests : IDisposable
{
    private readonly string _thuMuc = Path.Combine(Path.GetTempPath(), "cinemax-test-cong", Guid.NewGuid().ToString("N"));
    private readonly List<CongThanhToanGiaLap> _cacCong = [];

    public void Dispose()
    {
        foreach (var cong in _cacCong) cong.Dispose();
        if (Directory.Exists(_thuMuc)) Directory.Delete(_thuMuc, recursive: true);
    }

    private CongThanhToanGiaLap TaoCong()
    {
        var cong = new CongThanhToanGiaLap(_thuMuc);
        _cacCong.Add(cong);
        return cong;
    }

    private static YeuCauThanhToanCong YeuCau(string thamChieu = "QUAY-QR-HD-42", int? maHoaDon = 42,
        string phuongThuc = PhuongThucCong.QR, decimal soTien = 180000m) => new(thamChieu, maHoaDon, phuongThuc, soTien);

    [Fact]
    public async Task DungTruocThuGiuChanQuaKhoiDongLaiDoiSoatKhongTuThu()
    {
        var yc = YeuCau("ONLINE-1-42-20261212144500") with { MaYeuCau = "YC1" };
        var ct = CancellationToken.None;
        Assert.True(await TaoCong().ChuanBiThuAsync(yc, ct));

        var moi = TaoCong();
        Assert.True(await moi.CoKhoanThuChoAsync(yc.MaThamChieu, ct));
        Assert.False(await moi.ChuanBiThuAsync(yc, ct));
        Assert.Equal(42, Assert.Single(await moi.LayHoaDonDangThuAsync(ct)));
        Assert.Null(await moi.TimTheoThamChieuAsync(yc.MaThamChieu, ct));
        await moi.DoiSoatDangThuAsync(42, ct);
        Assert.False(await moi.CoKhoanThuChoAsync(yc.MaThamChieu, ct));
        Assert.Empty(await moi.LayGiaoDichChoXuLyAsync(ct));
        Assert.True(await moi.ChuanBiThuAsync(yc, ct));
    }

    [Fact]
    public async Task DungSauThuTruocChotSqlKhongMatKhoanChoKhiDoiSoat()
    {
        var yc = YeuCau("ONLINE-1-42-20261212144500") with { MaYeuCau = "YC1" };
        var ct = CancellationToken.None;
        var cu = TaoCong();
        Assert.True(await cu.ChuanBiThuAsync(yc, ct));
        var gd = await cu.ThuTienAsync(yc, ct);

        var moi = TaoCong();
        await moi.DoiSoatDangThuAsync(42, ct);
        Assert.True(await moi.CoKhoanThuChoAsync(yc.MaThamChieu, ct));
        Assert.Equal(gd, Assert.Single(await moi.LayGiaoDichChoXuLyAsync(ct)));
        Assert.False(await moi.ChuanBiThuAsync(yc with { MaHoaDon = 43, MaThamChieu = "ONLINE-2-43-20261212144500" }, ct));
        Assert.Equal(gd.MaGiaoDich, (await moi.ThuTienAsync(yc, ct)).MaGiaoDich);
        Assert.True(await moi.GhiKetQuaXuLyAsync(gd.MaGiaoDich, true, "DA_GHI_NHAN", ct));
        Assert.False(await moi.CoKhoanThuChoAsync(yc.MaThamChieu, ct));
        Assert.Empty(await TaoCong().LayGiaoDichChoXuLyAsync(ct));
    }

    [Fact]
    public async Task DuLieuCongLoiKhongCoiNhuChuaThu()
    {
        var cong = TaoCong();
        var ct = CancellationToken.None;
        Assert.True(await cong.ChuanBiThuAsync(YeuCau(), ct));
        await File.WriteAllTextAsync(Path.Combine(_thuMuc, CongThanhToanGiaLap.TenTep), "null", ct);
        await Assert.ThrowsAsync<System.Text.Json.JsonException>(() => cong.CoKhoanThuChoAsync(YeuCau().MaThamChieu, ct));
        await Assert.ThrowsAsync<System.Text.Json.JsonException>(() => cong.DoiSoatDangThuAsync(42, ct));
        Assert.Equal(42, Assert.Single(await cong.LayHoaDonDangThuAsync(ct)));
    }

    [Fact]
    public async Task SinhMaGiaoDichHopLeVaThuDungSoTien()
    {
        var gd = await TaoCong().ThuTienAsync(YeuCau(soTien: 180000.50m), CancellationToken.None);

        Assert.Matches(new Regex("^GD[0-9]{14}[0-9A-F]{12}$"), gd.MaGiaoDich);
        Assert.True(gd.MaGiaoDich.Length <= 50);
        Assert.Equal(180000.50m, gd.SoTienDaThu);
        Assert.Equal(42, gd.MaHoaDon);
        Assert.Equal(PhuongThucCong.QR, gd.PhuongThuc);
        Assert.Equal(CongThanhToanGiaLap.TrangThaiThanhCong, gd.TrangThai);
        Assert.False(gd.DaXuLyXong);
        Assert.NotEqual("QR-QUAY-42", gd.MaGiaoDich);
    }

    [Fact]
    public async Task GuiLaiCungThamChieuTraCungGiaoDich()
    {
        var cong = TaoCong();
        var lan1 = await cong.ThuTienAsync(YeuCau(), CancellationToken.None);
        var lan2 = await cong.ThuTienAsync(YeuCau(), CancellationToken.None);

        Assert.Equal(lan1.MaGiaoDich, lan2.MaGiaoDich);
        Assert.Single(await cong.LayGiaoDichChoXuLyAsync(CancellationToken.None));
    }

    [Fact]
    public async Task HaiMuoiRequestDongThoiChiTaoMotKhoanThu()
    {
        var cong = TaoCong();
        var ketQua = await Task.WhenAll(Enumerable.Range(0, 20)
            .Select(_ => Task.Run(() => cong.ThuTienAsync(YeuCau(), CancellationToken.None))));

        Assert.Single(ketQua.Select(g => g.MaGiaoDich).Distinct());
        Assert.Single(await cong.LayGiaoDichChoXuLyAsync(CancellationToken.None));
    }

    [Fact]
    public async Task PhucHoiGiaoDichSauKhiKhoiTaoLaiDichVu()
    {
        var truoc = await TaoCong().ThuTienAsync(YeuCau(), CancellationToken.None);

        var congMoi = TaoCong();   // như backend khởi động lại: đọc lại từ tệp
        var tim = await congMoi.TimTheoThamChieuAsync("QUAY-QR-HD-42", CancellationToken.None);
        var guiLai = await congMoi.ThuTienAsync(YeuCau(), CancellationToken.None);

        Assert.NotNull(tim);
        Assert.Equal(truoc.MaGiaoDich, tim.MaGiaoDich);
        Assert.Equal(180000m, tim.SoTienDaThu);
        Assert.Equal(truoc.MaGiaoDich, guiLai.MaGiaoDich);
        Assert.False(File.Exists(Path.Combine(_thuMuc, CongThanhToanGiaLap.TenTep + ".tmp")));
    }

    [Fact]
    public async Task KhongNhamGiaoDichGiuaCacHoaDon()
    {
        var cong = TaoCong();
        var a = await cong.ThuTienAsync(YeuCau("QUAY-QR-HD-1", 1, soTien: 100000m), CancellationToken.None);
        var b = await cong.ThuTienAsync(YeuCau("QUAY-QR-HD-2", 2, soTien: 250000m), CancellationToken.None);

        Assert.NotEqual(a.MaGiaoDich, b.MaGiaoDich);
        Assert.Equal(1, (await cong.TimTheoThamChieuAsync("QUAY-QR-HD-1", CancellationToken.None))!.MaHoaDon);
        Assert.Equal(250000m, (await cong.TimTheoThamChieuAsync("QUAY-QR-HD-2", CancellationToken.None))!.SoTienDaThu);
        Assert.Null(await cong.TimTheoThamChieuAsync("QUAY-QR-HD-3", CancellationToken.None));
    }

    [Fact]
    public async Task CungThamChieuKhacHoaDonHoacPhuongThucBiTuChoi()
    {
        var cong = TaoCong();
        await cong.ThuTienAsync(YeuCau(), CancellationToken.None);

        await Assert.ThrowsAsync<InvalidOperationException>(() => cong.ThuTienAsync(YeuCau(maHoaDon: 43), CancellationToken.None));
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            cong.ThuTienAsync(YeuCau(phuongThuc: PhuongThucCong.The), CancellationToken.None));
        Assert.Single(await cong.LayGiaoDichChoXuLyAsync(CancellationToken.None));
    }

    public static TheoryData<YeuCauThanhToanCong> YeuCauSai => new()
    {
        YeuCau(phuongThuc: "Tiền mặt"),          // tiền mặt không đi qua cổng
        YeuCau(phuongThuc: "Chuyển khoản"),
        YeuCau(soTien: 0m),
        YeuCau(soTien: -1000m),
        YeuCau(soTien: 1000.555m),
        YeuCau(thamChieu: " "),
        YeuCau(thamChieu: new string('A', 101)),
        YeuCau(maHoaDon: 0),
    };

    [Theory]
    [MemberData(nameof(YeuCauSai))]
    public async Task TuChoiYeuCauKhongHopLeVaKhongThu(YeuCauThanhToanCong yeuCau)
    {
        var cong = TaoCong();
        await Assert.ThrowsAsync<ArgumentException>(() => cong.ThuTienAsync(yeuCau, CancellationToken.None));
        Assert.Empty(await cong.LayGiaoDichChoXuLyAsync(CancellationToken.None));
    }

    [Theory]
    [InlineData(PhuongThucCong.QR)]
    [InlineData(PhuongThucCong.The)]
    [InlineData(PhuongThucCong.ViDienTu)]
    public async Task HoTroQrTheViDienTuVaGiaoDichKhongGanHoaDon(string phuongThuc)
    {
        var gd = await TaoCong().ThuTienAsync(YeuCau("ONLINE-" + phuongThuc, null, phuongThuc, 50000m), CancellationToken.None);
        Assert.Equal(phuongThuc, gd.PhuongThuc);
        Assert.Null(gd.MaHoaDon);
    }

    [Fact]
    public async Task DanhDauDaXuLyDuocLuuVaKhongBiHaCap()
    {
        var cong = TaoCong();
        var gd = await cong.ThuTienAsync(YeuCau(), CancellationToken.None);

        Assert.True(await cong.GhiKetQuaXuLyAsync(gd.MaGiaoDich, false, "LOI_KY_THUAT", CancellationToken.None));
        Assert.Equal("LOI_KY_THUAT", (await cong.LayGiaoDichChoXuLyAsync(CancellationToken.None)).Single().KetQuaXuLy);

        // mã giao dịch so không phân biệt hoa thường (như collation CSDL)
        Assert.True(await cong.GhiKetQuaXuLyAsync(gd.MaGiaoDich.ToLowerInvariant(), true, "DA_GHI_NHAN_THANH_TOAN", CancellationToken.None));
        Assert.True(await cong.GhiKetQuaXuLyAsync(gd.MaGiaoDich, false, "LOI_KY_THUAT", CancellationToken.None));
        Assert.False(await cong.GhiKetQuaXuLyAsync("GD-KHONG-CO", true, "X", CancellationToken.None));

        var sauKhoiDong = await TaoCong().TimTheoThamChieuAsync("QUAY-QR-HD-42", CancellationToken.None);
        Assert.NotNull(sauKhoiDong);
        Assert.True(sauKhoiDong.DaXuLyXong);
        Assert.Equal("DA_GHI_NHAN_THANH_TOAN", sauKhoiDong.KetQuaXuLy);
        Assert.Empty(await cong.LayGiaoDichChoXuLyAsync(CancellationToken.None));
    }
}
