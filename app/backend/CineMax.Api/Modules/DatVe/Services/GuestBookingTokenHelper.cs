using System.Globalization;
using System.Security.Cryptography;
using System.Text;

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

    private static byte[] BamToken(string token) =>
        SHA256.HashData(Encoding.UTF8.GetBytes(token));
}
