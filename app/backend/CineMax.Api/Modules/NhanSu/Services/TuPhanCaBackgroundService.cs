using CineMax.Api.Modules.NhanSu.Repositories;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.NhanSu.Services;

public sealed partial class TuPhanCaBackgroundService(
    IServiceScopeFactory scopeFactory,
    ILogger<TuPhanCaBackgroundService> logger) : BackgroundService
{
    [LoggerMessage(Level = LogLevel.Warning, Message = "Không thể đọc các cụm cần lập lịch tuần tiếp theo.")]
    private static partial void LogLoiDoc(ILogger logger, Exception exception);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Không thể lập lịch tuần {DauTuan} cho cụm {MaCumRap}.")]
    private static partial void LogLoiLapLich(ILogger logger, DateOnly dauTuan, int maCumRap, Exception exception);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMinutes(15));
        try
        {
            do
            {
                await LapLichMotLuotAsync(stoppingToken);
            } while (await timer.WaitForNextTickAsync(stoppingToken));
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Dừng khi ứng dụng tắt.
        }
    }

    private async Task LapLichMotLuotAsync(CancellationToken ct)
    {
        using var scope = scopeFactory.CreateScope();
        var repository = scope.ServiceProvider.GetRequiredService<NhanSuRepository>();
        IReadOnlyList<(int MaCumRap, DateOnly DauTuan)> cumRap;
        try
        {
            cumRap = await repository.DocCumRapCanLapLichAsync(ct);
        }
        catch (SqlException ex)
        {
            LogLoiDoc(logger, ex);
            return;
        }

        foreach (var (maCumRap, dauTuan) in cumRap)
        {
            try
            {
                await repository.TuLapLichAsync(maCumRap, dauTuan, ct);
            }
            catch (SqlException ex)
            {
                LogLoiLapLich(logger, dauTuan, maCumRap, ex);
            }
        }
    }
}
