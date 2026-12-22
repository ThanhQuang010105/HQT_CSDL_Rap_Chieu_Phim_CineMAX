using Microsoft.AspNetCore.Identity;
using System.Text;
using System.Text.RegularExpressions;
using CineMax.Api.Modules.TaiKhoan.Repositories;

namespace CineMax.Api.Modules.TaiKhoan.Services;

public enum KetQuaDangNhap { ThanhCong, SaiThongTin, TaiKhoanBiKhoa, DaNghiViec, NgoaiCa }

// Thông tin đưa vào cookie đăng nhập và trả cho giao diện (GET /api/auth/me).
public record NguoiDungDto(int MaNhanVien, string HoTen, VaiTro VaiTro, int? MaCumRap, string? TenCumRap, int? MaPhanCong, Guid DauPhienTaiKhoan);

// Thông tin khách hàng đưa vào cookie riêng cinemax.kh (GET /api/auth/khach-hang/me).
public sealed record KhachHangDto(int MaKhachHang, string HoTen, string TenDangNhap, string? DienThoai, string? Email)
{
    [System.Text.Json.Serialization.JsonIgnore]
    public string DauPhien { get; init; } = string.Empty;
    internal static string TaoDau(string bam) =>
        Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(Encoding.UTF8.GetBytes(bam)));
}

public partial class AuthService(TaiKhoanRepository repository)
{
    // Tên đăng nhập hợp lệ: chữ, số, . _ @ - (khớp VARCHAR(50) của NHAN_VIEN.TenDangNhap).
    [GeneratedRegex(@"^[A-Za-z0-9._@-]{1,50}$")]
    private static partial Regex TenDangNhapHopLe();

    // Chuỗi băm giả để tốn thời gian như khi có tài khoản thật (tránh dò tên đăng nhập qua độ trễ).
    private static readonly PasswordHasher<string> Hasher = new();
    private static readonly string BamGia = Hasher.HashPassword("", Guid.NewGuid().ToString());

    public (KetQuaDangNhap KetQua, NguoiDungDto? NguoiDung, string? ThongBao) DangNhap(string? tenDangNhap, string? matKhau)
    {
        if (string.IsNullOrWhiteSpace(tenDangNhap) || string.IsNullOrEmpty(matKhau)
            || matKhau.Length > 100 || !TenDangNhapHopLe().IsMatch(tenDangNhap))
            return (KetQuaDangNhap.SaiThongTin, null, null);

        var tk = repository.LayNhanVienTheoTenDangNhap(tenDangNhap);
        var matKhauDung = KiemTraMatKhau(matKhau, tk?.MatKhauMaHoa ?? BamGia);
        if (tk is null || !matKhauDung) return (KetQuaDangNhap.SaiThongTin, null, null);

        // Chỉ báo lý do cụ thể sau khi mật khẩu đã đúng.
        if (Chuan(tk.TrangThaiTaiKhoan) == "Khóa") return (KetQuaDangNhap.TaiKhoanBiKhoa, null, null);
        if (Chuan(tk.TrangThai) == "Nghỉ việc") return (KetQuaDangNhap.DaNghiViec, null, null);

        var isAdmin = Chuan(tk.LoaiNV) == "Quản trị hệ thống";
        var isManager = Chuan(tk.LoaiNV) == "Quản lý";
        if (isManager && (tk.MaCumRap is null || LayVaiTro(tk.LoaiNghiepVu ?? "") != VaiTro.QuanLy))
            return (KetQuaDangNhap.NgoaiCa, null, "Bạn chưa được phân công quản lý rạp. Vui lòng liên hệ quản trị viên.");
        if (!isAdmin && !isManager && tk.MaPhanCong is null)
        {
            var message = tk.BatDauSapToi is DateTime start && tk.KetThucSapToi is DateTime end
                ? FormattableString.Invariant($"Chưa tới ca. Lịch trực sắp tới của bạn: {start:HH:mm}–{end:HH:mm} ngày {start:dd/MM/yyyy} tại {tk.RapSapToi}.")
                : "Bạn chưa có ca trực sắp tới. Vui lòng liên hệ quản lý.";
            return (KetQuaDangNhap.NgoaiCa, null, message);
        }

        var vaiTro = isAdmin ? VaiTro.QuanTri : LayVaiTro(tk.LoaiNghiepVu ?? "");
        if (vaiTro is null)
            return (KetQuaDangNhap.NgoaiCa, null, "Ca trực chưa có vị trí làm việc hợp lệ. Vui lòng liên hệ quản lý.");

        return (KetQuaDangNhap.ThanhCong,
            new NguoiDungDto(tk.MaNhanVien, tk.HoTen, vaiTro.Value, tk.MaCumRap, tk.TenCumRap, tk.MaPhanCong, tk.DauPhienTaiKhoan), null);
    }

    public async Task<(KetQuaDangNhap KetQua, KhachHangDto? KhachHang)> DangNhapKhachHangAsync(
        string? tenDangNhap, string? matKhau, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(tenDangNhap) || string.IsNullOrEmpty(matKhau)
            || matKhau.Length > 100 || !TenDangNhapHopLe().IsMatch(tenDangNhap))
            return (KetQuaDangNhap.SaiThongTin, null);

        var kh = await repository.LayKhachHangTheoTenDangNhapAsync(tenDangNhap, cancellationToken);
        var matKhauDung = KiemTraMatKhau(matKhau, kh?.MatKhauMaHoa ?? BamGia);
        if (kh is null || !matKhauDung) return (KetQuaDangNhap.SaiThongTin, null);

        if (Chuan(kh.TrangThaiTaiKhoan) == "Khóa") return (KetQuaDangNhap.TaiKhoanBiKhoa, null);

        return (KetQuaDangNhap.ThanhCong,
            new KhachHangDto(kh.MaKhachHang, kh.HoTen, kh.TenDangNhap, kh.DienThoai, kh.Email)
            { DauPhien = KhachHangDto.TaoDau(kh.MatKhauMaHoa) });
    }

    public static VaiTro? LayVaiTro(string loaiNghiepVu) => Chuan(loaiNghiepVu) switch
    {
        "Quản lý" => VaiTro.QuanLy,
        "Bán vé" => VaiTro.BanVe,
        "Dịch vụ" => VaiTro.DichVu,
        "Kỹ thuật" => VaiTro.KyThuat,
        "Soát vé" or "Soát vé và sảnh" => VaiTro.SoatVe,
        "Quản trị hệ thống" => VaiTro.QuanTri,
        _ => null
    };

    // Tên vai trò hiển thị ở chân sidebar.
    public static string TenVaiTro(VaiTro vaiTro) => vaiTro switch
    {
        VaiTro.QuanLy => "Quản lý",
        VaiTro.BanVe or VaiTro.ThuNgan => "Nhân viên bán vé",
        VaiTro.DichVu => "Nhân viên dịch vụ",
        VaiTro.KyThuat => "Nhân viên kỹ thuật",
        VaiTro.SoatVe => "Nhân viên soát vé và sảnh",
        VaiTro.QuanTri => "Quản trị viên",
        _ => vaiTro.ToString()
    };

    internal static bool KiemTraMatKhau(string matKhau, string daLuu)
    {
        try
        {
            return Hasher.VerifyHashedPassword("", daLuu, matKhau) != PasswordVerificationResult.Failed;
        }
        catch (FormatException)
        {
            return false;
        }
    }

    private static string Chuan(string s) => s.Trim().Normalize(NormalizationForm.FormC);
}
