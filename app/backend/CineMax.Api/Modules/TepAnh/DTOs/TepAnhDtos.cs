namespace CineMax.Api.Modules.TepAnh.DTOs;

public enum LoaiDoiTuongAnh : byte
{
    SanPham = 1,
    Combo = 2,
    Phim = 3,
    Banner = 4,
    CumRap = 5
}

public sealed record MetadataTepAnh(
    string Bucket, string ObjectKey, string LoaiMime, long DungLuongByte,
    int ChieuRongPx, int ChieuCaoPx, string? TenTepGoc);

public sealed record AnhDaTaiDto(
    int MaAnh, string ObjectKey, string Url, string LoaiMime, long DungLuongByte,
    int ChieuRongPx, int ChieuCaoPx);

public enum MaKetQuaTaiAnh
{
    Ok,
    ThieuTep,
    TepQuaLon,
    DinhDangKhongHoTro,
    AnhKhongHopLe,
    KichThuocKhongHopLe,
    KhongTimThay,
    ChuaCauHinhR2,
    LoiTaiLenR2,
    LoiLuuMetadata,
    ChuaXacNhanLuu,
    TyLePosterKhongHopLe,
    XungDotPhienBan
}

public sealed record KetQuaTaiAnh(MaKetQuaTaiAnh MaKetQua, AnhDaTaiDto? Anh = null);
