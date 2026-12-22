namespace CineMax.Api.Modules.DichVu.DTOs;

public sealed record ThamSoHeThong(
    string TenThamSo, string? MoTa, decimal GiaTri, DateTime NgayCapNhat, string NguoiCapNhat);

public sealed record KetQuaDocThamSo(string MaKetQua, IReadOnlyList<ThamSoHeThong> ThamSo);

public sealed record CapNhatThamSoRequest(decimal? GiaTri);
