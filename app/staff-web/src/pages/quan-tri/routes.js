// Menu "Quản trị hệ thống" theo BaoCaoMau_2.
import BangGiaVe from './BangGiaVe';

import TaiKhoanNhanVien from './TaiKhoanNhanVien';

import ThamSo from './ThamSo';


export default [
  { id: 'quan-tri/tai-khoan', title: 'Tài khoản', icon: 'key', component: TaiKhoanNhanVien, hidePageHeading: true },
  { id: 'quan-tri/bang-gia-ve', title: 'Bảng giá vé', icon: 'ticket', component: BangGiaVe, hidePageHeading: true },
  { id: 'quan-tri/tham-so-he-thong', title: 'Tham số', icon: 'sliders', component: ThamSo, hidePageHeading: true },
];
