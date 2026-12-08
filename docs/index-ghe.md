# Chỉ mục cho truy vấn nóng của ghế (TV1)

## Truy vấn nào đã có chỉ mục

| Truy vấn | Chỉ mục dùng được | Cần thêm |
|---|---|---|
| Sơ đồ ghế của một suất (`rap.vw_SoDoGhe`) | `PK_TRANG_THAI_GHE (MaSuatChieu, MaGhe)` | Không |
| Ghế của một phòng | `UQ_GHE_ViTri (MaPhong, Hang, Cot)` | Không |
| Kiểm tra trùng lịch của một phòng | `UQ_SUAT_CHIEU_Phong_BatDau (MaPhong, ThoiGianBatDau)` | Không |
| Một ghế trên mọi suất (báo hỏng, sửa xong ghế) | Không có: khóa chính bắt đầu bằng `MaSuatChieu` | **Có** |

## Chỉ mục thêm mới

```sql
CREATE INDEX IX_TRANG_THAI_GHE_MaGhe ON dbo.TRANG_THAI_GHE (MaGhe) INCLUDE (TrangThaiGhe);
```

## Kết quả đo

Script [do_index_ghe.sql](../sql/rap/do_index_ghe.sql): 3.000 suất chia đều cho 3 phòng, 48.000 dòng `TRANG_THAI_GHE`, đếm số suất mà một ghế còn trống. SQL Server 2022.

| Trường hợp | Logical reads |
|---|---|
| Quét khóa chính (không dùng chỉ mục mới) | 109 |
| Dùng `IX_TRANG_THAI_GHE_MaGhe` | 3 |

## Vì sao có `INCLUDE`

Bản thử đầu chỉ đánh chỉ mục trên `MaGhe`. Khi đó mỗi dòng tìm được phải quay lại khóa chính để lấy `TrangThaiGhe`, tốn hơn quét cả bảng, nên SQL Server bỏ qua chỉ mục (đo được vẫn 109 lượt đọc).

## Đánh đổi

Chỉ mục chứa `TrangThaiGhe` nên mỗi lần giữ, bán hoặc trả ghế phải ghi thêm vào chỉ mục. Đổi lại, thao tác bảo trì ghế không phải quét cả bảng, vốn lớn dần theo số suất chiếu. Chi phí ghi thêm chưa được đo.
