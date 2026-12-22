namespace CineMax.Api.Modules.BaoCao.DTOs;

public sealed record TongQuanDoanhThu(decimal DoanhThuVe, decimal DoanhThuDichVu)
{
    public decimal TongDoanhThu => DoanhThuVe + DoanhThuDichVu;
}

public sealed record DoanhThuTheoNgay(DateOnly Ngay, decimal DoanhThuVe, decimal DoanhThuDichVu)
{
    public decimal TongDoanhThu => DoanhThuVe + DoanhThuDichVu;
}

public sealed record MucDoanhThu(string Loai, int Ma, string Ten, decimal DoanhThu);

public sealed record XepHangDoanhThu(
    IReadOnlyList<MucDoanhThu> TopPhim,
    IReadOnlyList<MucDoanhThu> TopDichVu,
    decimal DoanhThuDichVuChuaPhanBo);

public sealed record BaoCaoDoanhThuDto(
    int MaCumRap,
    string TenCumRap,
    DateOnly TuNgay,
    DateOnly DenNgay,
    TongQuanDoanhThu TongQuan,
    IReadOnlyList<DoanhThuTheoNgay> ChiTietTheoNgay,
    XepHangDoanhThu? XepHang)
{
    public bool DaTruHoanTien => false;
}
