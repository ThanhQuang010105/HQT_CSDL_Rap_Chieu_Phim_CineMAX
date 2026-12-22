using System.Collections.Concurrent;
using CineMax.Api.Core.ThanhToan;
using CineMax.Api.Modules.Quay.DTOs;
using CineMax.Api.Modules.Quay.Repositories;
using CineMax.Api.Modules.Quay.Services;
using Xunit;

namespace CineMax.UnitTests.Quay;

// Luồng QR tại quầy qua cổng giả lập: kho CSDL giả + cổng giả lập thật trong thư mục tạm.
public sealed class QuayServiceQrTests : IDisposable
{
    private const int CumDung = 1;
    private const int CumKhac = 2;
    private const int HoaDon = 42;
    private static readonly DateTime NgayLapMacDinh = new(2026, 12, 12, 14, 45, 0);

    private readonly string _thuMuc = Path.Combine(Path.GetTempPath(), "cinemax-test-cong", Guid.NewGuid().ToString("N"));
    private readonly List<CongThanhToanGiaLap> _cacCong = [];
    private readonly CongThanhToanGiaLap _cong;

    public QuayServiceQrTests() => _cong = TaoCong();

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

    private sealed record LanGhiNhan(int MaHoaDon, int MaCumRap, string PhuongThuc, string? MaGiaoDich, decimal? SoTienDaThu);

    private static KetQuaThuTuc Dong(string ma, params (string Cot, object? GiaTri)[] cot)
    {
        var dong = new DongDuLieu { ["maKetQua"] = ma };
        foreach (var (ten, giaTri) in cot) dong[ten] = giaTri;
        return new KetQuaThuTuc([[dong]]);
    }

    // CSDL giả: hóa đơn chỉ thuộc CumDung (thủ tục thật kiểm tra cụm rạp như vậy).
    private sealed class KhoQr : QuayRepository
    {
        public Func<int, KetQuaThuTuc> KiemTra { get; set; } = maHoaDon => Dong("OK", ("maHoaDon", maHoaDon), ("tongThanhToan", 180000m));
        public ConcurrentQueue<Func<KetQuaThuTuc>> KetQuaGhiNhan { get; } = new();
        public Func<KetQuaThuTuc> KetQuaMacDinh { get; set; } = () => Dong("DA_GHI_NHAN");
        public ConcurrentQueue<LanGhiNhan> CacLanGhiNhan { get; } = new();
        public int SoLanKiemTra;
        public int SoLanThemMon;
        public int SoLanHuyPhieu;
        public string TrangThaiHoaDon { get; set; } = "Đã thanh toán";
        public DateTime NgayLap { get; set; } = NgayLapMacDinh;

        public void TraVe(params Func<KetQuaThuTuc>[] ketQua)
        {
            foreach (var kq in ketQua) KetQuaGhiNhan.Enqueue(kq);
        }

        public override Task<KetQuaThuTuc> KiemTraTruocThuQrAsync(int maHoaDon, int maNhanVien, int maCumRap, CancellationToken ct)
        {
            Interlocked.Increment(ref SoLanKiemTra);
            return Task.FromResult(maCumRap == CumDung ? KiemTra(maHoaDon) : Dong("KHONG_TIM_THAY_PHIEU"));
        }

        public override async Task<KetQuaThuTuc> ThanhToanAsync(int maHoaDon, int maNhanVien, int maCumRap, string phuongThuc,
            decimal? soTienKhachDua, string? maGiaoDich, decimal? soTienDaThu, CancellationToken ct)
        {
            CacLanGhiNhan.Enqueue(new(maHoaDon, maCumRap, phuongThuc, maGiaoDich, soTienDaThu));
            await Task.Yield();
            if (maCumRap != CumDung) return Dong("KHONG_TIM_THAY_PHIEU");
            return KetQuaGhiNhan.TryDequeue(out var kq) ? kq() : KetQuaMacDinh();
        }

        public override Task<KetQuaThuTuc> DocPhieuAsync(int maHoaDon, int maCumRap, CancellationToken ct) =>
            Task.FromResult(maCumRap == CumDung
                ? Dong("OK", ("maDatVe", 19), ("maHoaDon", maHoaDon), ("trangThaiHoaDon", TrangThaiHoaDon), ("ngayLap", NgayLap))
                : Dong("KHONG_TIM_THAY_PHIEU"));

        public override Task<KetQuaThuTuc> ThemMonKemAsync(int maNhanVien, int maCumRap, int maHoaDon, IReadOnlyList<MonKemRequest> mon, CancellationToken ct)
        {
            Interlocked.Increment(ref SoLanThemMon);
            return Task.FromResult(Dong("OK"));
        }

        public override Task<KetQuaThuTuc> HuyPhieuAsync(int maHoaDon, int maNhanVien, int maCumRap, CancellationToken ct)
        {
            Interlocked.Increment(ref SoLanHuyPhieu);
            return Task.FromResult(Dong("OK"));
        }
    }

    private static readonly ThanhToanQuayRequest Qr = new("QR", null);

    private static Task<KetQuaThuTuc> ThuQr(QuayService service, int maHoaDon = HoaDon, int cum = CumDung) =>
        service.ThanhToanAsync(maHoaDon, 7, cum, Qr, CancellationToken.None);

    private Task<KetQuaThanhToanCong?> TimGiaoDich(int maHoaDon = HoaDon, DateTime? ngayLap = null) =>
        _cong.TimTheoThamChieuAsync(QuayService.ThamChieuQr(maHoaDon, ngayLap ?? NgayLapMacDinh), CancellationToken.None);

    private async Task<KetQuaThanhToanCong> GiaoDichCuaHoaDon(int maHoaDon = HoaDon, DateTime? ngayLap = null) =>
        (await TimGiaoDich(maHoaDon, ngayLap))!;

    [Fact]
    public async Task KhoanOnlineDangThuTruocKhiCoBienNhanChanCaTienMatQrVaHuyTaiQuay()
    {
        var kho = new KhoQr { TrangThaiHoaDon = "Chờ thanh toán" };
        var service = new QuayService(kho, _cong);
        var ct = CancellationToken.None;
        var ma = FormattableString.Invariant($"ONLINE-19-{HoaDon}-{NgayLapMacDinh:yyyyMMddHHmmss}");
        var yc = new YeuCauThanhToanCong(ma, HoaDon, PhuongThucCong.QR, 180000m);
        Assert.True(await _cong.ChuanBiThuAsync(yc, ct));
        var tienMat = new ThanhToanQuayRequest("Tiền mặt", 180000m);
        const string cho = "CO_GIAO_DICH_ONLINE_CHO_XU_LY";
        Assert.Equal(cho, (await ThuQr(service)).MaKetQua);
        Assert.Equal(cho, (await service.ThanhToanAsync(HoaDon, 7, CumDung, tienMat, ct)).MaKetQua);
        Assert.Equal(cho, (await service.HuyPhieuAsync(HoaDon, 7, CumDung, ct)).MaKetQua);
        Assert.Empty(kho.CacLanGhiNhan);
        Assert.Equal(0, kho.SoLanHuyPhieu);
        Assert.Null(await TimGiaoDich());
        await _cong.DoiSoatDangThuAsync(HoaDon, ct);
        Assert.Equal("OK", (await service.HuyPhieuAsync(HoaDon, 7, CumDung, ct)).MaKetQua);
    }

    [Fact]
    public async Task QrThanhCongDungMaVaSoTienDoCongCap()
    {
        var kho = new KhoQr();
        kho.TraVe(() => Dong("OK", ("maThanhToan", 5)));

        var kq = await ThuQr(new QuayService(kho, _cong));

        Assert.Equal("OK", kq.MaKetQua);
        var gd = await GiaoDichCuaHoaDon();
        var lan = Assert.Single(kho.CacLanGhiNhan);
        Assert.Equal(("QR", gd.MaGiaoDich, 180000m), (lan.PhuongThuc, lan.MaGiaoDich, lan.SoTienDaThu));
        Assert.StartsWith("GD", lan.MaGiaoDich, StringComparison.Ordinal);
        Assert.True(gd.DaXuLyXong);
        Assert.Equal("DA_GHI_NHAN_THANH_TOAN", gd.KetQuaXuLy);
    }

    [Fact]
    public async Task BamLaiSauKhiDaThuKhongThuLanHai()
    {
        var kho = new KhoQr();
        kho.TraVe(() => Dong("OK"), () => Dong("DA_GHI_NHAN"));
        var service = new QuayService(kho, _cong);

        await ThuQr(service);
        var lan2 = await ThuQr(new QuayService(kho, _cong));   // request mới (như tải lại trang)

        Assert.Equal("DA_GHI_NHAN", lan2.MaKetQua);
        Assert.Equal(1, kho.SoLanKiemTra);                     // lần 2 không kiểm tra để thu mới
        Assert.Single(kho.CacLanGhiNhan.Select(l => l.MaGiaoDich).Distinct());
        Assert.Empty(await _cong.LayGiaoDichChoXuLyAsync(CancellationToken.None));
    }

    [Fact]
    public async Task HaiRequestQrDongThoiChiMotKhoanThu()
    {
        var kho = new KhoQr();
        kho.TraVe(() => Dong("OK"));   // các lần sau: DA_GHI_NHAN
        var ketQua = await Task.WhenAll(Enumerable.Range(0, 8)
            .Select(_ => Task.Run(() => ThuQr(new QuayService(kho, _cong)))));

        Assert.Single(ketQua, k => k.MaKetQua == "OK");
        Assert.All(ketQua, k => Assert.True(k.MaKetQua is "OK" or "DA_GHI_NHAN", k.MaKetQua));
        Assert.Equal(1, kho.SoLanKiemTra);
        Assert.Single(kho.CacLanGhiNhan.Select(l => l.MaGiaoDich).Distinct());
    }

    [Fact]
    public async Task ThuLaiDoKhoaKhongTaoKhoanThuMoi()
    {
        var kho = new KhoQr();
        kho.TraVe(() => Dong("THU_LAI"), () => Dong("THU_LAI"), () => Dong("OK"));

        var kq = await ThuQr(new QuayService(kho, _cong));

        Assert.Equal("OK", kq.MaKetQua);
        Assert.Equal(3, kho.CacLanGhiNhan.Count);
        Assert.Single(kho.CacLanGhiNhan.Select(l => l.MaGiaoDich).Distinct());
        Assert.Equal(1, kho.SoLanKiemTra);
    }

    [Fact]
    public async Task LoiKyThuatSauKhiThuGiuGiaoDichRoiXuLyLaiBangCungMa()
    {
        var kho = new KhoQr();
        kho.TraVe(() => throw new InvalidOperationException("mất kết nối"));

        var kq = await ThuQr(new QuayService(kho, _cong));

        Assert.Equal("GIAO_DICH_CHO_XU_LY", kq.MaKetQua);
        var gd = await GiaoDichCuaHoaDon();
        Assert.Equal(gd.MaGiaoDich, kq.DongDau!["maGiaoDich"]);
        Assert.Equal(true, kq.DongDau["giaoDichChoXuLy"]);
        Assert.False(gd.DaXuLyXong);

        // Backend khởi động lại: cổng mới đọc lại tệp, xử lý lại không gọi cổng thu.
        kho.TraVe(() => Dong("OK"));
        var congMoi = TaoCong();
        var lai = await new QuayService(kho, congMoi).XuLyLaiGiaoDichQrAsync(HoaDon, 7, CumDung, CancellationToken.None);

        Assert.Equal("OK", lai.MaKetQua);
        Assert.All(kho.CacLanGhiNhan, l => Assert.Equal(gd.MaGiaoDich, l.MaGiaoDich));
        Assert.Equal(1, kho.SoLanKiemTra);
        Assert.True((await GiaoDichCuaHoaDon()).DaXuLyXong);
    }

    [Fact]
    public async Task SqlCommitNhungMatPhanHoiThiTraKetQuaCu()
    {
        var kho = new KhoQr();
        // Lần 1: SQL đã COMMIT nhưng phản hồi mất (ném lỗi); lần xử lý lại: thủ tục thấy mã đã ghi nhận.
        kho.TraVe(() => throw new TimeoutException(), () => Dong("DA_GHI_NHAN", ("maThanhToan", 5)));
        await ThuQr(new QuayService(kho, _cong));

        var lai = await ThuQr(new QuayService(kho, _cong));

        Assert.Equal("DA_GHI_NHAN", lai.MaKetQua);
        Assert.Equal(5, lai.DongDau!["maThanhToan"]);
        Assert.True((await GiaoDichCuaHoaDon()).DaXuLyXong);
        Assert.Equal(1, kho.SoLanKiemTra);
    }

    [Theory]
    [InlineData("PHIEU_HET_HAN")]
    [InlineData("PHIEU_DA_HUY")]
    [InlineData("PHIEU_DA_THANH_TOAN")]
    [InlineData("KHONG_CO_QUYEN")]
    [InlineData("KHONG_TIM_THAY_PHIEU")]
    [InlineData("PHIEU_ONLINE_CHUA_CO_KHACH")]
    [InlineData("PHIEU_KHONG_CO_VE_HOP_LE")]
    [InlineData("TONG_TIEN_KHONG_KHOP")]
    public async Task KiemTraTruocKhiThuThatBaiThiKhongGoiCong(string ma)
    {
        var kho = new KhoQr { KiemTra = _ => Dong(ma) };

        var kq = await ThuQr(new QuayService(kho, _cong));

        Assert.Equal(ma, kq.MaKetQua);
        Assert.Empty(kho.CacLanGhiNhan);
        Assert.Null(await TimGiaoDich());
    }

    [Theory]
    [InlineData("OK", true)]
    [InlineData("DA_TIEP_NHAN", true)]
    [InlineData("PHIEU_CHUA_DON_XONG", false)]
    [InlineData(null, false)]
    public async Task HetHanSauKhiCongDaThu(string? ketQuaHoan, bool daChuyenHoan)
    {
        var kho = new KhoQr();
        kho.TraVe(() => Dong("PHIEU_HET_HAN", ("ketQuaHoan", ketQuaHoan)));

        var kq = await ThuQr(new QuayService(kho, _cong));

        Assert.Equal("PHIEU_HET_HAN", kq.MaKetQua);
        var gd = await GiaoDichCuaHoaDon();
        Assert.Equal(daChuyenHoan, gd.DaXuLyXong);
        Assert.Equal(daChuyenHoan ? "DA_CHUYEN_HOAN" : "PHIEU_HET_HAN", gd.KetQuaXuLy);
        Assert.Equal(!daChuyenHoan, kq.DongDau!.ContainsKey("giaoDichChoXuLy"));
    }

    [Theory]
    [InlineData("TRA_GHE_THAT_BAI")]
    [InlineData("HOAN_KHO_THAT_BAI")]
    [InlineData("SAI_SO_TIEN")]
    [InlineData("GHE_CHUA_GIU")]
    [InlineData("PHIEU_KHONG_CO_VE_HOP_LE")]
    [InlineData("DON_MON_KHONG_HOP_LE")]
    [InlineData("GIAO_DICH_KHONG_KHOP")]
    public async Task LoiSauKhiThuGiuGiaoDichChoXuLyKhongTuGhiThanhCong(string ma)
    {
        var kho = new KhoQr();
        kho.TraVe(() => Dong(ma, ("chiTiet", "chi tiết thủ tục")));

        var kq = await ThuQr(new QuayService(kho, _cong));

        Assert.Equal(ma, kq.MaKetQua);
        var gd = await GiaoDichCuaHoaDon();
        Assert.False(gd.DaXuLyXong);
        Assert.Equal(ma, gd.KetQuaXuLy);
        Assert.Equal(gd.MaGiaoDich, kq.DongDau!["maGiaoDich"]);
        Assert.Equal(180000m, kq.DongDau["soTienDaThu"]);
        Assert.Contains("Không thu lại", (string)kq.DongDau["chiTiet"]!, StringComparison.Ordinal);
    }

    [Fact]
    public async Task DaChuyenHoanTuTruocThiDanhDauXong()
    {
        var kho = new KhoQr();
        kho.TraVe(() => throw new InvalidOperationException(), () => Dong("DA_CHUYEN_HOAN"));
        await ThuQr(new QuayService(kho, _cong));

        var kq = await new QuayService(kho, _cong).XuLyLaiGiaoDichQrAsync(HoaDon, 7, CumDung, CancellationToken.None);

        Assert.Equal("DA_CHUYEN_HOAN", kq.MaKetQua);
        Assert.True((await GiaoDichCuaHoaDon()).DaXuLyXong);
    }

    [Fact]
    public async Task XuLyLaiKhiChuaCoGiaoDichKhongTaoKhoanThu()
    {
        var kho = new KhoQr();

        var kq = await new QuayService(kho, _cong).XuLyLaiGiaoDichQrAsync(HoaDon, 7, CumDung, CancellationToken.None);
        var cumKhac = await new QuayService(kho, _cong).XuLyLaiGiaoDichQrAsync(HoaDon, 7, CumKhac, CancellationToken.None);

        Assert.Equal("KHONG_CO_GIAO_DICH_CHO_XU_LY", kq.MaKetQua);
        Assert.Equal("KHONG_TIM_THAY_PHIEU", cumKhac.MaKetQua);
        Assert.Empty(kho.CacLanGhiNhan);
        Assert.Equal(0, kho.SoLanKiemTra);
        Assert.Empty(await _cong.LayGiaoDichChoXuLyAsync(CancellationToken.None));
    }

    private async Task<KhoQr> TaoGiaoDichChoXuLy()
    {
        var kho = new KhoQr();
        kho.TraVe(() => throw new InvalidOperationException());
        await ThuQr(new QuayService(kho, _cong));
        Assert.False((await GiaoDichCuaHoaDon()).DaXuLyXong);
        return kho;
    }

    [Fact]
    public async Task CoQrChoXuLyThiChanTienMatThemMonHuyPhieu()
    {
        var kho = await TaoGiaoDichChoXuLy();
        var service = new QuayService(kho, _cong);
        var soLanTruoc = kho.CacLanGhiNhan.Count;

        var tienMat = await service.ThanhToanAsync(HoaDon, 7, CumDung, new("Tiền mặt", 500000), CancellationToken.None);
        var themMon = await service.ThemMonKemAsync(7, CumDung, HoaDon, new([new MonKemRequest(1, null, 1)]), CancellationToken.None);
        var huy = await service.HuyPhieuAsync(HoaDon, 7, CumDung, CancellationToken.None);

        Assert.Equal("CO_GIAO_DICH_QR_CHO_XU_LY", tienMat.MaKetQua);
        Assert.Equal("CO_GIAO_DICH_QR_CHO_XU_LY", themMon.MaKetQua);
        Assert.Equal("CO_GIAO_DICH_QR_CHO_XU_LY", huy.MaKetQua);
        Assert.Equal(soLanTruoc, kho.CacLanGhiNhan.Count);
        Assert.Equal(0, kho.SoLanThemMon);
        Assert.Equal(0, kho.SoLanHuyPhieu);
    }

    [Fact]
    public async Task NhanVienCumKhacKhongThayGiaoDich()
    {
        var kho = await TaoGiaoDichChoXuLy();
        var service = new QuayService(kho, _cong);

        var guiLai = await ThuQr(service, cum: CumKhac);
        var xuLyLai = await service.XuLyLaiGiaoDichQrAsync(HoaDon, 7, CumKhac, CancellationToken.None);
        var tienMat = await service.ThanhToanAsync(HoaDon, 7, CumKhac, new("Tiền mặt", 500000), CancellationToken.None);
        var danhSach = await service.LayDanhSachGiaoDichQrChoXuLyAsync(CumKhac, CancellationToken.None);

        foreach (var kq in new[] { guiLai, xuLyLai, tienMat })
        {
            Assert.Equal("KHONG_TIM_THAY_PHIEU", kq.MaKetQua);
            Assert.False(kq.DongDau!.ContainsKey("maGiaoDich"));
            Assert.False(kq.DongDau.ContainsKey("soTienDaThu"));
        }
        Assert.Empty(danhSach);
        Assert.Single(await service.LayDanhSachGiaoDichQrChoXuLyAsync(CumDung, CancellationToken.None));
        var gd = await GiaoDichCuaHoaDon();   // cụm khác không làm đổi trạng thái giao dịch
        Assert.False(gd.DaXuLyXong);
        Assert.Equal("LOI_KY_THUAT", gd.KetQuaXuLy);
    }

    [Theory]
    [InlineData("KHONG_CO_QUYEN")]
    [InlineData("KHONG_TIM_THAY_PHIEU")]
    public async Task SaiQuyenKhongDoiKetQuaGiaoDichVaKhongLoGiaoDich(string ma)
    {
        var kho = await TaoGiaoDichChoXuLy();
        var truoc = await GiaoDichCuaHoaDon();
        kho.TraVe(() => Dong(ma), () => Dong(ma));
        var service = new QuayService(kho, _cong);

        var xuLyLai = await service.XuLyLaiGiaoDichQrAsync(HoaDon, 7, CumDung, CancellationToken.None);
        var guiLai = await ThuQr(service);   // đã có giao dịch: đi thẳng vào ghi nhận, chưa qua bước kiểm tra trước

        foreach (var kq in new[] { xuLyLai, guiLai })
        {
            Assert.Equal(ma, kq.MaKetQua);
            Assert.False(kq.DongDau!.ContainsKey("maGiaoDich"));
            Assert.False(kq.DongDau.ContainsKey("soTienDaThu"));
        }
        var sau = await GiaoDichCuaHoaDon();
        Assert.Equal((truoc.DaXuLyXong, truoc.KetQuaXuLy, truoc.ThoiGianXuLy), (sau.DaXuLyXong, sau.KetQuaXuLy, sau.ThoiGianXuLy));
    }

    [Fact]
    public async Task HetLanThuLaiKhiChuaXacMinhQuyenKhongTraGiaoDich()
    {
        var kho = await TaoGiaoDichChoXuLy();
        var truoc = await GiaoDichCuaHoaDon();
        kho.TraVe(() => Dong("THU_LAI"), () => Dong("THU_LAI"), () => Dong("THU_LAI"));

        var kq = await new QuayService(kho, _cong).XuLyLaiGiaoDichQrAsync(HoaDon, 7, CumDung, CancellationToken.None);

        Assert.Equal("THU_LAI", kq.MaKetQua);
        Assert.False(kq.DongDau!.ContainsKey("maGiaoDich"));
        Assert.False(kq.DongDau.ContainsKey("soTienDaThu"));
        var sau = await GiaoDichCuaHoaDon();
        Assert.Equal((truoc.KetQuaXuLy, truoc.ThoiGianXuLy), (sau.KetQuaXuLy, sau.ThoiGianXuLy));
    }

    [Fact]
    public async Task HetLanThuLaiSauKhiDaKiemTraTruocVanBaoGiaoDichChoXuLy()
    {
        // Request vừa qua sp_KiemTraTruocThuQr (đã xác minh quyền) và cổng vừa thu: nhân viên phải biết khoản đã thu.
        var kho = new KhoQr();
        kho.TraVe(() => Dong("THU_LAI"), () => Dong("THU_LAI"), () => Dong("THU_LAI"));

        var kq = await ThuQr(new QuayService(kho, _cong));

        Assert.Equal("THU_LAI", kq.MaKetQua);
        var gd = await GiaoDichCuaHoaDon();
        Assert.Equal(gd.MaGiaoDich, kq.DongDau!["maGiaoDich"]);
        Assert.Equal("THU_LAI", gd.KetQuaXuLy);
        Assert.False(gd.DaXuLyXong);
    }

    [Fact]
    public async Task LoiKyThuatKhiXuLyLaiChuaXacMinhKhongGhiKetQua()
    {
        var kho = new KhoQr();
        kho.TraVe(() => Dong("SAI_SO_TIEN"));
        await ThuQr(new QuayService(kho, _cong));
        var truoc = await GiaoDichCuaHoaDon();
        kho.TraVe(() => throw new TimeoutException());

        var kq = await new QuayService(kho, _cong).XuLyLaiGiaoDichQrAsync(HoaDon, 7, CumDung, CancellationToken.None);

        Assert.Equal("GIAO_DICH_CHO_XU_LY", kq.MaKetQua);
        Assert.False(kq.DongDau!.ContainsKey("maGiaoDich"));
        var sau = await GiaoDichCuaHoaDon();
        Assert.Equal(("SAI_SO_TIEN", truoc.ThoiGianXuLy), (sau.KetQuaXuLy, sau.ThoiGianXuLy));
    }

    [Fact]
    public async Task TaoLaiCsdlKhongNhanNhamGiaoDichCuCuaHoaDonTrungSo()
    {
        // Trước khi tạo lại CSDL: HD-42 có khoản QR chờ xử lý trong tệp cổng.
        await TaoGiaoDichChoXuLy();
        var cu = await GiaoDichCuaHoaDon();

        // Sau khi tạo lại CSDL: HD-42 mới, ngày lập khác, tệp cổng vẫn còn giao dịch cũ.
        var khoTienMat = new KhoQr { NgayLap = NgayLapMacDinh.AddDays(1) };
        var tienMat = await new QuayService(khoTienMat, _cong)
            .ThanhToanAsync(HoaDon, 7, CumDung, new("Tiền mặt", 500000), CancellationToken.None);
        Assert.NotEqual("CO_GIAO_DICH_QR_CHO_XU_LY", tienMat.MaKetQua);   // giao dịch cũ không chặn hóa đơn mới
        Assert.Single(khoTienMat.CacLanGhiNhan);

        var khoMoi = new KhoQr { NgayLap = NgayLapMacDinh.AddDays(1) };
        khoMoi.TraVe(() => Dong("OK", ("maThanhToan", 1)));
        var service = new QuayService(khoMoi, _cong);

        Assert.Empty(await service.LayDanhSachGiaoDichQrChoXuLyAsync(CumDung, CancellationToken.None));
        var phieu = (await khoMoi.DocPhieuAsync(HoaDon, CumDung, CancellationToken.None)).DongDau!;
        Assert.Null(await service.LayGiaoDichQrChoXuLyAsync(phieu, CancellationToken.None));
        Assert.Equal("KHONG_CO_GIAO_DICH_CHO_XU_LY",
            (await service.XuLyLaiGiaoDichQrAsync(HoaDon, 7, CumDung, CancellationToken.None)).MaKetQua);

        var kq = await ThuQr(service);

        Assert.Equal("OK", kq.MaKetQua);
        Assert.Equal(1, khoMoi.SoLanKiemTra);   // thu khoản mới, không dùng lại khoản cũ
        var moi = await GiaoDichCuaHoaDon(ngayLap: khoMoi.NgayLap);
        Assert.NotEqual(cu.MaGiaoDich, moi.MaGiaoDich);
        Assert.Equal(moi.MaGiaoDich, Assert.Single(khoMoi.CacLanGhiNhan).MaGiaoDich);
        Assert.False((await GiaoDichCuaHoaDon()).DaXuLyXong);   // giao dịch cũ giữ nguyên trong tệp
    }

    [Fact]
    public async Task HaiHoaDonKhacNhauKhongNhamGiaoDich()
    {
        var kho = new KhoQr { KiemTra = ma => Dong("OK", ("maHoaDon", ma), ("tongThanhToan", ma == 1 ? 100000m : 250000m)) };
        kho.TraVe(() => Dong("OK"), () => Dong("OK"));
        var service = new QuayService(kho, _cong);

        await ThuQr(service, 1);
        await ThuQr(service, 2);

        var lan = kho.CacLanGhiNhan.ToArray();
        Assert.Equal((1, 100000m), (lan[0].MaHoaDon, lan[0].SoTienDaThu));
        Assert.Equal((2, 250000m), (lan[1].MaHoaDon, lan[1].SoTienDaThu));
        Assert.NotEqual(lan[0].MaGiaoDich, lan[1].MaGiaoDich);
        Assert.Equal(lan[0].MaGiaoDich, (await GiaoDichCuaHoaDon(1)).MaGiaoDich);
    }

    [Fact]
    public async Task QrVaTienMatDongThoiChiMotBenGhiNhan()
    {
        // Tiền mặt và QR cùng hóa đơn: khóa theo hóa đơn trong tiến trình cho chạy tuần tự;
        // bên đến sau nhận kết quả thủ tục (ở đây: phiếu đã thanh toán), không có hai khoản ghi nhận cùng lúc.
        var kho = new KhoQr();
        kho.TraVe(() => Dong("OK"), () => Dong("PHIEU_DA_THANH_TOAN"));
        var service = new QuayService(kho, _cong);

        var ketQua = await Task.WhenAll(
            Task.Run(() => ThuQr(service)),
            Task.Run(() => service.ThanhToanAsync(HoaDon, 7, CumDung, new("Tiền mặt", 500000), CancellationToken.None)));

        Assert.Single(ketQua, k => k.MaKetQua == "OK");
        Assert.Equal(2, kho.CacLanGhiNhan.Count);
    }
}
