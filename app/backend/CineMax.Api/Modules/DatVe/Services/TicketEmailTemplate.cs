using System.Globalization;
using System.Net;
using System.Text;
using System.Text.Json;

namespace CineMax.Api.Modules.DatVe.Services;

internal static class TicketEmailTemplate
{
    internal static string Render(JsonElement booking)
    {
        var culture = CultureInfo.GetCultureInfo("vi-VN");
        static string Encode(string value) => WebUtility.HtmlEncode(value);
        static string Field(JsonElement item, string name) => WebUtility.HtmlEncode(item.GetProperty(name).ToString());
        string Money(JsonElement item, string name) => item.GetProperty(name).GetDecimal().ToString("N0", culture) + " đ";
        var html = new StringBuilder();
        html.Append("""
            <!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
            <title>Vé điện tử CineMax</title>
            <style>@media only screen and (max-width:480px){.email-pad{padding-left:20px!important;padding-right:20px!important}.movie-title{font-size:23px!important}}</style>
            </head><body style="margin:0;padding:0;background-color:#eef0f6;color:#182238;font-family:Arial,Helvetica,sans-serif">
            <div style="display:none;max-height:0;overflow:hidden;opacity:0">Đặt vé thành công. Thông tin suất chiếu và mã vé CineMax của bạn đã sẵn sàng.</div>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#eef0f6"><tr><td align="center" style="padding:32px 12px">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:640px;background-color:#ffffff;border-radius:16px;overflow:hidden">
            <tr><td class="email-pad" bgcolor="#10182b" style="padding:28px 36px;border-bottom:4px solid #ffc533">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
              <td style="font-size:28px;font-weight:800;letter-spacing:-1px;color:#ffffff">CINE<span style="color:#ffc533">MAX</span></td>
              <td align="right" style="font-size:11px;letter-spacing:2px;color:#c8ccda">VÉ ĐIỆN TỬ</td>
              </tr></table>
            </td></tr>
            <tr><td class="email-pad" style="padding:32px 36px 24px">
              <span style="display:inline-block;background-color:#eaf7ef;color:#257046;border-radius:20px;padding:7px 12px;font-size:12px;font-weight:bold">Đặt vé thành công</span>
              <h1 style="font-size:28px;line-height:1.3;letter-spacing:-0.6px;margin:18px 0 12px;color:#10182b">Hẹn bạn tại rạp!</h1>
            """);
        html.Append("<p style=\"margin:0;font-size:15px;line-height:1.7;color:#596379\">Xin chào <strong style=\"color:#182238\">")
            .Append(Field(booking, "HoTen")).Append("</strong>,<br>Cảm ơn bạn đã chọn CineMax. Vé của bạn đã được xác nhận. Dưới đây là thông tin cho buổi xem phim sắp tới.</p>");
        html.Append("<p style=\"margin:20px 0 0;font-size:12px;line-height:1.8;color:#6c7485\">Mã đặt vé <strong style=\"color:#182238\">PD-")
            .Append(Field(booking, "MaDatVe")).Append("</strong> &nbsp;·&nbsp; Hóa đơn <strong style=\"color:#182238\">HD-")
            .Append(Field(booking, "MaHoaDon")).Append("</strong></p></td></tr>");

        var groups = booking.GetProperty("Ve").EnumerateArray().GroupBy(ticket => (
            Movie: ticket.GetProperty("TenPhim").GetString(), Cinema: ticket.GetProperty("TenCumRap").GetString(),
            Room: ticket.GetProperty("TenPhong").GetString(), Start: ticket.GetProperty("ThoiGianBatDau").GetDateTime()));
        foreach (var group in groups)
        {
            var first = group.First();
            html.Append("<tr><td class=\"email-pad\" style=\"padding:0 36px 24px\"><table role=\"presentation\" width=\"100%\" cellspacing=\"0\" cellpadding=\"0\" style=\"border:1px solid #e0ddee;border-radius:12px;overflow:hidden\">")
                .Append("<tr><td bgcolor=\"#f2eef9\" style=\"padding:24px\"><p style=\"margin:0 0 8px;color:#6a459d;font-size:11px;font-weight:bold;letter-spacing:2px\">PHIM CỦA BẠN</p>")
                .Append("<h2 class=\"movie-title\" style=\"margin:0;color:#25143c;font-size:26px;line-height:1.3\">").Append(Field(first, "TenPhim"))
                .Append("</h2></td></tr><tr><td style=\"padding:22px 24px\">")
                .Append("<p style=\"margin:0 0 5px;font-size:16px;font-weight:bold\">").Append(Field(first, "TenCumRap"))
                .Append("</p><p style=\"margin:0 0 22px;font-size:13px;line-height:1.6;color:#697184\">").Append(Field(first, "DiaChi")).Append("</p>")
                .Append("<table role=\"presentation\" width=\"100%\" cellspacing=\"0\" cellpadding=\"0\"><tr>")
                .Append("<td width=\"60%\" valign=\"top\" style=\"padding-right:12px\"><p style=\"margin:0 0 6px;font-size:12px;color:#697184\">Suất chiếu</p>")
                .Append("<p style=\"margin:0;font-size:22px;font-weight:bold;color:#25143c\">").Append(Encode(group.Key.Start.ToString("HH:mm", culture)))
                .Append("</p><p style=\"margin:5px 0 0;font-size:13px;color:#596379\">").Append(Encode(group.Key.Start.ToString("dd/MM/yyyy", culture)))
                .Append("</p></td><td valign=\"top\"><p style=\"margin:0 0 6px;font-size:12px;color:#697184\">Phòng chiếu</p>")
                .Append("<p style=\"margin:0;font-size:15px;font-weight:bold;line-height:1.5\">").Append(Field(first, "TenPhong"))
                .Append("</p></td></tr></table><p style=\"margin:22px 0 8px;font-size:12px;color:#697184\">Ghế của bạn</p>");
            foreach (var ticket in group)
                html.Append("<span style=\"display:inline-block;margin:0 6px 6px 0;padding:9px 14px;border-radius:6px;background-color:#ffc533;color:#182238;font-weight:bold;font-size:18px\">")
                    .Append(Field(ticket, "Ghe")).Append("</span>");
            html.Append("</td></tr><tr><td style=\"padding:18px 24px;background-color:#fafbfe;border-top:1px dashed #d4d8e3\">")
                .Append("<p style=\"margin:0 0 10px;font-size:11px;letter-spacing:1px;font-weight:bold;color:#697184\">XUẤT TRÌNH MÃ VÉ TẠI RẠP</p>");
            foreach (var ticket in group)
                html.Append("<p style=\"margin:6px 0;font-size:14px;line-height:1.6\"><strong style=\"font-family:Consolas,monospace;font-size:18px;color:#613a91\">VE-")
                    .Append(Field(ticket, "MaVe")).Append("</strong><span style=\"color:#697184\"> &nbsp;·&nbsp; Ghế ")
                    .Append(Field(ticket, "Ghe")).Append(" &nbsp;·&nbsp; ").Append(Money(ticket, "TienThucTra")).Append("</span></p>");
            html.Append("</td></tr></table></td></tr>");
        }
        if (booking.TryGetProperty("Mon", out var items) && items.ValueKind == JsonValueKind.Array && items.GetArrayLength() > 0)
        {
            html.Append("<tr><td class=\"email-pad\" style=\"padding:0 36px 24px\"><h2 style=\"font-size:16px;margin:0 0 12px\">Bắp nước đi kèm</h2>")
                .Append("<table role=\"presentation\" width=\"100%\" cellspacing=\"0\" cellpadding=\"0\">");
            foreach (var item in items.EnumerateArray())
                html.Append("<tr><td style=\"padding:10px 0;border-bottom:1px solid #edf0f5;font-size:14px;line-height:1.5\">")
                    .Append(Field(item, "SoLuong")).Append(" × ").Append(Field(item, "Ten"))
                    .Append("</td><td align=\"right\" style=\"padding:10px 0 10px 12px;border-bottom:1px solid #edf0f5;white-space:nowrap;font-size:14px\">")
                    .Append(Money(item, "ThanhTien")).Append("</td></tr>");
            html.Append("</table></td></tr>");
        }
        html.Append("<tr><td class=\"email-pad\" style=\"padding:0 36px 28px\"><table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\"><tr>")
            .Append("<td style=\"border-top:1px solid #e4e7ee;padding-top:20px;font-size:14px;color:#596379\">Đã thanh toán</td>")
            .Append("<td align=\"right\" style=\"border-top:1px solid #e4e7ee;padding-top:20px;font-size:25px;font-weight:bold;color:#25143c\">")
            .Append(Money(booking, "TongThanhToan")).Append("</td></tr></table></td></tr>")
            .Append("""
                <tr><td class="email-pad" bgcolor="#f7f8fc" style="padding:24px 36px;border-top:1px solid #edf0f5">
                <p style="margin:0 0 8px;font-weight:bold;font-size:14px;color:#182238">Trước khi đến rạp</p>
                <p style="margin:0;font-size:13px;line-height:1.8;color:#697184">Vui lòng đến sớm để có thời gian nhận vé và bắp nước. Giữ email này để xuất trình mã vé tại rạp. Thời gian suất chiếu trong email tính theo giờ Việt Nam.</p>
                <p style="margin:12px 0 0;font-size:12px;line-height:1.7;color:#697184">Bạn có thể tra cứu trạng thái vé mới nhất trên website CineMax.</p>
                </td></tr>
                <tr><td align="center" bgcolor="#10182b" style="padding:22px 24px"><p style="margin:0;font-weight:bold;letter-spacing:1px;color:#ffc533;font-size:16px">CINEMAX</p>
                <p style="margin:7px 0 0;font-size:12px;color:#b6bfd1">Chạm cảm xúc, trọn thước phim.</p></td></tr>
                </table></td></tr></table></body></html>
                """);
        return html.ToString();
    }
}
