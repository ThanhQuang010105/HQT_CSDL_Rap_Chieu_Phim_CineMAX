namespace CineMax.Api.Modules.DatVe.Services;

// Không phụ thuộc phiên HTTP. Đọc lại khoản chờ cả lúc API vừa khởi động.
internal sealed class DoiSoatHoanVeBackgroundService(IServiceScopeFactory scopes) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(30));
        do
        {
            using var scope = scopes.CreateScope();
            await scope.ServiceProvider.GetRequiredService<HuyVeService>().DoiSoatAsync(null, stoppingToken);
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}
