import goiRap from './goiRap';

const loiQuyen = 'Chỉ quản trị viên được quản lý bảng giá vé.';
const goi = (duongDan, tuyChon) => goiRap(`/bang-gia${duongDan}`, { ...tuyChon, loiQuyen });

export const docBangGia = signal => goi('', { signal });
export const themBangGia = body => goi('', { body });
export const ketThucBangGia = (maGia, ngayKetThuc) => goi(`/${maGia}/ket-thuc`, { body: { ngayKetThuc } });
