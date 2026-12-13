using System.Globalization;

namespace CineMax.Api.Core.ThanhToan;

internal static class ThamChieuPhieu
{
    internal static string Online(int id, int hd, DateTime ngay) =>
        string.Create(CultureInfo.InvariantCulture, $"ONLINE-{id}-{hd}-{ngay:yyyyMMddHHmmss}");
}
