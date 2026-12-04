// Menu "Quầy dịch vụ" theo BaoCaoMau_2. menu: false = có trang nhưng không hiện trên sidebar.
import BanTaiQuay from './BanTaiQuay';

export default [
  { id: 'dich-vu/ban-dich-vu', title: 'Bán tại quầy', icon: 'doc', component: BanTaiQuay },
  { id: 'dich-vu/giao-mon', title: 'Giao hàng', icon: 'doc' },
];
