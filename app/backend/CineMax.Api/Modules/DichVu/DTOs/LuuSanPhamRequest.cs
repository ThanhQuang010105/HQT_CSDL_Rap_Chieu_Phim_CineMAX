using System.ComponentModel.DataAnnotations;

namespace CineMax.Api.Modules.DichVu.DTOs;

public sealed class LuuSanPhamRequest
{
    [Required, StringLength(100)]
    public string TenSanPham { get; init; } = "";

    [Required, StringLength(20)]
    public string LoaiSanPham { get; init; } = "";

    [Required, StringLength(20)]
    public string DonViTinh { get; init; } = "";

    public decimal DonGia { get; init; }
}

public sealed class DoiTrangThaiSanPhamRequest
{
    [Required, StringLength(20)]
    public string TrangThai { get; init; } = "";
}

public sealed record KetQuaLuuSanPham(int MaSanPham);
