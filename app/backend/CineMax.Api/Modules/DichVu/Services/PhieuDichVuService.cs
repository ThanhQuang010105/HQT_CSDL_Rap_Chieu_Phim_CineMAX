using CineMax.Api.Modules.DichVu.DTOs;
using CineMax.Api.Modules.DichVu.Repositories;

namespace CineMax.Api.Modules.DichVu.Services
{
    public class PhieuDichVuService(PhieuDichVuRepository repository)
    {
        public Task<IReadOnlyList<MucDanhMucDichVu>> LayDanhMucAsync(int maCumRap, CancellationToken cancellationToken) =>
            repository.LayDanhMucAsync(maCumRap, cancellationToken);

        public Task<KetQuaPhieuDichVu> LapPhieuAsync(
            int maCumRap, int maNhanVien, LapPhieuRequest request, CancellationToken cancellationToken)
        {
            if (request.Mon is not { Count: > 0 } || request.Mon.Any(dong => dong is null))
                return Task.FromResult(new KetQuaPhieuDichVu(null, KetQuaPhieuDichVu.DuLieuKhongHopLe));

            return repository.LapPhieuAsync(maCumRap, maNhanVien, request.Mon, cancellationToken);
        }

        public Task<KetQuaPhieuDichVu> HuyPhieuAsync(
            int maDonHang, int maCumRap, int maNhanVien, CancellationToken cancellationToken) =>
            repository.HuyPhieuAsync(maDonHang, maCumRap, maNhanVien, cancellationToken);

        public Task<KetQuaHoSoPhieu> LayPhieuThanhToanAsync(
            int maDonHang, int maCumRap, CancellationToken cancellationToken) =>
            repository.LayPhieuThanhToanAsync(maDonHang, maCumRap, cancellationToken);

        public Task<KetQuaHoSoPhieu> XacNhanThanhToanAsync(
            int maDonHang, int maCumRap, int maNhanVien, XacNhanThanhToanRequest request,
            bool choPhepQrGiaLap, CancellationToken cancellationToken)
        {
            if (request.SoTien is <= 0 or > 9999999999999999.99m || decimal.Round(request.SoTien, 2) != request.SoTien ||
                request.PhuongThuc is not ("Tiền mặt" or "QR"))
                return Task.FromResult(new KetQuaHoSoPhieu("THANH_TOAN_KHONG_HOP_LE"));

            if (request.PhuongThuc == "QR" && !choPhepQrGiaLap)
                return Task.FromResult(new KetQuaHoSoPhieu("CHUA_CO_CONG_QR"));

            return repository.XacNhanThanhToanAsync(
                maDonHang, maCumRap, maNhanVien, request.PhuongThuc, request.SoTien, cancellationToken);
        }

        public Task<KetQuaHoSoPhieu> XuLyGiaoMonAsync(
            int maHoaDon, int maCumRap, bool xacNhan, CancellationToken cancellationToken) =>
            repository.XuLyGiaoMonAsync(maHoaDon, maCumRap, xacNhan, cancellationToken);
    }
}
