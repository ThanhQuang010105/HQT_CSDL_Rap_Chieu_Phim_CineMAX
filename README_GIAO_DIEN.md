# CineMax · Hướng dẫn code giao diện

Mỗi màn hình là một component React trong file `.jsx`. Tìm mục menu trong `routes.js` của phân hệ, rồi xem thuộc tính `component` để biết file nào đang hiển thị. Nếu mục đó mới có `id` và `title`, hãy tạo component và gắn vào mục hiện có như ví dụ bên dưới.

## Mỗi người mở thư mục nào?

Các đường dẫn tính từ thư mục gốc của repo. Bảng dưới đối chiếu phân công trong Báo cáo mẫu 2 với menu hiện có.

| Thành viên | Màn hình phụ trách | Thư mục viết giao diện |
| --- | --- | --- |
| Quang | Quản lý lịch chiếu, xử lý sự cố suất chiếu | `app/staff-web/src/pages/quan-ly/` |
| Quang | Quản trị bảng giá vé và kỹ thuật phòng, ghế | `app/staff-web/src/pages/quan-tri/` và `app/staff-web/src/pages/ky-thuat/` |
| Tú | Lịch chiếu khách hàng, đặt vé online, vé của tôi, hủy vé | `app/customer-web/src/pages/` |
| Vân | Bán vé tại quầy, thanh toán, hóa đơn, in vé và hủy vé tại quầy | `app/staff-web/src/pages/quay/` |
| Tý | Bán dịch vụ và giao hàng | `app/staff-web/src/pages/dich-vu/` |
| Tý | Quản lý danh mục dịch vụ, kho và nhân sự | `app/staff-web/src/pages/quan-ly/` |

Thư mục chia theo **vai trò đang thao tác**. Chẳng hạn Tý code màn **Kho** trong `quan-ly/` vì người mở màn này là quản lý. Với các mục khác như **Doanh thu** và **Ưu đãi**, người được nhóm giao việc cũng mở `quan-ly/routes.js`. Khung nhân viên dùng chung nằm ở `app/staff-web/src/layout/AppShell.jsx`. Màn demo tranh chấp T₁/T₂ hiện dùng riêng `app/staff-web/src/pages/demo/DemoPanel.jsx`.

## Ví dụ thực tế · Doanh thu

Mở [DoanhThu.jsx](app/staff-web/src/pages/quan-ly/DoanhThu.jsx). Phần JSX trong `return` là vùng thẻ trắng dưới tiêu đề **Doanh thu**. Sửa nội dung ở đó, lưu file rồi xem lại trang. Khung đã hiển thị thanh bên, đường dẫn và tiêu đề. [routes.js](app/staff-web/src/pages/quan-ly/routes.js) đã nối mục `quan-ly/doanh-thu` với component này.

## Ví dụ cho Vân · Thêm màn Bán vé tại quầy

1. Tạo `app/staff-web/src/pages/quay/BanVeTaiQuay.jsx`. Có thể bắt đầu với nội dung sau để kiểm tra đã mở đúng màn.

   ```jsx
   import React from 'react';
   import Card from '../../components/Card';

   export default function BanVeTaiQuay() {
     return <Card><h2 className="font-semibold">Chọn suất chiếu</h2></Card>;
   }
   ```

2. Trong `app/staff-web/src/pages/quay/routes.js`, thêm dòng import ở đầu file, rồi bổ sung `component` vào **dòng đã có** của mục Bán vé tại quầy.

   ```js
   import BanVeTaiQuay from './BanVeTaiQuay';

   // Bên trong mảng export default
   { id: 'quay/ban-ve-quay', title: 'Bán vé tại quầy', icon: 'ticket', component: BanVeTaiQuay },
   ```

3. Đăng nhập bằng tài khoản bán vé và chọn **Bán vé tại quầy**. Khi thấy **Chọn suất chiếu**, Vân có thể viết tiếp phần chọn suất, chọn ghế và lập phiếu theo báo cáo. Màn **Thanh toán tại quầy** làm tương tự ở mục `quay/thu-ngan`. Các mục có `menu: false` có thể mở từ nút hoặc liên kết trong màn chính, ví dụ `href="#quay/in-ve"`.

Web khách hàng dùng cùng cách gắn `component` trong `app/customer-web/src/pages/routes.js`. Tú tạo file JSX ngay cạnh file đó và dùng phần tử HTML hoặc component của web khách hàng. Khi bổ sung thao tác đọc hoặc ghi dữ liệu, đối chiếu controller và DTO trong `app/backend/CineMax.Api/Modules/`, rồi gọi endpoint qua đường dẫn tương đối `/api/...`. Việc lập phiếu, giữ ghế và xác nhận thanh toán do backend xử lý giao tác.

## Chạy thử trong VS Code

Mở thư mục gốc CineMax. Để thử đăng nhập nhân viên, chuẩn bị SQL Server và tài khoản mẫu theo [README chính](README.md). Mở hai terminal PowerShell ở gốc repo.

**Terminal 1 — chạy backend**

```powershell
dotnet run --project app/backend/CineMax.Api --urls http://127.0.0.1:5090
```

**Terminal 2 — chạy web nhân viên**

```powershell
npm.cmd --prefix app/staff-web ci
npm.cmd --prefix app/staff-web run dev
```

Mở [web nhân viên](http://localhost:5174). Để xem hai màn của Vân, dùng `nv.banve01` trước 12:00 hoặc `nv.banve02` từ 12:00 (giờ Việt Nam). Dùng `ql.nam01` trước 12:00 hoặc `ql.linh02` từ 12:00 để mở **Doanh thu**. Mật khẩu mẫu xem trong README chính. Nếu mở link trước khi đăng nhập, hãy chọn lại mục trong menu sau khi đăng nhập.

Để chạy **web khách hàng**, dùng hai lệnh npm trên với `app/customer-web` và mở [web khách hàng](http://localhost:5173). Chạy `ci` khi cài lần đầu hoặc khi lockfile thay đổi. Những lần sau chỉ cần `run dev`. Trước khi gửi code, chạy `npm.cmd --prefix app/staff-web run build` hoặc `npm.cmd --prefix app/customer-web run build` cho web vừa sửa.
