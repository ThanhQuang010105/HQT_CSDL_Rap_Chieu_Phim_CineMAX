using CineMax.Api.Modules.TaiKhoan.Services;
using Xunit;

namespace CineMax.UnitTests.DatVe;

public sealed class MaXacMinhKhachTests
{
    private sealed class Clock : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = DateTimeOffset.UnixEpoch;
        public override DateTimeOffset GetUtcNow() => Now;
    }

    [Fact]
    public void GuiLaiVaHetHanTheoGioMayChu()
    {
        var clock = new Clock();
        var store = new MaXacMinhKhach(clock);
        var first = store.Tao("email", "stamp");
        Assert.Matches("^[0-9]{6}$", first);
        clock.Now = clock.Now.AddSeconds(59);
        Assert.Null(store.Tao("email", "stamp"));
        clock.Now = clock.Now.AddSeconds(1);
        var next = store.Tao("email", "new");
        Assert.NotNull(next);
        Assert.False(store.Dung("email", "stamp", first));
        clock.Now = clock.Now.AddMinutes(5);
        Assert.False(store.Dung("email", "new", next));
    }

    [Fact]
    public void GioiHanSaiVaKhongChiaSeGiuaCacMucDichHayTienTrinh()
    {
        var clock = new Clock();
        var store = new MaXacMinhKhach(clock);
        var code = store.Tao("dang-ky:email", "");
        Assert.False(new MaXacMinhKhach(clock).Dung("dang-ky:email", "", code));
        Assert.False(store.Dung("ho-so:email", "", code));
        for (var i = 0; i < 5; ++i) Assert.False(store.Dung("dang-ky:email", "", "abcdef"));
        Assert.False(store.Dung("dang-ky:email", "", code));
    }

    [Fact]
    public async Task ChiMotLuotDongThoiDuocDungMa()
    {
        var store = new MaXacMinhKhach(new Clock());
        var code = store.Tao("email", "stamp");
        var values = await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => Task.Run(() => store.Dung("email", "stamp", code))));
        Assert.Single(values, value => value);
        Assert.Null(store.Tao("email", "stamp"));
    }
}
