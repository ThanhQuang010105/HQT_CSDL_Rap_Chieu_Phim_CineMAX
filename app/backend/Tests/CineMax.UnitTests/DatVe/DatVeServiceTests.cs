using CineMax.Api.Modules.DatVe.DTOs;
using CineMax.Api.Modules.DatVe.Repositories;
using CineMax.Api.Modules.DatVe.Services;
using Xunit;

namespace CineMax.UnitTests.DatVe;

public sealed class DatVeServiceTests
{
    private readonly DatVeService service = new(new DatVeRepository());

    [Theory]
    [InlineData(0)]
    [InlineData(-5)]
    public async Task TuChoiMaSuatChieuKhongHopLe(int maSuatChieu)
    {
        var soDo = await service.DocSuatVaSoDoGheAsync(maSuatChieu, CancellationToken.None);
        Assert.Equal("KHONG_TIM_THAY_SUAT", soDo.MaKetQua);

        var ketQua = await service.TaoPhieuDatOnlineAsync(1, new TaoPhieuDatRequest(maSuatChieu, [1]), CancellationToken.None);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", ketQua.MaKetQua);
    }

    [Fact]
    public async Task TuChoiDanhSachGheRongHoacTrungHoacAm()
    {
        var rong = await service.TaoPhieuDatOnlineAsync(1, new TaoPhieuDatRequest(1, []), CancellationToken.None);
        var thieu = await service.TaoPhieuDatOnlineAsync(1, new TaoPhieuDatRequest(1, null), CancellationToken.None);
        var gheAm = await service.TaoPhieuDatOnlineAsync(1, new TaoPhieuDatRequest(1, [1, 0]), CancellationToken.None);
        var trung = await service.TaoPhieuDatOnlineAsync(1, new TaoPhieuDatRequest(1, [2, 2]), CancellationToken.None);

        Assert.Equal("DU_LIEU_KHONG_HOP_LE", rong.MaKetQua);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", thieu.MaKetQua);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", gheAm.MaKetQua);
        Assert.Equal("DU_LIEU_KHONG_HOP_LE", trung.MaKetQua);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-3)]
    public async Task TuChoiMaTheKhongHopLe(int maThe)
    {
        var ketQua = await service.TaoPhieuDatOnlineAsync(1, new TaoPhieuDatRequest(1, [1], MaThe: maThe), CancellationToken.None);
        Assert.Equal("THE_UU_DAI_KHONG_HOP_LE", ketQua.MaKetQua);
    }

    [Fact]
    public async Task TuChoiKhachVangLaiDungTheUuDai()
    {
        var request = new TaoPhieuDatRequest(
            1, [1], MaThe: 1,
            HoTenKhachVangLai: "Khách Vãng Lai",
            DienThoaiKhachVangLai: "0901234567");

        var ketQua = await service.TaoPhieuDatOnlineAsync(null, request, CancellationToken.None);
        Assert.Equal("THE_UU_DAI_KHONG_HOP_LE", ketQua.MaKetQua);
    }

    [Theory]
    [InlineData("Khách", null, null)]
    [InlineData("", "0901234567", null)]
    [InlineData("   ", "0901234567", null)]
    [InlineData("Nguyen Van A", "1901234567", null)]
    [InlineData("Nguyen Van A", "090123456", null)]
    [InlineData("Nguyen Van A", "09012345678", null)]
    [InlineData("Nguyen Van A", "0901234567", "khong-phai-email")]
    public async Task TuChoiThongTinKhachVangLaiSaiDinhDang(string? hoTen, string? dienThoai, string? email)
    {
        var request = new TaoPhieuDatRequest(
            1, [1],
            HoTenKhachVangLai: hoTen,
            DienThoaiKhachVangLai: dienThoai,
            EmailKhachVangLai: email);

        var ketQua = await service.TaoPhieuDatOnlineAsync(null, request, CancellationToken.None);
        Assert.Equal("THONG_TIN_KHACH_KHONG_HOP_LE", ketQua.MaKetQua);
    }

    [Fact]
    public async Task TuChoiDocChiTietPhieuVoiThamSoKhongHopLe()
    {
        var khongThay = await service.DocChiTietPhieuDatAsync(0, 1, CancellationToken.None);
        var khongQuyen = await service.DocChiTietPhieuDatAsync(1, 0, CancellationToken.None);

        Assert.Equal("KHONG_TIM_THAY_PHIEU", khongThay.MaKetQua);
        Assert.Equal("KHONG_CO_QUYEN", khongQuyen.MaKetQua);
    }

    [Theory]
    [InlineData(0, "Nguyen Van A", "0901234567", null, "KHONG_TIM_THAY_PHIEU")]
    [InlineData(1, "", "0901234567", null, "THONG_TIN_KHACH_KHONG_HOP_LE")]
    [InlineData(1, "Nguyen Van A", "1901234567", null, "THONG_TIN_KHACH_KHONG_HOP_LE")]
    [InlineData(1, "Nguyen Van A", "0901234567", "sai-email", "THONG_TIN_KHACH_KHONG_HOP_LE")]
    public async Task TuChoiCapNhatKhachVangLaiKhongHopLe(
        int maDatVe, string hoTen, string dienThoai, string? email, string expected)
    {
        var (_, tokenHash) = GuestBookingTokenHelper.TaoTokenMoi();
        var ketQua = await service.CapNhatKhachVangLaiPhieuDatAsync(
            maDatVe,
            tokenHash,
            new CapNhatKhachVangLaiRequest(hoTen, dienThoai, email),
            CancellationToken.None);

        Assert.Equal(expected, ketQua.MaKetQua);
    }

    [Fact]
    public async Task TuChoiCapNhatKhachVangLaiKhiThieuHoacSaiTokenPhien()
    {
        var req = new CapNhatKhachVangLaiRequest("Nguyen Van A", "0901234567", null);
        var thieu = await service.CapNhatKhachVangLaiPhieuDatAsync(1, null, req, CancellationToken.None);
        var saiDoDai = await service.CapNhatKhachVangLaiPhieuDatAsync(1, new byte[16], req, CancellationToken.None);

        Assert.Equal("KHONG_CO_QUYEN", thieu.MaKetQua);
        Assert.Equal("KHONG_CO_QUYEN", saiDoDai.MaKetQua);
    }

    [Theory]
    [InlineData(null, null)]
    [InlineData(" ", "0901234567")]
    [InlineData("Khách QA", "09012345678")]
    public async Task LuuTaiBuocBaBatBuocHoTenVaSoDienThoaiHopLe(string? hoTen, string? dienThoai)
    {
        var request = new CapNhatKhachVangLaiRequest(hoTen, dienThoai);
        var result = await service.CapNhatKhachVangLaiPhieuDatAsync(1, new byte[32], request, CancellationToken.None);
        Assert.Equal("THONG_TIN_KHACH_KHONG_HOP_LE", result.MaKetQua);
    }

    [Fact]
    public void GuestBookingTokenHelperXacMinhDungMaDatVeVaToken()
    {
        var (token, expectedHash) = GuestBookingTokenHelper.TaoTokenMoi();
        var cookie = GuestBookingTokenHelper.DongGoiCookie(42, token);

        var parsed = GuestBookingTokenHelper.DocVaBamCookie(cookie, 42);
        Assert.NotNull(parsed);
        Assert.Equal(expectedHash, parsed);

        Assert.Null(GuestBookingTokenHelper.DocVaBamCookie(cookie, 43));
        Assert.Null(GuestBookingTokenHelper.DocVaBamCookie("42.short", 42));
        Assert.Null(GuestBookingTokenHelper.DocVaBamCookie("42.invalid!chars!123456789012345678901234567890", 42));
        Assert.Null(GuestBookingTokenHelper.DocVaBamCookie(null, 42));
    }
}
