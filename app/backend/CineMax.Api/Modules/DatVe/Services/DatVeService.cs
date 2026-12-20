using System.Text.RegularExpressions;
using CineMax.Api.Modules.DatVe.DTOs;
using CineMax.Api.Modules.DatVe.Repositories;

namespace CineMax.Api.Modules.DatVe.Services;

public sealed partial class DatVeService(DatVeRepository repository)
{
    [GeneratedRegex(@"^0\d{9}$")]
    private static partial Regex SoDienThoaiHopLe();

    [GeneratedRegex(@"^[^@\s]+@[^@\s]+\.[^@\s]+$")]
    private static partial Regex EmailHopLe();

    public Task<IReadOnlyList<SuatChieuMoBanDto>> DocDanhSachSuatMoBanAsync(
        int? maCumRap, int? maPhim, CancellationToken cancellationToken)
    {
        if (maCumRap is <= 0 || maPhim is <= 0)
            return Task.FromResult<IReadOnlyList<SuatChieuMoBanDto>>([]);

        return repository.DocDanhSachSuatMoBanAsync(maCumRap, maPhim, cancellationToken);
    }

    public Task<SoDoGheResponse> DocSuatVaSoDoGheAsync(int maSuatChieu, CancellationToken cancellationToken)
    {
        if (maSuatChieu <= 0)
            return Task.FromResult(SoDoGheResponse.KhongTimThay(maSuatChieu));

        return repository.DocSuatVaSoDoGheAsync(maSuatChieu, cancellationToken);
    }

    public Task<IReadOnlyList<TheUuDaiDto>> DocTheUuDaiConHieuLucAsync(int maKhachHang, CancellationToken cancellationToken)
    {
        if (maKhachHang <= 0)
            return Task.FromResult<IReadOnlyList<TheUuDaiDto>>([]);

        return repository.DocTheUuDaiConHieuLucAsync(maKhachHang, cancellationToken);
    }

    public Task<KetQuaTaoPhieuDat> TaoPhieuDatOnlineAsync(
        int? maKhachHang,
        TaoPhieuDatRequest? request,
        CancellationToken cancellationToken,
        byte[]? maBiMatPhienHash = null)
    {
        if (request is null || request.MaSuatChieu <= 0)
            return Task.FromResult(new KetQuaTaoPhieuDat("DU_LIEU_KHONG_HOP_LE"));

        var ghe = request.DanhSachMaGhe;
        if (ghe is not { Count: > 0 } || ghe.Any(id => id <= 0) || ghe.Distinct().Count() != ghe.Count)
            return Task.FromResult(new KetQuaTaoPhieuDat("DU_LIEU_KHONG_HOP_LE"));

        if (request.MaThe is <= 0)
            return Task.FromResult(new KetQuaTaoPhieuDat("THE_UU_DAI_KHONG_HOP_LE"));

        string? hoTenVangLai = null;
        string? dienThoaiVangLai = null;
        string? emailVangLai = null;

        if (maKhachHang is null)
        {
            if (request.MaThe is not null)
                return Task.FromResult(new KetQuaTaoPhieuDat("THE_UU_DAI_KHONG_HOP_LE"));

            hoTenVangLai = string.IsNullOrWhiteSpace(request.HoTenKhachVangLai)
                ? null
                : request.HoTenKhachVangLai.Trim();
            dienThoaiVangLai = string.IsNullOrWhiteSpace(request.DienThoaiKhachVangLai)
                ? null
                : request.DienThoaiKhachVangLai.Trim();
            emailVangLai = string.IsNullOrWhiteSpace(request.EmailKhachVangLai)
                ? null
                : request.EmailKhachVangLai.Trim();

            var coThongTinVangLai = hoTenVangLai is not null || dienThoaiVangLai is not null || emailVangLai is not null;
            if (coThongTinVangLai && !ThongTinKhachVangLaiHopLe(hoTenVangLai, dienThoaiVangLai, emailVangLai))
                return Task.FromResult(new KetQuaTaoPhieuDat("THONG_TIN_KHACH_KHONG_HOP_LE"));
        }
        else if (maKhachHang <= 0)
        {
            return Task.FromResult(new KetQuaTaoPhieuDat("DU_LIEU_KHONG_HOP_LE"));
        }

        return repository.TaoPhieuDatAsync(
            "Online", maKhachHang, null, request.MaSuatChieu, request.MaThe,
            ghe, hoTenVangLai, dienThoaiVangLai, emailVangLai,
            maKhachHang is null ? maBiMatPhienHash : null,
            cancellationToken);
    }

    public Task<KetQuaTaoPhieuDat> CapNhatGheGiuAsync(
        int maDatVe, int maGhe, bool giu, int? maKhachHang, byte[]? token, CancellationToken ct)
    {
        if (maDatVe <= 0 || maGhe <= 0) return Task.FromResult(new KetQuaTaoPhieuDat("DU_LIEU_KHONG_HOP_LE"));
        return repository.CapNhatGheGiuAsync(maDatVe, maGhe, giu, maKhachHang, token, ct);
    }

    public Task<KetQuaTaoPhieuDat> CapNhatKhachVangLaiPhieuDatAsync(
        int maDatVe,
        byte[]? maBiMatPhienHash,
        CapNhatKhachVangLaiRequest? request,
        CancellationToken cancellationToken)
    {
        if (maDatVe <= 0)
            return Task.FromResult(new KetQuaTaoPhieuDat("KHONG_TIM_THAY_PHIEU"));
        if (maBiMatPhienHash is not { Length: 32 })
            return Task.FromResult(new KetQuaTaoPhieuDat("KHONG_CO_QUYEN"));
        if (request is null)
            return Task.FromResult(new KetQuaTaoPhieuDat("THONG_TIN_KHACH_KHONG_HOP_LE"));

        var hoTen = request.HoTenKhachVangLai?.Trim();
        var dienThoai = request.DienThoaiKhachVangLai?.Trim();
        var email = string.IsNullOrWhiteSpace(request.EmailKhachVangLai)
            ? null
            : request.EmailKhachVangLai.Trim();

        if (!ThongTinKhachVangLaiHopLe(hoTen, dienThoai, email))
            return Task.FromResult(new KetQuaTaoPhieuDat("THONG_TIN_KHACH_KHONG_HOP_LE"));

        return repository.CapNhatKhachVangLaiPhieuDatAsync(
            maDatVe, hoTen!, dienThoai!, email, maBiMatPhienHash, cancellationToken);
    }

    internal static bool ThongTinKhachVangLaiHopLe(string? hoTen, string? dienThoai, string? email) =>
        !string.IsNullOrEmpty(hoTen) && hoTen.Length <= 100 &&
        !string.IsNullOrEmpty(dienThoai) && SoDienThoaiHopLe().IsMatch(dienThoai) &&
        (email is null || (email.Length <= 100 && EmailHopLe().IsMatch(email)));

    public Task<KetQuaDocChiTietPhieuDat> DocChiTietPhieuDatAsync(
        int maDatVe, int maKhachHang, CancellationToken cancellationToken) =>
        DocChiTietPhieuDatAsync(maDatVe, (int?)maKhachHang, null, cancellationToken);

    public Task<KetQuaDocChiTietPhieuDat> DocChiTietPhieuDatAsync(
        int maDatVe, int? maKhachHang, byte[]? maBiMatPhienHash, CancellationToken cancellationToken)
    {
        if (maDatVe <= 0)
            return Task.FromResult(new KetQuaDocChiTietPhieuDat("KHONG_TIM_THAY_PHIEU"));
        if (maKhachHang is <= 0)
            return Task.FromResult(new KetQuaDocChiTietPhieuDat("KHONG_CO_QUYEN"));
        if (maKhachHang is null && maBiMatPhienHash is not { Length: 32 })
            return Task.FromResult(new KetQuaDocChiTietPhieuDat("KHONG_CO_QUYEN"));

        return repository.DocChiTietPhieuDatAsync(
            maDatVe, maKhachHang, maBiMatPhienHash, kiemTraQuyen: true, cancellationToken);
    }
}
