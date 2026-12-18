import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chaySqlSongSong } from '../Quay/quay-sql.mjs';
import { createHash, randomInt, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { readJson, request } from '../DichVu/test-support.mjs';
import { charges, loginStaff, prepareStaff, setupCheckout, sql, waitUntil } from './online-payment-support.mjs';

function refunds(hd) {
  assert.match(process.env.COMPOSE_PROJECT_NAME ?? '', /^cinemax-ci-[a-z0-9-]+$/);
  const raw = execFileSync('docker', ['compose','exec','-T','api','cat',
    '/app/App_Data/cong-thanh-toan-gia-lap/hoan-ve.json'], {
    cwd: fileURLToPath(new URL('../../../../../', import.meta.url)), encoding: 'utf8', timeout: 30_000,
  });
  return JSON.parse(raw).filter(row => row.MaHoaDon === hd);
}

async function paid({ seats = 1, method = 'QR', counter = false, snacks = false, member = false } = {}) {
  const setup = await setupCheckout();
  const { show, cinema, product } = setup;
  const ids = sql(`SELECT TOP (${seats}) MaGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu=${show} AND TrangThaiGhe=0 ORDER BY MaGhe;`).split(/\s+/).map(Number);
  const maThe = member ? (await readJson(await request('/api/datve/the-uu-dai',{cookie:setup.member}),200))[0].maThe : null;
  const hold = await request('/api/datve/phieu', { cookie:member ? setup.member : undefined,
    body:{ maSuatChieu:show,danhSachMaGhe:ids,maThe,yeuCauDangNhap:member } });
  const booking = (await readJson(hold,200)).phieuDat;
  const cookie = member ? setup.member : hold.headers.getSetCookie().map(x => x.split(';')[0]).join('; ');
  const path = '/api/datve/phieu/' + booking.maDatVe;
  const phone = '093'+randomInt(1000000,10000000);
  if (!member) await readJson(await request(path+'/khach-vang-lai',{method:'PUT',cookie,
    body:{hoTenKhachVangLai:'QA F5',dienThoaiKhachVangLai:phone}}),200);
  if (snacks) await readJson(await request(path+'/dich-vu',{cookie,
    body:{danhSachMon:[{maSanPham:product,soLuong:1}],yeuCauDangNhap:member}}),200);
  const hd = booking.maHoaDon;
  if (counter) {
    const cashier = await loginStaff(cinema);
    await readJson(await request('/api/quay/phieu/'+hd+'/thanh-toan',{cookie:cashier,
      body:{phuongThuc:method,soTienKhachDua:method==='QR'?null:booking.tongThanhToan}}),200);
  } else {
    const body = {phuongThuc:method,maYeuCau:randomUUID(),yeuCauDangNhap:member};
    const pay = () => request(path+'/thanh-toan',{cookie,body});
    const response = await pay();
    // Chỉ thử lại THU_LAI với cùng mã yêu cầu, không tạo khoản thu mới.
    if (response.status === 409 && (await response.clone().json()).maKetQua === 'THU_LAI')
      await readJson(await pay(),200);
    else await readJson(response,200);
  }
  const ve = booking.danhSachVe.map(v=>v.maVe);
  const read = async () => readJson(await request(path+'?yeuCauDangNhap='+member,{cookie}),200);
  const preview = async (list=ve) => readJson(await request(path+'/huy-ve/xem-truoc',
    {cookie,body:{danhSachVe:list,yeuCauDangNhap:member}}),200);
  const cancel = (quote,list=ve) => request(path+'/huy-ve',
    {cookie,body:{danhSachVe:list,maBaoGia:quote.maBaoGia,yeuCauDangNhap:member}});
  return { ...setup, phone, booking, hd, ve, ids, path, cookie, read, preview, cancel };
}

test('F5 · vãng lai, hai lần hủy cùng giao dịch và phát lại đồng thời chỉ hoàn mỗi vé một lần', async () => {
  const { booking, hd, ve, ids, show, read, preview, cancel, cinema, product } = await paid({seats:2,snacks:true});
  const stock = () => sql(`SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaCumRap=${cinema} AND MaSanPham=${product};`);
  const before = stock();
  const quote = await preview([ve[0]]);
  assert.equal(quote.danhSachVe[0].tienHoan, 64000);
  assert.equal(quote.danhSachVe[0].maHoanTien, null);
  const results = await Promise.all([1,2].map(async()=>readJson(await cancel(quote,[ve[0]]),200)));
  assert.deepEqual(results.map(x=>x.maKetQua).sort(),['DA_HUY','OK']);
  const partial = await read();
  assert.equal(partial.trangThaiPhieu,'Đã thanh toán');
  assert.equal(partial.danhSachVe[0].hoanTien.trangThai,'Đã hoàn tiền');
  assert.equal(partial.danhSachVe[1].trangThai,'Đã xuất');
  const next = await preview([ve[1]]);
  await readJson(await cancel(next,[ve[1]]),200);
  const all = await read();
  assert.equal(all.trangThaiPhieu,'Đã hủy');
  assert.equal(all.trangThaiHoaDon,'Đã thanh toán');
  assert.equal(all.donDichVu.trangThai,'Đã thanh toán');
  assert.equal(all.thanhToan.soTien,partial.thanhToan.soTien);
  assert.equal(stock(),before);
  const receipt = charges(booking);
  assert.equal(receipt.length,1);
  const list = refunds(hd);
  assert.equal(list.length,2);
  assert.equal(new Set(list.map(x=>x.MaHoanTien)).size,2);
  for (const item of list) {
    assert.equal(item.MaGiaoDich,receipt[0].MaGiaoDich);
    assert.equal(item.TienHoan,64000);
  }
  assert.equal(sql(`SELECT COUNT(*) FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaHoaDon=${hd};`),'0');
  const again = await request('/api/datve/phieu',{body:{maSuatChieu:show,danhSachMaGhe:ids}});
  await readJson(again,200);
  assert.equal((await readJson(await cancel(next,[ve[1]]),200)).maKetQua,'DA_HUY');
  assert.equal(sql(`SELECT COUNT(*) FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu=${show} AND MaGhe IN (${ids}) AND TrangThaiGhe=1;`),'2');
});

test('F5 · kiểm tra quyền từng endpoint, không cho chọn giao dịch, tài khoản nhận hoặc tiền từ trình duyệt', async () => {
  const { cookie, path, ve, booking, member, preview, read, book, phone } = await paid({method:'Thẻ'});
  const other = await book(false,false);
  const before = await read();
  const { maBaoGia } = await preview();
  const id = booking.maDatVe;
  const wrong = 'cinemax.kh.phieu='+id+'.'+'a'.repeat(43);
  for (const [url,body] of [[path,undefined],[path+'/huy-ve/xem-truoc',{danhSachVe:ve}],[path+'/huy-ve',{danhSachVe:ve,maBaoGia}]]) {
    for (const [c,status] of [[undefined,401],[other.cookie,403],[wrong,403],[member,403]]) {
      assert.equal((await request(url,{cookie:c,body})).status,status,url);
    }
    const expired = body ? request(url,{cookie,body:{...body,yeuCauDangNhap:true}}) : request(url+'?yeuCauDangNhap=true',{cookie});
    assert.equal((await expired).status,401);
  }
  const lookup = (session, dienThoai) => request(path+'/tra-cuu-ve',{cookie:session,body:{dienThoai}});
  for (const [c,status] of [[undefined,401],[other.cookie,403],[wrong,403],[member,403],[cookie,200]]) {
    assert.equal((await lookup(c,phone)).status,status);
  }
  assert.equal((await lookup(cookie,'0912345678')).status,403);
  assert.equal((await lookup(cookie,phone+'0')).status,400);
  assert.equal((await lookup(cookie,undefined)).status,400);
  for (const danhSachVe of [[],[ve[0],ve[0]],[-1]]) {
    assert.equal((await request(path+'/huy-ve/xem-truoc',{cookie,body:{danhSachVe}})).status,400);
  }
  for (const extra of [{maGiaoDich:'fake'},{taiKhoan:'khac'},{tienHoan:100000}]) {
    assert.equal((await request(path+'/huy-ve',{cookie,body:{danhSachVe:ve,maBaoGia,...extra}})).status,400);
  }
  const foreign = [ve[0],other.booking.danhSachVe[0].maVe];
  for (const suffix of ['/xem-truoc','']) {
    const body = {danhSachVe:foreign,maBaoGia:suffix ? undefined : maBaoGia};
    assert.equal((await request(path+'/huy-ve'+suffix,{cookie,body})).status,403);
  }
  assert.deepEqual((await read()).danhSachVe,before.danhSachVe);
  assert.equal(sql(`SELECT COUNT(*) FROM dbo.HOAN_TIEN WHERE MaVe=${ve[0]};`),'0');
});

for (const method of ['QR','Tiền mặt']) {
  test('F5 · phiếu Online thu tại quầy bằng '+method+' xử lý đúng nguồn tiền', async () => {
    const {hd,preview,cancel,read,booking} = await paid({method,counter:true});
    const quote = await preview();
    assert.equal(quote.phuongThuc,method);
    await readJson(await cancel(quote),200);
    const result = await read();
    assert.equal(result.kenhDat,'Online');
    const hoan = result.danhSachVe[0].hoanTien;
    assert.equal(hoan.tienHoan,64000);
    if (method==='Tiền mặt') {
      assert.equal(hoan.trangThai,'Chờ hoàn tiền');
      assert.equal(hoan.thoiGianHoan,null);
    } else {
      assert.equal(hoan.trangThai,'Đã hoàn tiền');
      assert.equal(refunds(hd)[0].MaGiaoDich,charges(booking)[0].MaGiaoDich);
    }
  });
}

test('F5 · hủy muộn phải xem lại báo giá, không phát hoàn 0 đồng, từ giờ chiếu từ chối', async () => {
  const {preview,cancel,show,read,ve,path,cookie,hd} = await paid({seats:2,method:'Ví điện tử'});
  const early = await preview([ve[0]]);
  function startIn(minutes) {
    sql(`DECLARE @batDau DATETIME2(0)=DATEADD(MINUTE,${minutes},quay.fn_BayGio());
      UPDATE dbo.SUAT_CHIEU SET ThoiGianBatDau=@batDau,ThoiGianKetThuc=DATEADD(MINUTE,125,@batDau),
      ThoiGianHetHanDangKy=DATEADD(MINUTE,-15,@batDau) WHERE MaSuatChieu=${show};`);
  }
  startIn(120);
  assert.equal((await readJson(await cancel(early,[ve[0]]),409)).maKetQua,'BAO_GIA_DA_THAY_DOI');
  assert.equal((await read()).danhSachVe[0].trangThai,'Đã xuất');
  const late = await preview([ve[0]]);
  assert.equal(late.danhSachVe[0].tienHoan,0);
  assert.equal(late.danhSachVe[0].tienPhat,80000);
  await readJson(await cancel(late,[ve[0]]),200);
  const result = await read();
  assert.equal(result.danhSachVe[0].hoanTien.trangThai,'Đã hoàn tiền');
  assert.equal(result.danhSachVe[1].trangThai,'Đã xuất');
  assert.equal(sql(`SELECT COUNT(*) FROM dbo.HOAN_TIEN WHERE MaVe=${ve[0]} AND ThoiGianHoan IS NOT NULL;`),'1');
  assert.equal(sql(`SELECT COUNT(*) FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaHoaDon=${hd};`),'0');
  const last = await preview([ve[1]]);
  startIn(0);
  assert.equal((await readJson(await cancel(last,[ve[1]]),409)).maKetQua,'SUAT_DA_BAT_DAU');
  assert.equal((await readJson(await request(path+'/huy-ve/xem-truoc',{cookie,body:{danhSachVe:[ve[1]]}}),409)).maKetQua,'SUAT_DA_BAT_DAU');
  assert.equal((await readJson(await cancel(late,[ve[0]]),200)).maKetQua,'DA_HUY');
});

test('F5 · trả thiếu ghế rollback cả danh sách, ghế bảo trì phải về 3 và không được bán lại', async () => {
  const {preview,cancel,show,read,ve,ids} = await paid({seats:2});
  const quote = await preview();
  const state = () => sql(`SELECT STRING_AGG(CONVERT(VARCHAR(2),TrangThaiGhe),',') WITHIN GROUP(ORDER BY MaGhe)
    FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu=${show} AND MaGhe IN (${ids});`);
  sql(`UPDATE dbo.TRANG_THAI_GHE SET TrangThaiGhe=0 WHERE MaSuatChieu=${show} AND MaGhe=${ids[1]};`);
  assert.equal((await readJson(await cancel(quote),409)).maKetQua,'TRA_GHE_THAT_BAI');
  assert.equal(state(),'2,0');
  assert.ok((await read()).danhSachVe.every(v=>v.trangThai==='Đã xuất' && !v.hoanTien));
  sql(`UPDATE dbo.TRANG_THAI_GHE SET TrangThaiGhe=2 WHERE MaSuatChieu=${show} AND MaGhe=${ids[1]};
       UPDATE dbo.GHE SET TrangThai=N'Bảo trì' WHERE MaGhe=${ids[1]};`);
  await readJson(await cancel(quote),200);
  assert.equal(state(),'0,3');
  assert.equal(sql(`SELECT COUNT(*) FROM dbo.HOAN_TIEN WHERE MaVe IN (${ve});`),'2');
  const again = await request('/api/datve/phieu',{body:{maSuatChieu:show,danhSachMaGhe:[ids[1]]}});
  assert.notEqual(again.status,200);
  assert.equal(state(),'0,3');
});

test('F5 · hai danh sách giao nhau chỉ hủy trọn vẹn một danh sách',async()=>{
  const {preview,cancel,ve,read,hd,booking} = await paid({seats:3,method:'Thẻ'});
  const first = await preview(ve.slice(0,2));
  const next = await preview(ve.slice(1));
  assert.equal((await readJson(await cancel(first,ve.slice(1)),409)).maKetQua,'BAO_GIA_DA_THAY_DOI');
  const resp = await Promise.all([cancel(first,ve.slice(0,2)),cancel(next,ve.slice(1))]);
  assert.deepEqual(resp.map(x=>x.status).sort(),[200,409]);
  const result = await read();
  assert.equal(result.danhSachVe.filter(v=>v.trangThai==='Đã xuất').length,1);
  assert.equal(result.danhSachVe.filter(v=>v.hoanTien).length,2);
  const original = charges(booking)[0].MaGiaoDich;
  const receipts = refunds(hd);
  assert.equal(receipts.length,2);
  assert.ok(receipts.every(r=>r.MaGiaoDich===original));
});

for (const move of [false,true]) {
  test('F5 · hủy một vé rồi '+(move?'chuyển phòng':'hủy suất')+' hoàn đủ vé còn lại, giữ hóa đơn và món',async()=>{
    const {preview,cancel,ve,read,show,cinema,hd} = await paid({seats:2,snacks:true});
    const {manager} = prepareStaff(cinema);
    const before = await read();
    const quote = await preview([ve[0]]);
    const other = await preview([ve[1]]);
    await readJson(await cancel(quote,[ve[0]]),200);
    const incident = move ? `
      INSERT dbo.PHONG_CHIEU(MaCumRap,TenPhong,LoaiPhong,TrangThai)
        VALUES (${cinema},N'CI F5 đổi ${show}',N'2D Standard',N'Sẵn sàng');
      DECLARE @moi INT=SCOPE_IDENTITY();
      INSERT dbo.GHE(MaPhong,Hang,Cot,LoaiGhe,TrangThai) VALUES (@moi,'A',1,N'Thường',N'Hoạt động');
      EXEC rap.sp_ChuyenPhong ${manager},${cinema},${show},@moi,N'F5 chuyển phòng';`
      : `EXEC rap.sp_HuySuat ${manager},${cinema},${show},N'F5 hủy suất';`;
    assert.match(sql(incident),/^OK\s+1$/);
    const after = await read();
    assert.equal(after.tenPhong,before.tenPhong);
    assert.equal(after.trangThaiPhieu,'Chờ hoàn tiền/Đổi suất');
    assert.equal(after.trangThaiHoaDon,'Đã thanh toán');
    assert.equal(after.donDichVu.trangThai,'Đã thanh toán');
    const [a,b] = after.danhSachVe;
    assert.equal(a.trangThai,'Đã hủy');
    assert.equal(a.hoanTien.tienHoan,64000);
    assert.equal(b.trangThai,'Chờ hoàn tiền/Đổi suất');
    assert.equal(b.hoanTien.tienHoan,80000);
    assert.equal(b.hoanTien.tienPhat,0);
    assert.equal(b.hoanTien.loaiHuy,'Hủy suất (sự cố)');
    assert.equal((await readJson(await cancel(other,[ve[1]]),409)).maKetQua,'VE_KHONG_THE_HUY');
    assert.equal(sql(`SELECT COUNT(*) FROM dbo.HOAN_TIEN WHERE MaVe IN (${ve});`),'2');
    assert.equal(sql(`SELECT COUNT(*) FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaHoaDon=${hd};`),'0');
    if (move) assert.equal(sql(`SELECT COUNT(*) FROM dbo.TRANG_THAI_GHE t JOIN dbo.GHE g ON g.MaGhe=t.MaGhe
      JOIN dbo.SUAT_CHIEU sc ON sc.MaSuatChieu=t.MaSuatChieu AND sc.MaPhong=g.MaPhong
      WHERE t.MaSuatChieu=${show} AND t.TrangThaiGhe=0;`),'1');
  });
}


test('F5 · thẻ ưu đãi, hoàn theo TienThucTra, giữ món đã giao, tài khoản khác không được đọc hay hủy', async () => {
  const {member,booking,path,ve,preview,cancel,read,cinema,hd} = await paid({member:true,method:'Ví điện tử',snacks:true});
  const origin = await read();
  const ticket = origin.danhSachVe[0];
  assert.ok(ticket.tienThucTra < ticket.giaVeApDung);
  const staff = await loginStaff(cinema,true);
  const delivery = await readJson(await request('/api/dichvu/hoa-don/'+hd+'/giao-mon',
    {cookie:staff,body:{maVe:ve[0]}}),200);
  assert.equal(delivery.trangThai,'Đã giao');
  const quote = await preview();
  const other = await request('/api/auth/khach-hang/login',{body:{tenDangNhap:'ci.f2.02',matKhau:'CineMax@123'}});
  await readJson(other,200);
  const cookie = other.headers.getSetCookie().map(x=>x.split(';')[0]).join('; ');
  for(const [tail,body] of [['',undefined],['/huy-ve/xem-truoc',{danhSachVe:ve}],['/huy-ve',{danhSachVe:ve,maBaoGia:quote.maBaoGia}]]) {
    assert.equal((await request(path+tail,{cookie,body})).status,403);
  }
  assert.equal(sql(`SELECT COUNT(*) FROM dbo.HOAN_TIEN WHERE MaVe=${ve[0]};`),'0');
  const data = await readJson(await cancel(quote),200);
  assert.equal(data.danhSachVe[0].tienHoan,ticket.tienThucTra-Math.round(ticket.tienThucTra*0.2));
  const after = await read();
  assert.equal(after.donDichVu.trangThai,'Đã giao');
  assert.equal(after.danhSachVe[0].hoanTien.tienHoan,data.danhSachVe[0].tienHoan);
  const history = await readJson(await request('/api/datve/ve-da-xuat',{cookie:member}),200);
  assert.ok(history.some(p=>p.maDatVe===booking.maDatVe));
  assert.equal(refunds(hd)[0].MaGiaoDich,origin.thanhToan.maGiaoDich);
});

test('F5 · khách và quầy hủy cùng vé chỉ có một kết quả, một lần trả ghế',async()=>{
  const {preview,cancel,read,ve,hd,cinema,show,ids} = await paid({counter:true,method:'Tiền mặt'});
  const cashier = await loginStaff(cinema);
  const quote = await preview();
  const responses = await Promise.all([cancel(quote),request('/api/quay/phieu/'+hd+'/huy-ve',
    {cookie:cashier,body:{danhSachVe:ve}})]);
  assert.deepEqual(responses.map(x=>x.status).sort(),[200,409]);
  const result = await read();
  assert.equal(result.danhSachVe[0].hoanTien.trangThai,'Chờ hoàn tiền');
  assert.equal(sql(`SELECT COUNT(*) FROM dbo.HOAN_TIEN WHERE MaVe=${ve[0]};`),'1');
  assert.equal(sql(`SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu=${show} AND MaGhe=${ids[0]};`),'0');
  const ack = {danhSachHoanTien:[result.danhSachVe[0].hoanTien.maHoanTien],tongTien:64000};
  await readJson(await request('/api/quay/phieu/'+hd+'/xac-nhan-hoan-tien',{cookie:cashier,body:ack}),200);
  const hoan = (await read()).danhSachVe[0].hoanTien;
  assert.equal(hoan.trangThai,'Đã hoàn tiền');
  assert.ok(hoan.thoiGianHoan);
});

test('F5 · không tìm thấy biên nhận khớp mã gốc thì dừng trước khi hủy',async()=>{
  const {booking,hd,preview,cancel,read,ve,cookie:cookieF5} = await paid();
  const quote = await preview();
  const ma = charges(booking)[0].MaGiaoDich;
  assert.match(ma,/^GD[a-f0-9]+$/i);
  try {
    sql(`UPDATE dbo.THANH_TOAN SET MaGiaoDich='F5-${randomUUID()}' WHERE MaHoaDon=${hd};`);
    assert.equal((await readJson(await cancel(quote),409)).maKetQua,'BAO_GIA_DA_THAY_DOI');
    assert.equal((await readJson(await request('/api/datve/phieu/'+booking.maDatVe+'/huy-ve/xem-truoc',
      {cookie:cookieF5,body:{danhSachVe:ve}}),409)).maKetQua,'GIAO_DICH_KHONG_KHOP');
    assert.equal((await read()).danhSachVe[0].trangThai,'Đã xuất');
    assert.equal(sql(`SELECT COUNT(*) FROM dbo.HOAN_TIEN WHERE MaVe=${ve[0]};`),'0');
  } finally {
    sql(`UPDATE dbo.THANH_TOAN SET MaGiaoDich='${ma}' WHERE MaHoaDon=${hd};`);
  }
});

test('F5 · cổng đã hoàn nhưng mất xác nhận SQL, job bỏ qua giao dịch lỗi và nhận lại biên nhận cũ',async()=>{
  const a = await paid(), b = await paid();
  for (const p of [a,b]) {
    p.quote = await p.preview();
    await readJson(await p.cancel(p.quote),200);
  }
  const oldA = refunds(a.hd), oldB = refunds(b.hd);
  assert.equal(oldA.length,1);
  assert.equal(oldB.length,1);
  const ma = oldA[0].MaGiaoDich;
  assert.match(ma,/^GD[a-f0-9]+$/i);
  const status = p => sql(`SELECT TrangThai FROM dbo.HOAN_TIEN WHERE MaVe=${p.ve[0]};`);
  try {
    // Mô phỏng biên nhận đã trả bền ở cổng, SQL chưa lưu kết quả. Giao dịch A sai mã tạm thời.
    sql(`BEGIN TRANSACTION;
      UPDATE dbo.THANH_TOAN SET MaGiaoDich='F5-${randomUUID()}' WHERE MaHoaDon=${a.hd};
      UPDATE dbo.HOAN_TIEN SET TrangThai=N'Chờ hoàn tiền',ThoiGianHoan=NULL WHERE MaVe IN (${a.ve[0]},${b.ve[0]});
      COMMIT;`);
    await waitUntil(()=>status(b)==='Đã hoàn tiền',65000,'Job phải tiếp tục xử lý giao dịch B',2500);
    assert.equal(status(a),'Chờ hoàn tiền');
    assert.deepEqual(refunds(b.hd),oldB);
  } finally {
    sql(`UPDATE dbo.THANH_TOAN SET MaGiaoDich='${ma}' WHERE MaHoaDon=${a.hd};`);
  }
  assert.equal((await readJson(await a.cancel(a.quote),200)).maKetQua,'DA_HUY');
  assert.equal(status(a),'Đã hoàn tiền');
  assert.deepEqual(refunds(a.hd),oldA);
});


const sqlSession = 'SET ANSI_NULLS ON; SET QUOTED_IDENTIFIER ON; SET NOCOUNT ON; SET XACT_ABORT ON; SET LOCK_TIMEOUT 5000;';

function confirmSql(p, quote) {
  const id = p.booking.maDatVe;
  const prefix = `cinemax.kh.phieu.${id}=${id}.`;
  const token = p.cookie.split('; ').find(c => c.startsWith(prefix))?.slice(prefix.length);
  assert.ok(token, 'Thiếu cookie của đúng phiếu vãng lai');
  const hash = createHash('sha256').update(token).digest('hex');
  assert.match(quote.maBaoGia,/^[a-f0-9]{64}$/i);
  return `DECLARE @ds quay.DanhSachMa;
    INSERT @ds(Ma) VALUES (${p.ve[0]});
    EXEC datve.sp_HuyVe @MaDatVe=${p.booking.maDatVe},@DanhSachVe=@ds,
      @MaBiMatPhienHash=0x${hash},@XacNhan=1,@MaBaoGia=0x${quote.maBaoGia};`;
}

test('F5 · hủy trong giao tác ngoài, rollback phục hồi vé, ghế và bỏ yêu cầu hoàn',async()=>{
  const p = await paid();
  const quote = await p.preview();
  const result = sql(`BEGIN TRANSACTION;
    ${confirmSql(p,quote)}
    SELECT CONCAT('F5|',@@TRANCOUNT,'|',v.TrangThai,'|',g.TrangThaiGhe,'|',h.TrangThai)
    FROM dbo.VE v JOIN dbo.TRANG_THAI_GHE g ON g.MaSuatChieu=v.MaSuatChieu AND g.MaGhe=v.MaGhe
    JOIN dbo.HOAN_TIEN h ON h.MaVe=v.MaVe WHERE v.MaVe=${p.ve[0]};
    ROLLBACK TRANSACTION;`);
  assert.match(result,/F5\|1\|Đã hủy\|0\|Chờ hoàn tiền/);
  const after = (await p.read()).danhSachVe[0];
  assert.equal(after.trangThai,'Đã xuất');
  assert.equal(after.hoanTien,null);
  assert.equal(sql(`SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaGhe=${p.ids[0]} AND MaSuatChieu=${p.show};`),'2');
});

test('F5 · 2 giờ ± 1 giây, làm tròn từng vé và chờ khóa ghế qua mốc phí',async()=>{
  const rows = sql(`DECLARE @batDau DATETIME2(0)='2026-12-15T20:00:00';
    SELECT CONCAT(s.Giay,'|',p.LoaiHuy,'|',CONVERT(INT,p.TienHoan))
    FROM (VALUES (7201),(7200),(7199),(0),(-1)) s(Giay)
    CROSS APPLY quay.fn_TinhPhatHuyVe(80003,@batDau,DATEADD(SECOND,-s.Giay,@batDau)) p
    ORDER BY s.Giay DESC;`);
  assert.deepEqual(rows.split(/\r?\n/).map(x=>x.trim()),[
    '7201|Hủy sớm|64002','7200|Hủy muộn|0','7199|Hủy muộn|0','0|Bỏ chiếu|0','-1|Bỏ chiếu|0']);
  const p = await paid();
  const command = confirmSql(p,await p.preview());
  // Chuẩn bị mốc khi khóa ghế đã sẵn sàng, chờ qua mốc nhưng chưa tới LOCK_TIMEOUT.
  const blocker = chaySqlSongSong(`${sqlSession}
    DECLARE @bd DATETIME2(0)=DATEADD(SECOND,7202,quay.fn_BayGio());
    UPDATE dbo.SUAT_CHIEU SET ThoiGianBatDau=@bd,ThoiGianKetThuc=DATEADD(MINUTE,125,@bd),
      ThoiGianHetHanDangKy=DATEADD(MINUTE,-15,@bd) WHERE MaSuatChieu=${p.show};
    BEGIN TRANSACTION;
    SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WITH (UPDLOCK,ROWLOCK)
    WHERE MaSuatChieu=${p.show} AND MaGhe=${p.ids[0]};
    WAITFOR DELAY '00:00:03';
    COMMIT;`);
  await waitUntil(()=>sql(`SELECT IIF(ThoiGianBatDau<=DATEADD(SECOND,7202,quay.fn_BayGio()),1,0)
    FROM dbo.SUAT_CHIEU WHERE MaSuatChieu=${p.show};`)==='1',10000,'Chưa chuẩn bị mốc phí');
  const response = sql(command);
  const result = await blocker;
  assert.equal(result.status,0,result.output);
  assert.match(response,/BAO_GIA_DA_THAY_DOI/);
  assert.equal((await p.read()).danhSachVe[0].trangThai,'Đã xuất');
});

for (const move of [false,true]) {
  test('F5 · khách hủy đồng thời với rạp '+(move?'chuyển phòng':'hủy suất')+' chỉ hoàn một lần',async()=>{
    const p = await paid();
    const {manager} = prepareStaff(p.cinema);
    const quote = await p.preview();
    const action = move ? `
      INSERT dbo.PHONG_CHIEU(MaCumRap,TenPhong,LoaiPhong,TrangThai)
        VALUES (${p.cinema},N'CI F5 song song ${p.show}',N'2D Standard',N'Sẵn sàng');
      DECLARE @moi INT=SCOPE_IDENTITY();
      INSERT dbo.GHE(MaPhong,Hang,Cot,LoaiGhe,TrangThai) VALUES (@moi,'A',1,N'Thường',N'Hoạt động');
      EXEC rap.sp_ChuyenPhong ${manager},${p.cinema},${p.show},@moi,N'F5 đồng thời';`
      : `EXEC rap.sp_HuySuat ${manager},${p.cinema},${p.show},N'F5 đồng thời';`;
    const [incident,response] = await Promise.all([chaySqlSongSong(sqlSession+action),p.cancel(quote)]);
    assert.equal(incident.status,0,incident.output);
    const web = response.status===200;
    assert.equal(response.status,web ? 200 : 409);
    assert.match(incident.output.trim(),web ? /^OK\s+0$/ : /^OK\s+1$/);
    const ticket = (await p.read()).danhSachVe[0];
    assert.equal(ticket.hoanTien.loaiHuy,web ? 'Hủy sớm' : 'Hủy suất (sự cố)');
    assert.equal(ticket.hoanTien.tienHoan,web ? 64000 : 80000);
    assert.equal(sql(`SELECT COUNT(*) FROM dbo.HOAN_TIEN WHERE MaVe=${p.ve[0]};`),'1');
  });
}
