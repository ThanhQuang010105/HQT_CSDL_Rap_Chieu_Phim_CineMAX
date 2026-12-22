using System.Text.Json;
using CineMax.Api.Modules.DatVe.DTOs;
using CineMax.Api.Modules.DatVe.Repositories;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.DatVe.Services;

public interface IHuyVeService
{
    Task<KetQuaHuyVe> XuLyAsync(int id, int? khach, byte[]? token, HuyVeRequest request, bool xacNhan, CancellationToken ct);
}

internal sealed partial class HuyVeService(ICongHoanVe cong, ILogger<HuyVeService> logger) : IHuyVeService
{
    [LoggerMessage(Level = LogLevel.Warning, Message = "Chưa xác nhận hoàn vé {MaHoanTien}, giao dịch {MaGiaoDich}.")]
    private static partial void LogChoHoan(ILogger logger, Exception ex, int maHoanTien, string? maGiaoDich);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Không đọc được yêu cầu hoàn vé đang chờ.")]
    private static partial void LogDanhSach(ILogger logger, Exception ex);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Không thể kiểm tra hủy vé của phiếu {MaDatVe}.")]
    private static partial void LogKiemTra(ILogger logger, Exception ex, int maDatVe);

    private static bool LoiTamThoi(Exception ex) => ex is SqlException or IOException or InvalidDataException
        or UnauthorizedAccessException or JsonException or TimeoutException;

    public async Task<KetQuaHuyVe> XuLyAsync(int id, int? khach, byte[]? token, HuyVeRequest request,
        bool xacNhan, CancellationToken ct)
    {
        if (request.DanhSachVe is not { Count: > 0 } ve || ve.Any(x => x <= 0) || ve.Distinct().Count() != ve.Count
            || (xacNhan ? request.MaBaoGia is not { Length: 64 } || !request.MaBaoGia.All(char.IsAsciiHexDigit)
                        : request.MaBaoGia != null))
            return new("DU_LIEU_KHONG_HOP_LE");

        var baoGia = xacNhan ? Convert.FromHexString(request.MaBaoGia!) : null;
        for (var lan = 0; ; lan++)
        {
            try
            {
                // Không giữ giao tác SQL khi tra cổng. SP chốt xác thực lại cả quyền và báo giá.
                var (kq, thu) = await HuyVeRepository.XuLyAsync(id, khach, token, ve, baoGia, false, ct);
                if (thu == null) return kq;
                if (kq.MaKetQua == "DA_HUY")
                {
                    await DoiSoatAsync(id, ct);
                    return kq;
                }
                if (thu.PhuongThuc != "Tiền mặt" && !await cong.KhopBienNhanAsync(thu, ct))
                    return new("GIAO_DICH_KHONG_KHOP");
                if (!xacNhan) return kq;
                var (daHuy, _) = await HuyVeRepository.XuLyAsync(id, khach, token, ve, baoGia, true, ct);
                if (daHuy.MaKetQua == "OK" && thu.PhuongThuc != "Tiền mặt")
                    await DoiSoatAsync(id, ct);
                return daHuy;
            }
            catch (SqlException ex) when (lan < 2 && ex.Number is 1205 or 1222 or 51205 or 51222)
            {
                await Task.Delay(TimeSpan.FromMilliseconds(100 * (lan + 1)), ct);
            }
            catch (Exception ex) when (LoiTamThoi(ex))
            {
                LogKiemTra(logger, ex, id);
                return new("THU_LAI");
            }
        }
    }

    internal async Task DoiSoatAsync(int? id, CancellationToken ct)
    {
        List<KhoanHoanVe> ds;
        try { ds = await HuyVeRepository.DocChoHoanAsync(id, ct); }
        catch (Exception ex) when (LoiTamThoi(ex))
        {
            LogDanhSach(logger, ex);
            return;
        }
        foreach (var khoan in ds)
        {
            ct.ThrowIfCancellationRequested();
            try
            {
                var daHoan = await cong.HoanAsync(khoan, ct);
                await HuyVeRepository.GhiXacNhanAsync(khoan, daHoan, ct);
            }
            catch (Exception ex) when (LoiTamThoi(ex))
            {
                LogChoHoan(logger, ex, khoan.MaHoanTien, khoan.Thu.MaGiaoDich);
            }
        }
    }
}
