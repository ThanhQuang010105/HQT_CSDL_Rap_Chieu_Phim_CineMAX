using System.ComponentModel.DataAnnotations;

namespace CineMax.Api.Modules.NhanSu.DTOs;

public sealed record ViTriNhanVienMuc(string MaViTri, string TenViTri, bool DuDieuKien);
public sealed record HoSoViTri(IReadOnlyList<ViTriNhanVienMuc> ViTri);
public sealed record LuuViTriRequest([Required] string[] ViTri);

public sealed record DinhMucViTri(string MaViTri, string TenViTri, int SoNguoiDeXuat);
public sealed record DeXuatNhanSuCa(bool CaoDiem, int PhongKetThucSatNhau, IReadOnlyList<DinhMucViTri> ViTri);
