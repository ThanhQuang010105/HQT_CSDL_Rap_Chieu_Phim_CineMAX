// Menu "Quản trị hệ thống" theo BaoCaoMau_2.
import BangGiaVe from './BangGiaVe';
import Banner from './Banner';
import DanhMucPhim from './phim/DanhMucPhim';
import CinemaManagementPage from './cum-rap/CinemaManagementPage';

import TaiKhoanNhanVien from './TaiKhoanNhanVien';

import HoanThuTre from './HoanThuTre';
import ThamSo from './ThamSo';


export default [
  { id: 'quan-tri/tai-khoan', title: 'Tài khoản', component: TaiKhoanNhanVien, hidePageHeading: true },
  { id: 'quan-tri/cum-rap', title: 'Quản lý cụm rạp', component: CinemaManagementPage, hidePageHeading: true },
  { id: 'quan-tri/phim', title: 'Danh mục phim', component: DanhMucPhim, hidePageHeading: true },
  { id: 'quan-tri/bang-gia-ve', title: 'Bảng giá vé', component: BangGiaVe, hidePageHeading: true },
  { id: 'quan-tri/hoan-thu-tre', title: 'Hoàn khoản thu trễ', component: HoanThuTre, hidePageHeading: true },
  { id: 'quan-tri/tham-so-he-thong', title: 'Tham số', component: ThamSo, hidePageHeading: true },
  { id: 'quan-tri/banner', title: 'Banner', component: Banner, hidePageHeading: true },
];
