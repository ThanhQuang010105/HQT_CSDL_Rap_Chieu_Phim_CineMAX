// =============================================================
// Cổng thanh toán dùng chung (QR, Thẻ, Ví điện tử) cho mọi module của backend.
// Nhóm KHÔNG kết nối ngân hàng thật: chương trình dùng CongThanhToanGiaLap.
//   TV3: QR tại quầy bán vé (đã tích hợp). TV2: thanh toán Online. TV4: thanh toán dịch vụ.
// Tiền mặt KHÔNG đi qua cổng.
// Cách dùng và trách nhiệm từng module: docs/hop-dong-thanh-toan-cong.md.
// =============================================================
namespace CineMax.Api.Core.ThanhToan
{
    /// <summary>
    /// Yêu cầu thu tiền gửi tới cổng. Mọi giá trị do BACKEND tạo/đọc từ SQL Server, không lấy từ trình duyệt.
    /// </summary>
    /// <param name="MaThamChieu">
    /// Mã tham chiếu CHỐNG GỬI TRÙNG do module gọi tự đặt, ổn định cho cùng một yêu cầu thu
    /// (vd. "QUAY-QR-HD-42-20261212144500"). Gửi lại cùng mã → cổng trả lại giao dịch đã có, không thu lần hai.
    /// Khác với MaGiaoDich (do cổng cấp sau khi thu).
    /// </param>
    /// <param name="MaHoaDon">Hóa đơn của khoản thu, null nếu nghiệp vụ chưa có hóa đơn.</param>
    /// <param name="PhuongThuc">QR, Thẻ hoặc Ví điện tử (xem <see cref="PhuongThucCong"/>).</param>
    /// <param name="SoTien">Số tiền backend vừa đọc từ SQL Server (decimal, VND).</param>
    public sealed record YeuCauThanhToanCong(string MaThamChieu, int? MaHoaDon, string PhuongThuc, decimal SoTien)
    {
        public string? MaYeuCau { get; init; }
    }

    /// <summary>Một khoản cổng đã thu và trạng thái xử lý phía CineMax.</summary>
    public sealed record KetQuaThanhToanCong
    {
        public string? MaYeuCau { get; init; }
        /// <summary>Mã giao dịch do cổng cấp (duy nhất, tối đa 50 ký tự ASCII), ghi vào THANH_TOAN.MaGiaoDich.</summary>
        public required string MaGiaoDich { get; init; }
        public required string MaThamChieu { get; init; }
        public int? MaHoaDon { get; init; }
        public required string PhuongThuc { get; init; }
        /// <summary>Số tiền cổng đã thu thực tế.</summary>
        public decimal SoTienDaThu { get; init; }
        /// <summary>Luôn "Thành công": cổng giả lập chỉ lưu khoản đã thu.</summary>
        public required string TrangThai { get; init; }
        public DateTimeOffset ThoiGianThu { get; init; }
        /// <summary>true khi giao tác ghi thanh toán hoặc ghi yêu cầu hoàn của CineMax đã COMMIT.</summary>
        public bool DaXuLyXong { get; init; }
        /// <summary>Kết quả lần xử lý gần nhất (vd. DA_GHI_NHAN_THANH_TOAN, DA_CHUYEN_HOAN, TRA_GHE_THAT_BAI).</summary>
        public string? KetQuaXuLy { get; init; }
        public DateTimeOffset? ThoiGianXuLy { get; init; }
    }

    public static class PhuongThucCong
    {
        public const string QR = "QR";
        public const string The = "Thẻ";
        public const string ViDienTu = "Ví điện tử";

        public static bool HopLe(string? phuongThuc) => phuongThuc is QR or The or ViDienTu;
    }

    public interface ICongThanhToan
    {
        // Dưới khóa hóa đơn của cả hai kênh. Ghi trước khi gọi ThuTienAsync.
        Task<bool> ChuanBiThuAsync(YeuCauThanhToanCong yeuCau, CancellationToken ct);
        Task<bool> CoKhoanThuChoAsync(string maThamChieu, CancellationToken ct);
        Task<IReadOnlyList<int>> LayHoaDonDangThuAsync(CancellationToken ct);
        Task DoiSoatDangThuAsync(int maHoaDon, CancellationToken ct);

        /// <summary>
        /// Thu đúng <see cref="YeuCauThanhToanCong.SoTien"/>. Nếu mã tham chiếu đã có giao dịch thì trả lại giao dịch đó
        /// (kể cả khi số tiền yêu cầu lần này khác: tiền đã thu là tiền thật, bên gọi tự đối chiếu với SQL).
        /// Cùng mã tham chiếu nhưng khác hóa đơn hoặc phương thức → <see cref="InvalidOperationException"/>.
        /// Giao dịch được lưu bền TRƯỚC khi trả về, nên không mất khi backend khởi động lại.
        /// </summary>
        Task<KetQuaThanhToanCong> ThuTienAsync(YeuCauThanhToanCong yeuCau, CancellationToken ct);

        /// <summary>Giao dịch đã thu theo mã tham chiếu; null nếu chưa từng thu.</summary>
        Task<KetQuaThanhToanCong?> TimTheoMaGiaoDichAsync(string maGiaoDich, CancellationToken ct);

        Task<KetQuaThanhToanCong?> TimTheoThamChieuAsync(string maThamChieu, CancellationToken ct);

        /// <summary>
        /// Ghi kết quả xử lý phía CineMax. Chỉ đặt <paramref name="daXuLyXong"/> = true SAU khi giao tác SQL đã COMMIT.
        /// Giao dịch đã xong không bị đổi lại thành chưa xong. Trả false nếu không thấy mã.
        /// </summary>
        Task<bool> GhiKetQuaXuLyAsync(string maGiaoDich, bool daXuLyXong, string ketQuaXuLy, CancellationToken ct);

        /// <summary>Các khoản đã thu nhưng CineMax chưa xử lý xong (để xử lý lại).</summary>
        Task<IReadOnlyList<KetQuaThanhToanCong>> LayGiaoDichChoXuLyAsync(CancellationToken ct);
    }
}
