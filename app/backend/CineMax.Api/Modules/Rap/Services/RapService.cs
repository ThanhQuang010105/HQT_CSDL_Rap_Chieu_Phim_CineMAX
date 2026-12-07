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
        int maNhanVien, int maCumRap, CancellationToken cancellationToken) =>
        repository.DocDuLieuLapLichAsync(maNhanVien, maCumRap, cancellationToken);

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

    // LICH_SU_SUAT_CHIEU.LyDo là NVARCHAR(300).
    private static bool LyDoHopLe(string? lyDo) => lyDo is { Length: > 0 and <= 300 };
}
