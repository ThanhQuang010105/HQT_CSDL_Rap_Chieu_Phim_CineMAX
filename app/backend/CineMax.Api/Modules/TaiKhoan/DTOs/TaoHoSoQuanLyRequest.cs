using System.ComponentModel.DataAnnotations;

namespace CineMax.Api.Modules.TaiKhoan.DTOs;

public sealed record TaoHoSoQuanLyRequest(
    [Required] Guid? KhoaTao,
    [Required, StringLength(100)] string HoTen,
    [Required] DateOnly? NgaySinh,
    [Required, RegularExpression("^(Nam|Nữ|Khác)$")] string GioiTinh,
    [Required, RegularExpression("^[0-9]{9}([0-9]{3})?$")] string CmndCccd,
    [Required, RegularExpression("^0[0-9]{9}$")] string DienThoai,
    [Required, Range(typeof(decimal), "0.01", "9999999999999999.99")] decimal? LuongCoBan,
    [StringLength(200)] string? DiaChi,
    [StringLength(50)] string? ChucVu,
    [Required, RegularExpression("^(Full-time|Part-time)$")] string LoaiHinhLamViec = "Full-time",
    [Required, RegularExpression("^(Theo tháng|Theo giờ)$")] string HinhThucLuong = "Theo tháng");
