import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { runSql } from './test-support.mjs';

const fixture = readFileSync(new URL('./stocktake.fixture.sql', import.meta.url), 'utf8');
const procedure = readFileSync(new URL('../../../../../sql/dv/09_kiem_ke.sql', import.meta.url), 'utf8');

function runParallel(sql) {
  const module = new URL('./test-support.mjs', import.meta.url).href;
  return promisify(execFile)(process.execPath, [...process.execArgv.filter(arg => !arg.startsWith('--test')),
    '--input-type=module', '-e', `import {runSql} from ${JSON.stringify(module)}; process.stdout.write(runSql(${JSON.stringify(sql)}));`],
  { timeout: 30_000 });
}

before(() => {
  runSql(procedure);
  runSql(procedure); // Nâng cấp chạy lại được trên cùng database.
});

function kiemTra(sql, expected) {
  const output = runSql(`${fixture}\n${sql}\nIF @@TRANCOUNT <> 1 THROW 51000, N'Sai số giao tác', 1;
    ROLLBACK TRANSACTION;`);
  assert.match(output, expected);
}

const giuBaPhanBap = `
  DECLARE @MonGiu dv.ChiTietLapPhieuDichVu;
  INSERT @MonGiu VALUES (@Bap, NULL, 3);
  DECLARE @KqDon TABLE (MaDonHang INT, MaKetQua VARCHAR(32));
  INSERT @KqDon EXEC dv.sp_TaoDonDichVu @Rap, @QuanLy, NULL, @MonGiu;
  IF NOT EXISTS (SELECT 1 FROM @KqDon WHERE MaKetQua='OK') THROW 51000, N'Không tạo được đơn', 1;
  DECLARE @Don INT = (SELECT MaDonHang FROM @KqDon);
  SET @PhienBanBap = (SELECT PhienBan FROM dbo.TON_KHO WHERE MaSanPham=@Bap AND MaCumRap=@Rap);
`;

test('từ chối cả đợt kiểm kê có hàng đang giữ, hủy đơn chỉ hoàn lại tồn thực ban đầu', () => {
  kiemTra(`${giuBaPhanBap}
    INSERT @Dong VALUES (@Bap,10,@PhienBanBap,NULL),(@Nuoc,18,@PhienBanNuoc,NULL);
    EXEC dv.sp_LuuKiemKe @Rap,@QuanLy,@Dong;
    IF EXISTS(SELECT 1 FROM dbo.TON_KHO WHERE MaCumRap=@Rap AND
        ((MaSanPham=@Bap AND SoLuongTon<>7) OR (MaSanPham=@Nuoc AND SoLuongTon<>20)))
      THROW 51000,N'Đã ghi kiểm kê khi còn hàng giữ',1;
    IF EXISTS(SELECT 1 FROM dbo.BIEN_DONG_KHO WHERE MaCumRap=@Rap AND LoaiBienDong LIKE N'Kiểm kê%')
      THROW 51000,N'Đợt từ chối vẫn ghi lịch sử',1;
    EXEC dv.sp_HuyPhieuDichVu @Don,@Rap,@QuanLy;
    IF (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham=@Bap AND MaCumRap=@Rap)<>10
      THROW 51000,N'Hủy đơn cộng dư tồn',1;
    DELETE @Dong;
    INSERT @Dong SELECT @Bap,10,PhienBan,NULL FROM dbo.TON_KHO WHERE MaSanPham=@Bap AND MaCumRap=@Rap;
    EXEC dv.sp_LuuKiemKe @Rap,@QuanLy,@Dong;
  `, /CON_DON_CHUA_GIAO\s+0\s+0[\s\S]*OK\s+1\s+0/);
});

test('đơn chưa giao không chặn sản phẩm không liên quan', () => {
  kiemTra(`${giuBaPhanBap}
    INSERT @Dong VALUES (@Nuoc,18,@PhienBanNuoc,NULL);
    EXEC dv.sp_LuuKiemKe @Rap,@QuanLy,@Dong;
    IF (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham=@Bap AND MaCumRap=@Rap)<>7
      THROW 51000,N'Đã sửa hàng giữ của đơn khác',1;
  `, /OK\s+1\s+1/);
});

test('đã thu chưa giao vẫn chặn; giao món đổi phiên bản, không trừ tồn và không chấp nhận số đếm cũ', () => {
  kiemTra(`${giuBaPhanBap}
    INSERT dbo.HOA_DON(TongTienGoc,TongThanhToan,TrangThai) VALUES(165000,165000,N'Đã thanh toán');
    DECLARE @Hd INT=SCOPE_IDENTITY();
    UPDATE dbo.DON_HANG_DICH_VU SET MaHoaDon=@Hd,TrangThai=N'Đã thanh toán' WHERE MaDonHang=@Don;
    INSERT @Dong VALUES(@Bap,10,@PhienBanBap,NULL);
    EXEC dv.sp_LuuKiemKe @Rap,@QuanLy,@Dong;
    EXEC dv.sp_XuLyGiaoMon @Hd,@Rap,1;
    IF (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham=@Bap AND MaCumRap=@Rap)<>7
      THROW 51000,N'Giao món trừ kho lần hai',1;
    EXEC dv.sp_LuuKiemKe @Rap,@QuanLy,@Dong;
    SET @PhienBanBap=(SELECT PhienBan FROM dbo.TON_KHO WHERE MaSanPham=@Bap AND MaCumRap=@Rap);
    EXEC dv.sp_XuLyGiaoMon @Hd,@Rap,1;
    IF @PhienBanBap<>(SELECT PhienBan FROM dbo.TON_KHO WHERE MaSanPham=@Bap AND MaCumRap=@Rap)
      THROW 51000,N'Giao lại đổi phiên bản lần nữa',1;
    DELETE @Dong;
    INSERT @Dong VALUES(@Bap,7,@PhienBanBap,NULL);
    EXEC dv.sp_LuuKiemKe @Rap,@QuanLy,@Dong;
  `, /CON_DON_CHUA_GIAO\s+0\s+0[\s\S]*TON_DA_THAY_DOI\s+0\s+0[\s\S]*OK\s+1\s+0/);
});

test('combo đã đổi công thức vẫn chặn đúng sản phẩm thực tế đã giữ', () => {
  kiemTra(`
    INSERT dbo.COMBO(TenCombo,GiaCombo) VALUES(N'CI giữ hàng',99000);
    DECLARE @Combo INT=SCOPE_IDENTITY();
    INSERT dbo.CHI_TIET_COMBO VALUES(@Combo,@Bap,3);
    DECLARE @MonGiu dv.ChiTietLapPhieuDichVu;
    INSERT @MonGiu VALUES(NULL,@Combo,1);
    DECLARE @Kq TABLE(MaDonHang INT,MaKetQua VARCHAR(32));
    INSERT @Kq EXEC dv.sp_TaoDonDichVu @Rap,@QuanLy,NULL,@MonGiu;
    DELETE dbo.CHI_TIET_COMBO WHERE MaCombo=@Combo;
    INSERT dbo.CHI_TIET_COMBO VALUES(@Combo,@Nuoc,1);
    INSERT @Dong SELECT @Bap,10,PhienBan,NULL FROM dbo.TON_KHO WHERE MaSanPham=@Bap AND MaCumRap=@Rap;
    EXEC dv.sp_LuuKiemKe @Rap,@QuanLy,@Dong;
    DELETE @Dong;
    INSERT @Dong VALUES(@Nuoc,20,@PhienBanNuoc,NULL);
    EXEC dv.sp_LuuKiemKe @Rap,@QuanLy,@Dong;
  `, /CON_DON_CHUA_GIAO\s+0\s+0[\s\S]*OK\s+1\s+0/);
});

test('lập đơn đồng thời phải chờ kiểm kê commit rồi trừ từ tồn vừa chốt', async () => {
  const ownFixture = fixture.replaceAll('ci.stocktake.manager', 'ci.stocktake.concurrent')
    .replaceAll('099999991001', '099999991004');
  const [rap, quanLy, bap] = runSql(`${ownFixture}
    COMMIT; SELECT CONCAT(@Rap,'|',@QuanLy,'|',@Bap);`).split('|').map(Number);
  assert.ok([rap, quanLy, bap].every(id => Number.isInteger(id) && id > 0));
  const marker = `ci-stocktake-${rap}`;
  const counting = runParallel(`SET NOCOUNT ON; BEGIN TRAN;
    DECLARE @Dong dv.DongKiemKe;
    INSERT @Dong SELECT ${bap},12,PhienBan,NULL FROM dbo.TON_KHO WHERE MaCumRap=${rap} AND MaSanPham=${bap};
    EXEC dv.sp_LuuKiemKe ${rap},${quanLy},@Dong;
    DECLARE @Lock INT;
    EXEC @Lock=sys.sp_getapplock @Resource='${marker}',@LockMode='Exclusive',@LockOwner='Transaction';
    WAITFOR DELAY '00:00:08'; COMMIT;`);
  // Đăng ký handler ngay, kể cả khi câu kiểm tra phía dưới thất bại.
  counting.catch(() => {});
  let holding = false;
  for (let attempt = 0; attempt < 8 && !holding; attempt++) {
    holding = runSql(`SET NOCOUNT ON; SELECT APPLOCK_TEST('public','${marker}','Exclusive','Session');`).trim() === '0';
    if (!holding) await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(holding, 'Kiểm kê phải giữ giao tác mở trước khi thử lập đơn');
  const sale = runParallel(`SET NOCOUNT ON; DECLARE @Mon dv.ChiTietLapPhieuDichVu;
    INSERT @Mon VALUES(${bap},NULL,3);
    EXEC dv.sp_TaoDonDichVu ${rap},${quanLy},NULL,@Mon;`);
  const [counted, sold] = await Promise.all([counting, sale]);
  assert.match(counted.stdout, /OK\s+1\s+1/);
  assert.match(sold.stdout, /OK/);
  assert.equal(runSql(`SET NOCOUNT ON; SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham=${bap} AND MaCumRap=${rap};`).trim(), '9');
});

test('kiểm kê tăng và giảm ghi chênh lệch, người thực hiện, ghi chú, giữ nguyên ngưỡng và rạp khác', () => {
  kiemTra(`
    INSERT @Dong VALUES (@Bap, 15, @PhienBanBap, N'Kiểm đếm lại'), (@Nuoc, 12, @PhienBanNuoc, N'Hao hụt');
    EXEC dv.sp_LuuKiemKe @Rap, @QuanLy, @Dong;
    IF NOT EXISTS (SELECT 1 FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap AND SoLuongTon = 15 AND MucTonToiThieu = 3)
        THROW 51000, N'Sai tồn bắp hoặc ngưỡng', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.TON_KHO WHERE MaSanPham = @Nuoc AND MaCumRap = @Rap AND SoLuongTon = 12)
        THROW 51000, N'Sai tồn nước', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @RapKhac AND SoLuongTon = 80)
        THROW 51000, N'Đã sửa rạp khác', 1;
    IF (SELECT COUNT(*) FROM dbo.BIEN_DONG_KHO WHERE MaCumRap = @Rap) <> 2
        THROW 51000, N'Sai số biến động', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.BIEN_DONG_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap AND MaNhanVien = @QuanLy
        AND LoaiBienDong = N'Kiểm kê tăng' AND SoLuong = 5 AND GhiChu = N'Kiểm đếm lại' AND MaChiTiet IS NULL)
        THROW 51000, N'Sai biến động tăng', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.BIEN_DONG_KHO WHERE MaSanPham = @Nuoc AND MaCumRap = @Rap AND MaNhanVien = @QuanLy
        AND LoaiBienDong = N'Kiểm kê giảm' AND SoLuong = 8 AND GhiChu = N'Hao hụt' AND MaChiTiet IS NULL)
        THROW 51000, N'Sai biến động giảm', 1;
  `, /OK\s+2\s+2/);
});

test('đếm bằng 0 là hợp lệ, dòng không lệch không ghi biến động', () => {
  kiemTra(`
    INSERT @Dong VALUES (@Bap, 0, @PhienBanBap, NULL), (@Nuoc, 20, @PhienBanNuoc, NULL);
    EXEC dv.sp_LuuKiemKe @Rap, @QuanLy, @Dong;
    IF NOT EXISTS (SELECT 1 FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap AND SoLuongTon = 0)
        THROW 51000, N'Không lưu số 0', 1;
    IF (SELECT COUNT(*) FROM dbo.BIEN_DONG_KHO WHERE MaCumRap = @Rap) <> 1
        THROW 51000, N'Ghi biến động cho dòng không lệch', 1;
  `, /OK\s+2\s+1/);
});

test('tồn thay đổi sau khi mở màn hình thì từ chối cả đợt và giữ giao dịch bán đã xảy ra', () => {
  kiemTra(`
    INSERT @Dong VALUES (@Bap, 15, @PhienBanBap, NULL), (@Nuoc, 18, @PhienBanNuoc, NULL);
    UPDATE dbo.TON_KHO SET SoLuongTon = SoLuongTon - 1 WHERE MaSanPham = @Nuoc AND MaCumRap = @Rap;
    EXEC dv.sp_LuuKiemKe @Rap, @QuanLy, @Dong;
    IF NOT EXISTS (SELECT 1 FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap AND SoLuongTon = 10)
        THROW 51000, N'Lưu một phần đợt kiểm kê', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.TON_KHO WHERE MaSanPham = @Nuoc AND MaCumRap = @Rap AND SoLuongTon = 19)
        THROW 51000, N'Ghi đè giao dịch bán', 1;
    IF EXISTS (SELECT 1 FROM dbo.BIEN_DONG_KHO WHERE MaCumRap = @Rap)
        THROW 51000, N'Ghi lịch sử cho đợt thất bại', 1;
  `, /TON_DA_THAY_DOI\s+0\s+0/);
});

test('tồn giảm rồi tăng về số cũ vẫn bị phát hiện, gửi lại lần lưu đã thành công không ghi hai lần', () => {
  kiemTra(`
    INSERT @Dong VALUES (@Bap, 15, @PhienBanBap, NULL);
    UPDATE dbo.TON_KHO SET SoLuongTon = 9 WHERE MaSanPham = @Bap AND MaCumRap = @Rap;
    UPDATE dbo.TON_KHO SET SoLuongTon = 10 WHERE MaSanPham = @Bap AND MaCumRap = @Rap;
    EXEC dv.sp_LuuKiemKe @Rap, @QuanLy, @Dong;
    IF EXISTS (SELECT 1 FROM dbo.BIEN_DONG_KHO WHERE MaCumRap = @Rap)
        THROW 51000, N'Chấp nhận phiên bản cũ', 1;
    DELETE @Dong;
    INSERT @Dong SELECT @Bap, 15, PhienBan, NULL FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap;
    EXEC dv.sp_LuuKiemKe @Rap, @QuanLy, @Dong;
    EXEC dv.sp_LuuKiemKe @Rap, @QuanLy, @Dong;
    IF (SELECT COUNT(*) FROM dbo.BIEN_DONG_KHO WHERE MaCumRap = @Rap) <> 1
        THROW 51000, N'Ghi trùng biến động', 1;
  `, /TON_DA_THAY_DOI\s+0\s+0[\s\S]*OK\s+1\s+1[\s\S]*TON_DA_THAY_DOI\s+0\s+0/);
});

test('sai vai trò, tài khoản khóa, chưa phân công rạp và rạp khác đều không được ghi', () => {
  kiemTra(`
    INSERT @Dong VALUES (@Bap, 15, @PhienBanBap, NULL);
    UPDATE dbo.NHAN_VIEN SET LoaiNV = N'Dịch vụ' WHERE MaNhanVien = @QuanLy;
    EXEC dv.sp_LuuKiemKe @Rap, @QuanLy, @Dong;
    UPDATE dbo.NHAN_VIEN SET LoaiNV = N'Quản lý', TrangThaiTaiKhoan = N'Khóa' WHERE MaNhanVien = @QuanLy;
    EXEC dv.sp_LuuKiemKe @Rap, @QuanLy, @Dong;
    UPDATE dbo.NHAN_VIEN SET TrangThaiTaiKhoan = N'Hoạt động' WHERE MaNhanVien = @QuanLy;
    EXEC dv.sp_LuuKiemKe @RapKhac, @QuanLy, @Dong;
    EXEC dv.sp_DocKhoKiemKe @RapKhac, @QuanLy;
    UPDATE dbo.NHAN_VIEN SET MaCumRapQuanLy = NULL WHERE MaNhanVien = @QuanLy;
    EXEC dv.sp_LuuKiemKe @Rap, @QuanLy, @Dong;
    EXEC dv.sp_DocKhoKiemKe @Rap, @QuanLy;
    IF EXISTS (SELECT 1 FROM dbo.BIEN_DONG_KHO WHERE MaCumRap IN (@Rap, @RapKhac))
        THROW 51000, N'Ghi kho khi không có quyền', 1;
  `, /(?:KHONG_CO_QUYEN(?:\s+0\s+0)?\s*){6}/);
});

test('quản lý vẫn đọc và ghi kiểm kê tại rạp được phân công khi không còn ca trực', () => {
  kiemTra(`
    UPDATE dbo.PHAN_CONG_CA SET TrangThai = N'Hủy' WHERE MaNhanVien = @QuanLy;
    EXEC dv.sp_DocKhoKiemKe @Rap, @QuanLy;
    INSERT @Dong VALUES (@Bap, 15, @PhienBanBap, N'Kiểm kê ngoài ca');
    EXEC dv.sp_LuuKiemKe @Rap, @QuanLy, @Dong;
    IF NOT EXISTS (SELECT 1 FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap AND SoLuongTon = 15)
        THROW 51000, N'Quản lý được phân công không lưu được kiểm kê ngoài ca', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.BIEN_DONG_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap
        AND MaNhanVien = @QuanLy AND LoaiBienDong = N'Kiểm kê tăng' AND SoLuong = 5 AND GhiChu = N'Kiểm kê ngoài ca')
        THROW 51000, N'Không ghi đúng người thực hiện kiểm kê ngoài ca', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @RapKhac AND SoLuongTon = 80)
        THROW 51000, N'Kiểm kê ngoài ca đã sửa rạp khác', 1;
  `, /OK[\s\S]*CI Kiểm kê bắp[\s\S]*OK\s+1\s+1/);
});

test('không tự khởi tạo tồn khi kiểm kê, từ chối danh sách trống', () => {
  kiemTra(`
    EXEC dv.sp_LuuKiemKe @Rap, @QuanLy, @Dong;
    DELETE dbo.TON_KHO WHERE MaSanPham = @Nuoc AND MaCumRap = @Rap;
    INSERT @Dong VALUES (@Bap, 15, @PhienBanBap, NULL), (@Nuoc, 18, @PhienBanNuoc, NULL);
    EXEC dv.sp_LuuKiemKe @Rap, @QuanLy, @Dong;
    IF EXISTS (SELECT 1 FROM dbo.TON_KHO WHERE MaSanPham = @Nuoc AND MaCumRap = @Rap)
        THROW 51000, N'Tự tạo tồn', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap AND SoLuongTon = 10)
        THROW 51000, N'Lưu một phần', 1;
  `, /DU_LIEU_KHONG_HOP_LE\s+0\s+0[\s\S]*TON_DA_THAY_DOI\s+0\s+0/);
});

test('danh sách kiểm kê có tồn bằng 0 và sản phẩm ngừng bán, chỉ thuộc rạp đang trực', () => {
  kiemTra(`
    UPDATE dbo.SAN_PHAM SET TrangThai = N'Ngừng bán' WHERE MaSanPham = @Bap;
    UPDATE dbo.TON_KHO SET SoLuongTon = 0 WHERE MaSanPham = @Bap AND MaCumRap = @Rap;
    EXEC dv.sp_DocKhoKiemKe @Rap, @QuanLy;
  `, /CI Kiểm kê bắp\s+Phần\s+Ngừng bán\s+NULL\s+NULL\s+0\s+3\s+0x/);
});

test('số âm và dòng trùng sản phẩm bị chặn bởi kiểu bảng', () => {
  assert.throws(() => kiemTra(`INSERT @Dong VALUES (@Bap, -1, @PhienBanBap, NULL);`, /OK/), /CHECK/);
  assert.throws(() => kiemTra(`INSERT @Dong VALUES (@Bap, 1, @PhienBanBap, NULL), (@Bap, 2, @PhienBanBap, NULL);`, /OK/), /PRIMARY KEY/);
});
