using CineMax.Api.Modules.DichVu.Repositories;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.DichVu.Services;

public sealed partial class PhieuQuayQuaHanBackgroundService(
    IServiceScopeFactory scopes, ILogger<PhieuQuayQuaHanBackgroundService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(30));
        var sauMa = 0;
        try
        {
            do
            {
                try
                {
                    using var scope = scopes.CreateScope();
                    var (daHuy, boQua, maCuoi) = await scope.ServiceProvider.GetRequiredService<PhieuDichVuRepository>().TuHuyQuaHanAsync(sauMa, stoppingToken);
                    sauMa = maCuoi;
                    if (daHuy > 0) LogDaHuy(logger, daHuy);
                    if (boQua > 0) LogBoQua(logger, boQua);
                }
                catch (Exception ex) when (ex is SqlException or InvalidOperationException or TimeoutException)
                { LogThuLai(logger, ex); }
            } while (await timer.WaitForNextTickAsync(stoppingToken));
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { }
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "Đã hủy {SoPhieu} phiếu dịch vụ quầy hết hạn và hoàn kho.")]
    private static partial void LogDaHuy(ILogger logger, int soPhieu);
    [LoggerMessage(Level = LogLevel.Warning, Message = "Có {SoPhieu} phiếu dịch vụ quầy chưa hoàn kho được; sẽ thử lại ở lượt sau.")]
    private static partial void LogBoQua(ILogger logger, int soPhieu);
    [LoggerMessage(Level = LogLevel.Warning, Message = "Chưa dọn xong phiếu dịch vụ quầy hết hạn; sẽ thử lại ở lượt sau.")]
    private static partial void LogThuLai(ILogger logger, Exception exception);
}
