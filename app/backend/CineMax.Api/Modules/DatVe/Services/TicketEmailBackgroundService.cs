using System.Data;
using System.Text.Json;
using CineMax.Api.Core.Database;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.DatVe.Services;

internal sealed record TicketEmailWork(int Booking, Guid Id, string Email, string? Body, Guid Lease, string Data, bool Concessions = false);

internal static class TicketEmailQueue
{
    internal static async Task<TicketEmailWork?> ClaimAsync(CancellationToken ct, bool concessions = false)
    {
        await using var db = DbHelper.CreateConnection();
        await using var cmd = new SqlCommand(concessions ? "datve.sp_NhanEmailDonMon" : "datve.sp_NhanEmailVe", db) { CommandType = CommandType.StoredProcedure };
        await db.OpenAsync(ct);
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct)) return null;
        return new(reader.GetInt32(0), reader.GetGuid(1), reader.GetString(2), reader.IsDBNull(3) ? null : reader.GetString(3), reader.GetGuid(4), reader.GetString(5), concessions);
    }

    internal static async Task<bool> SaveBodyAsync(TicketEmailWork work, string body, CancellationToken ct)
    {
        await using var db = DbHelper.CreateConnection();
        var table = work.Concessions ? "datve.EMAIL_DON_MON" : "datve.EMAIL_VE";
        var column = work.Concessions ? "MaDonHang" : "MaDatVe";
        await using var cmd = new SqlCommand($"""
            UPDATE {table} SET NoiDung=@Body
            WHERE {column}=@Id AND Khoa=@Lease AND TrangThai='CHO_GUI' AND KhoaDen>SYSUTCDATETIME() AND NoiDung IS NULL;
            SELECT @@ROWCOUNT;
            """, db);
        cmd.Parameters.Add("@Id", SqlDbType.Int).Value = work.Booking;
        cmd.Parameters.Add("@Lease", SqlDbType.UniqueIdentifier).Value = work.Lease;
        cmd.Parameters.Add("@Body", SqlDbType.NVarChar, -1).Value = body;
        await db.OpenAsync(ct);
        return await cmd.ExecuteScalarAsync(ct) is 1;
    }

    internal static async Task CompleteAsync(TicketEmailWork work, string? resendId, bool retry, string? error, CancellationToken ct)
    {
        await using var db = DbHelper.CreateConnection();
        var table = work.Concessions ? "datve.EMAIL_DON_MON" : "datve.EMAIL_VE";
        var column = work.Concessions ? "MaDonHang" : "MaDatVe";
        await using var cmd = new SqlCommand($"""
            UPDATE {table} SET TrangThai=CASE WHEN @ResendId IS NOT NULL THEN 'DA_GUI'
                WHEN @Retry=1 THEN 'CHO_GUI' ELSE 'CAN_KIEM_TRA' END,
                ResendId=@ResendId,GuiLuc=CASE WHEN @ResendId IS NOT NULL THEN SYSUTCDATETIME() END,
                Loi=@Error,Khoa=NULL,KhoaDen=NULL,
                ThuLaiLuc=DATEADD(SECOND,CASE WHEN SoLan<6 THEN CONVERT(INT,POWER(2,SoLan))*30 ELSE 1800 END,SYSUTCDATETIME())
            WHERE {column}=@Id AND Khoa=@Lease AND TrangThai='CHO_GUI';
            """, db);
        cmd.Parameters.Add("@Id", SqlDbType.Int).Value = work.Booking;
        cmd.Parameters.Add("@Lease", SqlDbType.UniqueIdentifier).Value = work.Lease;
        cmd.Parameters.Add("@ResendId", SqlDbType.VarChar, 100).Value = (object?)resendId ?? DBNull.Value;
        cmd.Parameters.Add("@Retry", SqlDbType.Bit).Value = retry;
        cmd.Parameters.Add("@Error", SqlDbType.VarChar, 100).Value = (object?)error ?? DBNull.Value;
        await db.OpenAsync(ct);
        await cmd.ExecuteNonQueryAsync(ct);
    }
}

internal sealed partial class TicketEmailBackgroundService(
    IServiceScopeFactory scopes, ResendTicketOptions options, ILogger<TicketEmailBackgroundService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!options.Enabled) return;
        if (!options.DemoMailpit && (string.IsNullOrWhiteSpace(options.ApiKey) || string.IsNullOrWhiteSpace(options.FromEmail)))
        {
            LogMissingConfiguration(logger);
            return;
        }
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(15));
        try
        {
            do
            {
                try
                {
                    for (var count = 0; count < 20; count++)
                    {
                        var work = await TicketEmailQueue.ClaimAsync(stoppingToken, count % 2 == 1)
                            ?? await TicketEmailQueue.ClaimAsync(stoppingToken, count % 2 == 0);
                        if (work is null) break;
                        await ProcessAsync(work, stoppingToken);
                        // Chừa khoảng cách giữa yêu cầu gửi cho giới hạn tốc độ của Resend.
                        await Task.Delay(TimeSpan.FromSeconds(1), stoppingToken);
                    }
                }
                catch (SqlException) { LogDatabaseRetry(logger); }
            } while (await timer.WaitForNextTickAsync(stoppingToken));
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { }
    }

    private async Task ProcessAsync(TicketEmailWork work, CancellationToken ct)
    {
        string? id = null;
        var retry = false;
        string? error;
        try
        {
            var body = work.Body;
            if (body is null)
            {
                body = work.Concessions
                    ? ResendTicketEmail.CreateConcessionsBody(options.FromEmail, work.Email, work.Data)
                    : ResendTicketEmail.CreateBody(options.FromEmail, work.Email, work.Data);
                if (!await TicketEmailQueue.SaveBodyAsync(work, body, ct)) return;
            }
            using var scope = scopes.CreateScope();
            (id, retry, error) = await scope.ServiceProvider.GetRequiredService<ResendTicketEmail>().SendAsync(work.Id, body, ct);
        }
        catch (HttpRequestException) { retry = true; error = "RESEND_KET_NOI_LOI"; }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested) { retry = true; error = "RESEND_TIMEOUT"; }
        catch (Exception ex) when (ex is JsonException or FormatException or InvalidOperationException or KeyNotFoundException)
        { error = "NOI_DUNG_EMAIL_KHONG_HOP_LE"; }
        await TicketEmailQueue.CompleteAsync(work, id, retry, error, ct);
        if (error is not null) LogSendError(logger, work.Concessions ? "Đơn bắp nước" : "Vé", work.Booking, error);
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "Chưa cấu hình đủ Resend API key và địa chỉ gửi vé.")]
    private static partial void LogMissingConfiguration(ILogger logger);
    [LoggerMessage(Level = LogLevel.Warning, Message = "Chưa xử lý xong hàng đợi email vé, sẽ thử lại ở lượt sau.")]
    private static partial void LogDatabaseRetry(ILogger logger);
    [LoggerMessage(Level = LogLevel.Warning, Message = "Gửi email {Kind} {Booking} chưa thành công: {ErrorCode}.")]
    private static partial void LogSendError(ILogger logger, string kind, int booking, string errorCode);
}
