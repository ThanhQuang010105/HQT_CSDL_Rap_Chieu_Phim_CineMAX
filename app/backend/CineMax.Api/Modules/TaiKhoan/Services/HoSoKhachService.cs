using System.Net.Mail;
using System.Net;
using System.Text.RegularExpressions;
using CineMax.Api.Modules.TaiKhoan.Repositories;
using Microsoft.AspNetCore.Identity;

namespace CineMax.Api.Modules.TaiKhoan.Services;

public sealed record YeuCauMa(string? Email, string? MucDich);
public sealed record HoSoKhach(string? TenDangNhap, string? HoTen, string? DienThoai, string? Email,
    string? MatKhau, string? XacNhan, string? Otp, int? MaDatVe, int? MaKhachHang);
public sealed record MatKhauKhach(string? MatKhauCu, string? MatKhauMoi, string? XacNhan,
    string? Email, string? Otp, int? MaKhachHang);

public sealed partial class HoSoKhachService(HoSoKhachRepository repository, MaXacMinhKhach ma, IConfiguration config)
{
    private static readonly PasswordHasher<string> Hasher = new();

    [GeneratedRegex(@"\A[A-Za-z0-9._@-]{1,50}\z")]
    private static partial Regex TenHopLe();

    private static bool EmailHopLe(string? email) => email is { Length: <= 100 } &&
        email.All(char.IsAscii) && MailAddress.TryCreate(email, out var diaChi) &&
        diaChi.Address == email && diaChi.Host.Contains('.', StringComparison.Ordinal);

    private static bool MatKhauMoi(string? mk, string? xacNhan) =>
        mk is { Length: >= 8 and <= 100 } && !string.IsNullOrWhiteSpace(mk) && mk == xacNhan;

    private static bool MatKhauDung(TaiKhoanKhachHang kh, string? mk) => mk is { Length: > 0 and <= 100 }
        && AuthService.KiemTraMatKhau(mk, kh.MatKhauMaHoa);

    private static string Dau(TaiKhoanKhachHang? kh) => kh is null ? "" : KhachHangDto.TaoDau(kh.MatKhauMaHoa);

    public async Task<string> GuiAsync(YeuCauMa yc, TaiKhoanKhachHang? kh, CancellationToken ct)
    {
        var email = yc.Email?.Trim().ToLowerInvariant();
        if (!EmailHopLe(email) || yc.MucDich is not ("dang-ky" or "ho-so" or "quen-mat-khau")) return "DU_LIEU_KHONG_HOP_LE";
        if (yc.MucDich == "ho-so" && kh is null) return "PHIEN_DA_DOI";
        if (config["KhachHang:SmtpHost"] is not { Length: > 0 } host ||
            config["KhachHang:SmtpFrom"] is not { Length: > 0 } from) return "CHUA_CO_EMAIL";
        if (yc.MucDich == "quen-mat-khau") kh = await repository.TheoEmailAsync(email!, ct);
        var otp = ma.Tao($"{yc.MucDich}:{email}", Dau(kh));
        if (otp is null || (yc.MucDich == "quen-mat-khau" && kh is null)) return "OK";
        using var smtp = new SmtpClient(host, config.GetValue("KhachHang:SmtpPort", 587))
        {
            EnableSsl = config.GetValue("KhachHang:SmtpTls", true)
        };
        if (config["KhachHang:SmtpUser"] is { Length: > 0 } login)
            smtp.Credentials = new NetworkCredential(login, config["KhachHang:SmtpPassword"]);
        using var thu = new MailMessage(from, email!, "CineMax · Xác minh email",
            $"Mã xác minh CineMax của bạn là {otp}. Mã hết hạn sau 5 phút. Không chia sẻ mã này với bất kỳ ai.");
        try { await smtp.SendMailAsync(thu, ct); }
        catch (SmtpException) { return yc.MucDich == "quen-mat-khau" ? "OK" : "CHUA_CO_EMAIL"; }
        return "OK";
    }

    public Task<string> LuuAsync(HoSoKhach yc, TaiKhoanKhachHang? kh, byte[]? token, CancellationToken ct)
    {
        var ten = kh?.TenDangNhap ?? yc.TenDangNhap?.Trim();
        var email = yc.Email?.Trim().ToLowerInvariant();
        var hoTen = yc.HoTen?.Trim();
        var sdt = yc.DienThoai;
        if (hoTen is not { Length: > 0 and <= 100 } || hoTen.Any(char.IsControl) ||
            sdt is not { Length: 10 } || sdt[0] != '0' || !sdt.All(char.IsAsciiDigit) ||
            !EmailHopLe(email) || ten is null || !TenHopLe().IsMatch(ten))
            return Task.FromResult("DU_LIEU_KHONG_HOP_LE");
        if (kh is null && !MatKhauMoi(yc.MatKhau, yc.XacNhan)) return Task.FromResult("MAT_KHAU_MOI");
        if (kh != null && !MatKhauDung(kh, yc.MatKhau)) return Task.FromResult("SAI_MAT_KHAU");
        if ((kh is null || !string.Equals(email, kh.Email, StringComparison.OrdinalIgnoreCase)) &&
            !ma.Dung((kh is null ? "dang-ky:" : "ho-so:") + email, Dau(kh), yc.Otp))
            return Task.FromResult("SAI_MA");

        return HoSoKhachRepository.LuuAsync(Hasher.HashPassword("", yc.MatKhau!), kh, ct,
            ten, hoTen, sdt, email, yc.MaDatVe, token);
    }

    public async Task<string> DoiAsync(MatKhauKhach yc, TaiKhoanKhachHang? kh, CancellationToken ct)
    {
        if (!MatKhauMoi(yc.MatKhauMoi, yc.XacNhan)) return "MAT_KHAU_MOI";
        if (kh is null)
        {
            var email = yc.Email?.Trim().ToLowerInvariant();
            if (!EmailHopLe(email)) return "SAI_MA";
            kh = await repository.TheoEmailAsync(email!, ct);
            if (kh is null || !ma.Dung($"quen-mat-khau:{email}", Dau(kh), yc.Otp)) return "SAI_MA";
        }
        else if (!MatKhauDung(kh, yc.MatKhauCu)) return "SAI_MAT_KHAU";
        if (MatKhauDung(kh, yc.MatKhauMoi)) return "MAT_KHAU_MOI";
        return await HoSoKhachRepository.LuuAsync(Hasher.HashPassword("", yc.MatKhauMoi!), kh, ct);
    }
}
