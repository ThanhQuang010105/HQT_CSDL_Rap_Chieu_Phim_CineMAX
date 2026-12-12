using System.Globalization;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using CineMax.Api.Modules.TaiKhoan.Controllers;
using Microsoft.AspNetCore.Authentication;

namespace CineMax.Api.Modules.DatVe.Services;

public static class GuestBookingTokenHelper
{
    public const string GuestHoldCookieName = "cinemax.kh.phieu";
    private const int TokenByteLength = 32;

    public static (string Token, byte[] TokenHash) TaoTokenMoi()
    {
        var bytes = RandomNumberGenerator.GetBytes(TokenByteLength);
        var token = Convert.ToBase64String(bytes)
            .Replace('+', '-')
            .Replace('/', '_')
            .TrimEnd('=');
        return (token, BamToken(token));
    }

    public static string DongGoiCookie(int maDatVe, string token) =>
        string.Create(CultureInfo.InvariantCulture, $"{maDatVe}.{token}");

    public static byte[]? DocVaBamCookie(string? rawCookie, int expectedMaDatVe)
    {
        if (expectedMaDatVe <= 0 || string.IsNullOrWhiteSpace(rawCookie))
            return null;

        var dotIndex = rawCookie.IndexOf('.', StringComparison.Ordinal);
        if (dotIndex <= 0 || dotIndex >= rawCookie.Length - 1)
            return null;

        var idSpan = rawCookie.AsSpan(0, dotIndex);
        if (!int.TryParse(idSpan, NumberStyles.Integer, CultureInfo.InvariantCulture, out var parsedMaDatVe)
            || parsedMaDatVe != expectedMaDatVe)
            return null;

        var token = rawCookie[(dotIndex + 1)..];
        if (token.Length is < 32 or > 128)
            return null;

        foreach (var ch in token)
        {
            if (!char.IsAsciiLetterOrDigit(ch) && ch is not ('-' or '_'))
                return null;
        }

        return BamToken(token);
    }

    public static bool LayMaKhachHangTuUser(ClaimsPrincipal? principal, out int maKhachHang)
    {
        maKhachHang = 0;
        return principal is not null
            && int.TryParse(principal.FindFirstValue(ClaimTypes.NameIdentifier), CultureInfo.InvariantCulture, out maKhachHang)
            && maKhachHang > 0;
    }

    internal static async Task<(int? MaKhachHang, byte[]? GuestTokenHash, bool CoCookiePhien)> DocPhienHienTaiAsync(
        HttpContext httpContext, int maDatVe)
    {
        int? maKhachHang = null;
        var auth = await httpContext.AuthenticateAsync(AuthController.CustomerScheme);
        if (auth.Succeeded && LayMaKhachHangTuUser(auth.Principal, out var id))
            maKhachHang = id;

        var coGuestCookie = httpContext.Request.Cookies.TryGetValue(GuestHoldCookieName, out var rawGuestCookie)
            && !string.IsNullOrWhiteSpace(rawGuestCookie);
        var guestTokenHash = DocVaBamCookie(rawGuestCookie, maDatVe);
        return (maKhachHang, guestTokenHash, maKhachHang is not null || coGuestCookie);
    }

    private static byte[] BamToken(string token) =>
        SHA256.HashData(Encoding.UTF8.GetBytes(token));
}
