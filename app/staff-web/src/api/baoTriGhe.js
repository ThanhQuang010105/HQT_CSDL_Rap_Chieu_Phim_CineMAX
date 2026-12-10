import goiRap from './goiRap';

const loiQuyen = 'Bạn cần quyền kỹ thuật trong ca tại cụm rạp để thao tác.';
const goi = (duongDan, tuyChon) => goiRap(`/bao-tri-ghe${duongDan}`, { ...tuyChon, loiQuyen });

export const docBaoTriGhe = signal => goi('', { signal });
export const baoHongGhe = (maGhe, moTa) => goi(`/${maGhe}`, { body: { moTa } });
export const hoanTatBaoTriGhe = maBaoTriGhe => goi(`/phieu/${maBaoTriGhe}/hoan-tat`, { method: 'POST' });
