using CineMax.Api.Core.ThanhToan;
using CineMax.Api.Modules.Quay.DTOs;
using CineMax.Api.Modules.Quay.Repositories;
using CineMax.Api.Modules.Quay.Services;
using Xunit;

namespace CineMax.UnitTests.Quay;

public sealed class QuayServiceTests : IDisposable
{
    // Cổng giả lập thật, dữ liệu trong thư mục tạm riêng của từng test (không đụng App_Data của backend).
    private readonly string _thuMucCong = Path.Combine(Path.GetTempPath(), "cinemax-test-cong", Guid.NewGuid().ToString("N"));
    private readonly CongThanhToanGiaLap _cong;

    public QuayServiceTests() => _cong = new CongThanhToanGiaLap(_thuMucCong);

    public void Dispose()
    {
        _cong.Dispose();
        if (Directory.Exists(_thuMucCong)) Directory.Delete(_thuMucCong, recursive: true);
    }

    private QuayService TaoService(QuayRepository kho) => new(kho, _cong);

    // Kho giả: đếm số lần gọi CSDL và trả lần lượt các mã kết quả cho trước.
    private sealed class KhoGia(params string[] cacMa) : QuayRepository
    {
        public int SoLanGoi { get; private set; }

        private Task<KetQuaThuTuc> Tra()
        {
            var ma = cacMa[Math.Min(SoLanGoi, cacMa.Length - 1)];
            SoLanGoi++;
            return Task.FromResult(KetQuaThuTuc.Loi(ma));
        }

        public override Task<KetQuaThuTuc> LapPhieuAsync(int maNhanVien, int maCumRap, LapPhieuTaiQuayRequest request, CancellationToken ct) => Tra();
        public override Task<KetQuaThuTuc> ThemMonKemAsync(int maNhanVien, int maCumRap, int maHoaDon, IReadOnlyList<MonKemRequest> mon, CancellationToken ct) => Tra();
        public override Task<KetQuaThuTuc> ThanhToanAsync(int maHoaDon, int maNhanVien, int maCumRap, string phuongThuc, decimal? soTienKhachDua, string? maGiaoDich, decimal? soTienDaThu, CancellationToken ct) => Tra();
        // Kiểm tra trước khi thu QR: phiếu hợp lệ, tổng 180.000 đ (không tính vào SoLanGoi).
        public override Task<KetQuaThuTuc> KiemTraTruocThuQrAsync(int maHoaDon, int maNhanVien, int maCumRap, CancellationToken ct) =>
            Task.FromResult(new KetQuaThuTuc([[new DongDuLieu { ["maKetQua"] = "OK", ["maHoaDon"] = maHoaDon, ["tongThanhToan"] = 180000m }]]));
        // Đọc phiếu (lấy NgayLap cho mã tham chiếu QR): phiếu thuộc cụm rạp (không tính vào SoLanGoi).
        public override Task<KetQuaThuTuc> DocPhieuAsync(int maHoaDon, int maCumRap, CancellationToken ct) =>
            Task.FromResult(new KetQuaThuTuc([[new DongDuLieu
            {
                ["maKetQua"] = "OK", ["maHoaDon"] = maHoaDon, ["ngayLap"] = new DateTime(2026, 12, 12, 14, 45, 0),
            }]]));
        public override Task<KetQuaThuTuc> HuyVeAsync(int maHoaDon, IReadOnlyList<int> danhSachVe, int maNhanVien, int maCumRap, CancellationToken ct) => Tra();
        public override Task<KetQuaThuTuc> XacNhanDaHoanTienAsync(int maHoaDon, IReadOnlyList<int> danhSachHoanTien, decimal tongTien, int maNhanVien, int maCumRap, CancellationToken ct) => Tra();
        public override Task<KetQuaThuTuc> CapNhatTyLeGiamAsync(int maLoaiThe, decimal tyLeMoi, int maNhanVien, decimal? tyLeCuDaXem, CancellationToken ct) => Tra();
        public override Task<KetQuaThuTuc> TraCuuKhachHangAsync(string dienThoai, CancellationToken ct) => Tra();
        public override Task<KetQuaThuTuc> TimKhachHangAsync(string tuKhoa, CancellationToken ct) => Tra();
        public override Task<KetQuaThuTuc> DangKyThanhVienAsync(int maNhanVien, int maCumRap, DangKyThanhVienRequest request, CancellationToken ct) => Tra();
        public override Task<KetQuaThuTuc> CapTheAsync(int maNhanVien, int maCumRap, int maKhachHang, CapTheRequest request, CancellationToken ct) => Tra();
        public override Task<KetQuaThuTuc> GuiDonNghiPhepAsync(int maNhanVien, int maCumRap, DateOnly ngayBatDau, DateOnly ngayKetThuc, string? lyDo, CancellationToken ct) => Tra();
    }

    private static LapPhieuTaiQuayRequest Phieu(IReadOnlyList<int>? ghe, int? kh = null,
        int? the = null, decimal? tyLe = null) =>
        new(5, ghe, kh, the, tyLe);

    public static TheoryData<LapPhieuTaiQuayRequest?> PhieuSai => new()
    {
        null,
        Phieu(null),
        Phieu([]),
        Phieu([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]),  // quá 10 ghế
        Phieu([1, 1]),                                // trùng ghế
        Phieu([0]),
        Phieu([1], the: 3),
        Phieu([1], kh: 2, the: 3, tyLe: 0.3m),
        Phieu([1], tyLe: 0.1m),
        new LapPhieuTaiQuayRequest(0, [1], null),
    };

    [Theory]
    [MemberData(nameof(PhieuSai))]
    public async Task LapPhieuTuChoiDuLieuSaiKhongGoiCsdl(LapPhieuTaiQuayRequest? request)
    {
        var kho = new KhoGia("OK");
        var kq = await TaoService(kho).LapPhieuAsync(1, 1, request, CancellationToken.None);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", kq.MaKetQua);
        Assert.Equal(0, kho.SoLanGoi);
    }

    [Fact]
    public async Task LapPhieuHopLeGoiCsdl()
    {
        var kho = new KhoGia("OK");
        var kq = await TaoService(kho).LapPhieuAsync(1, 1,
            Phieu([3, 1, 2], kh: 2, the: 7, tyLe: 0.15m), CancellationToken.None);
        Assert.True(kq.ThanhCong);
        Assert.Equal(1, kho.SoLanGoi);
    }

    [Fact]
    public async Task KhachLeMuaVeKhongDungThe()
    {
        var kho = new KhoGia("OK");
        var kq = await TaoService(kho).LapPhieuAsync(1, 1, Phieu([1, 2]), CancellationToken.None);
        Assert.True(kq.ThanhCong);
    }

    public static TheoryData<XacNhanHoanTienRequest?> HoanTienSai => new()
    {
        null,
        new XacNhanHoanTienRequest(null, 80000m),
        new XacNhanHoanTienRequest([], 80000m),
        new XacNhanHoanTienRequest([0], 80000m),
        new XacNhanHoanTienRequest([3, 3], 80000m),
        new XacNhanHoanTienRequest([3], null),
        new XacNhanHoanTienRequest([3], 0m),
        new XacNhanHoanTienRequest([3], 1.234m),
    };

    [Theory]
    [MemberData(nameof(HoanTienSai))]
    public async Task XacNhanHoanTienPhaiCoDanhSachKhoanVaTongTien(XacNhanHoanTienRequest? request)
    {
        var kho = new KhoGia("OK");
        var kq = await TaoService(kho).XacNhanDaHoanTienAsync(1, request, 1, 1, CancellationToken.None);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", kq.MaKetQua);
        Assert.Equal(0, kho.SoLanGoi);
    }

    [Fact]
    public async Task XacNhanHoanTienHopLeGoiCsdl()
    {
        var kho = new KhoGia("OK");
        var kq = await TaoService(kho).XacNhanDaHoanTienAsync(
            1, new XacNhanHoanTienRequest([3, 4], 160000m), 1, 1, CancellationToken.None);
        Assert.True(kq.ThanhCong);
        Assert.Equal(1, kho.SoLanGoi);
    }

    public static TheoryData<DangKyThanhVienRequest?> DangKySai => new()
    {
        null,
        new(null, "0912345678", null, null, null, null, null),
        new("A", "0912345678", null, null, null, null, null),               // họ tên quá ngắn
        new("Ngô Văn A", null, null, null, null, null, null),
        new("Ngô Văn A", "0912345678", null, null, "Nam giới", null, null),  // giới tính lạ
        new("Ngô Văn A", "0912345678", null, null, null, "12345", null),     // CCCD sai độ dài
        new("Ngô Văn A", "0912345678", null, null, null, "12345678901a", null),
        new("Ngô Văn A", "0912345678", null, null, null, null, 0),
    };

    [Theory]
    [MemberData(nameof(DangKySai))]
    public async Task DangKyThanhVienTuChoiDuLieuSaiKhongGoiCsdl(DangKyThanhVienRequest? request)
    {
        var kho = new KhoGia("OK");
        var kq = await TaoService(kho).DangKyThanhVienAsync(1, 1, request, CancellationToken.None);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", kq.MaKetQua);
        Assert.Equal(0, kho.SoLanGoi);
    }

    [Fact]
    public async Task DangKyThanhVienHopLeThuLaiKhiBan()
    {
        var kho = new KhoGia("THU_LAI", "OK");
        var kq = await TaoService(kho).DangKyThanhVienAsync(1, 1,
            new("Ngô Văn A", "0912345678", "a@example.com", new DateOnly(2005, 1, 2), "Nam", "012345678901", null), CancellationToken.None);
        Assert.True(kq.ThanhCong);
        Assert.Equal(2, kho.SoLanGoi);
    }

    [Theory]
    [InlineData("Thành viên", true, "DU_LIEU_KHONG_HOP_LE", 0)]  // thẻ Thành viên cấp qua đăng ký
    [InlineData("Sinh viên", false, "DU_LIEU_KHONG_HOP_LE", 0)]  // thiếu hạn thẻ
    [InlineData("Học sinh", true, "OK", 1)]
    public async Task CapTheChiNhanHocSinhSinhVienCoHan(string loai, bool coHan, string ma, int soLanGoi)
    {
        var kho = new KhoGia("OK");
        DateOnly? han = coHan ? new DateOnly(2030, 6, 30) : null;
        var kq = await TaoService(kho).CapTheAsync(1, 1, 2, new(loai, han), CancellationToken.None);
        Assert.Equal(ma, kq.MaKetQua);
        Assert.Equal(soLanGoi, kho.SoLanGoi);
    }

    [Theory]
    [InlineData(null)]
    [InlineData(" a ")]
    public async Task TimThanhVienTuKhoaQuaNgan(string? tuKhoa)
    {
        var kho = new KhoGia("OK");
        Assert.Equal("TU_KHOA_QUA_NGAN", (await TaoService(kho).TimKhachHangAsync(tuKhoa, CancellationToken.None)).MaKetQua);
        Assert.Equal(0, kho.SoLanGoi);
    }

    [Fact]
    public async Task ThuLaiKhiThuTucBaoThuLaiRoiThanhCong()
    {
        var kho = new KhoGia("THU_LAI", "THU_LAI", "OK");
        var kq = await TaoService(kho).ThanhToanAsync(9, 1, 1, new("Tiền mặt", 500000), CancellationToken.None);
        Assert.Equal("OK", kq.MaKetQua);
        Assert.Equal(3, kho.SoLanGoi);
    }

    [Fact]
    public async Task ThuLaiToiDaBaLanRoiTraThuLai()
    {
        var kho = new KhoGia("THU_LAI");
        var kq = await TaoService(kho).HuyVeAsync(9, new([1]), 1, 1, CancellationToken.None);
        Assert.Equal("THU_LAI", kq.MaKetQua);
        Assert.Equal(3, kho.SoLanGoi);
    }

    [Fact]
    public async Task KhongThuLaiKhiLoiNghiepVu()
    {
        var kho = new KhoGia("GHE_DA_CO_NGUOI", "OK");
        var kq = await TaoService(kho).LapPhieuAsync(1, 1, Phieu([1]), CancellationToken.None);
        Assert.Equal("GHE_DA_CO_NGUOI", kq.MaKetQua);
        Assert.Equal(1, kho.SoLanGoi);
    }

    public static TheoryData<ThanhToanQuayRequest?> ThanhToanSai => new()
    {
        null,
        new("Chuyển khoản", 100000),
        new("Tiền mặt", null),
        new("Tiền mặt", 0),
        new("Tiền mặt", 100000.555m),
        new("QR", 180000),   // tiền QR không nhận từ frontend
        new("qr", null),
        new(null, null),
    };

    [Theory]
    [MemberData(nameof(ThanhToanSai))]
    public async Task ThanhToanTuChoiDuLieuSai(ThanhToanQuayRequest? request)
    {
        var kho = new KhoGia("OK");
        var kq = await TaoService(kho).ThanhToanAsync(1, 1, 1, request, CancellationToken.None);
        Assert.Equal("THANH_TOAN_KHONG_HOP_LE", kq.MaKetQua);
        Assert.Equal(0, kho.SoLanGoi);
        Assert.Empty(await _cong.LayGiaoDichChoXuLyAsync(CancellationToken.None));
    }

    [Theory]
    [InlineData("QR", null)]
    [InlineData("Tiền mặt", 200000.0)]
    public async Task ThanhToanHopLe(string phuongThuc, double? tien)
    {
        var kho = new KhoGia("OK");
        var kq = await TaoService(kho).ThanhToanAsync(1, 1, 1,
            new(phuongThuc, tien is null ? null : (decimal)tien), CancellationToken.None);
        Assert.True(kq.ThanhCong);
        Assert.Equal(1, kho.SoLanGoi);
    }

    [Theory]
    [InlineData(0.04)]
    [InlineData(0.21)]
    [InlineData(0.155)]
    [InlineData(-0.1)]
    public async Task CapNhatTyLeNgoaiKhoangHoacQuaHaiChuSoBiTuChoi(double tyLe)
    {
        var kho = new KhoGia("OK");
        var kq = await TaoService(kho).CapNhatTyLeGiamAsync(1, new((decimal)tyLe, null), 1, CancellationToken.None);
        Assert.Equal("TY_LE_KHONG_HOP_LE", kq.MaKetQua);
        Assert.Equal(0, kho.SoLanGoi);
    }

    [Theory]
    [InlineData(0.05)]
    [InlineData(0.2)]
    [InlineData(0.12)]
    public async Task CapNhatTyLeHopLe(double tyLe)
    {
        var kho = new KhoGia("OK");
        var kq = await TaoService(kho).CapNhatTyLeGiamAsync(2, new((decimal)tyLe, 0.15m), 1, CancellationToken.None);
        Assert.True(kq.ThanhCong);
    }

    [Fact]
    public async Task ThemMonKemTuChoiDongVuaCoMonVuaCoCombo()
    {
        var kho = new KhoGia("OK");
        var service = TaoService(kho);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", (await service.ThemMonKemAsync(1, 1, 1, new([new(1, 2, 1)]), CancellationToken.None)).MaKetQua);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", (await service.ThemMonKemAsync(1, 1, 1, new([new(null, null, 1)]), CancellationToken.None)).MaKetQua);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", (await service.ThemMonKemAsync(1, 1, 1, new([new(1, null, 0)]), CancellationToken.None)).MaKetQua);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", (await service.ThemMonKemAsync(1, 1, 1, new([null]), CancellationToken.None)).MaKetQua);
        Assert.True((await service.ThemMonKemAsync(1, 1, 1, new([new(1, null, 2), new(null, 3, 1)]), CancellationToken.None)).ThanhCong);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("   ")]
    [InlineData("012345678901234567890")]
    public async Task TraCuuKhachSdtRongHoacQuaDai(string? sdt)
    {
        var kho = new KhoGia("OK");
        Assert.Equal("SDT_KHONG_HOP_LE", (await TaoService(kho).TraCuuKhachHangAsync(sdt, CancellationToken.None)).MaKetQua);
        Assert.Equal(0, kho.SoLanGoi);
    }

    [Theory]
    [InlineData("DU_LIEU_KHONG_HOP_LE", 400)]
    [InlineData("KHONG_CO_QUYEN", 403)]
    [InlineData("KHONG_TIM_THAY_PHIEU", 404)]
    [InlineData("TY_LE_GIAM_DA_DOI", 409)]
    [InlineData("THE_DA_AP_VE_KHAC", 409)]
    [InlineData("KHACH_DA_CO_HO_SO", 409)]
    [InlineData("TU_KHOA_QUA_NGAN", 400)]
    [InlineData("PHIEU_HET_HAN", 409)]
    [InlineData("THU_LAI", 503)]
    [InlineData("GIAO_DICH_KHONG_KHOP", 409)]
    [InlineData("DA_CHUYEN_HOAN", 409)]
    [InlineData("PHIEU_ONLINE_CHUA_CO_KHACH", 409)]
    [InlineData("MA_LA", 500)]
    public void AnhXaMaKetQuaSangHttp(string ma, int trangThai) =>
        Assert.Equal(trangThai, ThongBaoQuay.Lay(ma).TrangThai);

    private static readonly DateOnly Ngay = new(2030, 1, 10);

    public static TheoryData<GuiDonNghiPhepRequest?> DonNghiSai => new()
    {
        null,
        new(null, Ngay, "Việc nhà"),
        new(Ngay, null, "Việc nhà"),
        new(Ngay.AddDays(1), Ngay, null),                 // kết thúc trước ngày bắt đầu
        new(Ngay, Ngay, new string('a', 301)),            // lý do dài hơn cột 300
    };

    [Theory]
    [MemberData(nameof(DonNghiSai))]
    public async Task GuiDonNghiPhepTuChoiDuLieuSaiKhongGoiCsdl(GuiDonNghiPhepRequest? request)
    {
        var kho = new KhoGia("OK");
        var kq = await TaoService(kho).GuiDonNghiPhepAsync(1, 1, request, CancellationToken.None);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", kq.MaKetQua);
        Assert.Equal(0, kho.SoLanGoi);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("   ")]
    [InlineData("Việc gia đình")]
    public async Task GuiDonNghiPhepHopLeGoiCsdlMotLan(string? lyDo)
    {
        var kho = new KhoGia("OK");
        var kq = await TaoService(kho).GuiDonNghiPhepAsync(1, 1, new(Ngay, Ngay, lyDo), CancellationToken.None);
        Assert.True(kq.ThanhCong);
        Assert.Equal(1, kho.SoLanGoi);
    }

    [Fact]
    public async Task GuiDonNghiPhepChapNhanLyDoDung300KyTuSauKhiCatKhoangTrang()
    {
        var kho = new KhoGia("OK");
        var kq = await TaoService(kho).GuiDonNghiPhepAsync(1, 1, new(Ngay, Ngay.AddDays(29), $"  {new string('a', 300)}  "), CancellationToken.None);
        Assert.True(kq.ThanhCong);
    }

    [Fact]
    public async Task GuiDonNghiPhepThuLaiKhiDeadlock()
    {
        var kho = new KhoGia("THU_LAI", "OK");
        var kq = await TaoService(kho).GuiDonNghiPhepAsync(1, 1, new(Ngay, Ngay, null), CancellationToken.None);
        Assert.True(kq.ThanhCong);
        Assert.Equal(2, kho.SoLanGoi);
    }

    [Theory]
    [InlineData("NGAY_NGHI_KHONG_HOP_LE", 400)]
    [InlineData("TRUNG_DON_NGHI_PHEP", 409)]
    [InlineData("KHONG_TIM_THAY_DON", 404)]
    [InlineData("DON_DA_XU_LY", 409)]
    public void AnhXaMaKetQuaNghiPhepSangHttp(string ma, int trangThai)
    {
        var (status, thongBao) = ThongBaoQuay.Lay(ma);
        Assert.Equal(trangThai, status);
        Assert.NotEqual("Không thể xử lý yêu cầu.", thongBao);
    }

    [Theory]
    [InlineData(1205, true)]
    [InlineData(1222, true)]
    [InlineData(51205, true)]    // deadlock khi chờ khóa mã giao dịch
    [InlineData(51222, true)]    // hết thời gian chờ khóa mã giao dịch
    [InlineData(51000, false)]   // gọi ngoài giao tác: lỗi lập trình
    [InlineData(51001, false)]   // thiếu mã giao dịch
    [InlineData(51223, false)]   // yêu cầu khóa bị hủy / tham số sai
    [InlineData(2627, false)]
    public void ChiThuLaiKhiLoiKhoa(int soLoi, bool thuLai) =>
        Assert.Equal(thuLai, QuayService.LaLoiKhoaNenThuLai(soLoi));

    [Fact]
    public void KetQuaThuTucKhongCoCotMaKetQuaLaThanhCong()
    {
        var kq = new KetQuaThuTuc([[new DongDuLieu { ["soPhieuDaHuy"] = 2 }]]);
        Assert.True(kq.ThanhCong);
        Assert.Empty(kq.Bang(3));
    }
}
