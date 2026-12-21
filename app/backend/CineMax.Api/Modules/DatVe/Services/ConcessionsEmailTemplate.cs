using System.Globalization;
using System.Net;
using System.Text;
using System.Text.Json;

namespace CineMax.Api.Modules.DatVe.Services;

internal static class ConcessionsEmailTemplate
{
    internal static (string Html, string Text) Render(JsonElement order)
    {
        var culture = CultureInfo.GetCultureInfo("vi-VN");
        string Value(string name) => order.GetProperty(name).ToString();
        string Field(string name) => WebUtility.HtmlEncode(Value(name));
        string Money(decimal amount) => amount.ToString("N0", culture) + " đ";
        var items = order.GetProperty("Mon");
        if (items.ValueKind != JsonValueKind.Array || items.GetArrayLength() == 0)
            throw new InvalidOperationException("Đơn bắp nước không có món.");
        var text = new StringBuilder();
        text.AppendLine("Xin chào " + Value("HoTen") + ",");
        text.AppendLine("Đơn bắp nước CineMax DH-" + Value("MaDonHang") + " đã thanh toán thành công.");
        text.AppendLine("Hóa đơn HD-" + Value("MaHoaDon"));
        text.AppendLine("Nhận món tại " + Value("TenCumRap") + " • " + Value("DiaChi"));
        var html = new StringBuilder("""
            <!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
            <title>Đơn bắp nước CineMax</title><style>@media only screen and (max-width:480px){.email-pad{padding-left:20px!important;padding-right:20px!important}}</style>
            </head><body style="margin:0;padding:0;background-color:#eef0f6;color:#182238;font-family:Arial,Helvetica,sans-serif">
            <div style="display:none;max-height:0;overflow:hidden;opacity:0">Đơn bắp nước của bạn đã thanh toán thành công. Thông tin nhận món tại CineMax.</div>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#eef0f6"><tr><td align="center" style="padding:32px 12px">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background-color:#ffffff;border-radius:16px;overflow:hidden">
            <tr><td class="email-pad" bgcolor="#10182b" style="padding:28px 36px;border-bottom:4px solid #ffc533">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
            <td style="font-size:28px;font-weight:800;letter-spacing:-1px;color:#ffffff">CINE<span style="color:#ffc533">MAX</span></td>
            <td align="right" style="font-size:11px;letter-spacing:2px;color:#c8ccda">ĐƠN BẮP NƯỚC</td></tr></table></td></tr>
            <tr><td class="email-pad" style="padding:32px 36px 24px">
            <span style="display:inline-block;background-color:#eaf7ef;color:#257046;border-radius:20px;padding:7px 12px;font-size:12px;font-weight:bold">Thanh toán thành công</span>
            <h1 style="font-size:28px;line-height:1.3;letter-spacing:-0.6px;margin:18px 0 12px;color:#10182b">Đơn bắp nước đã xác nhận!</h1>
            """);
        html.Append("<p style=\"margin:0;font-size:15px;line-height:1.7;color:#596379\">Xin chào <strong style=\"color:#182238\">")
            .Append(Field("HoTen")).Append("</strong>,<br>Cảm ơn bạn đã đặt bắp nước tại CineMax. Dưới đây là thông tin đơn hàng của bạn.</p>")
            .Append("<p style=\"margin:20px 0 0;font-size:12px;color:#6c7485\">Hóa đơn <strong style=\"color:#182238\">HD-")
            .Append(Field("MaHoaDon")).Append("</strong></p></td></tr>")
            .Append("<tr><td class=\"email-pad\" style=\"padding:0 36px 24px\"><table role=\"presentation\" width=\"100%\" cellspacing=\"0\" cellpadding=\"0\" style=\"border:1px solid #e0ddee;border-radius:12px;overflow:hidden\">")
            .Append("<tr><td bgcolor=\"#f2eef9\" style=\"padding:24px\"><p style=\"margin:0 0 8px;color:#6a459d;font-size:11px;font-weight:bold;letter-spacing:2px\">MÃ ĐƠN NHẬN MÓN</p>")
            .Append("<p style=\"margin:0;font-family:Consolas,monospace;font-size:30px;font-weight:bold;color:#25143c\">DH-").Append(Field("MaDonHang"))
            .Append("</p></td></tr><tr><td style=\"padding:22px 24px\"><p style=\"margin:0 0 7px;font-size:12px;color:#697184\">Rạp nhận món</p>")
            .Append("<p style=\"margin:0;font-size:18px;font-weight:bold;color:#182238\">").Append(Field("TenCumRap"))
            .Append("</p><p style=\"margin:6px 0 0;font-size:13px;line-height:1.6;color:#697184\">").Append(Field("DiaChi"))
            .Append("</p></td></tr></table></td></tr><tr><td class=\"email-pad\" style=\"padding:0 36px 24px\">")
            .Append("<h2 style=\"font-size:16px;margin:0 0 12px\">Món đã đặt</h2><table role=\"presentation\" width=\"100%\" cellspacing=\"0\" cellpadding=\"0\">");
        foreach (var item in items.EnumerateArray())
        {
            var name = item.GetProperty("Ten").GetString() ?? "";
            var quantity = item.GetProperty("SoLuong").GetInt32().ToString(culture);
            var price = Money(item.GetProperty("ThanhTien").GetDecimal());
            text.AppendLine(quantity + " × " + name + " • " + price);
            html.Append("<tr><td style=\"padding:14px 12px 14px 0;border-bottom:1px solid #edf0f5;font-size:14px;line-height:1.6\">")
                .Append(WebUtility.HtmlEncode(quantity + " × " + name))
                .Append("</td><td align=\"right\" style=\"padding:14px 0;border-bottom:1px solid #edf0f5;white-space:nowrap;font-size:14px\">")
                .Append(price).Append("</td></tr>");
        }
        var total = Money(order.GetProperty("TongThanhToan").GetDecimal());
        text.AppendLine("Đã thanh toán: " + total);
        text.AppendLine("Vui lòng xuất trình mã đơn hoặc mã hóa đơn tại quầy dịch vụ của rạp đã chọn để đối chiếu nhận món.");
        html.Append("</table><table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\"><tr>")
            .Append("<td style=\"padding-top:22px;font-size:14px;color:#596379\">Đã thanh toán</td>")
            .Append("<td align=\"right\" style=\"padding-top:22px;font-size:25px;font-weight:bold;color:#25143c\">").Append(total)
            .Append("</td></tr></table></td></tr>")
            .Append("""
                <tr><td class="email-pad" bgcolor="#f7f8fc" style="padding:24px 36px;border-top:1px solid #edf0f5">
                <p style="margin:0 0 8px;font-weight:bold;font-size:14px;color:#182238">Nhận món tại quầy dịch vụ</p>
                <p style="margin:0;font-size:13px;line-height:1.8;color:#697184">Vui lòng xuất trình mã đơn hoặc mã hóa đơn tại rạp đã chọn để nhân viên đối chiếu và giao món.</p>
                <p style="margin:12px 0 0;font-size:12px;line-height:1.7;color:#697184">Email này xác nhận khoản thanh toán. Bạn có thể xem trạng thái nhận món mới nhất trên website CineMax.</p>
                </td></tr><tr><td align="center" bgcolor="#10182b" style="padding:22px 24px">
                <p style="margin:0;font-weight:bold;letter-spacing:1px;color:#ffc533;font-size:16px">CINEMAX</p>
                <p style="margin:7px 0 0;font-size:12px;color:#b6bfd1">Chạm cảm xúc, trọn thước phim.</p>
                </td></tr></table></td></tr></table></body></html>
                """);
        return (html.ToString(), text.ToString());
    }
}
