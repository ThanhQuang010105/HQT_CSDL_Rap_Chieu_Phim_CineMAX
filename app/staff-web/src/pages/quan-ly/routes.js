// Menu "Quản lý rạp" theo BaoCaoMau_2. menu: false = có trang nhưng không hiện trên sidebar
// (Hủy suất nằm trong màn hình Lịch chiếu: xử lý sự cố suất chiếu).
import DoanhThu from './DoanhThu';
import Kho from './Kho';
import DanhMuc from './DanhMuc';
import LichChieu from './LichChieu';
import UuDai from './UuDai';
import NhanSu from './NhanSu';
import PhimTaiRap from './phim/PhimTaiRap';
export default [
  { id: 'quan-ly/phim', title: 'Phim tại rạp', component: PhimTaiRap, hidePageHeading: true, stickyHeader: true },
  { id: 'quan-ly/lich-chieu', title: 'Lịch chiếu', component: LichChieu, hidePageHeading: true },
  { id: 'quan-ly/uu-dai', title: 'Ưu đãi', component: UuDai, hidePageHeading: true, headerTitle: 'Quản lý ưu đãi' },
  { id: 'quan-ly/quan-ly-dich-vu', title: 'Danh mục', component: DanhMuc,
    hidePageHeading: true, headerTitle: 'Quản lý danh mục', stickyHeader: true },
  { id: 'quan-ly/ton-kho', title: 'Kho', component: Kho, hidePageHeading: true, headerTitle: 'Quản lý kho', stickyHeader: true },
  { id: 'quan-ly/nhan-vien', title: 'Nhân sự', component: NhanSu,
    hidePageHeading: true, headerTitle: 'Quản lý nhân sự', stickyHeader: true },
  { id: 'quan-ly/doanh-thu', title: 'Doanh thu', component: DoanhThu,
    hidePageHeading: true, headerTitle: 'Quản lý doanh thu', stickyHeader: true },
  { id: 'quan-ly/huy-suat', title: 'Hủy suất', menu: false },
];
