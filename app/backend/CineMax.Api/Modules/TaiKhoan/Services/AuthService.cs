using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using CineMax.Api.Modules.TaiKhoan.Repositories;

namespace CineMax.Api.Modules.TaiKhoan.Services;

public enum KetQuaDangNhap { ThanhCong, SaiThongTin, TaiKhoanBiKhoa, DaNghiViec }

// Thông tin đưa vào cookie đăng nhập và trả cho giao diện (GET /api/auth/me).
public record NguoiDungDto(int MaNhanVien, string HoTen, VaiTro VaiTro, int? MaCumRap, string? TenCumRap);

public partial class AuthService(TaiKhoanRepository repository)
{
    // Tên đăng nhập hợp lệ: chữ, số, . _ @ - (khớp VARCHAR(50) của NHAN_VIEN.TenDangNhap).
    [GeneratedRegex(@"^[A-Za-z0-9._@-]{1,50}$")]
    private static partial Regex TenDangNhapHopLe();

    // Chuỗi băm giả để tốn thời gian như khi có tài khoản thật (tránh dò tên đăng nhập qua độ trễ).
    private const string BamGia = "0000000000000000$0000000000000000000000000000000000000000000000000000000000000000";

    public (KetQuaDangNhap KetQua, NguoiDungDto? NguoiDung) DangNhap(string? tenDangNhap, string? matKhau)
    {
        if (string.IsNullOrWhiteSpace(tenDangNhap) || string.IsNullOrEmpty(matKhau)
            || matKhau.Length > 100 || !TenDangNhapHopLe().IsMatch(tenDangNhap))
            return (KetQuaDangNhap.SaiThongTin, null);

        var tk = repository.LayNhanVienTheoTenDangNhap(tenDangNhap);
        var matKhauDung = KiemTraMatKhau(matKhau, tk?.MatKhauMaHoa ?? BamGia);
        if (tk is null || !matKhauDung) return (KetQuaDangNhap.SaiThongTin, null);

        // Chỉ báo lý do cụ thể sau khi mật khẩu đã đúng.
        if (Chuan(tk.TrangThaiTaiKhoan) == "Khóa") return (KetQuaDangNhap.TaiKhoanBiKhoa, null);
        if (Chuan(tk.TrangThai) == "Nghỉ việc") return (KetQuaDangNhap.DaNghiViec, null);

        var vaiTro = LayVaiTro(tk.LoaiNV);
        if (vaiTro is null) return (KetQuaDangNhap.SaiThongTin, null);

        return (KetQuaDangNhap.ThanhCong,
            new NguoiDungDto(tk.MaNhanVien, tk.HoTen, vaiTro.Value, tk.MaCumRap, tk.TenCumRap));
    }

    // NHAN_VIEN.LoaiNV -> vai trò. Thu ngân là nhân viên Bán vé (ChucVu), không phải loại riêng.
    public static VaiTro? LayVaiTro(string loaiNV) => Chuan(loaiNV) switch
    {
        "Quản lý" => VaiTro.QuanLy,
        "Bán vé" => VaiTro.BanVe,
        "Dịch vụ" => VaiTro.DichVu,
        "Kỹ thuật" => VaiTro.KyThuat,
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
        VaiTro.QuanTri => "Quản trị viên",
        _ => vaiTro.ToString()
    };

    // Định dạng lưu: <salt>$<SHA-256 hex của (salt + mật khẩu)>, xem sql/dv/01_nhan_vien_mau_va_dang_nhap.sql.
    private static bool KiemTraMatKhau(string matKhau, string daLuu)
    {
        var i = daLuu.IndexOf('$');
        if (i <= 0 || i == daLuu.Length - 1) return false;
        try
        {
            var mongDoi = Convert.FromHexString(daLuu[(i + 1)..]);
            var thucTe = SHA256.HashData(Encoding.UTF8.GetBytes(daLuu[..i] + matKhau));
            return CryptographicOperations.FixedTimeEquals(mongDoi, thucTe);
        }
        catch (FormatException)
        {
            return false;
        }
    }

    private static string Chuan(string s) => s.Trim().Normalize(NormalizationForm.FormC);
}
