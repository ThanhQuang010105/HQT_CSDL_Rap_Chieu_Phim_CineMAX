using System.Globalization;

namespace CineMax.Api.Modules.Quay.Services
{
    // BV7: định kỳ gọi quay.sp_TuHuyPhieuQuaHan để hủy phiếu quầy quá hạn thanh toán,
    // trả ghế và hoàn kho món kèm. Mỗi phiếu là một giao tác riêng trong thủ tục
    // (DEADLOCK_PRIORITY LOW + READPAST), nên job không chặn quầy đang thu tiền.
    // Tra cứu phiếu và thanh toán cũng tự hủy phiếu quá hạn, job chỉ dọn phần còn lại.
    public sealed partial class TuHuyPhieuQuaHanService(
        IServiceScopeFactory scopeFactory, IConfiguration configuration, ILogger<TuHuyPhieuQuaHanService> logger) : BackgroundService
    {
        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            var chuKyGiay = int.TryParse(configuration["Quay:ChuKyTuHuyPhieuGiay"], NumberStyles.Integer, CultureInfo.InvariantCulture, out var giay) ? giay : 30;
            if (chuKyGiay <= 0) return;   // đặt 0 để tắt (vd. khi chạy kiểm thử)

            using var timer = new PeriodicTimer(TimeSpan.FromSeconds(chuKyGiay));
            do
            {
                try
                {
                    await using var scope = scopeFactory.CreateAsyncScope();
                    var service = scope.ServiceProvider.GetRequiredService<QuayService>();
                    var kq = await service.TuHuyPhieuQuaHanAsync(stoppingToken);
                    if (kq.DongDau?.GetValueOrDefault("soPhieuDaHuy") is int soPhieu && soPhieu > 0)
                        GhiDaHuy(logger, soPhieu);
                }
                catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
                {
                    break;
                }
#pragma warning disable CA1031 // Job nền không được làm sập API khi CSDL tạm thời lỗi; lần sau chạy lại.
                catch (Exception ex)
#pragma warning restore CA1031
                {
                    GhiLoi(logger, ex);
                }
            } while (await timer.WaitForNextTickAsync(stoppingToken));
        }

        [LoggerMessage(Level = LogLevel.Information, Message = "Đã tự hủy {SoPhieu} phiếu quầy quá hạn thanh toán.")]
        private static partial void GhiDaHuy(ILogger logger, int soPhieu);

        [LoggerMessage(Level = LogLevel.Warning, Message = "Không chạy được job tự hủy phiếu quá hạn.")]
        private static partial void GhiLoi(ILogger logger, Exception ex);
    }
}
