using System.Net;
using System.Text.Json;
using CineMax.Api.Modules.DatVe.Services;
using Xunit;

namespace CineMax.UnitTests.DatVe;

public sealed class ResendTicketEmailTests
{
    [Fact]
    public void ConcessionsEmailContainsPickupOrderAndEncodesNames()
    {
        const string data = """
            {"MaDonHang":17,"MaHoaDon":42,"HoTen":"Khách <script>","TenCumRap":"CineMax TP.HCM","DiaChi":"TP.HCM",
            "TongThanhToan":149000,"Mon":[{"Ten":"Combo <img>","SoLuong":2,"DonGia":74500,"ThanhTien":149000}]}
            """;
        using var doc = JsonDocument.Parse(ResendTicketEmail.CreateConcessionsBody("onboarding@resend.dev", "customer@example.com", data));
        var root = doc.RootElement;
        Assert.Contains("DH-17", root.GetProperty("subject").GetString());
        Assert.Contains("HD-42", root.GetProperty("text").GetString());
        Assert.Contains("2 × Combo", root.GetProperty("text").GetString());
        Assert.Contains("149.000", root.GetProperty("text").GetString());
        Assert.Contains("CineMax TP.HCM", root.GetProperty("html").GetString());
        Assert.Contains("&lt;img&gt;", root.GetProperty("html").GetString());
        Assert.DoesNotContain("<script>", root.GetProperty("html").GetString());
        Assert.DoesNotContain("Vé điện tử", root.GetProperty("subject").GetString());
    }

    private const string Ticket = """
        {"MaDatVe":12,"MaHoaDon":42,"HoTen":"Khách <script>","TongThanhToan":120000,
         "Ve":[{"MaVe":7,"TenPhim":"Phim & bạn","TenCumRap":"CineMax","DiaChi":"TP.HCM","TenPhong":"Phòng 1",
         "ThoiGianBatDau":"2027-01-01T19:00:00","Ghe":"A1","TienThucTra":90000}],
         "Mon":[{"Ten":"Combo","SoLuong":1,"ThanhTien":30000}]}
        """;

    [Fact]
    public void EmailContainsTicketDetailsAndEncodesCustomerInput()
    {
        using var doc = JsonDocument.Parse(ResendTicketEmail.CreateBody("CineMax <onboarding@resend.dev>", "customer@example.com", Ticket));
        var root = doc.RootElement;
        Assert.Equal("customer@example.com", root.GetProperty("to")[0].GetString());
        var text = root.GetProperty("text").GetString();
        Assert.Contains("VE-7", text);
        Assert.Contains("A1", text);
        Assert.Contains("01/01/2027 19:00", text);
        Assert.Contains("Combo", text);
        Assert.Contains("120.000", text);
        Assert.DoesNotContain("<script>", root.GetProperty("html").GetString());
        Assert.Contains("&lt;script&gt;", root.GetProperty("html").GetString());
    }

    [Theory]
    [InlineData("")]
    [InlineData(",\"Mon\":[]")]
    public void TicketWithoutConcessionsStillRenders(string items)
    {
        const string data = """
            {"MaDatVe":12,"MaHoaDon":42,"HoTen":"Khách","TongThanhToan":90000,"Ve":[]
            """;
        using var doc = JsonDocument.Parse(ResendTicketEmail.CreateBody("onboarding@resend.dev", "customer@example.com", data + items + "}"));
        Assert.Contains("90.000", doc.RootElement.GetProperty("text").GetString());
    }

    [Theory]
    [InlineData(200, false)]
    [InlineData(422, false)]
    [InlineData(401, false)]
    [InlineData(429, true)]
    [InlineData(500, true)]
    public async Task SenderUsesStableKeyAndClassifiesFailures(int status, bool retry)
    {
        var key = Guid.NewGuid();
        var body = ResendTicketEmail.CreateBody("CineMax <onboarding@resend.dev>", "customer@example.com", Ticket);
        using var handler = new FakeResend(async request =>
        {
            Assert.Equal("https://api.resend.com/emails", request.RequestUri!.AbsoluteUri);
            Assert.Equal("Bearer", request.Headers.Authorization!.Scheme);
            Assert.Equal("fake-test-key", request.Headers.Authorization.Parameter);
            Assert.Equal("cinemax-ticket/" + key.ToString("N"), Assert.Single(request.Headers.GetValues("Idempotency-Key")));
            Assert.Equal(body, await request.Content!.ReadAsStringAsync());
            return new HttpResponseMessage((HttpStatusCode)status) { Content = new StringContent("{\"id\":\"resend-123\"}") };
        });
        using var http = new HttpClient(handler);
        var sender = new ResendTicketEmail(http, new("fake-test-key", "onboarding@resend.dev", true));
        var result = await sender.SendAsync(key, body, default);
        Assert.Equal(retry, result.Retry);
        Assert.Equal(status == 200 ? "resend-123" : null, result.Id);
    }

    private sealed class FakeResend(Func<HttpRequestMessage, Task<HttpResponseMessage>> send) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) => send(request);
    }
}
