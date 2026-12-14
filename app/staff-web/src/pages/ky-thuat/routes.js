// Menu "Kỹ thuật rạp" theo BaoCaoMau_2.
import BaoTriGhe from './BaoTriGhe';
import PhongChieu from './PhongChieu';

export default [
  { id: 'ky-thuat/bao-tri-phong', title: 'Phòng chiếu', component: PhongChieu, hidePageHeading: true },
  { id: 'ky-thuat/bao-tri-ghe', title: 'Bảo trì ghế', component: BaoTriGhe, hidePageHeading: true },
];
