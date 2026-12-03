// Menu "Quầy bán vé" theo BaoCaoMau_2. menu: false = có trang nhưng không hiện trên sidebar
// (các chức năng này nằm trong hai màn hình chính: in vé/hóa đơn, hủy vé trong Thanh toán tại quầy).
export default [
  { id: 'quay/ban-ve-quay', title: 'Bán vé tại quầy', icon: 'ticket' },
  { id: 'quay/thu-ngan', title: 'Thanh toán tại quầy', icon: 'receipt' },
  { id: 'quay/hoa-don', title: 'Hóa đơn', menu: false },
  { id: 'quay/in-ve', title: 'In vé', menu: false },
  { id: 'quay/huy-ve-tai-quay', title: 'Hủy vé tại quầy', menu: false },
  { id: 'quay/so-do-ghe', title: 'Sơ đồ ghế', menu: false },
];
