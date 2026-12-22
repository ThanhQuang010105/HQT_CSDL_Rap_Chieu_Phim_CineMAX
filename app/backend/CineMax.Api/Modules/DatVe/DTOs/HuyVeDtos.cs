using System.Text.Json.Serialization;

namespace CineMax.Api.Modules.DatVe.DTOs;

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record HuyVeRequest(IReadOnlyList<int>? DanhSachVe, string? MaBaoGia = null, bool YeuCauDangNhap = false);

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record TraCuuVeVangLaiRequest(string? DienThoai);

public sealed record HoanTienVeDto(int MaHoanTien, string LoaiHuy, decimal TienPhat, decimal TienHoan,
    string TrangThai, DateTime ThoiGianHuy, DateTime? ThoiGianHoan);

public sealed record DongHuyVe(int MaVe, decimal TienThucTra, string LoaiHuy, decimal TienPhat, decimal TienHoan,
    int? MaHoanTien);

public sealed record KetQuaHuyVe(string MaKetQua, string? MaBaoGia = null, string? PhuongThuc = null,
    IReadOnlyList<DongHuyVe>? DanhSachVe = null);

internal sealed record KhoanThuVe(int MaDatVe, int MaHoaDon, DateTime NgayLap, int MaThanhToan,
    string? MaGiaoDich, string PhuongThuc, decimal SoTien);

internal sealed record KhoanHoanVe(KhoanThuVe Thu, int MaHoanTien, decimal TienHoan);
