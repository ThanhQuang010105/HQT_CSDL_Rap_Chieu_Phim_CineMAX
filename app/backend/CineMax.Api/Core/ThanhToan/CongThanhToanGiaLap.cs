using System.Globalization;
using System.Security.Cryptography;
using System.Text.Json;

namespace CineMax.Api.Core.ThanhToan
{
    // Cổng thanh toán GIẢ LẬP: "ngân hàng" luôn thu thành công đúng số tiền backend yêu cầu.
    // Trạng thái lưu trong một tệp JSON phía backend, độc lập với CineMaxDB (không đổi ER):
    //   - chống thu trùng theo MaThamChieu (đọc - kiểm tra - ghi trong cùng một khóa);
    //   - giao dịch được ghi xuống đĩa TRƯỚC khi trả về, nên còn nguyên sau khi backend khởi động lại;
    //   - ghi tệp tạm rồi đổi tên để tệp chính không bao giờ ghi dở.
    // Giới hạn: khóa là SemaphoreSlim trong tiến trình → chỉ an toàn khi MỘT tiến trình backend dùng thư mục dữ liệu.
    // Đăng ký Singleton (Program.cs) để mọi request dùng chung một khóa.
    public sealed partial class CongThanhToanGiaLap : ICongThanhToan, IDisposable
    {
        public const string TrangThaiThanhCong = "Thành công";
        public const string TenTep = "giao-dich.json";
        internal const int DoDaiThamChieuToiDa = 100;

        private static readonly JsonSerializerOptions Json = new() { WriteIndented = true };
        private readonly SemaphoreSlim _khoa = new(1, 1);
        private readonly string _tep;
        private readonly TimeProvider _gio;

        public CongThanhToanGiaLap(string thuMucDuLieu, TimeProvider? gio = null)
        {
            ArgumentException.ThrowIfNullOrWhiteSpace(thuMucDuLieu);
            Directory.CreateDirectory(thuMucDuLieu);
            _tepDangThu = Path.Combine(thuMucDuLieu, "dang-thu.json");
            _tep = Path.Combine(thuMucDuLieu, TenTep);
            _gio = gio ?? TimeProvider.System;
        }

        /// <summary>
        /// Thư mục dữ liệu: cấu hình CongThanhToanGiaLap:ThuMucDuLieu (tương đối theo ContentRoot),
        /// mặc định App_Data/cong-thanh-toan-gia-lap (ngoài wwwroot, đã có trong .gitignore).
        /// </summary>
        public static string ThuMucMacDinh(IConfiguration configuration, IHostEnvironment env)
        {
            ArgumentNullException.ThrowIfNull(configuration);
            ArgumentNullException.ThrowIfNull(env);
            var thuMuc = configuration["CongThanhToanGiaLap:ThuMucDuLieu"];
            if (string.IsNullOrWhiteSpace(thuMuc)) thuMuc = Path.Combine("App_Data", "cong-thanh-toan-gia-lap");
            return Path.IsPathRooted(thuMuc) ? thuMuc : Path.Combine(env.ContentRootPath, thuMuc);
        }

        public async Task<KetQuaThanhToanCong> ThuTienAsync(YeuCauThanhToanCong yeuCau, CancellationToken ct)
        {
            KiemTraYeuCau(yeuCau);
            await _khoa.WaitAsync(ct);
            try
            {
                var ds = await DocAsync(ct);
                var cu = ds.Find(g => string.Equals(g.MaThamChieu, yeuCau.MaThamChieu, StringComparison.Ordinal));
                if (cu is not null)
                {
                    if (cu.MaHoaDon != yeuCau.MaHoaDon || !string.Equals(cu.PhuongThuc, yeuCau.PhuongThuc, StringComparison.Ordinal))
                        throw new InvalidOperationException(
                            $"Mã tham chiếu {yeuCau.MaThamChieu} đã dùng cho một yêu cầu thu khác (hóa đơn hoặc phương thức khác).");
                    return cu;   // gửi lại / bấm lại / thử lại: không thu lần hai
                }

                var moi = new KetQuaThanhToanCong
                {
                    MaYeuCau = yeuCau.MaYeuCau,
                    MaGiaoDich = TaoMaGiaoDich(ds),
                    MaThamChieu = yeuCau.MaThamChieu,
                    MaHoaDon = yeuCau.MaHoaDon,
                    PhuongThuc = yeuCau.PhuongThuc,
                    SoTienDaThu = yeuCau.SoTien,   // giả lập: luôn thu đúng số tiền yêu cầu
                    TrangThai = TrangThaiThanhCong,
                    ThoiGianThu = _gio.GetUtcNow(),
                };
                ds.Add(moi);
                await GhiAsync(ds, ct);   // lưu bền trước khi báo đã thu
                return moi;
            }
            finally
            {
                _khoa.Release();
            }
        }

        public async Task<KetQuaThanhToanCong?> TimTheoMaGiaoDichAsync(string maGiaoDich, CancellationToken ct)
        {
            await _khoa.WaitAsync(ct);
            try { return (await DocAsync(ct)).Find(g => string.Equals(g.MaGiaoDich, maGiaoDich, StringComparison.Ordinal)); }
            finally { _khoa.Release(); }
        }

        public async Task<KetQuaThanhToanCong?> TimTheoThamChieuAsync(string maThamChieu, CancellationToken ct)
        {
            await _khoa.WaitAsync(ct);
            try
            {
                return (await DocAsync(ct)).Find(g => string.Equals(g.MaThamChieu, maThamChieu, StringComparison.Ordinal));
            }
            finally
            {
                _khoa.Release();
            }
        }

        public async Task<bool> GhiKetQuaXuLyAsync(string maGiaoDich, bool daXuLyXong, string ketQuaXuLy, CancellationToken ct)
        {
            await _khoa.WaitAsync(ct);
            try
            {
                var ds = await DocAsync(ct);
                var viTri = ds.FindIndex(g => string.Equals(g.MaGiaoDich, maGiaoDich, StringComparison.OrdinalIgnoreCase));
                if (viTri < 0) return false;
                if (ds[viTri].DaXuLyXong) return true;   // đã xong thì giữ nguyên kết quả đã chốt

                ds[viTri] = ds[viTri] with { DaXuLyXong = daXuLyXong, KetQuaXuLy = ketQuaXuLy, ThoiGianXuLy = _gio.GetUtcNow() };
                await GhiAsync(ds, ct);
                return true;
            }
            finally
            {
                _khoa.Release();
            }
        }

        public async Task<IReadOnlyList<KetQuaThanhToanCong>> LayGiaoDichChoXuLyAsync(CancellationToken ct)
        {
            await _khoa.WaitAsync(ct);
            try
            {
                return (await DocAsync(ct)).Where(g => !g.DaXuLyXong).OrderBy(g => g.ThoiGianThu).ToList();
            }
            finally
            {
                _khoa.Release();
            }
        }

        public void Dispose() => _khoa.Dispose();

        private static void KiemTraYeuCau(YeuCauThanhToanCong yeuCau)
        {
            ArgumentNullException.ThrowIfNull(yeuCau);
            if (string.IsNullOrWhiteSpace(yeuCau.MaThamChieu) || yeuCau.MaThamChieu.Length > DoDaiThamChieuToiDa)
                throw new ArgumentException("Thiếu mã tham chiếu hoặc mã quá dài.", nameof(yeuCau));
            if (!PhuongThucCong.HopLe(yeuCau.PhuongThuc))
                throw new ArgumentException("Cổng chỉ nhận QR, Thẻ hoặc Ví điện tử (tiền mặt không qua cổng).", nameof(yeuCau));
            if (yeuCau.SoTien <= 0 || decimal.Round(yeuCau.SoTien, 2) != yeuCau.SoTien)
                throw new ArgumentException("Số tiền phải lớn hơn 0 và tối đa 2 chữ số thập phân.", nameof(yeuCau));
            if (yeuCau.MaHoaDon is <= 0)
                throw new ArgumentException("Mã hóa đơn không hợp lệ.", nameof(yeuCau));
        }

        // "GD" + giờ UTC (14 số) + 12 ký tự hex ngẫu nhiên mật mã = 28 ký tự, vừa VARCHAR(50).
        private string TaoMaGiaoDich(List<KetQuaThanhToanCong> ds)
        {
            while (true)
            {
                var ma = string.Concat("GD", _gio.GetUtcNow().ToString("yyyyMMddHHmmss", CultureInfo.InvariantCulture),
                    Convert.ToHexString(RandomNumberGenerator.GetBytes(6)));
                if (!ds.Exists(g => string.Equals(g.MaGiaoDich, ma, StringComparison.OrdinalIgnoreCase))) return ma;
            }
        }

        private Task<List<KetQuaThanhToanCong>> DocAsync(CancellationToken ct) =>
            DocTepAsync<KetQuaThanhToanCong>(_tep, ct);

        private static async Task<List<T>> DocTepAsync<T>(string duongDan, CancellationToken ct)
        {
            try
            {
                await using var tep = new FileStream(duongDan, FileMode.Open, FileAccess.Read, FileShare.Read);
                return await JsonSerializer.DeserializeAsync<List<T>>(tep, Json, ct)
                    ?? throw new JsonException("Dữ liệu cổng không hợp lệ.");
            }
            catch (FileNotFoundException) { return []; }
        }

        private Task GhiAsync(List<KetQuaThanhToanCong> ds, CancellationToken ct) =>
            GhiTepAsync(_tep, ds, ct);

        private static async Task GhiTepAsync<T>(string duongDan, List<T> ds, CancellationToken ct)
        {
            var tam = duongDan + ".tmp";
            await using (var tep = new FileStream(tam, FileMode.Create, FileAccess.Write, FileShare.None))
            {
                await JsonSerializer.SerializeAsync(tep, ds, Json, ct);
                tep.Flush(flushToDisk: true);
            }
            File.Move(tam, duongDan, overwrite: true);   // thay tệp chính một lần, không để lại tệp ghi dở
        }
    }
}
