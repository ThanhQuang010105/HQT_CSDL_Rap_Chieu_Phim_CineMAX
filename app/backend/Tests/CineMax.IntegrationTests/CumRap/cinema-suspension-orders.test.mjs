import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Worker } from 'node:worker_threads';
import { test } from 'node:test';
import { runSql } from '../DichVu/test-support.mjs';

const fixture = `
  SET NOCOUNT ON; SET QUOTED_IDENTIFIER ON; SET XACT_ABORT ON;
  BEGIN TRANSACTION;
  DECLARE @Admin INT=(SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap='admin');
  INSERT dbo.CUM_RAP(TenCumRap,ThanhPho,DiaChi,TrangThai)
    VALUES(N'CI suspension',N'Huế',N'Rạp kiểm thử',N'Đang hoạt động');
  DECLARE @Rap INT=CONVERT(INT,SCOPE_IDENTITY()), @HD INT, @Don INT, @Version BINARY(8), @Pending NVARCHAR(MAX)=N'[]';
  INSERT dbo.HOA_DON DEFAULT VALUES;
  SET @HD=CONVERT(INT,SCOPE_IDENTITY());
`;

function stop(status = 'Tạm ngừng hoạt động') {
  return `SELECT @Version=PhienBan FROM dbo.CUM_RAP WHERE MaCumRap=@Rap;
    EXEC dbo.sp_DoiTrangThaiCumRap @Admin,@Rap,N'${status}',@Version,@Pending;`;
}

function outcome(setup, action) {
  return runSql(`BEGIN TRY ${fixture} ${setup} ${action}
    ROLLBACK; SELECT 'OK';
    END TRY BEGIN CATCH IF XACT_STATE()<>0 ROLLBACK; SELECT CONVERT(VARCHAR(10),ERROR_NUMBER()); END CATCH;`);
}

const order = (status, online = false) => `
  INSERT dbo.DON_HANG_DICH_VU(MaCumRap,MaHoaDon,TrangThai,MaNhanVien)
    VALUES(@Rap,@HD,N'${status}',${online ? 'NULL' : '@Admin'});
  SET @Don=CONVERT(INT,SCOPE_IDENTITY());
  ${online ? `INSERT datve.DON_MON_ONLINE(MaDonHang,MaYeuCau,NoiDungYeuCau,ThoiGianHetHan,MaBiMatPhienHash)
    VALUES(@Don,NEWID(),N'{}',DATEADD(MINUTE,10,quay.fn_BayGio()),CRYPT_GEN_RANDOM(32));` : ''}
`;

for (const status of ['Chuẩn bị vận hành', 'Tạm ngừng hoạt động', 'Ngừng hoạt động']) {
  for (const online of [false, true]) {
    for (const orderStatus of ['Chờ thanh toán', 'Đã thanh toán']) {
      test(`ngừng rạp: chặn ${status} khi còn đơn ${online ? 'online' : 'quầy'} ${orderStatus}`, () => {
        assert.equal(outcome(order(orderStatus, online), stop(status)), '51206');
      });
    }
  }
}

for (const status of ['Chờ duyệt', 'Chờ cổng xác nhận', 'Đã hoàn']) {
  test(`ngừng rạp: khoản hoàn trễ đơn món ${status}`, () => {
    const approved = status !== 'Chờ duyệt';
    const setup = order('Đã hủy', true) + `
      INSERT dbo.HOAN_GIAO_DICH_TRE(MaGiaoDich,MaHoaDon,PhuongThuc,SoTienDaThu,TrangThai,MaNguoiDuyet,ThoiGianDuyet,ThoiGianHoan)
      VALUES(CONVERT(VARCHAR(36),NEWID()),@HD,N'QR',39000,N'${status}',
        ${approved ? '@Admin,quay.fn_BayGio()' : 'NULL,NULL'},${status === 'Đã hoàn' ? 'quay.fn_BayGio()' : 'NULL'});`;
    assert.equal(outcome(setup, stop()), status === 'Đã hoàn' ? 'OK' : '51206');
  });
}

test('ngừng rạp: đơn đã hủy/đã giao không chặn, nhưng giao dịch cổng chờ xử lý vẫn chặn', () => {
  for (const status of ['Đã hủy', 'Đã giao']) {
    assert.equal(outcome(order(status), stop()), 'OK');
    assert.equal(outcome(order(status) + `SET @Pending=CONCAT('[',@HD,']');`, stop()), '51206');
  }
  assert.equal(outcome(order('Đã hủy') + `SET @Pending=N'[2147483647]';`, stop()), 'OK');
});

test('ngừng rạp: không bị chặn bởi đơn và khoản hoàn của rạp khác', () => {
  assert.equal(outcome(order('Chờ thanh toán', true) + `
    INSERT dbo.HOAN_GIAO_DICH_TRE(MaGiaoDich,MaHoaDon,PhuongThuc,SoTienDaThu)
      VALUES(CONVERT(VARCHAR(36),NEWID()),@HD,N'QR',39000);
    SET @Pending=CONCAT('[',@HD,']');
    INSERT dbo.CUM_RAP(TenCumRap,ThanhPho,DiaChi,TrangThai)
      VALUES(N'CI other suspension',N'Huế',N'Rạp khác',N'Đang hoạt động');
    SET @Rap=CONVERT(INT,SCOPE_IDENTITY());`, stop()), 'OK');
});

for (const status of ['Chuẩn bị vận hành', 'Tạm ngừng hoạt động', 'Ngừng hoạt động']) {
  test(`ngừng rạp: tạo đơn tại ${status} không tạo phiếu hoặc trừ tồn`, () => {
    assert.equal(outcome(`
      INSERT dbo.SAN_PHAM(TenSanPham,LoaiSanPham,DonViTinh,DonGia) VALUES(N'CI suspension drink',N'Nước',N'Ly',39000);
      DECLARE @SP INT=CONVERT(INT,SCOPE_IDENTITY());
      INSERT dbo.TON_KHO(MaCumRap,MaSanPham,SoLuongTon) VALUES(@Rap,@SP,10);
      UPDATE dbo.CUM_RAP SET TrangThai=N'${status}' WHERE MaCumRap=@Rap;
      DECLARE @Mon dv.ChiTietLapPhieuDichVu;
      DECLARE @Result TABLE(MaDonHang INT,MaKetQua VARCHAR(32));
      INSERT @Mon VALUES(@SP,NULL,1);
      INSERT @Result EXEC dv.sp_TaoDonDichVu @MaCumRap=@Rap,@MaNhanVien=@Admin,@ChiTiet=@Mon;
      IF NOT EXISTS(SELECT 1 FROM @Result WHERE MaDonHang IS NULL AND MaKetQua='RAP_KHONG_HOAT_DONG')
        THROW 51999,N'Không trả lỗi trạng thái rạp.',1;
      IF EXISTS(SELECT 1 FROM dbo.DON_HANG_DICH_VU WHERE MaCumRap=@Rap)
        OR EXISTS(SELECT 1 FROM dbo.TON_KHO WHERE MaCumRap=@Rap AND SoLuongTon<>10)
        OR EXISTS(SELECT 1 FROM dbo.BIEN_DONG_KHO WHERE MaCumRap=@Rap)
        THROW 51999,N'Đã tạo đơn hoặc trừ tồn khi rạp không hoạt động.',1;`, ''), 'OK');
    assert.equal(outcome(`UPDATE dbo.CUM_RAP SET TrangThai=N'${status}' WHERE MaCumRap=@Rap;`, order('Chờ thanh toán')), '51207');
  });
}

test('ngừng rạp: vẫn xử lý được đơn tồn đọng, chặn chuyển đơn sang rạp không hoạt động', () => {
  assert.equal(outcome(order('Chờ thanh toán') + `
    UPDATE dbo.CUM_RAP SET TrangThai=N'Tạm ngừng hoạt động' WHERE MaCumRap=@Rap;
    UPDATE dbo.DON_HANG_DICH_VU SET TrangThai=N'Đã hủy' WHERE MaDonHang=@Don;`, ''), 'OK');
  assert.equal(outcome(order('Đã thanh toán') + `
    UPDATE dbo.CUM_RAP SET TrangThai=N'Tạm ngừng hoạt động' WHERE MaCumRap=@Rap;
    UPDATE dbo.DON_HANG_DICH_VU SET TrangThai=N'Đã giao' WHERE MaDonHang=@Don;`, ''), 'OK');
  assert.equal(outcome(order('Chờ thanh toán') + `
    INSERT dbo.CUM_RAP(TenCumRap,ThanhPho,DiaChi,TrangThai)
      VALUES(N'CI destination',N'Huế',N'Rạp khác',N'Ngừng hoạt động');
    SET @Rap=CONVERT(INT,SCOPE_IDENTITY());`,
  `UPDATE dbo.DON_HANG_DICH_VU SET MaCumRap=@Rap WHERE MaDonHang=@Don;`), '51207');
});

function backgroundSql(sql) {
  const source = `import { parentPort, workerData } from 'node:worker_threads';
    import { runSql } from ${JSON.stringify(new URL('../DichVu/test-support.mjs', import.meta.url).href)};
    try { parentPort.postMessage({ output: runSql(workerData) }); }
    catch (error) { parentPort.postMessage({ error: error.message }); }`;
  const worker = new Worker(new URL('data:text/javascript,' + encodeURIComponent(source)), { workerData: sql });
  return new Promise((resolve, reject) => {
    worker.once('message', result => result.error ? reject(new Error(result.error)) : resolve(result.output));
    worker.once('error', reject);
  });
}

for (const first of ['stop', 'order']) {
  test(`ngừng rạp đồng thời tạo đơn: giao tác ${first} giữ khóa trước`, async () => {
    const key = randomUUID();
    const rap = Number(runSql(`SET NOCOUNT ON;
      INSERT dbo.CUM_RAP(TenCumRap,ThanhPho,DiaChi,TrangThai)
        VALUES(N'CI race ${key}',N'Huế',N'Rạp kiểm thử',N'Đang hoạt động'); SELECT CONVERT(INT,SCOPE_IDENTITY());`));
    const product = Number(runSql(`SET NOCOUNT ON;
      INSERT dbo.SAN_PHAM(TenSanPham,LoaiSanPham,DonViTinh,DonGia) VALUES(N'CI race ${key}',N'Nước',N'Ly',39000);
      DECLARE @SP INT=CONVERT(INT,SCOPE_IDENTITY());
      INSERT dbo.TON_KHO(MaCumRap,MaSanPham,SoLuongTon) VALUES(${rap},@SP,10); SELECT @SP;`));
    const prefix = `SET NOCOUNT ON; SET QUOTED_IDENTIFIER ON; SET XACT_ABORT ON; SET LOCK_TIMEOUT 15000;
      DECLARE @Rap INT=${rap}, @Version BINARY(8), @Pending NVARCHAR(MAX)=N'[]',
        @Admin INT=(SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap='admin');`;
    const create = `DECLARE @Mon dv.ChiTietLapPhieuDichVu; INSERT @Mon VALUES(${product},NULL,1);
      EXEC dv.sp_TaoDonDichVu @MaCumRap=@Rap,@MaNhanVien=@Admin,@ChiTiet=@Mon;`;
    let running;
    try {
      running = backgroundSql(prefix + `BEGIN TRANSACTION; ${first === 'stop' ? stop() : create}
        DECLARE @Lock INT; EXEC @Lock=sys.sp_getapplock @Resource='${key}',@LockMode='Exclusive',@LockOwner='Transaction';
        WAITFOR DELAY '00:00:05'; COMMIT;`);
      // Signal is published only after the first operation holds its cinema lock.
      assert.equal(runSql(`SET NOCOUNT ON; DECLARE @Deadline DATETIME2=DATEADD(SECOND,10,SYSUTCDATETIME());
        WHILE APPLOCK_TEST('public','${key}','Exclusive','Session')=1 AND SYSUTCDATETIME()<@Deadline
          WAITFOR DELAY '00:00:00.100';
        SELECT APPLOCK_TEST('public','${key}','Exclusive','Session');`), '0');
      const second = await backgroundSql(prefix + `BEGIN TRY ${first === 'stop' ? create : stop()}
        END TRY BEGIN CATCH SELECT ERROR_NUMBER(); END CATCH;`);
      await running;
      assert.match(second, first === 'stop' ? /RAP_KHONG_HOAT_DONG/ : /51206/);
      const result = runSql(`SET NOCOUNT ON; SELECT c.TrangThai,
        (SELECT COUNT(*) FROM dbo.DON_HANG_DICH_VU WHERE MaCumRap=c.MaCumRap),k.SoLuongTon
        FROM dbo.CUM_RAP c JOIN dbo.TON_KHO k ON k.MaCumRap=c.MaCumRap WHERE c.MaCumRap=${rap};`);
      assert.equal(result, first === 'stop' ? 'Tạm ngừng hoạt động 0 10' : 'Đang hoạt động 1 9');
    } finally {
      if (running) await running;
      runSql(`SET NOCOUNT ON; BEGIN TRANSACTION;
        DELETE dbo.BIEN_DONG_KHO WHERE MaCumRap=${rap};
        DELETE ct FROM dbo.CHI_TIET_DON_HANG ct JOIN dbo.DON_HANG_DICH_VU d ON d.MaDonHang=ct.MaDonHang WHERE d.MaCumRap=${rap};
        DELETE dbo.DON_HANG_DICH_VU WHERE MaCumRap=${rap}; DELETE dbo.TON_KHO WHERE MaCumRap=${rap};
        DELETE dbo.LICH_SU_CUM_RAP WHERE MaCumRap=${rap}; DELETE dbo.CUM_RAP WHERE MaCumRap=${rap};
        DELETE dbo.SAN_PHAM WHERE MaSanPham=${product}; COMMIT;`);
    }
  });
}
