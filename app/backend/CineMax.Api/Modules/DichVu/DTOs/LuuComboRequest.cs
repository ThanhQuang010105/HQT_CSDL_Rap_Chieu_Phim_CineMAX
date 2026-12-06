using System.ComponentModel.DataAnnotations;

namespace CineMax.Api.Modules.DichVu.DTOs;

public sealed class LuuComboRequest
{
    [Required, StringLength(100)]
    public string TenCombo { get; init; } = "";

    public decimal GiaCombo { get; init; }

    [StringLength(300)]
    public string? MoTa { get; init; }

    [Required, MinLength(1)]
    public IReadOnlyList<ThanhPhanComboRequest> ThanhPhan { get; init; } = [];
}

public sealed record ThanhPhanComboRequest(
    [Range(1, int.MaxValue)] int MaSanPham,
    [Range(1, int.MaxValue)] int SoLuong);

public sealed class DoiTrangThaiComboRequest
{
    [Required, StringLength(20)]
    public string TrangThai { get; init; } = "";
}

public sealed record KetQuaLuuCombo(int MaCombo);
