// =============================================================
// Phụ trách: TV1
// Mô tả: Business Logic Layer cho module Rạp.
// Quy tắc lịch chiếu (trùng giờ, giờ mở cửa, giá) nằm trong stored procedure.
// =============================================================
using CineMax.Api.Modules.Rap.DTOs;
using CineMax.Api.Modules.Rap.Repositories;

namespace CineMax.Api.Modules.Rap.Services;

public sealed class RapService(RapRepository repository)
{
    public Task<KetQuaDocDuLieuLapLich> DocDuLieuLapLichAsync(
        int maNhanVien, int maCumRap, CancellationToken cancellationToken, DateOnly? ngay = null) =>
        repository.DocDuLieuLapLichAsync(maNhanVien, maCumRap, cancellationToken, ngay);

    public Task<KetQuaDocLichChieu> DocLichChieuNgayAsync(
        int maNhanVien, int maCumRap, DateOnly ngay, CancellationToken cancellationToken) =>
        repository.DocLichChieuNgayAsync(maNhanVien, maCumRap, ngay, cancellationToken);

    public Task<KetQuaTaoSuatChieu> TaoSuatChieuAsync(
        int maNhanVien, int maCumRap, TaoSuatChieuRequest request, CancellationToken cancellationToken)
    {
        // Giờ chiếu là giờ Việt Nam, không kèm múi giờ (không nhận hậu tố Z hay +07:00).
        if (request is not { MaPhim: > 0, MaPhong: > 0, MaGia: > 0, ThoiGianBatDau: { Kind: DateTimeKind.Unspecified } })
            return Task.FromResult(new KetQuaTaoSuatChieu("DU_LIEU_KHONG_HOP_LE"));

        return repository.TaoSuatChieuAsync(maNhanVien, maCumRap, request, cancellationToken);
    }

    public Task<KetQuaDocDuLieuSuCo> DocDuLieuSuCoAsync(
        int maNhanVien, int maCumRap, CancellationToken cancellationToken) =>
        repository.DocDuLieuSuCoAsync(maNhanVien, maCumRap, cancellationToken);

    public Task<KetQuaXuLySuCo> HuySuatAsync(
        int maNhanVien, int maCumRap, int maSuatChieu, HuySuatRequest request, CancellationToken cancellationToken)
    {
        var lyDo = request.LyDo?.Trim();
        if (maSuatChieu <= 0 || !LyDoHopLe(lyDo))
            return Task.FromResult(new KetQuaXuLySuCo("DU_LIEU_KHONG_HOP_LE"));

        return repository.HuySuatAsync(maNhanVien, maCumRap, maSuatChieu, lyDo!, cancellationToken);
    }

    public Task<KetQuaXuLySuCo> ChuyenPhongAsync(
        int maNhanVien, int maCumRap, int maSuatChieu, ChuyenPhongRequest request, CancellationToken cancellationToken)
    {
        var lyDo = request.LyDo?.Trim();
        if (maSuatChieu <= 0 || request.MaPhongMoi <= 0 || !LyDoHopLe(lyDo))
            return Task.FromResult(new KetQuaXuLySuCo("DU_LIEU_KHONG_HOP_LE"));

        return repository.ChuyenPhongAsync(
            maNhanVien, maCumRap, maSuatChieu, request.MaPhongMoi, lyDo!, cancellationToken);
    }

    public Task<KetQuaDocPhongChieu> DocPhongChieuAsync(
        int maNhanVien, int maCumRap, CancellationToken cancellationToken) =>
        repository.DocPhongChieuAsync(maNhanVien, maCumRap, cancellationToken);

    public Task<KetQuaPhongChieu> CapNhatTrangThaiPhongAsync(
        int maNhanVien, int maCumRap, int maPhong, TrangThaiPhongRequest request, CancellationToken cancellationToken)
    {
        if (maPhong <= 0 || request.TrangThai is not ("Sẵn sàng" or "Đang dọn dẹp" or "Bảo trì"))
            return Task.FromResult(new KetQuaPhongChieu("DU_LIEU_KHONG_HOP_LE"));

        return repository.CapNhatTrangThaiPhongAsync(maNhanVien, maCumRap, maPhong, request.TrangThai, cancellationToken);
    }

    public Task<KetQuaPhongChieu> GhiBaoTriPhongAsync(
        int maNhanVien, int maCumRap, int maPhong, BaoTriPhongRequest request, CancellationToken cancellationToken)
    {
        var thietBi = request.LoaiThietBi?.Trim();
        var moTa = request.MoTa?.Trim();
        // BAO_TRI_PHONG: LoaiThietBi NVARCHAR(50), MoTa NVARCHAR(300); giờ Việt Nam không kèm múi giờ.
        if (maPhong <= 0 || thietBi is not { Length: > 0 and <= 50 } || moTa?.Length > 300
            || request.ThoiGianBatDau is { Kind: not DateTimeKind.Unspecified })
            return Task.FromResult(new KetQuaPhongChieu("DU_LIEU_KHONG_HOP_LE"));

        return repository.GhiBaoTriPhongAsync(
            maNhanVien, maCumRap, maPhong, thietBi, moTa, request.ThoiGianBatDau, cancellationToken);
    }

    public Task<KetQuaPhongChieu> HoanTatBaoTriPhongAsync(
        int maNhanVien, int maCumRap, int maBaoTriPhong, CancellationToken cancellationToken) =>
        maBaoTriPhong <= 0
            ? Task.FromResult(new KetQuaPhongChieu("DU_LIEU_KHONG_HOP_LE"))
            : repository.HoanTatBaoTriPhongAsync(maNhanVien, maCumRap, maBaoTriPhong, cancellationToken);

    public Task<KetQuaDocBaoTriGhe> DocBaoTriGheAsync(
        int maNhanVien, int maCumRap, CancellationToken cancellationToken) =>
        repository.DocBaoTriGheAsync(maNhanVien, maCumRap, cancellationToken);

    public Task<KetQuaChiTietGhe> ChiTietGheAsync(
        int maNhanVien, int maCumRap, int maGhe, CancellationToken cancellationToken) =>
        maGhe <= 0
            ? Task.FromResult(new KetQuaChiTietGhe("KHONG_TIM_THAY_GHE"))
            : repository.ChiTietGheAsync(maNhanVien, maCumRap, maGhe, cancellationToken);

    public Task<KetQuaBaoHongGhe> BaoHongGheAsync(
        int maNhanVien, int maCumRap, int maGhe, BaoHongGheRequest request, CancellationToken cancellationToken)
    {
        var moTa = request.MoTa?.Trim();
        // BAO_TRI_GHE.MoTa là NVARCHAR(300).
        if (maGhe <= 0 || moTa is not { Length: > 0 and <= 300 })
            return Task.FromResult(new KetQuaBaoHongGhe("DU_LIEU_KHONG_HOP_LE", 0, []));

        return repository.BaoHongGheAsync(maNhanVien, maCumRap, maGhe, moTa, cancellationToken);
    }

    public Task<KetQuaCapNhatMoTaGhe> CapNhatMoTaBaoTriGheAsync(
        int maNhanVien, int maCumRap, int maGhe, BaoHongGheRequest request, CancellationToken cancellationToken)
    {
        var moTa = request.MoTa?.Trim();
        if (maGhe <= 0 || moTa is not { Length: > 0 and <= 300 })
            return Task.FromResult(new KetQuaCapNhatMoTaGhe("DU_LIEU_KHONG_HOP_LE"));

        return repository.CapNhatMoTaBaoTriGheAsync(maNhanVien, maCumRap, maGhe, moTa, cancellationToken);
    }

    public Task<KetQuaHoanTatGhe> HoanTatBaoTriGheAsync(
        int maNhanVien, int maCumRap, int maGhe, CancellationToken cancellationToken) =>
        maGhe <= 0
            ? Task.FromResult(new KetQuaHoanTatGhe("DU_LIEU_KHONG_HOP_LE"))
            : repository.HoanTatBaoTriGheAsync(maNhanVien, maCumRap, maGhe, cancellationToken);

    public Task<KetQuaDocBangGia> DocBangGiaAsync(int maNhanVien, CancellationToken cancellationToken) =>
        repository.DocBangGiaAsync(maNhanVien, cancellationToken);

    public Task<KetQuaBangGia> ThemBangGiaAsync(
        int maNhanVien, ThemBangGiaRequest request, CancellationToken cancellationToken)
    {
        if (request.LoaiPhong is not ("2D Standard" or "3D" or "IMAX" or "ScreenX")
            || request.KhungGio is not ("Suất sớm" or "Suất tối")
            || request.LoaiNgay is not ("Ngày thường" or "Cuối tuần" or "Lễ")
            || request.GiaVe is <= 0 or > 100_000_000 || request.NgayApDung is null
            || request.NgayKetThuc < request.NgayApDung)
            return Task.FromResult(new KetQuaBangGia("DU_LIEU_KHONG_HOP_LE"));

        return repository.ThemBangGiaAsync(maNhanVien, request, cancellationToken);
    }

    public Task<KetQuaBangGia> KetThucBangGiaAsync(
        int maNhanVien, int maGia, KetThucBangGiaRequest request, CancellationToken cancellationToken) =>
        maGia <= 0 || request.NgayKetThuc is not { } ngay
            ? Task.FromResult(new KetQuaBangGia("DU_LIEU_KHONG_HOP_LE"))
            : repository.KetThucBangGiaAsync(maNhanVien, maGia, ngay, cancellationToken);

    // LICH_SU_SUAT_CHIEU.LyDo là NVARCHAR(300).
    private static bool LyDoHopLe(string? lyDo) => lyDo is { Length: > 0 and <= 300 };
}
