import goiRap from './goiRap';

const loiQuyen = 'Bạn cần quyền kỹ thuật trong ca tại cụm rạp để thao tác.';
const goi = (duongDan, tuyChon) => goiRap(`/bao-tri-ghe${duongDan}`, { ...tuyChon, loiQuyen });

export const docBaoTriGhe = signal => goi('', { signal });
export const baoHongGhe = (maGhe, moTa) => goi(`/${maGhe}`, { body: { moTa } });
export const hoanTatBaoTriGhe = maGhe => goi(`/${maGhe}/hoan-tat`, { method: 'POST' });
export const docChiTietGhe = (maGhe, signal) => goi(`/${maGhe}`, { signal });
export const capNhatMoTaGhe = (maGhe, moTa) => goi(`/${maGhe}/mo-ta`, { method: 'PUT', body: { moTa } });
