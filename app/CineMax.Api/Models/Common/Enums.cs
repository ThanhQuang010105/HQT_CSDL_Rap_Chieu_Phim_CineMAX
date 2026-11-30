// =============================================================
// FILE: Models/Common/Enums.cs
// Phụ trách: TV4 & Cả nhóm thống nhất sau khi có ERD
// =============================================================
namespace CineMax.Api.Models.Common
{
    // TODO: Định nghĩa các Enum dùng chung (Trạng thái ghế, vai trò, kênh bán,...) sau khi chốt ERD
    public enum VaiTro
    {
        QuanLy,
        BanVe,
        DichVu,
        KyThuat,
        ThuNgan,
        KhachHang,
        QuanTri
    }

    public enum TrangThaiGhe
    {
        Trong = 0,
        DangGiuCho = 1,
        DaBan = 2,
        BaoTri = 3
    }
}
