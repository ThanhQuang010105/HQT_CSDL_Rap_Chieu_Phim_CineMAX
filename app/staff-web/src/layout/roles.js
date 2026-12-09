import quay from '../pages/quay/routes.js';
import dichVu from '../pages/dich-vu/routes.js';
import quanLy from '../pages/quan-ly/routes.js';
import kyThuat from '../pages/ky-thuat/routes.js';
import quanTri from '../pages/quan-tri/routes.js';
import soatVe from '../pages/soat-ve/routes.jsx';

// Khóa = giá trị `vaiTro` do GET /api/auth/me trả về (enum VaiTro ở backend).
//   section    : nhãn nhóm trên sidebar (viết hoa khi hiển thị)
//   breadcrumb : mục đầu của breadcrumb (liên kết về trang chủ của vai trò)
//   headerSub  : dòng phụ dưới tên cụm rạp ở header
//   showCumRap : false thì header chỉ hiện "CineMax" (quản trị hệ thống không gắn cụm rạp)
export const ROLES = {
  DichVu: { section: 'Quầy dịch vụ', breadcrumb: 'Dịch vụ', headerSub: 'Quầy dịch vụ', showCumRap: true, pages: dichVu },
  QuanLy: { section: 'Quản lý rạp', breadcrumb: 'Quản lý', headerSub: 'Vận hành cụm rạp', showCumRap: true, pages: quanLy },
  BanVe: { section: 'Quầy bán vé', breadcrumb: 'Bán vé', headerSub: 'Quầy bán vé', showCumRap: true, pages: quay },
  QuanTri: { section: 'Quản trị hệ thống', breadcrumb: 'Quản trị', headerSub: 'Quản trị hệ thống', showCumRap: false, pages: quanTri },
  KyThuat: { section: 'Kỹ thuật rạp', breadcrumb: 'Kỹ thuật', headerSub: 'Kỹ thuật rạp', showCumRap: true, pages: kyThuat },
  SoatVe: { section: 'Soát vé và sảnh', breadcrumb: 'Soát vé', headerSub: 'Soát vé và sảnh', showCumRap: true, pages: soatVe },
};

// Thu ngân là nhân viên Bán vé (backend đã quy về BanVe), giữ lại phòng khi enum có ThuNgan.
ROLES.ThuNgan = ROLES.BanVe;

export const menuOf = role => role.pages.filter(page => page.menu !== false);
export const homeOf = role => menuOf(role)[0].id;
