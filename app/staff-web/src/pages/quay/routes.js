// Menu "Quầy bán vé" theo BaoCaoMau_2. menu: false = có trang nhưng không hiện trên sidebar
// (các chức năng này nằm trong hai màn hình chính: in vé/hóa đơn, hủy vé trong Thanh toán tại quầy).
import BanVeTaiQuay from './BanVeTaiQuay';
import ThanhToanVe from './ThanhToanVe';
import HuyVeTaiQuay from './HuyVeTaiQuay';
import SoDoGheSuat from './SoDoGheSuat';
import InLaiPhieu from './InLaiPhieu';
import XinNghiPhep from './XinNghiPhep';
import './quayVe.css';

export default [
  { id: 'quay/ban-ve-quay', title: 'Bán vé tại quầy', icon: 'ticket', component: BanVeTaiQuay, hidePageHeading: true, headerTitle: 'Bán vé tại quầy' },
  { id: 'quay/thu-ngan', title: 'Thanh toán tại quầy', icon: 'receipt', component: ThanhToanVe, hidePageHeading: true, headerTitle: 'Thanh toán tại quầy' },
  { id: 'quay/nghi-phep', title: 'Xin nghỉ phép', icon: 'calendar', component: XinNghiPhep, hidePageHeading: true, headerTitle: 'Xin nghỉ phép' },
  { id: 'quay/in-ve', title: 'In lại vé / hóa đơn', menu: false, component: InLaiPhieu, hidePageHeading: true, headerTitle: 'In lại vé / hóa đơn' },
  { id: 'quay/huy-ve-tai-quay', title: 'Hủy vé tại quầy', menu: false, component: HuyVeTaiQuay, hidePageHeading: true, headerTitle: 'Hủy vé tại quầy' },
  { id: 'quay/so-do-ghe', title: 'Sơ đồ ghế', menu: false, component: SoDoGheSuat, hidePageHeading: true, headerTitle: 'Sơ đồ ghế' },
];
