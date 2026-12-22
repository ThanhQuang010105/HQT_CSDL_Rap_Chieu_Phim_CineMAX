using System.Text.Json;
using CineMax.Api.Modules.DatVe.Repositories;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.DatVe.Services;

// Tách lượt dọn đơn món khỏi phiếu vé: lỗi của một luồng không bỏ qua luồng còn lại.
public sealed partial class DonMonOnlineBackgroundService(IServiceScopeFactory scopes, ILogger<DonMonOnlineBackgroundService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(30));
        try
        {
            do
            {
                try
                {
                    using var scope = scopes.CreateScope();
                    await scope.ServiceProvider.GetRequiredService<DonMonOnlineRepository>().DonDepAsync(stoppingToken);
                }
                catch (Exception ex) when (ex is SqlException or IOException or UnauthorizedAccessException or InvalidDataException or JsonException or InvalidOperationException or TimeoutException)
                {
                    LogRetry(logger, ex);
                }
            } while (await timer.WaitForNextTickAsync(stoppingToken));
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { /* Tắt API sạch. */ }
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "Chưa dọn/đối soát xong đơn bắp nước online; sẽ thử lại ở lượt sau.")]
    private static partial void LogRetry(ILogger logger, Exception exception);
}
