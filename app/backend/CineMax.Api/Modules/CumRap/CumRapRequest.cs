using System.ComponentModel.DataAnnotations;

namespace CineMax.Api.Modules.CumRap;

public sealed record CumRapRequest(
    [Required, StringLength(100)] string TenCumRap,
    [Required, StringLength(30)] string ThanhPho,
    [Required, StringLength(200)] string DiaChi,
    [RegularExpression(@"^0[0-9]{9,10}$")] string? DienThoai,
    [EmailAddress, StringLength(254)] string? Email,
    DateOnly? NgayKhaiTruong,
    [Range(1, int.MaxValue)] int? MaQuanLy,
    string? PhienBan,
    Guid? KhoaTao = null);

public sealed record PhienBanCumRapRequest([Required] string PhienBan);
public sealed record HangGheKhoiTaoRequest(
    [Required, RegularExpression("^[A-Z]$")] string Hang,
    [Range(1,40)] int SoGhe,
    [Required, RegularExpression("^(Thường|VIP|Đôi)$")] string LoaiGhe);
public sealed record GheKhoiTaoRequest(
    [Required, RegularExpression("^[A-Z]$")] string Hang,
    [Range(1,40)] int Cot,
    [Required, RegularExpression("^(Thường|VIP|Đôi)$")] string LoaiGhe);
public sealed record TaoPhongQuanTriRequest(
    [Required, StringLength(50)] string TenPhong,
    [Required, RegularExpression("^(2D Standard|3D|IMAX|ScreenX)$")] string LoaiPhong,
    [Required, MinLength(1), MaxLength(26)] HangGheKhoiTaoRequest[] HangGhe,
    [Required] string PhienBan,
    [Required] Guid? KhoaTao,
    [MaxLength(1040)] GheKhoiTaoRequest[]? Ghe = null);
public sealed record XoaPhongQuanTriRequest([Required] string PhienBan, [Required] string PhienBanPhong);
public sealed record TrangThaiCumRapRequest([Required] string PhienBan,
    [Required, RegularExpression("^(Chuẩn bị vận hành|Đang hoạt động|Tạm ngừng hoạt động|Ngừng hoạt động)$")] string TrangThai);
