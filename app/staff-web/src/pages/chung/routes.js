// Chức năng dùng chung cho nhiều vai trò: gắn vào menu từng vai trò ở layout/roles.js.
import XinNghiPhep from './XinNghiPhep';

// Bán vé, Dịch vụ, Kỹ thuật (khớp NghiPhepController ở backend).
export const xinNghiPhep = {
  id: 'chung/nghi-phep', title: 'Xin nghỉ phép', icon: 'calendar', component: XinNghiPhep,
  hidePageHeading: true, headerTitle: 'Xin nghỉ phép',
};
