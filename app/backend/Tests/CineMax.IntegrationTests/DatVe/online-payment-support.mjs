import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { readJson, request, runSql } from '../DichVu/test-support.mjs';

export const sql = text => runSql('SET ANSI_NULLS ON; SET QUOTED_IDENTIFIER ON; SET NOCOUNT ON; SET XACT_ABORT ON; SET LOCK_TIMEOUT 5000;\n' + text);
const fixture = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const cookies = response => response.headers.getSetCookie().map(x => x.split(';')[0]).join('; ');

export function charges(booking) {
  assert.match(process.env.COMPOSE_PROJECT_NAME ?? '', /^cinemax-ci-[a-z0-9-]+$/);
  const raw = execFileSync('docker', ['compose', 'exec', '-T', 'api', 'cat',
    '/app/App_Data/cong-thanh-toan-gia-lap/giao-dich.json'], {
    cwd: fileURLToPath(new URL('../../../../../', import.meta.url)), encoding: 'utf8', timeout: 30_000,
  });
  return JSON.parse(raw).filter(row => row.MaHoaDon === booking.maHoaDon);
}

export function prepareStaff(cinema, service = false) {
  const [name, manager] = sql(`DECLARE @Rap INT=${cinema}, @LoaiNV NVARCHAR(20) = N'${service ? "Dịch vụ" : "Bán vé"}';\n` +
    fixture('./online-cashier.fixture.sql')).split('|');
  return { name, manager: Number(manager) };
}

export async function loginStaff(cinema, service = false) {
  const { name } = prepareStaff(cinema, service);
  const login = await request('/api/auth/nhan-vien/login', {
    body: { tenDangNhap: name, matKhau: 'CineMax@123' },
  });
  await readJson(login, 200);
  return cookies(login);
}

export async function setupCheckout() {
  assert.equal(sql("SELECT IIF(OBJECT_ID(N'dv.sp_ChotDonMonKemVeOnline',N'P') IS NULL,0,1);"), '1',
    'Docker phải cài SP chốt món chính thức của TV4');
  // Phòng riêng để các lượt bán thật của F3 không dùng hết ghế của fixture F2.
  const room = 'Phòng CI F3 ' + randomUUID().slice(0, 8);
  const [show, , cinema, product, popcorn, combo] = sql(fixture('./booking-concessions.fixture.sql')
    .replaceAll('Phòng CI MonKem', room)).split('|').map(Number);
  const auth = await request('/api/auth/khach-hang/login', { body: { tenDangNhap:'ci.f2.01', matKhau:'CineMax@123' } });
  await readJson(auth, 200);
  const member = cookies(auth);
  const demoExpiry = (await readJson(await request('/api/datve/ping'), 200)).moPhongHetHan;
  return { show, cinema, product, popcorn, combo, member, demoExpiry,
    book: (isMember, saveGuest = true, phone = '0931888119') => book(show, member, isMember, saveGuest, phone) };
}

async function book(show, member, isMember, saveGuest, phone) {
  const seat = Number(sql(`SELECT TOP(1) MaGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu=${show} AND TrangThaiGhe=0 ORDER BY MaGhe DESC;`));
  const res = await request('/api/datve/phieu', { cookie:isMember ? member : undefined,
    body:{ maSuatChieu:show,danhSachMaGhe:[seat],yeuCauDangNhap:isMember } });
  const booking = (await readJson(res,200)).phieuDat;
  const cookie = isMember ? member : cookies(res);
  const path = '/api/datve/phieu/' + booking.maDatVe;
  if (!isMember && saveGuest) await readJson(await request(path+'/khach-vang-lai',{method:'PUT',cookie,
    body:{hoTenKhachVangLai:'QA F3',dienThoaiKhachVangLai:phone}}),200);
  return {booking,cookie,path,seat};
}

export async function waitUntil(check, timeout, message, interval = 250) {
  const deadline = Date.now() + timeout;
  while (!check()) {
    if (Date.now() > deadline) assert.fail(message);
    await delay(interval);
  }
}
