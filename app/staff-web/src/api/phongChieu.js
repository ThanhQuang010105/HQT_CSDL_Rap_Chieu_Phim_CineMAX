import goiRap from './goiRap';

const loiQuyen = 'Bạn cần quyền kỹ thuật trong ca tại cụm rạp để thao tác.';
const goi = (duongDan, tuyChon) => goiRap(`/phong-chieu${duongDan}`, { ...tuyChon, loiQuyen });

export const docPhongChieu = signal => goi('', { signal });
export const capNhatTrangThaiPhong = (maPhong, trangThai) => goi(`/${maPhong}/trang-thai`, { body: { trangThai } });
export const ghiBaoTriPhong = (maPhong, body) => goi(`/${maPhong}/bao-tri`, { body });
export const hoanTatBaoTriPhong = maBaoTriPhong => goi(`/bao-tri/${maBaoTriPhong}/hoan-tat`, { method: 'POST' });
