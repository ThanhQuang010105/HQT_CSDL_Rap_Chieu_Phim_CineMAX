using CineMax.Api.Modules.TepAnh.DTOs;
using CineMax.Api.Modules.TepAnh.Repositories;
using CineMax.Api.Modules.TepAnh.Storage;
using Microsoft.Data.SqlClient;
using SkiaSharp;

namespace CineMax.Api.Modules.TepAnh.Services;

public sealed partial class TepAnhService(TepAnhRepository repository, KhoAnhR2 khoAnh, ILogger<TepAnhService> logger)
{
    public const long GioiHanTep = 5 * 1024 * 1024;
    private const int GioiHanCanh = 4096;
    private const long GioiHanDiemAnh = 12_000_000;
    private const string LoaiMimeLuu = "image/webp";

    public async Task<KetQuaTaiAnh> TaiAnhAsync(
        LoaiDoiTuongAnh loai, int ma, IFormFile? tep, CancellationToken cancellationToken,
        BannerRequest? banner = null, byte[]? phienBanPhim = null, int? maNguoiThucHien = null)
    {
        if (tep is null || tep.Length == 0) return new(MaKetQuaTaiAnh.ThieuTep);
        if (tep.Length > GioiHanTep) return new(MaKetQuaTaiAnh.TepQuaLon);

        using var tepGoc = tep.OpenReadStream();
        using var codec = SKCodec.Create(tepGoc);
        if (codec is null || codec.EncodedFormat is not (SKEncodedImageFormat.Jpeg or SKEncodedImageFormat.Png or SKEncodedImageFormat.Webp))
            return new(MaKetQuaTaiAnh.DinhDangKhongHoTro);

        var thongTinAnh = codec.Info;
        if (thongTinAnh.Width is <= 0 or > GioiHanCanh || thongTinAnh.Height is <= 0 or > GioiHanCanh ||
            (long)thongTinAnh.Width * thongTinAnh.Height > GioiHanDiemAnh)
            return new(MaKetQuaTaiAnh.KichThuocKhongHopLe);
        if (codec.FrameCount > 1) return new(MaKetQuaTaiAnh.DinhDangKhongHoTro);

        using var anh = new SKBitmap(thongTinAnh.WithColorType(SKColorType.Rgba8888));
        if (codec.GetPixels(anh.Info, anh.GetPixels()) != SKCodecResult.Success)
            return new(MaKetQuaTaiAnh.AnhKhongHopLe);

        try
        {
            if (!await repository.TonTaiDoiTuongAsync(loai, ma, cancellationToken))
                return new(MaKetQuaTaiAnh.KhongTimThay);
        }
        catch (SqlException error)
        {
            GhiLoiTraDoiTuong(logger, error, loai, ma);
            return new(MaKetQuaTaiAnh.LoiLuuMetadata);
        }

        var doiChieu = codec.EncodedOrigin;
        var hoanDoiCanh = doiChieu is SKEncodedOrigin.LeftTop or SKEncodedOrigin.RightTop
            or SKEncodedOrigin.RightBottom or SKEncodedOrigin.LeftBottom;
        var chieuRong = hoanDoiCanh ? anh.Height : anh.Width;
        var chieuCao = hoanDoiCanh ? anh.Width : anh.Height;
        if (loai == LoaiDoiTuongAnh.Phim && (double)chieuRong / chieuCao is < 0.60 or > 0.73)
            return new(MaKetQuaTaiAnh.TyLePosterKhongHopLe);
        if (!khoAnh.DaCauHinh) return new(MaKetQuaTaiAnh.ChuaCauHinhR2);
        using var webp = MaHoaWebp(anh, doiChieu, chieuRong, chieuCao);
        if (webp is null) return new(MaKetQuaTaiAnh.AnhKhongHopLe);
        using var noiDungAnh = webp.AsStream();

        var thuMuc = loai switch
        {
            LoaiDoiTuongAnh.SanPham => "dich-vu/san-pham",
            LoaiDoiTuongAnh.Combo => "dich-vu/combo",
            LoaiDoiTuongAnh.Phim => "phim/poster",
            LoaiDoiTuongAnh.Banner => "banner",
            LoaiDoiTuongAnh.CumRap => "cinemas",
            _ => throw new ArgumentOutOfRangeException(nameof(loai))
        };
        var objectKey = $"{thuMuc}/{ma}/{Guid.NewGuid():N}.webp";
        string? tenTepGoc = Path.GetFileName(tep.FileName.Replace('\\', '/'));
        if (tenTepGoc.Length is 0 or > 255 || tenTepGoc.Any(char.IsControl)) tenTepGoc = null;
        var metadata = new MetadataTepAnh(khoAnh.Bucket, objectKey, LoaiMimeLuu,
            noiDungAnh.Length, chieuRong, chieuCao, tenTepGoc);

        try
        {
            using var hanTaiLen = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            hanTaiLen.CancelAfter(TimeSpan.FromSeconds(30));
            await khoAnh.TaiLenAsync(objectKey, LoaiMimeLuu, noiDungAnh, hanTaiLen.Token);
        }
        catch (Exception error) when (error is Amazon.Runtime.AmazonServiceException or HttpRequestException or IOException or OperationCanceledException)
        {
            GhiLoiTaiLen(logger, objectKey, error.GetType().Name);
            await ThuXoaAnhAsync(objectKey);
            cancellationToken.ThrowIfCancellationRequested();
            return new(MaKetQuaTaiAnh.LoiTaiLenR2);
        }

        try
        {
            var maAnh = await repository.GhiVaGanAnhAsync(loai, ma, metadata, cancellationToken, banner, phienBanPhim, maNguoiThucHien);
            if (maAnh is null)
            {
                await ThuXoaAnhAsync(objectKey);
                return new(MaKetQuaTaiAnh.KhongTimThay);
            }
            if (loai == LoaiDoiTuongAnh.CumRap) await DonAnhCumRapAsync(ma);
            return new(MaKetQuaTaiAnh.Ok, new AnhDaTaiDto(maAnh.Value, objectKey, khoAnh.LayUrlAnh(objectKey),
                LoaiMimeLuu, metadata.DungLuongByte, chieuRong, chieuCao));
        }
        catch (CommitTepAnhKhongRoException error)
        {
            GhiLoiCommit(logger, error, objectKey);
            return new(MaKetQuaTaiAnh.ChuaXacNhanLuu);
        }
        catch (SqlException error) when (error.Number == 51101)
        {
            await ThuXoaAnhAsync(objectKey);
            return new(MaKetQuaTaiAnh.XungDotPhienBan);
        }
        catch (Exception error) when (error is SqlException or InvalidOperationException or OperationCanceledException)
        {
            GhiLoiMetadata(logger, error, objectKey);
            await ThuXoaAnhAsync(objectKey);
            cancellationToken.ThrowIfCancellationRequested();
            return new(MaKetQuaTaiAnh.LoiLuuMetadata);
        }
    }

    private static SKData? MaHoaWebp(SKBitmap anh, SKEncodedOrigin huong, int chieuRong, int chieuCao)
    {
        if (huong == SKEncodedOrigin.TopLeft) return anh.Encode(SKEncodedImageFormat.Webp, 85);

        // Áp dụng hướng EXIF trước khi mã hóa để file WebP không cần giữ metadata của ảnh gốc.
        var rong = anh.Width;
        var cao = anh.Height;
        var maTran = huong switch
        {
            SKEncodedOrigin.TopRight => new SKMatrix(-1, 0, rong, 0, 1, 0, 0, 0, 1),
            SKEncodedOrigin.BottomRight => new SKMatrix(-1, 0, rong, 0, -1, cao, 0, 0, 1),
            SKEncodedOrigin.BottomLeft => new SKMatrix(1, 0, 0, 0, -1, cao, 0, 0, 1),
            SKEncodedOrigin.LeftTop => new SKMatrix(0, 1, 0, 1, 0, 0, 0, 0, 1),
            SKEncodedOrigin.RightTop => new SKMatrix(0, -1, cao, 1, 0, 0, 0, 0, 1),
            SKEncodedOrigin.RightBottom => new SKMatrix(0, -1, cao, -1, 0, rong, 0, 0, 1),
            SKEncodedOrigin.LeftBottom => new SKMatrix(0, 1, 0, -1, 0, rong, 0, 0, 1),
            _ => SKMatrix.Identity
        };
        using var surface = SKSurface.Create(new SKImageInfo(chieuRong, chieuCao, SKColorType.Rgba8888));
        if (surface is null) return null;
        using var anhGoc = SKImage.FromBitmap(anh);
        surface.Canvas.Clear(SKColors.Transparent);
        surface.Canvas.SetMatrix(maTran);
        surface.Canvas.DrawImage(anhGoc, 0, 0, new SKSamplingOptions(SKFilterMode.Nearest));
        using var anhDaXoay = surface.Snapshot();
        return anhDaXoay.Encode(SKEncodedImageFormat.Webp, 85);
    }

    [LoggerMessage(EventId = 1001, Level = LogLevel.Error,
        Message = "Không tra được đối tượng {LoaiDoiTuong}/{MaDoiTuong} để gắn ảnh.")]
    private static partial void GhiLoiTraDoiTuong(
        ILogger logger, Exception error, LoaiDoiTuongAnh loaiDoiTuong, int maDoiTuong);

    [LoggerMessage(EventId = 1002, Level = LogLevel.Warning,
        Message = "Tải ảnh lên R2 thất bại cho {ObjectKey}. Loại lỗi {LoaiLoi}.")]
    private static partial void GhiLoiTaiLen(ILogger logger, string objectKey, string loaiLoi);

    [LoggerMessage(EventId = 1003, Level = LogLevel.Error,
        Message = "Cần đối chiếu metadata của {ObjectKey} sau khi mất kết quả COMMIT.")]
    private static partial void GhiLoiCommit(ILogger logger, Exception error, string objectKey);

    [LoggerMessage(EventId = 1004, Level = LogLevel.Error,
        Message = "Không ghi được metadata ảnh cho {ObjectKey}.")]
    private static partial void GhiLoiMetadata(ILogger logger, Exception error, string objectKey);

    [LoggerMessage(EventId = 1005, Level = LogLevel.Warning,
        Message = "Chưa dọn được ảnh {ObjectKey} trên R2. Loại lỗi {LoaiLoi}.")]
    private static partial void GhiLoiDonDep(ILogger logger, string objectKey, string loaiLoi);

    private async Task ThuXoaAnhAsync(string objectKey)
    {
        try
        {
            using var hanDonDep = new CancellationTokenSource(TimeSpan.FromSeconds(5));
            await khoAnh.XoaAsync(objectKey, hanDonDep.Token);
        }
        catch (Exception error) when (error is Amazon.Runtime.AmazonServiceException or HttpRequestException or IOException or OperationCanceledException)
        {
            GhiLoiDonDep(logger, objectKey, error.GetType().Name);
        }
    }

    public async Task DonAnhCumRapAsync(int ma)
    {
        if (!khoAnh.DaCauHinh) return;
        try
        {
            using var ct = new CancellationTokenSource(TimeSpan.FromSeconds(10));
            foreach (var key in await repository.AnhCuCumRapAsync(ma, khoAnh.Bucket, ct.Token)) await ThuXoaAnhAsync(key);
        }
        catch (Exception error) when (error is SqlException or OperationCanceledException)
        { GhiLoiDonDep(logger, "cinemas/" + ma, error.GetType().Name); }
    }
}
