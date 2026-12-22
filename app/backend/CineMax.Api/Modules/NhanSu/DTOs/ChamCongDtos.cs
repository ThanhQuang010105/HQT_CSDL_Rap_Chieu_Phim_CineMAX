using System.ComponentModel.DataAnnotations;

namespace CineMax.Api.Modules.NhanSu.DTOs;

public sealed record MucChamCong(
    int MaPhanCong, int MaNhanVien, string HoTen, string TenCa, DateTime BatDau, DateTime KetThuc, string TrangThai,
    DateTime? GioVaoThucTe, DateTime? GioRaThucTe, short? SoPhutNghiThucTe, long? SoGiayLamThucTe,
    string? TenNguoiXacNhan, DateTime? ThoiGianXacNhan, bool CoTheXacNhan, int MaCa, short SoPhutNghiTheoLich);

public sealed record MucXacNhanChamCong(
    [Range(1, int.MaxValue)] int MaPhanCong, [Required] XacNhanChamCongRequest GioThucTe);

public sealed record XacNhanChamCongTheoCaRequest(
    [Required, MinLength(1), MaxLength(200)] MucXacNhanChamCong[] DanhSach);

public sealed record XacNhanChamCongRequest(
    [Required] DateTime? GioVaoThucTe,
    [Required] DateTime? GioRaThucTe,
    [Required, Range(0, short.MaxValue)] short? SoPhutNghiThucTe) : IValidatableObject
{
    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (!GioVietNamHopLe(GioVaoThucTe))
            yield return new("Nhập giờ vào theo giờ Việt Nam, tối đa đến giây.", [nameof(GioVaoThucTe)]);
        if (!GioVietNamHopLe(GioRaThucTe))
            yield return new("Nhập giờ ra theo giờ Việt Nam, tối đa đến giây.", [nameof(GioRaThucTe)]);
    }

    private static bool GioVietNamHopLe(DateTime? value) => value is null ||
        (value.Value.Kind == DateTimeKind.Unspecified && value.Value.Ticks % TimeSpan.TicksPerSecond == 0);
}
