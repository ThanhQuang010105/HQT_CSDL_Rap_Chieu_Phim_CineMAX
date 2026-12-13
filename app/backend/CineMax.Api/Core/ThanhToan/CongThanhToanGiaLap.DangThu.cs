namespace CineMax.Api.Core.ThanhToan;

// Bản ghi DANG_THU nằm trên cùng volume với giao-dich.json. Không phải biên nhận
// và không bao giờ dùng để tự thu tiền khi backend khởi động lại.
public sealed partial class CongThanhToanGiaLap
{
    private readonly string _tepDangThu;

    public async Task<bool> ChuanBiThuAsync(YeuCauThanhToanCong yeuCau, CancellationToken ct)
    {
        KiemTraYeuCau(yeuCau);
        ArgumentNullException.ThrowIfNull(yeuCau.MaHoaDon);
        await _khoa.WaitAsync(ct);
        try
        {
            var cho = await DocTepAsync<YeuCauThanhToanCong>(_tepDangThu, ct);
            var daThu = await DocAsync(ct);
            if (cho.Exists(x => x.MaThamChieu == yeuCau.MaThamChieu) ||
                daThu.Exists(x => x.MaThamChieu == yeuCau.MaThamChieu)) return false;
            if (yeuCau.MaYeuCau is string ma &&
                (cho.Exists(x => x.MaYeuCau == ma) || daThu.Exists(x => x.MaYeuCau == ma))) return false;

            cho.Add(yeuCau);
            await GhiTepAsync(_tepDangThu, cho, ct);
            return true;
        }
        finally { _khoa.Release(); }
    }

    public async Task<bool> CoKhoanThuChoAsync(string maThamChieu, CancellationToken ct)
    {
        await _khoa.WaitAsync(ct);
        try
        {
            var thu = (await DocAsync(ct)).Find(x => x.MaThamChieu == maThamChieu);
            if (thu is not null) return !thu.DaXuLyXong;
            return (await DocTepAsync<YeuCauThanhToanCong>(_tepDangThu, ct))
                .Exists(x => x.MaThamChieu == maThamChieu);
        }
        finally { _khoa.Release(); }
    }

    public async Task<IReadOnlyList<int>> LayHoaDonDangThuAsync(CancellationToken ct)
    {
        await _khoa.WaitAsync(ct);
        try
        {
            var cho = await DocTepAsync<YeuCauThanhToanCong>(_tepDangThu, ct);
            return cho.ConvertAll(x => x.MaHoaDon ?? throw new InvalidDataException("Thiếu mã hóa đơn đang thu."));
        }
        finally { _khoa.Release(); }
    }

    // Chỉ gọi sau khi lấy khóa hóa đơn. Cổng cục bộ đồng bộ, không có lệnh thu
    // đang bay sau khi lấy được khóa. Có biên nhận thì chính nó tiếp tục chặn
    // cho đến khi SQL commit. Không có thì hủy ý định, tuyệt đối không tự thu lại.
    public async Task DoiSoatDangThuAsync(int maHoaDon, CancellationToken ct)
    {
        await _khoa.WaitAsync(ct);
        try
        {
            var cho = await DocTepAsync<YeuCauThanhToanCong>(_tepDangThu, ct);
            var daThu = await DocAsync(ct);
            foreach (var yc in cho.Where(x => x.MaHoaDon == maHoaDon))
            {
                var thu = daThu.Find(x => x.MaThamChieu == yc.MaThamChieu);
                if (thu is not null && (thu.MaHoaDon != maHoaDon || thu.PhuongThuc != yc.PhuongThuc ||
                    thu.SoTienDaThu != yc.SoTien || thu.MaYeuCau != yc.MaYeuCau))
                    throw new InvalidDataException("Biên nhận không khớp yêu cầu thu.");
            }
            if (cho.RemoveAll(x => x.MaHoaDon == maHoaDon) > 0)
                await GhiTepAsync(_tepDangThu, cho, ct);
        }
        finally { _khoa.Release(); }
    }
}
