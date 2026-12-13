namespace CineMax.Api.Modules.Quay.Services
{
    // Trong MỘT tiến trình backend, các thao tác đổi tiền của cùng một hóa đơn tại quầy
    // (thu QR, thu tiền mặt, thêm món, hủy phiếu, xử lý lại giao dịch QR) đi tuần tự:
    // nhân viên bấm hai lần hay hai máy quầy bấm cùng lúc thì request sau chờ request trước xong.
    // Đây chỉ là lớp giảm va chạm phía ứng dụng; tính đúng đắn vẫn do giao tác SQL bảo đảm
    // (khóa mã giao dịch -> HOA_DON -> DAT_VE và kiểm tra lại trạng thái, hạn, số tiền sau khi khóa).
    // 64 khóa chia theo MaHoaDon: bộ nhớ cố định, hai hóa đơn chung khóa chỉ phải chờ nhau một chút.
    internal static class KhoaHoaDonTrongTienTrinh
    {
        private static readonly SemaphoreSlim[] CacKhoa =
            Enumerable.Range(0, 64).Select(_ => new SemaphoreSlim(1, 1)).ToArray();

        public static async Task<IDisposable> GiuAsync(int maHoaDon, CancellationToken ct)
        {
            var khoa = CacKhoa[(int)((uint)maHoaDon % (uint)CacKhoa.Length)];
            await khoa.WaitAsync(ct);
            return new NhaKhoa(khoa);
        }

        private sealed class NhaKhoa(SemaphoreSlim khoa) : IDisposable
        {
            private int _daNha;

            public void Dispose()
            {
                if (Interlocked.Exchange(ref _daNha, 1) == 0) khoa.Release();
            }
        }
    }
}
