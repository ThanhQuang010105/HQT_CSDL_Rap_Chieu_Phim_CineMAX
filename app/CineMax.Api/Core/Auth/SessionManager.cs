// =============================================================
// FILE: Core/Auth/SessionManager.cs
// Phụ trách: TV4
// =============================================================
using CineMax.Api.Models.Common;

namespace CineMax.Api.Core.Auth
{
    public static class SessionManager
    {
        public static string  MaNguoiDung { get; private set; } = string.Empty;
        public static string  HoTen       { get; private set; } = string.Empty;
        public static VaiTro  Quyen       { get; private set; }
        public static int?    MaCumRap    { get; private set; }  // Nhân viên thuộc cụm rạp nào
        public static bool    DaDangNhap  => !string.IsNullOrEmpty(MaNguoiDung);

        public static void DangNhap(string maNguoiDung, string hoTen, VaiTro vaiTro, int? maCumRap = null)
        {
            MaNguoiDung = maNguoiDung;
            HoTen       = hoTen;
            Quyen       = vaiTro;
            MaCumRap    = maCumRap;
        }

        public static void DangXuat()
        {
            MaNguoiDung = string.Empty;
            HoTen       = string.Empty;
            MaCumRap    = null;
        }

        // Kiểm tra quyền truy cập
        public static bool CoQuyen(params VaiTro[] cacVaiTro)
            => cacVaiTro.Contains(Quyen);
    }
}

