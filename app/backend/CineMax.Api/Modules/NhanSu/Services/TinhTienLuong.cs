namespace CineMax.Api.Modules.NhanSu.Services;

internal static class TinhTienLuong
{
    public static (decimal? TienLuong, long GiayVuotDinhMuc, long GiayTangCa, decimal? TienTangCa) Tinh(
        string? hinhThucLuong, decimal luongCoBan, long giayLam, long giayNghi, decimal gioCongChuan,
        decimal? heSoTangCa, bool trungGioLam)
    {
        if (trungGioLam) return (null, 0, 0, null);

        const int giayMotGio = 3600;
        var soGiay = giayLam + giayNghi;
        if (hinhThucLuong == "Theo giờ")
            return (LamTron(luongCoBan * soGiay / giayMotGio), 0, 0, 0);

        if (hinhThucLuong == "Theo tháng")
        {
            var giayChuan = (long)(gioCongChuan * giayMotGio);
            var giayHuongLuong = Math.Min(soGiay, giayChuan);
            var giayVuot = soGiay - giayHuongLuong;
            // Giờ nghỉ được dùng để hoàn thành định mức, tối đa đến số giờ chuẩn.
            var giayTangCa = Math.Min(giayLam, giayVuot);
            decimal? tienTangCa = 0;
            if (giayTangCa > 0)
                tienTangCa = heSoTangCa is { } heSo ? LamTron(luongCoBan * giayTangCa * heSo / giayChuan) : null;

            return (LamTron(luongCoBan * giayHuongLuong / giayChuan), giayVuot, giayTangCa, tienTangCa);
        }

        return (null, 0, 0, null);
    }

    private static decimal LamTron(decimal tien) => decimal.Round(tien, 2, MidpointRounding.AwayFromZero);
}
