export const ngayVN = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const ngayUtc = iso => new Date(iso + 'T00:00:00Z');
export function congNgay(iso, soNgay) {
  const date = ngayUtc(iso);
  date.setUTCDate(date.getUTCDate() + soNgay);
  return date.toISOString().slice(0, 10);
}
export const dauTuan = ngay => congNgay(ngay, -((ngayUtc(ngay).getUTCDay() + 6) % 7));
export const gioVietNam = iso => new Date(iso + '+07:00');
