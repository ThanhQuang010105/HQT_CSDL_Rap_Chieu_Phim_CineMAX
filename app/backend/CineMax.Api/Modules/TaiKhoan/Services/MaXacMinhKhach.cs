using System.Globalization;
using System.Security.Cryptography;
using System.Text;

namespace CineMax.Api.Modules.TaiKhoan.Services;

// Một tiến trình demo. Giữ mốc gửi sau khi dùng hết mã để không bỏ qua hạn gửi lại.
public sealed class MaXacMinhKhach(TimeProvider clock)
{
    private sealed record Phien(DateTimeOffset Gui, byte[] Bam, int ConLai);
    private readonly Dictionary<string, Phien> cacMa = new(StringComparer.Ordinal);
    private readonly byte[] khoa = RandomNumberGenerator.GetBytes(32);

    private byte[] Bam(string key, string dau, string ma) =>
        HMACSHA256.HashData(khoa, Encoding.UTF8.GetBytes($"{key}|{dau}|{ma}"));

    public string? Tao(string key, string dau)
    {
        lock (cacMa)
        {
            var bayGio = clock.GetUtcNow();
            foreach (var cap in cacMa.Where(x => bayGio - x.Value.Gui >= TimeSpan.FromMinutes(5)).ToArray())
                cacMa.Remove(cap.Key);
            if (cacMa.Count >= 4096 ||
                cacMa.TryGetValue(key, out var cu) && bayGio - cu.Gui < TimeSpan.FromSeconds(60)) return null;
            var ma = RandomNumberGenerator.GetInt32(1_000_000).ToString("D6", CultureInfo.InvariantCulture);
            cacMa[key] = new(bayGio, Bam(key, dau, ma), 5);
            return ma;
        }
    }

    public bool Dung(string key, string dau, string? ma)
    {
        lock (cacMa)
        {
            if (!cacMa.TryGetValue(key, out var p) || p.ConLai == 0 ||
                clock.GetUtcNow() - p.Gui >= TimeSpan.FromMinutes(5)) return false;
            var dung = ma is { Length: 6 } && CryptographicOperations.FixedTimeEquals(p.Bam, Bam(key, dau, ma));
            cacMa[key] = p with { ConLai = dung ? 0 : p.ConLai - 1 };
            return dung;
        }
    }
}
