// Menu "Kỹ thuật rạp" theo BaoCaoMau_2.
import BaoTriGhe from './BaoTriGhe';
import PhongChieu from './PhongChieu';

export default [
  { id: 'ky-thuat/bao-tri-phong', title: 'Phòng chiếu', icon: 'door', component: PhongChieu, hidePageHeading: true },
  { id: 'ky-thuat/bao-tri-ghe', title: 'Bảo trì ghế', icon: 'seat', component: BaoTriGhe, hidePageHeading: true },
];
