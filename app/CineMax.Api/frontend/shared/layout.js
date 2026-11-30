const MENU = {
  rap: { ten: 'Rạp', mucs: [['lichchieu','Lịch chiếu'],['sodoghe','Sơ đồ ghế'],['huysuat','Hủy suất'],['baotriphong','Bảo trì phòng'],['demo-lostupdate1','Demo Lost Update #1']] },
  datve: { ten: 'Đặt vé', mucs: [['datve-online','Đặt vé online'],['huyve','Hủy vé'],['vecuatoi','Vé của tôi'],['demo-phantomread','Demo Phantom Read']] },
  quay: { ten: 'Quầy', mucs: [['banvequay','Bán vé quầy'],['hoadon','Hóa đơn'],['thungan','Thu ngân'],['demo-deadlock','Demo Deadlock'],['demo-unrepeatableread','Demo Unrepeatable Read']] },
  dv: { ten: 'Dịch vụ', mucs: [['bandichvu','Bán dịch vụ'],['nhanvien','Nhân viên'],['quanlydichvu','Quản lý dịch vụ'],['tonkho','Tồn kho'],['demo-lostupdate2','Demo Lost Update #2']] },
};
// Thanh điều hướng dùng chung. Gọi renderNav('rap') ở cuối mỗi trang.
function renderNav(active) {
  const links = Object.entries(MENU).map(([k, v]) =>
    `<div class="mb-3"><div class="font-semibold">${v.ten}</div>` +
    v.mucs.map(([f, t]) => `<a class="block pl-3 text-sm hover:underline ${k === active ? 'text-blue-600' : ''}" href="/${k}/${f}.html">${t}</a>`).join('') +
    `</div>`).join('');
  document.getElementById('nav').innerHTML = `<a class="font-bold block mb-3" href="/home.html">CineMax</a>${links}`;
}
