using System.ComponentModel.DataAnnotations;

namespace CineMax.Api.Modules.NhanSu.DTOs;

public sealed record MucHoaHong(int MaNhanVien, string HoTen, string TrangThaiNhanVien,
    decimal DoanhSo, decimal TyLeHoaHong, decimal TienHoaHong, bool DaChot);

public sealed record BangHoaHongThang(decimal TyLeHienTai, bool KyDaKetThuc, IReadOnlyList<MucHoaHong> DanhSach);

public sealed record ChotHoaHongRequest(
    [Required, Range(typeof(decimal), "0", "1")] decimal? TyLeDaXem) : IValidatableObject
{
    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (TyLeDaXem is { } tyLe && decimal.Round(tyLe, 4) != tyLe)
            yield return new("Tỷ lệ hoa hồng có tối đa bốn chữ số thập phân.", [nameof(TyLeDaXem)]);
    }
}
