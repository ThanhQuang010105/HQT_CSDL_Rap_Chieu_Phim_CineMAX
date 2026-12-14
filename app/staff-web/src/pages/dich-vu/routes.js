// Menu "Quầy dịch vụ" theo BaoCaoMau_2. menu: false = có trang nhưng không hiện trên sidebar.
import BanTaiQuay from './BanTaiQuay';
import GiaoMon from './GiaoMon';
import './posPremium.css';

export default [
  { id: 'dich-vu/ban-dich-vu', title: 'Bán tại quầy', component: BanTaiQuay, hidePageHeading: true, headerTitle: 'Bán dịch vụ tại quầy' },
  { id: 'dich-vu/giao-mon', title: 'Giao hàng', component: GiaoMon, hidePageHeading: true, headerTitle: 'Giao hàng tại quầy' },
];
