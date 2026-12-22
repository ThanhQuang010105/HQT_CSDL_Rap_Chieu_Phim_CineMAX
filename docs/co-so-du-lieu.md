# CineMaxDB · SQL Server 2022

[README](../README.md) · [Kiến trúc](kien-truc.md) · [Chạy demo](chay-demo.md) · [Kiểm thử](kiem-thu.md)

## Các bảng chính

Sơ đồ dưới đây lược bớt bảng phụ. Mũi tên đi từ bảng chứa khóa ngoại đến bảng được tham chiếu.

```mermaid
flowchart LR
    PHONG_CHIEU --> CUM_RAP
    GHE --> PHONG_CHIEU
    SUAT_CHIEU --> PHONG_CHIEU
    SUAT_CHIEU --> PHIM
    SUAT_CHIEU --> BANG_GIA
    TRANG_THAI_GHE --> SUAT_CHIEU
    TRANG_THAI_GHE --> GHE
    VE --> TRANG_THAI_GHE
    VE --> DAT_VE
    DAT_VE --> HOA_DON
    DAT_VE --> KHACH_HANG
    DON_HANG_DICH_VU --> HOA_DON
    DON_HANG_DICH_VU --> CUM_RAP
    TON_KHO --> CUM_RAP
    TON_KHO --> SAN_PHAM
```

`GHE` mô tả vị trí trong phòng. `TRANG_THAI_GHE` gắn vị trí với một suất cụ thể. Nhờ vậy cùng một ghế có thể đã bán ở suất chiều và còn trống ở suất tối. Xem [chỉ mục ghế](index-ghe.md).

Đa số bảng nằm trong `dbo`. Schema `datve` còn có `PHIEN_PHIEU_VANG_LAI`, `DON_MON_ONLINE`, `EMAIL_VE` và `EMAIL_DON_MON`. Nhân sự dùng `NHAN_VIEN`, `PHAN_CONG_CA`, `CHAM_CONG`, `LICH_SU_MUC_LUONG` và `KY_LUONG`. Kho đối chiếu `TON_KHO`, `BIEN_DONG_KHO` và đơn chưa giao.

## Stored procedure

Bản demo hiện có 180 thủ tục. Mỗi dòng liệt kê một số thủ tục tiêu biểu trong schema tương ứng.

| Schema | Số lượng | Thủ tục và nhiệm vụ |
|---|---:|---|
| [dbo](../sql/00_contracts) | 25 | `sp_DocBannerCongKhai`, `sp_LuuPhimQuanTri`, `sp_DocCumRapQuanTri` quản lý danh mục chung |
| [rap](../sql/rap) | 26 | `sp_TaoSuatChieu`, `sp_GiuGhe`, `sp_BanGhe`, `sp_TraGhe` điều khiển lịch và trạng thái ghế |
| [datve](../sql/datve) | 41 | `sp_TaoPhieuDat`, `sp_ThemMonKemVeOnline`, `sp_ChotThanhToanOnline`, `sp_TaoDonMonOnline`, `sp_ChotDonMonOnline` xử lý mua trực tuyến |
| [quay](../sql/quay) | 36 | `sp_LapPhieuTaiQuay`, `sp_GhiNhanThanhToan`, `sp_TiepNhanHoanGiaoDichTre`, `sp_QuanTriHoanTre`, `sp_XacNhanHoanTre` quản lý thu và hoàn |
| [dv](../sql/dv) | 52 | `sp_TaoDonDichVu`, `sp_LuuKiemKe`, `sp_XuLyGiaoMon`, `sp_BaoCaoDoanhThu`, `sp_LuongQuanLy` phục vụ dịch vụ, kho, báo cáo và nhân sự |

## Bảy trigger

| Bảng | Trigger | Tác dụng |
|---|---|---|
| `SUAT_CHIEU`, `VE`, `DON_HANG_DICH_VU` | [tr_CumRap_MoBan, tr_CumRap_DatVe, tr_CumRap_DonDichVu](../sql/rap/14_trang_thai_cum_rap.sql) | Kiểm soát mở bán, tạo vé và đơn dịch vụ khi rạp ngừng hoạt động |
| `DAT_VE` | [trg_DAT_VE_EmailVe](../sql/datve/20_email_ve_dien_tu.sql) | Đưa vé đủ điều kiện vào hàng đợi email |
| `DON_HANG_DICH_VU` | [trg_DON_HANG_DICH_VU_EmailOnline](../sql/datve/21_email_don_mon_online.sql) | Đưa xác nhận đơn món online vào hàng đợi email |
| `DON_HANG_DICH_VU` | [tr_DonMon_Giao_DoiPhienBanKho](../sql/dv/09_kiem_ke.sql) | Đổi phiên bản tồn kho khi giao món để nhận biết lần kiểm kê đã cũ |
| `NHAN_VIEN` | [trg_NHAN_VIEN_LichSuMucLuong](../sql/dv/27_lich_su_muc_luong.sql) | Lưu lịch sử mức lương để tính đúng theo kỳ |

Chạy trong `CineMaxDB` để đối chiếu bản đang dùng.

```sql
SELECT SCHEMA_NAME(schema_id) AS TenSchema, COUNT(*) AS SoThuTuc
FROM sys.procedures WHERE is_ms_shipped = 0
GROUP BY schema_id ORDER BY TenSchema;

SELECT OBJECT_NAME(parent_id) AS TenBang, name AS TenTrigger, is_disabled
FROM sys.triggers WHERE parent_class = 1
ORDER BY TenBang, TenTrigger;
```

## Khởi tạo, nâng cấp và seed

1. [Tạo CineMaxDB](../sql/00_contracts/00_create_database.sql) trước khi cài bảng và thủ tục. Các script điều phối dùng cú pháp `:r` của sqlcmd. Compose đã mount hoặc đóng gói tệp đúng đường dẫn.
2. **Compose phát triển** chạy [docker-init.sql](../sql/docker-init.sql) cho database trống. Nếu có bảng, nó chạy [docker-upgrade.sql](../sql/docker-upgrade.sql), [f1_han_muc.sql](../sql/datve/nang-cap/f1_han_muc.sql) và [f5.sql](../sql/datve/nang-cap/f5.sql). Sao lưu dữ liệu cũ trước khi nâng cấp.
3. **Docker demo** dùng [init.sql](../docker/init.sql) trên database trống. [catalog.py](../docker/catalog.py) tạo danh mục khi build. [operations.sql](../docker/operations.sql) chuẩn bị dữ liệu vận hành. [schedule.sql](../docker/schedule.sql) bổ sung lịch đến 7 ngày tới và gọi [history.sql](../docker/history.sql) một lần khi cài mới hoặc nâng cấp dữ liệu demo lên phiên bản 3.
4. Khi chạy lại bản demo, `dbo.DEMO_CINEMAX` lưu mốc ngày đã lập lịch. Container nâng cấp schema và bổ sung lịch còn thiếu. Nếu database đã có bảng nhưng thiếu dấu hiệu demo, quá trình seed sẽ dừng.

### Dữ liệu ban đầu

- 3 cụm rạp, 9 phòng, 735 ghế. Lịch ban đầu có tối đa 2.412 suất từ 59 ngày trước đến 7 ngày sau ngày khởi tạo. Lịch sử bán chỉ dùng suất đã bắt đầu theo giờ Việt Nam. Ngày hiện tại có thể chưa có giao dịch nếu khởi tạo trước suất đầu tiên.
- Báo cáo lấy số liệu từ hóa đơn, thanh toán, vé và chi tiết món. Số khách thay đổi theo rạp, phim, khung giờ và ngày trong tuần. Có cả vé online, vé tại quầy, món kèm vé và đơn dịch vụ riêng. Mỗi tuần có lượng nhập bù đúng số sản phẩm đã tiêu thụ trong lịch sử mẫu, kể cả thành phần combo, để giữ nguyên tồn hiện tại.
- Phiên bản 3 mở rộng ngày công bố và khai thác của một số phim mẫu để đủ lịch sử hai kỳ 30 ngày. Dữ liệu được ghi trong cùng giao tác với mốc phiên bản. Các lần chạy sau chỉ bổ sung lịch, không tự phát sinh doanh thu, gửi thư hay gọi cổng thanh toán.
- 40 phim có poster từ bản xuất TMDB, 13 sản phẩm và 3 combo có ảnh từ danh mục CineStar. Hai banner CineMax và ba ảnh minh họa rạp được đóng gói riêng.
- Tài khoản, nhân sự, ca làm, kho, giá mẫu, lịch chiếu và giao dịch phục vụ trình diễn. Tên và địa chỉ rạp, phân loại tuổi bổ sung và lịch công bố phim là dữ liệu mô phỏng.

[Công cụ nhập ảnh dịch vụ lên R2](../scripts/seed/README.md) và [bộ rạp trình diễn thủ công](../sql/demo/README.md) là hai công cụ riêng. Khi chạy Compose demo, không cần chạy thêm các công cụ này.

## Đọc theo nghiệp vụ

[Rạp và tài khoản](van-hanh-rap.md) · [Đặt vé](van-hanh-dat-ve.md) · [Tại quầy](van-hanh-quay.md) · [Dịch vụ](van-hanh-dich-vu.md) · [Kiểm kê đơn chưa giao](kiem-ke-hang-chua-giao.md) · [Nhân sự](van-hanh-nhan-su.md) · [Phân quyền lương](chan-quan-ly-tu-sua-luong.md)
