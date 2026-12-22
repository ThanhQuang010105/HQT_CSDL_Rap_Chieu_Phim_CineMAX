# Hợp đồng thanh toán qua cổng (TV3) — cách gọi cho TV2, TV4

Gồm hai phần: **cổng thanh toán giả lập** dùng chung ở backend (C#) và các **thủ tục SQL** ghi nhận khoản cổng đã thu. Nhóm không kết nối ngân hàng thật: khi người dùng bấm xác nhận, backend gọi cổng giả lập và nhận kết quả như ngân hàng vừa báo đã thu.

## 1. Cổng thanh toán giả lập (backend)

Mã nguồn: `app/backend/CineMax.Api/Core/ThanhToan/` (`ICongThanhToan`, `CongThanhToanGiaLap`). Đăng ký **Singleton** trong `Program.cs`; lấy bằng DI: `ICongThanhToan cong`.

| Thành phần | Ý nghĩa |
|---|---|
| `YeuCauThanhToanCong(MaThamChieu, MaHoaDon, PhuongThuc, SoTien)` | `MaThamChieu`: khóa chống gửi trùng do **module gọi** đặt (≤ 100 ký tự), một yêu cầu thu = một mã. `MaHoaDon`: có thể `null` khi nghiệp vụ chưa có hóa đơn. `PhuongThuc`: `QR`, `Thẻ`, `Ví điện tử` (tiền mặt **không** qua cổng). `SoTien`: `decimal` > 0, tối đa 2 chữ số thập phân, **backend đọc từ SQL Server**, không lấy từ trình duyệt |
| `ThuTienAsync(yeuCau, ct)` | Thu tiền. Chưa có giao dịch cho `MaThamChieu` → tạo giao dịch mới, ghi xuống đĩa **trước** khi trả về. Đã có → trả **đúng giao dịch cũ**, không thu lần hai. Cùng mã tham chiếu nhưng khác hóa đơn/phương thức → `InvalidOperationException` |
| `TimTheoThamChieuAsync(maThamChieu, ct)` | Tra giao dịch đã thu (để xử lý lại mà không thu mới) |
| `GhiKetQuaXuLyAsync(maGiaoDich, daXuLyXong, ketQua, ct)` | Ghi kết quả xử lý phía CineMax. Chỉ đặt `daXuLyXong = true` **sau khi** giao tác ghi nhận thanh toán hoặc ghi yêu cầu hoàn đã COMMIT. Đã xong thì không bị hạ về chưa xong |
| `LayGiaoDichChoXuLyAsync(ct)` | Các giao dịch đã thu nhưng chưa xử lý xong |

Kết quả (`KetQuaThanhToanCong`):

```json
{ "maGiaoDich": "GD20261212074512A1B2C3D4E5F6", "maThamChieu": "QUAY-QR-HD-42-20261212144500", "maHoaDon": 42,
  "phuongThuc": "QR", "soTienDaThu": 180000, "trangThai": "Thành công",
  "thoiGianThu": "2026-12-12T07:45:12+00:00", "daXuLyXong": false, "ketQuaXuLy": null }
```

- `MaGiaoDich` do cổng tự sinh: `GD` + giờ UTC `yyyyMMddHHmmss` + 12 ký tự hex ngẫu nhiên mật mã (28 ký tự, vừa `VARCHAR(50)`). Đây là mã ghi vào `THANH_TOAN.MaGiaoDich` / `HOAN_GIAO_DICH_TRE.MaGiaoDich`. **Mã tham chiếu** chỉ dùng chống gửi trùng phía backend, không ghi vào CSDL.
- Cổng giả lập luôn thu **đúng** số tiền được yêu cầu (không giả lập chuyển dư/thiếu). SQL vẫn kiểm tra lại số tiền sau khi khóa (`SAI_SO_TIEN`).
- **Chống thu trùng:** đọc–kiểm tra–ghi trong một `SemaphoreSlim` của tiến trình; trạng thái lưu tệp JSON nên còn nguyên sau khi backend khởi động lại. Bấm hai lần, hai request đồng thời, thử lại sau deadlock, mất phản hồi, tải lại trang đều trả cùng giao dịch nếu dùng cùng mã tham chiếu.
- **Lưu trữ:** `CongThanhToanGiaLap:ThuMucDuLieu` (mặc định `App_Data/cong-thanh-toan-gia-lap` dưới thư mục chạy API, ngoài `wwwroot`, đã có trong `.gitignore`). Ghi tệp tạm rồi đổi tên nên tệp chính không bao giờ ghi dở. Kiểm thử dùng thư mục tạm riêng. Docker: `/app/App_Data` gắn volume `cong-thanh-toan-data` (`compose.yaml`) nên giao dịch còn nguyên khi build lại hoặc tạo lại container API.
- **Reset môi trường demo:** CSDL và dữ liệu cổng phải reset **cùng nhau**. Docker: `docker compose down -v` xóa cả `sql-data` lẫn `cong-thanh-toan-data`. Debug API trên máy (`dotnet run`): khi tạo lại `CineMaxDB`, xóa thêm thư mục `app/backend/CineMax.Api/App_Data/cong-thanh-toan-gia-lap`. Nếu quên, mã tham chiếu của TV3 có gắn `HOA_DON.NgayLap` nên hóa đơn mới trùng số với hóa đơn cũ **không** nhận nhầm giao dịch cũ (giao dịch cũ chỉ còn nằm trong tệp, không hiện ở danh sách chờ xử lý). Module khác tự đặt mã tham chiếu cũng nên gắn một giá trị không lặp lại sau khi tạo lại CSDL.
- **Giới hạn:** khóa nằm trong một tiến trình → chỉ an toàn khi **một** tiến trình API dùng thư mục dữ liệu đó (không hỗ trợ nhiều instance). Đây là cổng giả lập cho đồ án, độc lập với `CineMaxDB` (không đổi ER).

### Chặn thu hai lần và bảo vệ hủy phiếu Online

1. Sau khi xác minh quyền, TV2 và TV3 giữ chung khóa `KhoaHoaDonTrongTienTrinh` theo `MaHoaDon` đến hết thao tác. Cả hai kiểm tra `CoKhoanThuChoAsync` cho tham chiếu Online và QR quầy. Quầy từ chối cả tiền mặt lẫn QR nếu Online đang thu hoặc chờ chốt (HTTP 409, `CO_GIAO_DICH_ONLINE_CHO_XU_LY`). Online cũng chặn khi QR quầy đang chờ. Lệnh xử lý lại chỉ dùng biên nhận cũ.
2. Với khoản thu mới, kiểm tra phiếu, hạn và tổng tiền bằng SQL, kết thúc giao tác kiểm tra, gọi `ChuanBiThuAsync` rồi mới `ThuTienAsync`. Mỗi dòng trong `dang-thu.json` biểu thị trạng thái `DANG_THU`, gồm tham chiếu, hóa đơn, phương thức, số tiền và mã yêu cầu nếu có. Cổng ghi tệp tạm, flush xuống đĩa rồi đổi tên trên volume hiện có. Nếu ghi thất bại thì dừng trước khi thu. Biên nhận trong `giao-dich.json` giữ `MaYeuCau` của F3 để đối chiếu khi phát lại.
3. Khi chưa đối soát xong, API chặn hủy chủ động, sửa khách, thêm món và thu mới. Hạn gốc vẫn áp dụng. Job F2 dọn phiếu hết hạn và hoàn kho đúng một lần. Job F3 gọi `datve.sp_ChotThanhToanOnline` với biên nhận thật của cổng, chỉ xác nhận xong sau commit thanh toán hoặc tiếp nhận hoàn trễ. TV4 phụ trách duyệt và thực hiện hoàn.
4. Khi khởi động và mỗi 60 giây, job lấy khóa từng hóa đơn đang thu, đọc lại tệp rồi giải phóng dấu chờ. Cổng giả lập chạy đồng bộ trong **một tiến trình API**, nên sau khi lấy khóa, nếu chưa tồn tại biên nhận thì không còn lệnh thu đang chạy. Nếu đã có biên nhận chưa chốt, chính biên nhận tiếp tục chặn. Lỗi đọc tệp sẽ dừng xử lý. Không tự thu khi phục hồi. Không chạy song song nhiều API hoặc xóa riêng dữ liệu cổng.
5. Sau khi nhận biên nhận mới hoặc tìm lại đúng biên nhận cũ, F3 dùng `CancellationToken.None` khi chốt SQL và xác nhận với cổng. Khách đóng tab lúc này không hủy giao tác. Bước kiểm tra trước thu và đọc chi tiết để trả về trình duyệt vẫn dùng token của yêu cầu HTTP.
6. Job dùng token dừng của máy chủ. Nếu đối soát một hóa đơn gặp lỗi, job ghi log và hoãn riêng hóa đơn đó. Nếu chốt một giao dịch gặp lỗi, job ghi log mã giao dịch và mã hóa đơn, giữ nguyên khoản thu chờ xử lý, rồi tiếp tục giao dịch kế tiếp bằng kết nối SQL riêng.

### Trách nhiệm từng module

| Module | Mã tham chiếu gợi ý | Việc của module |
|---|---|---|
| TV3 – QR tại quầy (đã tích hợp) | `QUAY-QR-HD-<MaHoaDon>-<NgayLap yyyyMMddHHmmss>` | `QuayService`: kiểm tra trước (`quay.sp_KiemTraTruocThuQr`) → `ThuTienAsync` → `quay.sp_XacNhanThanhToanQuay` → đánh dấu xử lý xong |
| TV2 – thanh toán Online (F3) | `ONLINE-<MaDatVe>-<MaHoaDon>-<NgayLap yyyyMMddHHmmss>` | Xác thực và tra lại giao dịch cũ. Khi thu mới, đọc tổng từ SQL và lưu biên nhận cổng. Giao tác chốt gọi `quay.sp_KhoaMaGiaoDich` trước hóa đơn và phiếu, sau đó gọi `quay.sp_GhiNhanThanhToan`. Job đối chiếu giao dịch chờ, tiếp nhận hoàn qua TV3 khi F2 đã dọn phiếu hết hạn hoặc rạp đã dọn phiếu do hủy suất hay chuyển phòng. |
| TV4 – dịch vụ (chưa tích hợp) | ví dụ `DV-DON-<MaDonHang>-<NgayLap yyyyMMddHHmmss>` | Tương tự với đơn/hóa đơn dịch vụ của TV4 (ngày lập lấy từ bản ghi đơn của TV4) |

Một mã tham chiếu chỉ dành cho **một** yêu cầu thu (một hóa đơn, một phương thức). Không dùng chung tiền tố giữa các module.
Mã tham chiếu phải kèm một giá trị **phân biệt giữa các lần khởi tạo CSDL** (gợi ý: ngày lập của bản ghi, đọc từ SQL Server, định dạng `yyyyMMddHHmmss`). Lý do: tệp giao dịch của cổng nằm ngoài `CineMaxDB`; tạo lại CSDL thì mã hóa đơn/đơn hàng được cấp lại từ 1, nếu mã tham chiếu chỉ có mã số thì hóa đơn mới sẽ nhận nhầm giao dịch đã thu của hóa đơn cũ cùng số.

### Luồng gọi và xử lý lại (mẫu)

Thứ tự quan trọng: **tìm giao dịch đã thu TRƯỚC khi xét trạng thái/hạn phiếu**. Nếu kiểm tra hạn trước rồi trả lỗi ngay khi phiếu đã hết hạn, khoản cổng đã thu ở lần bấm trước sẽ bị bỏ quên (không được ghi nhận, cũng không được chuyển hoàn).

1. Backend kiểm tra **quyền truy cập** phiếu (đúng người/đúng cụm) và xác định mã tham chiếu (đọc mã + ngày lập từ SQL Server).
2. Gọi `TimTheoThamChieuAsync` để tìm giao dịch đã thu.
3. **Đã có giao dịch** → dùng lại giao dịch đó, sang bước 5, **kể cả khi phiếu đã hết hạn, đã hủy do sự cố suất hoặc đã thanh toán**. Tra kết quả cũ trước khi quyết định ghi nhận hay chuyển hoàn. Không gọi cổng thu mới.
4. **Chưa có giao dịch** → kiểm tra trạng thái, hạn phiếu và **đọc tổng tiền từ SQL Server** (không giữ giao tác/khóa khi gọi cổng); phiếu không còn thu được thì dừng, không gọi cổng. Còn thu được thì gọi `ThuTienAsync(new(maThamChieu, maHoaDon, phuongThuc, tongTien))`.
5. Gọi thủ tục SQL ghi nhận với `MaGiaoDich`, `SoTienDaThu` mà cổng đã xác nhận (thủ tục khóa lại và kiểm tra lại trạng thái, hạn, số tiền). Lỗi khóa thì thử lại bằng **cùng** giao dịch, không gọi cổng thu mới.
6. Chỉ khi giao tác ghi nhận thanh toán hoặc tiếp nhận hoàn **đã COMMIT** mới `GhiKetQuaXuLyAsync(ma, true, ...)`. Mọi kết quả khác / lỗi kỹ thuật → `GhiKetQuaXuLyAsync(ma, false, maLoi)`: giao dịch giữ nguyên để xử lý lại, không tự ghi thành công, không tự mở rộng phạm vi hoàn trễ.

Xử lý lại (nút xử lý lại, tải lại trang, khởi động lại backend) = bước 1 → 2 → 3 → 5 → 6 với giao dịch đã có; không có giao dịch thì báo, không thu.

## 2. Thủ tục SQL

File SQL: `sql/quay/09_ghi_nhan_thanh_toan_cong.sql`. Chạy sau `sql/quay/00_khoi_tao_quay.sql` và `sql/00_contracts/04_cap_nhat_csdl_da_chot.sql` (bảng `HOAN_GIAO_DICH_TRE`). BV5 tại quầy (`quay.sp_XacNhanThanhToanQuay`, file 03) dùng cùng cơ chế này khi thu QR.

| Thủ tục | Dùng khi | Giao tác |
|---|---|---|
| `quay.sp_KhoaMaGiaoDich` | Khóa theo mã giao dịch. Hai thủ tục dưới tự gọi, bên gọi thường không cần gọi riêng. | Bắt buộc trong giao tác của bên gọi |
| `quay.sp_GhiNhanThanhToan` | Cổng báo **đã thu** cho một phiếu còn hạn | Bắt buộc trong giao tác của bên gọi; thủ tục không COMMIT |
| `quay.sp_TiepNhanHoanGiaoDichTre` | Cổng đã thu và phiếu đã dọn xong do hết hạn hoặc do sự cố suất chiếu của phiếu Online | Tự mở giao tác nếu chưa có; đang trong giao tác thì dùng điểm lưu, không COMMIT |

## Quy tắc chung

- **Thứ tự khóa:** mã giao dịch → `HOA_DON` → `DAT_VE`. Bên gọi **không** được khóa `HOA_DON`/`DAT_VE` trước khi gọi hai thủ tục ghi, nếu không sẽ khóa ngược thứ tự với luồng khác và dễ deadlock.
- **Chữ hoa/thường:** `gd001` và `GD001` là **cùng một giao dịch**. Cột `MaGiaoDich` so sánh không phân biệt hoa thường (collation mặc định `SQL_Latin1_General_CP1_CI_AS`). `sp_KhoaMaGiaoDich` bỏ khoảng trắng hai đầu và đổi mã sang chữ HOA trước khi khóa (vì tên khóa của `sp_getapplock` so sánh nhị phân). Mã lưu vào bảng giữ nguyên như cổng gửi.
- **Gửi lại:** cổng có thể báo lại cùng một mã nhiều lần. Thủ tục tra kết quả cũ theo mã **trước** khi xét hạn hay trạng thái phiếu, nên lần gửi lại không ghi thêm và không xuất vé lần nữa.
- **Lỗi khóa → thử lại TOÀN BỘ giao tác bằng cùng mã** (ROLLBACK rồi gọi lại):

| Số lỗi | Ý nghĩa | Thử lại? |
|---|---|---|
| 1205 | Bị chọn hủy do deadlock (khóa dòng) | Có |
| 1222 | Hết thời gian chờ khóa dòng (`LOCK_TIMEOUT 5000`) | Có |
| 51222 | Hết thời gian chờ khóa mã giao dịch (5 giây) | Có |
| 51205 | Bị chọn hủy do deadlock khi chờ khóa mã giao dịch | Có |
| 51000 | Gọi `sp_KhoaMaGiaoDich` ngoài giao tác | Không: sửa code |
| 51001 | Thiếu mã giao dịch | Không: sửa code |
| 51002 | Gọi `sp_GhiNhanThanhToan` ngoài giao tác | Không: sửa code |
| 51223 | Yêu cầu khóa bị hủy hoặc tham số sai | Không |

API quầy đã tự thử lại 3 lần với 1205, 1222, 51205 và 51222 (`QuayService.LaLoiKhoaNenThuLai`).

## `quay.sp_GhiNhanThanhToan`

| Tham số | Kiểu | Ghi chú |
|---|---|---|
| `@MaHoaDon` | `INT` | Hóa đơn của phiếu |
| `@PhuongThuc` | `NVARCHAR(20)` | `Ví điện tử`, `Thẻ` hoặc `QR` (tiền mặt không qua cổng) |
| `@SoTien` | `DECIMAL(18,2)` | Số tiền cổng **thực thu**, phải bằng `HOA_DON.TongThanhToan` |
| `@MaGiaoDich` | `VARCHAR(50)` | Mã của cổng |
| `@MaNhanVien` | `INT = NULL` | `NULL` khi khách tự trả Online |
| `@MaKetQua` | `VARCHAR(32) OUTPUT` | Xem bảng dưới |
| `@MaThanhToan` | `INT OUTPUT` | Mã thanh toán mới (OK) hoặc cũ (`DA_GHI_NHAN`) |

| `@MaKetQua` | Ý nghĩa | Bên gọi làm gì |
|---|---|---|
| `OK` | Đã ghi `THANH_TOAN` “Thành công” và `HOA_DON` → “Đã thanh toán” | Chốt phiếu, vé, ghế, món **trong cùng giao tác** rồi COMMIT |
| `DA_GHI_NHAN` | Cùng mã, cùng hóa đơn, phương thức, số tiền, đã thanh toán trước đó | COMMIT/ROLLBACK, **không** chốt vé lần nữa; trả kết quả cũ cho cổng |
| `DA_CHUYEN_HOAN` | Cùng mã, cùng dữ liệu, đã nằm trong `HOAN_GIAO_DICH_TRE` | Không xuất vé; báo cổng là khoản này đang chờ hoàn |
| `GIAO_DICH_KHONG_KHOP` | Cùng mã nhưng khác hóa đơn, phương thức hoặc số tiền | Không ghi gì; báo lỗi đối soát |
| `PHIEU_HET_HAN` | Phiếu đã tới hạn | Dọn phiếu, sau đó gọi `sp_TiepNhanHoanGiaoDichTre` |
| `PHIEU_DA_HUY` | Phiếu hoặc hóa đơn đã hủy | F3 chỉ chuyển tiếp biên nhận khi phiếu Online thực sự `Đã hủy`. Gọi `sp_TiepNhanHoanGiaoDichTre` để xác minh sự cố và tình trạng dọn |
| `PHIEU_DA_THANH_TOAN`, `SAI_SO_TIEN`, `KHONG_TIM_THAY_HOA_DON`, `DU_LIEU_KHONG_HOP_LE` | Không ghi gì | ROLLBACK |

Ví dụ:

```sql
DECLARE @Kq VARCHAR(32), @MaTT INT;
BEGIN TRANSACTION;
EXEC quay.sp_GhiNhanThanhToan @MaHoaDon = 101, @PhuongThuc = N'Ví điện tử', @SoTien = 180000,
     @MaGiaoDich = 'GD001', @MaNhanVien = NULL, @MaKetQua = @Kq OUTPUT, @MaThanhToan = @MaTT OUTPUT;
IF @Kq = 'OK'
BEGIN
    -- TV2: chốt DAT_VE, VE, ghế (rap.sp_BanGhe), món ... trong CÙNG giao tác
    COMMIT TRANSACTION;
END
ELSE ROLLBACK TRANSACTION;   -- DA_GHI_NHAN: trả @MaTT cũ cho cổng, không xuất vé lại
```

## `quay.sp_TiepNhanHoanGiaoDichTre`

Chỉ ghi `Chờ duyệt` khi hóa đơn, toàn bộ vé và đơn món nếu có đã hủy. Có hai trường hợp được tiếp nhận.

- Phiếu đã `Hết hạn` và luồng dọn đã trả ghế, hoàn kho.
- Phiếu Online chuyển sang `Đã hủy` trước khi chốt thanh toán do rạp hủy suất hoặc chuyển phòng. Đối chiếu `LICH_SU_SUAT_CHIEU` với suất, phòng của ghế trên vé và thời điểm đặt. Rạp ghi lịch sử sau khi trả ghế trong cùng giao tác xử lý sự cố. Suất chuyển phòng vẫn mở bán nên cần đối chiếu theo phòng cũ.

Job F3 dùng mã gốc và số tiền cổng đã thu, gồm cả tiền món. Khi phát lại, lấy kết quả theo mã trước khi xét điều kiện trên. Không gọi lại thao tác dọn hoặc ghi thêm `HOAN_TIEN` theo vé. TV4 phụ trách duyệt, gửi lệnh hoàn và xác nhận `Đã hoàn`.

| Tham số | Kiểu | Ghi chú |
|---|---|---|
| `@MaGiaoDich` | `VARCHAR(50)` | Mã của cổng |
| `@MaHoaDon` | `INT` | |
| `@PhuongThuc` | `NVARCHAR(20)` | `Ví điện tử`, `Thẻ` hoặc `QR` |
| `@SoTienDaThu` | `DECIMAL(18,2)` | Số tiền cổng **thực tế** đã thu, gồm cả tiền món |
| `@MaKetQua` | `VARCHAR(32) OUTPUT` | |

| `@MaKetQua` | Ý nghĩa |
|---|---|
| `OK` | Đã tạo yêu cầu “Chờ duyệt” |
| `DA_TIEP_NHAN` | Cùng mã, cùng dữ liệu, đã có yêu cầu (cổng báo lại) |
| `DA_GHI_NHAN_THANH_TOAN` | Mã này là khoản thanh toán hợp lệ, không đưa đi hoàn |
| `GIAO_DICH_KHONG_KHOP` | Cùng mã nhưng khác hóa đơn, phương thức hoặc số tiền |
| `PHIEU_CHUA_DON_XONG` | Phiếu hết hạn hoặc phát sinh sự cố nhưng chưa dọn xong. **Giữ lại thông báo của cổng** (mã, hóa đơn, phương thức, số tiền) và gọi lại sau khi phiếu đã dọn |
| `PHIEU_CON_HAN`, `PHIEU_DA_HUY`, `PHIEU_DA_THANH_TOAN` | Không nhận hoàn tự động cho phiếu còn hạn, phiếu hủy ngoài trường hợp sự cố Online nêu trên hoặc phiếu đã thanh toán |
| `KHONG_TIM_THAY_HOA_DON`, `DU_LIEU_KHONG_HOP_LE` | Dữ liệu sai |

Ví dụ (vé 90.000 + bắp nước 100.000, cổng báo thu 190.000 sau hạn):

```sql
DECLARE @Kq VARCHAR(32), @SoPhieu INT, @SoGhe INT;
-- Phiếu Online: dọn trước bằng luồng của TV2
EXEC datve.sp_DonDepGiuChoHetHan @MaDatVe = 55, @SoPhieuDaXuLy = @SoPhieu OUTPUT, @SoGheDaTra = @SoGhe OUTPUT,
     @TraVeResultSet = 0;
EXEC quay.sp_TiepNhanHoanGiaoDichTre @MaGiaoDich = 'GD002', @MaHoaDon = 102, @PhuongThuc = N'QR',
     @SoTienDaThu = 190000, @MaKetQua = @Kq OUTPUT;
-- @Kq = 'PHIEU_CHUA_DON_XONG' -> chưa ghi gì: lưu thông báo cổng lại và xử lý lại sau.
```

## BV5 tại quầy dùng chung cơ chế

API: `POST /api/quay/phieu/{hd}/thanh-toan` với body `{ "phuongThuc": "QR" }` (frontend không gửi số tiền, mã giao dịch hay trạng thái đã thu).

1. `QuayService` giữ khóa theo hóa đơn trong tiến trình (bấm hai lần / hai máy quầy đi tuần tự). Đọc phiếu theo cụm rạp (`quay.sp_DocPhieuTaiQuay`) để lấy `NgayLap`; đã có giao dịch cho `QUAY-QR-HD-<hd>-<NgayLap>` → sang bước 4.
2. `quay.sp_KiemTraTruocThuQr`: ca Bán vé đúng cụm, phiếu thuộc cụm, còn chờ thanh toán, còn hạn, phiếu Online đã có khách, có vé hợp lệ, đơn món đúng trạng thái, tổng vé + món = `TongThanhToan`. Phiếu đã tới hạn thì dọn ngay và trả `PHIEU_HET_HAN` (không thu). Cụm khác/không quyền: không trả tổng tiền.
3. Ghi trạng thái chờ bền vững bằng `ChuanBiThuAsync`, sau đó cổng giả lập thu đúng `TongThanhToan` vừa đọc.
4. `quay.sp_XacNhanThanhToanQuay @PhuongThuc = N'QR', @MaGiaoDich = <mã cổng>, @SoTienDaThu = <số cổng thu>`:
   - khóa mã giao dịch → `HOA_DON` → `DAT_VE`, lấy giờ `quay.fn_BayGio()` sau khi khóa;
   - kiểm tra **cụm rạp trước mọi kết quả** (kể cả gửi lại): cụm khác chỉ nhận `KHONG_TIM_THAY_PHIEU`, mọi cột thông tin `NULL`;
   - gọi `quay.sp_GhiNhanThanhToan` (tra mã cũ trong `THANH_TOAN` và `HOAN_GIAO_DICH_TRE` trước khi xét hạn; kiểm tra số tiền): `DA_GHI_NHAN` → API trả 200 với `MaThanhToan` cũ, không xuất vé lại; `DA_CHUYEN_HOAN`; `GIAO_DICH_KHONG_KHOP`; `SAI_SO_TIEN`;
   - OK: xuất **đủ** vé `Chưa xuất`, bán **đủ** ghế (`rap.sp_BanGhe`), chốt đơn món `Chờ thanh toán` (không trừ kho lần hai), kiểm tra tổng; lỗi bất kỳ (`PHIEU_KHONG_CO_VE_HOP_LE`, mã lỗi bán ghế, `DON_MON_KHONG_HOP_LE`, `TONG_TIEN_KHONG_KHOP`) → ROLLBACK toàn bộ;
   - phiếu đã tới hạn: dọn (`quay.sp_DonPhieuQuaHan`: Quầy → `quay.sp_XuLyHuyPhieu`, Online → `datve.sp_DonDepGiuChoHetHan`), dọn **xong** mới `sp_TiepNhanHoanGiaoDichTre` với `@SoTienDaThu` (cột `KetQuaHoan`), COMMIT phần dọn; dọn thất bại (`TRA_GHE_THAT_BAI`, `HOAN_KHO_THAT_BAI`) → chưa ghi hoàn.
   - Kết quả: `MaKetQua, MaHoaDon, MaThanhToan, TongThanhToan, TienThoi, ChiTiet, MaGiaoDich, KetQuaHoan`.
5. Chỉ `OK`, `DA_GHI_NHAN`, `DA_CHUYEN_HOAN`, `PHIEU_HET_HAN` + `KetQuaHoan` `OK`/`DA_TIEP_NHAN` mới đánh dấu giao dịch cổng là xử lý xong. Còn lại (lỗi kỹ thuật, `TRA_GHE_THAT_BAI`, `SAI_SO_TIEN`, `PHIEU_DA_HUY`…) → giao dịch **chờ xử lý**: API trả lỗi kèm `giaoDichChoXuLy`, `maGiaoDich`, `soTienDaThu`; màn hình hiện nút **Xử lý lại giao dịch** (`POST /api/quay/phieu/{hd}/xu-ly-lai-giao-dich`, không thu mới). Trong lúc chờ, thu tiền mặt / thêm món / hủy phiếu của hóa đơn đó bị chặn (`CO_GIAO_DICH_QR_CHO_XU_LY`).

Tiền mặt không qua cổng: `@SoTienKhachDua` như cũ, `@MaGiaoDich`/`@SoTienDaThu` bị bỏ qua.

Kiểm thử: `app/backend/Tests/CineMax.UnitTests/ThanhToan/CongThanhToanGiaLapTests.cs`, `Quay/QuayServiceQrTests.cs`; SQL: `app/backend/Tests/CineMax.IntegrationTests/Quay/ghi-nhan-thanh-toan.*` và `thanh-toan-qr-quay.*` (hai kết nối đồng thời: chờ khóa mã viết HOA/thường, hai lần bấm QR cùng mã, QR + tiền mặt cùng lúc, hai mã khác nhau cùng hóa đơn). Chạy trên máy không có Docker: đặt `CINEMAX_TEST_SQL_DB` là một database **thử** riêng (tên chứa `test`, không phải `CineMaxDB`), xem `Quay/quay-sql.mjs`.
