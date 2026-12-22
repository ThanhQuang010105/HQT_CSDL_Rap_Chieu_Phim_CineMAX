using CineMax.Api.Modules.DatVe.Repositories;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.DatVe.Services;

public sealed partial class DonDepGiuChoBackgroundService(
    IServiceScopeFactory scopeFactory,
    ILogger<DonDepGiuChoBackgroundService> logger) : BackgroundService
{
    private static readonly TimeSpan ChuKyDonDep = TimeSpan.FromSeconds(60);

    [LoggerMessage(Level = LogLevel.Information, Message = "Đã dọn {SoPhieu} phiếu giữ chỗ hết hạn và trả {SoGhe} ghế về trạng thái trống.")]
    private static partial void LogDaDonDep(ILogger logger, int soPhieu, int soGhe);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Không thể dọn phiếu giữ chỗ hết hạn ở lượt quét hiện tại.")]
    private static partial void LogLoiDonDep(ILogger logger, Exception exception);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(ChuKyDonDep);
        try
        {
            await DonDepMotLuotAsync(stoppingToken);
            while (await timer.WaitForNextTickAsync(stoppingToken))
            {
                await DonDepMotLuotAsync(stoppingToken);
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Dừng sạch khi ứng dụng tắt.
        }
    }

    private async Task DonDepMotLuotAsync(CancellationToken cancellationToken)
    {
        try
        {
            using var scope = scopeFactory.CreateScope();
            var repository = scope.ServiceProvider.GetRequiredService<DatVeRepository>();
            var (soPhieu, soGhe) = await repository.DonDepGiuChoHetHanAsync(cancellationToken);
            await scope.ServiceProvider.GetRequiredService<ThanhToanOnlineRepository>().ThuLaiAsync(cancellationToken);
            if (soPhieu > 0)
                LogDaDonDep(logger, soPhieu, soGhe);
        }
        catch (Exception ex) when (ex is SqlException or IOException or UnauthorizedAccessException or InvalidDataException or System.Text.Json.JsonException)
        {
            LogLoiDonDep(logger, ex);
        }
    }
}
