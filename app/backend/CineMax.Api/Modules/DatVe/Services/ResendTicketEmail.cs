using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Net.Mail;
using System.Text;
using System.Text.Json;

namespace CineMax.Api.Modules.DatVe.Services;

internal sealed record ResendTicketOptions(string ApiKey, string FromEmail, bool Enabled, bool DemoMailpit = false)
{
    internal static ResendTicketOptions Load(IConfiguration config, string contentRoot)
    {
        if (config.GetValue<bool>("Resend:DemoMailpit"))
            return new("", "CineMax <no-reply@cinemax.test>", true, DemoMailpit: true);
        var values = new Dictionary<string, string>(StringComparer.Ordinal);
        // Local dotnet và Docker dùng cùng tên cấu hình. Chỉ đọc ba khóa liên quan từ .env gốc.
        var directory = new DirectoryInfo(contentRoot);
        while (directory is not null)
        {
            if (File.Exists(Path.Combine(directory.FullName, "compose.yaml")))
            {
                var path = Path.Combine(directory.FullName, ".env");
                if (File.Exists(path))
                    foreach (var line in File.ReadLines(path))
                    {
                        var parts = line.Trim().Split('=', 2);
                        if (parts.Length != 2 || parts[0] is not ("RESEND_API_KEY" or "RESEND_FROM_EMAIL" or "TICKET_EMAIL_ENABLED")) continue;
                        var value = parts[1].Trim();
                        if (value.Length >= 2 && ((value[0] == '"' && value[^1] == '"') || (value[0] == '\'' && value[^1] == '\'')))
                            value = value[1..^1];
                        values[parts[0]] = value;
                    }
                break;
            }
            directory = directory.Parent;
        }
        string Read(string section, string variable, string fallback = "") =>
            config["Resend:" + section] ?? config[variable] ?? values.GetValueOrDefault(variable, fallback);
        return new(Read("ApiKey", "RESEND_API_KEY"), Read("FromEmail", "RESEND_FROM_EMAIL", "CineMax <onboarding@resend.dev>"),
            bool.TryParse(Read("Enabled", "TICKET_EMAIL_ENABLED"), out var enabled) && enabled);
    }
}

internal sealed class ResendTicketEmail(HttpClient http, ResendTicketOptions options)
{
    internal static string CreateConcessionsBody(string from, string email, string data)
    {
        _ = new MailAddress(email);
        _ = new MailAddress(from);
        using var doc = JsonDocument.Parse(data);
        var (html, text) = ConcessionsEmailTemplate.Render(doc.RootElement);
        var subject = "CineMax · Xác nhận đơn bắp nước DH-" + doc.RootElement.GetProperty("MaDonHang").ToString();
        return JsonSerializer.Serialize(new { from, to = new[] { email }, subject, html, text });
    }

    internal static string CreateBody(string from, string email, string data)
    {
        _ = new MailAddress(email);
        _ = new MailAddress(from);
        using var doc = JsonDocument.Parse(data);
        var root = doc.RootElement;
        var culture = CultureInfo.GetCultureInfo("vi-VN");
        string Text(JsonElement item, string name) => item.GetProperty(name).ToString();
        string Money(JsonElement item, string name) => item.GetProperty(name).GetDecimal().ToString("N0", culture) + " đ";
        var content = new StringBuilder();
        content.AppendLine("Xin chào " + Text(root, "HoTen") + ",");
        content.AppendLine(culture, $"Vé điện tử CineMax • PD-{Text(root, "MaDatVe")} • HD-{Text(root, "MaHoaDon")}");
        foreach (var ticket in root.GetProperty("Ve").EnumerateArray())
        {
            content.AppendLine();
            content.AppendLine(Text(ticket, "TenPhim"));
            content.AppendLine(Text(ticket, "TenCumRap") + " • " + Text(ticket, "DiaChi"));
            content.AppendLine(ticket.GetProperty("ThoiGianBatDau").GetDateTime().ToString("dd/MM/yyyy HH:mm", culture) + " (giờ Việt Nam)");
            content.AppendLine(Text(ticket, "TenPhong") + " • Ghế " + Text(ticket, "Ghe"));
            content.AppendLine("Mã vé VE-" + Text(ticket, "MaVe") + " • " + Money(ticket, "TienThucTra"));
        }
        if (root.TryGetProperty("Mon", out var items) && items.ValueKind == JsonValueKind.Array)
            foreach (var item in items.EnumerateArray())
                content.AppendLine(culture, $"{Text(item, "SoLuong")} × {Text(item, "Ten")} • {Money(item, "ThanhTien")}");
        content.AppendLine("Tổng thanh toán: " + Money(root, "TongThanhToan"));
        content.AppendLine("Vui lòng xuất trình mã vé tại rạp. Bạn có thể tra cứu trạng thái vé mới nhất trên website CineMax.");
        var text = content.ToString();
        var html = TicketEmailTemplate.Render(root);
        return JsonSerializer.Serialize(new { from, to = new[] { email }, subject = "CineMax · Vé điện tử PD-" + Text(root, "MaDatVe"), html, text });
    }

    internal async Task<(string? Id, bool Retry, string? Error)> SendAsync(Guid key, string body, CancellationToken ct)
    {
        if (options.DemoMailpit)
        {
            using var doc = JsonDocument.Parse(body);
            var mail = doc.RootElement;
            using var smtp = new SmtpClient("mailpit", 1025);
            using var preview = new MailMessage(options.FromEmail, mail.GetProperty("to")[0].GetString()!,
                mail.GetProperty("subject").GetString(), mail.GetProperty("html").GetString())
                { IsBodyHtml = true, BodyEncoding = Encoding.UTF8 };
            try { await smtp.SendMailAsync(preview, ct); }
            catch (SmtpException) { return (null, true, "MAILPIT_SMTP"); }
            return ("demo-" + key.ToString("N"), false, null);
        }

        using var message = new HttpRequestMessage(HttpMethod.Post, "https://api.resend.com/emails");
        message.Headers.Authorization = new AuthenticationHeaderValue("Bearer", options.ApiKey);
        message.Headers.Add("Idempotency-Key", "cinemax-ticket/" + key.ToString("N"));
        message.Content = new StringContent(body, Encoding.UTF8, "application/json");
        using var response = await http.SendAsync(message, ct);
        if (!response.IsSuccessStatusCode)
        {
            var status = (int)response.StatusCode;
            return (null, status is 408 or 429 or >= 500, "RESEND_HTTP_" + status.ToString(CultureInfo.InvariantCulture));
        }
        var result = await response.Content.ReadFromJsonAsync<JsonElement>(ct);
        if (!result.TryGetProperty("id", out var id) || id.ValueKind != JsonValueKind.String || string.IsNullOrWhiteSpace(id.GetString()))
            return (null, true, "RESEND_THIEU_BIEN_NHAN");
        return (id.GetString(), false, null);
    }
}
