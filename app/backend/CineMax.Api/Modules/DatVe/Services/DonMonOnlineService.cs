using CineMax.Api.Modules.DatVe.DTOs;
using CineMax.Api.Modules.DatVe.Repositories;

namespace CineMax.Api.Modules.DatVe.Services;

public sealed class DonMonOnlineService(DonMonOnlineRepository repository)
{
    public static IReadOnlyList<MonKemVeItemRequest>? ChuanHoa(TaoDonMonOnlineRequest? request)
    {
        if (request is not { MaCumRap: > 0 } || request.MaYeuCau == Guid.Empty ||
            request.DanhSachMon is not { Count: > 0 and <= 50 } rows) return null;
        var grouped = new Dictionary<(int? Product, int? Combo), int>();
        foreach (var row in rows)
        {
            if (row is null || row.SoLuong is < 1 or > 99 || row.MaSanPham is <= 0 || row.MaCombo is <= 0 ||
                (row.MaSanPham is null) == (row.MaCombo is null)) return null;
            var key = (row.MaSanPham, row.MaCombo);
            var count = grouped.GetValueOrDefault(key) + row.SoLuong;
            if (count > 99) return null;
            grouped[key] = count;
        }
        return grouped.Select(pair => new MonKemVeItemRequest(pair.Key.Product, pair.Key.Combo, pair.Value)).ToList();
    }

    public Task<KetQuaDonMonOnline> TaoAsync(int? customer, TaoDonMonOnlineRequest? request, CancellationToken ct, byte[]? token = null)
    {
        var rows = ChuanHoa(request);
        return rows is null ? Task.FromResult(new KetQuaDonMonOnline("DU_LIEU_KHONG_HOP_LE"))
            : repository.TaoAsync(customer, request!.MaCumRap, request.MaYeuCau, rows, ct, token);
    }

    public Task<KetQuaDonMonOnline> ThanhToanAsync(int? customer, int id, ThanhToanOnlineRequest? request, CancellationToken ct, byte[]? token = null)
    {
        var method = request?.PhuongThuc?.Trim();
        var key = request?.MaYeuCau?.Trim();
        if (id <= 0 || method is not ("QR" or "Thẻ" or "Ví điện tử") || string.IsNullOrEmpty(key) || key.Length > 50 ||
            !key.All(c => char.IsAsciiLetterOrDigit(c) || c is '-' or '_'))
            return Task.FromResult(new KetQuaDonMonOnline("DU_LIEU_KHONG_HOP_LE"));
        return repository.ThanhToanAsync(customer, id, method, key, ct, token);
    }

    public Task<KetQuaDonMonOnline> LuuKhachAsync(int id, byte[]? token, CapNhatKhachVangLaiRequest? request, CancellationToken ct)
    {
        var name = request?.HoTenKhachVangLai?.Trim();
        var phone = request?.DienThoaiKhachVangLai?.Trim();
        var email = string.IsNullOrWhiteSpace(request?.EmailKhachVangLai) ? null : request.EmailKhachVangLai.Trim();
        if (token is not { Length: 32 } || !DatVeService.ThongTinKhachVangLaiHopLe(name, phone, email))
            return Task.FromResult(new KetQuaDonMonOnline("THONG_TIN_KHACH_KHONG_HOP_LE"));
        return repository.LuuKhachAsync(id, token, name!, phone!, email, ct);
    }
}
