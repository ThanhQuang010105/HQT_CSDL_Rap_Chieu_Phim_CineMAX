using System.Text.Json;
using CineMax.Api.Core.ThanhToan;
using CineMax.Api.Modules.DatVe.DTOs;
using CineMax.Api.Modules.Quay.Services;

namespace CineMax.Api.Modules.DatVe.Services;

// Hợp đồng tích hợp của TV2. Khi có cổng hoàn chung, thay đăng ký này tại Program.
internal interface ICongHoanVe
{
    Task<bool> KhopBienNhanAsync(KhoanThuVe thu, CancellationToken ct);
    Task<DateTimeOffset> HoanAsync(KhoanHoanVe khoan, CancellationToken ct);
}

// Mô phỏng hoàn từng phần ở phía cổng, cùng giới hạn một tiến trình với CongThanhToanGiaLap.
// HOAN_TIEN là nguồn yêu cầu duy nhất. Tệp này là biên nhận đã trả của cổng, ngoài SQL.
internal sealed class CongHoanVeGiaLap(ICongThanhToan cong, string thuMuc) : ICongHoanVe, IDisposable
{
    private sealed record BienNhan(string MaGiaoDich, int MaHoaDon, int MaHoanTien, decimal TienHoan,
        DateTimeOffset ThoiGianHoan);

    private readonly SemaphoreSlim _khoa = new(1, 1);
    private readonly string _tep = Path.Combine(thuMuc, "hoan-ve.json");

    public async Task<bool> KhopBienNhanAsync(KhoanThuVe thu, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(thu.MaGiaoDich)) return false;
        var goc = await cong.TimTheoThamChieuAsync(
            ThamChieuPhieu.Online(thu.MaDatVe, thu.MaHoaDon, thu.NgayLap), ct);
        if (goc?.MaGiaoDich != thu.MaGiaoDich && thu.PhuongThuc == "QR")
            goc = await cong.TimTheoThamChieuAsync(QuayService.ThamChieuQr(thu.MaHoaDon, thu.NgayLap), ct);
        return goc != null && goc.MaGiaoDich == thu.MaGiaoDich && goc.MaHoaDon == thu.MaHoaDon
            && goc.TrangThai == CongThanhToanGiaLap.TrangThaiThanhCong && goc.PhuongThuc == thu.PhuongThuc
            && goc.SoTienDaThu == thu.SoTien;
    }

    public async Task<DateTimeOffset> HoanAsync(KhoanHoanVe khoan, CancellationToken ct)
    {
        var thu = khoan.Thu;
        if (khoan.TienHoan <= 0 || khoan.MaHoanTien <= 0 || !await KhopBienNhanAsync(thu, ct))
            throw new InvalidDataException("Không xác định được khoản thu để hoàn vé.");

        await _khoa.WaitAsync(ct);
        try
        {
            var ds = await DocAsync(ct);
            var cu = ds.Find(x => x.MaHoanTien == khoan.MaHoanTien && x.MaGiaoDich == thu.MaGiaoDich);
            if (cu != null)
            {
                if (cu.MaHoaDon != thu.MaHoaDon || cu.TienHoan != khoan.TienHoan)
                    throw new InvalidDataException("Yêu cầu hoàn khác biên nhận đã lưu.");
                return cu.ThoiGianHoan;
            }
            if (ds.Where(x => x.MaGiaoDich == thu.MaGiaoDich).Sum(x => x.TienHoan) + khoan.TienHoan > thu.SoTien)
                throw new InvalidDataException("Tổng hoàn vượt số tiền đã thu.");

            var lucHoan = DateTimeOffset.UtcNow;
            ds.Add(new(thu.MaGiaoDich!, thu.MaHoaDon, khoan.MaHoanTien, khoan.TienHoan, lucHoan));
            var tam = _tep + ".tmp";
            await using (var file = new FileStream(tam, FileMode.Create, FileAccess.Write, FileShare.None, 4096, true))
            {
                await JsonSerializer.SerializeAsync(file, ds, cancellationToken: ct);
                file.Flush(flushToDisk: true);
            }
            File.Move(tam, _tep, overwrite: true);
            return lucHoan;
        }
        finally { _khoa.Release(); }
    }

    private async Task<List<BienNhan>> DocAsync(CancellationToken ct)
    {
        try
        {
            await using var file = File.OpenRead(_tep);
            return await JsonSerializer.DeserializeAsync<List<BienNhan>>(file, cancellationToken: ct)
                ?? throw new InvalidDataException("Không đọc được biên nhận hoàn.");
        }
        catch (FileNotFoundException) { return []; }
    }

    public void Dispose() => _khoa.Dispose();
}
