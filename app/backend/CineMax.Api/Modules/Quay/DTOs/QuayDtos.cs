// =============================================================
// Phụ trách: TV3 (Quầy bán vé, thẻ ưu đãi, hóa đơn, thanh toán tại quầy)
// Request nhận từ web nhân viên. Phản hồi là các dòng do stored procedure
// schema [quay] trả về (tên cột chuyển sang camelCase), xem sql/quay/*.sql.
// =============================================================
namespace CineMax.Api.Modules.Quay.DTOs
{
    /// <summary>Một dòng kết quả stored procedure: tên cột camelCase → giá trị (DBNull → null).</summary>
    public sealed class DongDuLieu : Dictionary<string, object?>
    {
        public DongDuLieu() : base(StringComparer.Ordinal) { }
    }

    /// <summary>Tất cả bảng kết quả của một lần gọi thủ tục.</summary>
    public sealed record KetQuaThuTuc(IReadOnlyList<IReadOnlyList<DongDuLieu>> CacBang)
    {
        public IReadOnlyList<DongDuLieu> Bang(int chiSo) => chiSo < CacBang.Count ? CacBang[chiSo] : [];

        public DongDuLieu? DongDau => Bang(0) is [var dong, ..] ? dong : null;

        /// <summary>Mã kết quả ở dòng đầu (thủ tục đọc thuần không có cột này thì coi là OK).</summary>
        public string MaKetQua => DongDau?.GetValueOrDefault("maKetQua") as string ?? "OK";

        public bool ThanhCong => MaKetQua == "OK";

        /// <summary>Kết quả từ chối ngay ở API (chưa gọi CSDL), cùng dạng với thủ tục trả về.</summary>
        public static KetQuaThuTuc Loi(string maKetQua) =>
            new([[new DongDuLieu { ["maKetQua"] = maKetQua }]]);
    }

    // ---------- BV1-BV4: lập phiếu tại quầy (GT1) ----------
    // Gọi khi khách đã đồng ý giá vé: ghế + thành viên của lượt mua + ưu đãi từng vé, một giao tác. Bắp nước thêm sau (GT2).
    public sealed record LapPhieuTaiQuayRequest(
        int MaSuatChieu,
        IReadOnlyList<int>? DanhSachGhe,
        int? MaKhachHang,
        int? MaThe = null,
        decimal? TyLeGiamDaBao = null);


    // ---------- Thành viên tại quầy ----------
    public sealed record CapTheRequest(string? TenLoaiThe, DateOnly? NgayKetThuc);

    public sealed record DangKyThanhVienRequest(
        string? HoTen,
        string? DienThoai,
        string? Email,
        DateOnly? NgaySinh,
        string? GioiTinh,
        string? CmndCccd,
        int? MaKhachHangDaCo);

    // ---------- BV4: món mua kèm (GT2) ----------
    public sealed record MonKemRequest(int? MaSanPham, int? MaCombo, int SoLuong);

    public sealed record ThemMonKemRequest(IReadOnlyList<MonKemRequest?>? Mon);

    // ---------- BV5: thanh toán ----------
    // Tiền mặt: PhuongThuc = "Tiền mặt" + SoTienKhachDua. QR: CHỈ PhuongThuc = "QR"; số tiền, mã giao dịch và
    // trạng thái đã thu do backend lấy từ SQL Server và cổng thanh toán giả lập (frontend không gửi được).
    public sealed record ThanhToanQuayRequest(string? PhuongThuc, decimal? SoTienKhachDua);

    // ---------- BV8: hủy vé đã thanh toán ----------
    public sealed record HuyVeRequest(IReadOnlyList<int>? DanhSachVe);

    // Các khoản chờ hoàn nhân viên đang thấy trên màn hình và tổng tiền đã đối chiếu.
    public sealed record XacNhanHoanTienRequest(IReadOnlyList<int>? DanhSachHoanTien, decimal? TongTien);

    // ---------- Xin nghỉ phép (nhân viên gửi, quản lý duyệt ở QL3) ----------
    public sealed record GuiDonNghiPhepRequest(DateOnly? NgayBatDau, DateOnly? NgayKetThuc, string? LyDo);

    // ---------- QL10: cập nhật tỷ lệ giảm (phân số 0.05 - 0.20) ----------
    public sealed record CapNhatTyLeGiamRequest(decimal TyLeGiamMoi, decimal? TyLeGiamCuDaXem);
}
