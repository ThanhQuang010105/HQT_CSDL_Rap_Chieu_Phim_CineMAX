# Kiến trúc CineMax

CẤU TRÚC MÃ NGUỒN CINEMAX ĐỀ XUẤT 

CineMax gồm hai frontend React và một backend ASP.NET Core dùng chung. Web khách hàng phục vụ tra cứu phim, đặt vé và hủy vé. Web nhân viên phục vụ bán vé tại quầy, thanh toán, dịch vụ, quản lý, kỹ thuật và demo tranh chấp.
Backend dùng một project CineMax.Api, chia mã nguồn thành các thư mục theo nghiệp vụ. Cả hai web gọi cùng API và dùng chung SQL Server. Mọi thao tác đọc, ghi dữ liệu từ C# đều đi qua stored procedure bằng ADO.NET.

================================================================================
1. CẤU TRÚC THƯ MỤC
================================================================================


~~~text
CineMax/
├── app/
│   ├── customer-web/                    # React + Tailwind cho khách hàng
│   │   ├── package.json
│   │   └── src/
│   │       ├── pages/                   # Lịch chiếu, đặt vé, vé của tôi
│   │       ├── components/              # Sơ đồ ghế, danh sách món, tóm tắt đơn
│   │       └── api/                     # Các hàm gọi backend
│   │
│   ├── staff-web/                       # React + Tailwind cho nhân viên
│   │   ├── package.json
│   │   └── src/
│   │       ├── pages/
│   │       │   ├── quay/                # Lập phiếu, thu tiền, in vé, hủy vé
│   │       │   ├── dich-vu/             # Lập đơn dịch vụ và giao món
│   │       │   ├── quan-ly/             # Lịch chiếu, kho, nhân sự, doanh thu
│   │       │   ├── ky-thuat/            # Bảo trì phòng và ghế
│   │       │   ├── quan-tri/            # Tài khoản và tham số hệ thống
│   │       │   └── demo/                # Màn hình giao tác T1/T2
│   │       ├── components/
│   │       └── api/
│   │
│   ├── backend/
│   │   ├── CineMax.sln
│   │   ├── CineMax.Api/
│   │   │   ├── CineMax.Api.csproj
│   │   │   ├── Program.cs
│   │   │   ├── appsettings.json
│   │   │   ├── Core/
│   │   │   │   └── Database/
│   │   │   │       └── SqlConnectionFactory.cs
│   │   │   ├── Hubs/
│   │   │   │   └── DemoHub.cs
│   │   │   └── Modules/
│   │   │       ├── TaiKhoan/
│   │   │       ├── Rap/
│   │   │       ├── DatVe/
│   │   │       ├── Quay/
│   │   │       ├── NhanSu/
│   │   │       ├── BaoCao/
│   │   │       └── DichVu/              # Ví dụ cấu trúc của một module
│   │   │           ├── Controllers/
│   │   │           │   └── PhieuDichVuController.cs
│   │   │           ├── Services/
│   │   │           │   └── PhieuDichVuService.cs
│   │   │           ├── Repositories/
│   │   │           │   └── PhieuDichVuRepository.cs
│   │   │           └── DTOs/
│   │   │               └── LapPhieuRequest.cs
│   │   └── Tests/
│   │       └── CineMax.IntegrationTests/
│   │           └── DichVu/
│   │               └── HuyPhieuTests.cs
│   │
│   └── _legacy-winforms/                # Mã WinForms cũ để tham khảo
│
├── sql/
│   ├── 00_contracts/                    # Script khởi tạo và quy ước SQL chung
│   ├── rap/
│   ├── datve/
│   ├── quay/
│   └── dv/
├── docs/                               # Use case, ERD, báo cáo, biên bản họp
├── demo/                               # Video và ảnh demo
└── README.md

~~~

* Lưu ý: Hai thư mục demo/ dùng cho hai mục đích khác nhau:
  - staff-web/src/pages/demo/ chứa mã giao diện chạy kịch bản T1/T2.
  - Thư mục demo/ ở gốc repo chứa video và ảnh dùng khi trình bày.

================================================================================
2. TRÁCH NHIỆM CỦA TỪNG MODULE BACKEND
================================================================================

- TaiKhoan: Đăng nhập, quản trị tài khoản, phân quyền và quản lý tham số chung như thời gian giữ ghế, hạn mức vé mỗi ngày.
- Rap:      Quản lý rạp, phòng, ghế, phim, lịch chiếu, bảng giá và bảo trì. Sở hữu trạng thái ghế theo suất và các SP giữ ghế, bán ghế, trả ghế để cả kênh online và tại quầy cùng sử dụng.
- DatVe:    Quản lý phiếu đặt, vé, hạn thanh toán và giới hạn số vé theo tài khoản. Khi khách đặt online, module kiểm tra điều kiện đặt vé và sử dụng các SP ghế của Rap. Khi phiếu hết hạn, xử lý các vé thuộc phiếu và trả đúng ghế phiếu đang giữ.
- Quay:     Lập phiếu tại quầy, đọc và chốt giá vé, áp dụng ưu đãi theo nghiệp vụ nhóm đã thống nhất, thu tiền mặt/QR, xuất hóa đơn, in vé và xử lý hoàn tiền. Khi thanh toán tại quầy, dùng SP bán ghế của Rap để chuyển ghế đã giữ sang Đã bán.
- DichVu:   Quản lý món lẻ, combo, đơn dịch vụ, giao hàng và tồn kho theo cụm rạp. Khi lập đơn, quy đổi combo thành từng sản phẩm, kiểm tra tồn, trừ kho và ghi biến động. Khi giao hàng, lưu ThoiDiemGiao. Theo dõi doanh số dịch vụ để tổng hợp hoa hồng.
- NhanSu:   Quản lý hồ sơ nhân viên, phân ca và duyệt đơn nghỉ phép.
- BaoCao:   Tổng hợp doanh thu vé và dịch vụ theo kỳ, cụm rạp và xuất báo cáo cho quản lý.

* Quy ước schema: Bảy module C# vẫn dùng bốn schema SQL là rap, datve, quay, dv. Ví dụ màn hình quản lý nhân sự nằm trong module NhanSu, còn stored procedure quản lý nhân sự có thể nằm trong schema dv theo phân công của TV4.

================================================================================
3. CÁCH ĐỌC VÀ VIẾT MỘT CHỨC NĂNG
================================================================================

Ví dụ: Khi thu ngân bấm Hủy phiếu cho một đơn dịch vụ độc lập chưa thanh toán:
1. Frontend gửi mã phiếu đến POST /api/dich-vu/phieu/{id}/huy.
2. Controller nhận yêu cầu và lấy danh tính thu ngân từ phiên đăng nhập.
3. Service kiểm tra quyền xử lý tại cụm rạp. Repository dùng ADO.NET gọi stored procedure và truyền tham số mã phiếu, mã rạp, mã nhân viên.
4. Stored procedure kiểm tra lại trạng thái ngay trong giao tác. Nếu đơn còn chờ thanh toán, thủ tục hủy đơn và hóa đơn, hoàn đúng lượng từng sản phẩm đã trừ, kể cả thành phần combo, rồi ghi biến động hoàn kho. Các thay đổi cùng thành công hoặc cùng được hoàn tác.
5. Backend trả kết quả cho web. Nếu thu ngân bấm hủy lần hai, số tồn giữ nguyên. Nếu giao tác thanh toán đã thành công trước đó, yêu cầu hủy phiếu chờ bị từ chối.

Cùng nguyên tắc này, khi thu ngân xác nhận thanh toán vé tại quầy, SP thanh toán của Quay điều khiển một giao tác cho các bước ghi thanh toán, cập nhật hóa đơn và phiếu, chuyển ghế sang Đã bán và xuất vé. Các SP nghiệp vụ được gọi bên trong cùng tham gia giao tác đó. Nhờ vậy, khi bước bán ghế thất bại, hóa đơn cũng không bị ghi thành Đã thanh toán.

================================================================================
4. GẮN CẤU TRÚC VỚI CÁC KỊCH BẢN TRANH CHẤP
================================================================================

1. Dirty Read (Rap – TV1):
   Giao tác bán vé đổi ghế sang Đã bán nhưng chưa commit. Giao tác thống kê của quản lý đọc bằng READ UNCOMMITTED nên thấy ghế đã bán, sau đó giao tác bán rollback vì suất chiếu đã hủy.

2. Phantom Read (DatVe – TV2):
   Hai thiết bị dùng cùng tài khoản để đặt thêm vé khi gần chạm hạn mức 6 vé/ngày.

3. Unrepeatable Read (Quay – TV3):
   Giao tác lập phiếu tại quầy đọc tỷ lệ giảm của loại thẻ ưu đãi (LOAI_THE.TyLeGiam) hai lần. Giữa hai lần đọc, quản lý cập nhật tỷ lệ giảm của cùng loại thẻ và commit.

4. Deadlock (Quay phối hợp DatVe – TV3):
   Thu ngân xác nhận thanh toán đúng lúc hệ thống xử lý phiếu hết hạn. Bản lỗi khóa hóa đơn và phiếu theo thứ tự ngược nhau.

5. Lost Update #2 (DichVu – TV4):
   Hai nhân viên cùng bán một sản phẩm tại cùng cụm rạp và cùng đọc số tồn ban đầu.

* Lưu ý khi demo:
  - Màn hình demo đặt trong staff-web. Backend dùng DemoHub để gửi diễn biến của từng giao tác qua SignalR.
  - Mỗi lần chạy một kịch bản, T1 và T2 cần dùng hai kết nối SQL độc lập để nhóm quan sát được bước đọc, ghi, chờ khóa và kết quả cuối.

* Cập nhật repo hiện tại:
  - Đường dẫn backend trong README: dotnet run --project app/backend/CineMax.Api
  - Bổ sung cách chạy hai frontend.
  - Đổi đường dẫn trong quy ước duyệt PR từ app/CineMax.Api/Core sang app/backend/CineMax.Api/Core.