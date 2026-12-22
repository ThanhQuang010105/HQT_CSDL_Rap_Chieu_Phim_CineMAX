# Quy ước CSDL và stored procedure – CineMax

**Trạng thái: bản đề xuất, chờ nhóm thống nhất.** Mục 3 cho phép ghi trực tiếp vào bảng thường của người khác, khác với nguyên tắc 1 của kế hoạch v1.3. Nhóm chốt xong thì cập nhật kế hoạch cho khớp.

Các SP ở mục 5 là tên dự kiến, nhiều SP chưa được viết.

## 1. Tổ chức CSDL

| Thành phần | Đặt ở đâu | Ví dụ |
|---|---|---|
| Bảng (32 bảng theo ERD và `TEP_ANH`) | Schema `dbo` | `dbo.HOA_DON`, `dbo.TON_KHO` |
| Stored procedure, function, view, table type | Schema của **người viết** | `rap.sp_GiuGhe`, `datve.sp_TaoPhieuDat`, `quay.sp_LapHoaDon`, `dv.sp_TaoDonDichVu` |
| SP demo tranh chấp | Schema của người phụ trách kịch bản, hậu tố `_Loi` / `_Fix` | `rap.sp_DemoDirtyRead_T1_Loi`, `rap.sp_DemoDirtyRead_T2_Fix` |
| SP reset dữ liệu demo | Như trên, tiền tố `sp_ResetDemo` | `dv.sp_ResetDemoLostUpdate` |

| Schema | Người viết |
|---|---|
| `rap` | TV1 |
| `datve` | TV2 |
| `quay` | TV3 |
| `dv` | TV4 |

Tiền tố schema chỉ cho biết **ai viết SP**. Nó không quyết định SP được ghi vào bảng nào. Quyền ghi theo mục 3.

## 2. Người giữ bảng và bảng nóng

Người giữ bảng chịu trách nhiệm về cấu trúc, ràng buộc, dữ liệu mẫu và review mọi thay đổi trên bảng đó.
**Bảng nóng** là bảng mà 5 kịch bản tranh chấp dựa vào. Bảng nóng có thêm quy tắc riêng ở mục 3 và mục 4.

| Người giữ | Bảng nóng | Bảng thường |
|---|---|---|
| TV1 | `TRANG_THAI_GHE`, `SUAT_CHIEU` | `CUM_RAP`, `PHONG_CHIEU`, `GHE`, `PHIM`, `BANG_GIA`, `LICH_SU_SUAT_CHIEU`, `BAO_TRI_GHE`, `BAO_TRI_PHONG` |
| TV2 | `DAT_VE`, `VE`, `KHACH_HANG` | `HOAN_TIEN` |
| TV3 | `HOA_DON`, `THANH_TOAN`, `LOAI_THE` | `THE_UU_DAI`, `LICH_SU_TY_LE_GIAM` |
| TV4 | `TON_KHO` | `SAN_PHAM`, `COMBO`, `CHI_TIET_COMBO`, `BIEN_DONG_KHO`, `DON_HANG_DICH_VU`, `CHI_TIET_DON_HANG`, `HOA_HONG`, `NHAN_VIEN`, `CA_LAM`, `PHAN_CONG_CA`, `DON_NGHI_PHEP`, `THAM_SO_HE_THONG`, `TEP_ANH` |

## 3. Quy tắc đọc và ghi

1. **Đọc (`SELECT`)**: được đọc mọi bảng. **Không dùng `NOLOCK` hoặc `READ UNCOMMITTED`**, trừ trong SP demo có hậu tố `_Loi`.
2. **Ghi bảng thường**: ai làm chức năng nào thì tự viết SP cho chức năng đó, kể cả khi SP ghi vào bảng của người khác. Ghi rõ trong mô tả PR là SP ghi vào bảng nào, và nhờ người giữ bảng review.
3. **Ghi bảng nóng**: chỉ ghi qua SP đã chốt ở mục 5. SP của người khác muốn thay đổi bảng nóng thì **gọi** các SP này, không `INSERT`/`UPDATE`/`DELETE` trực tiếp.
4. **Sửa cấu trúc bảng** (thêm cột, thêm bảng, đổi ràng buộc): viết file migration trong `sql/00_contracts`, tạo PR, người giữ bảng và nhóm trưởng duyệt, cập nhật ERD.

## 4. Quy tắc khóa trên bảng nóng

Mỗi kịch bản chỉ được sửa triệt để khi **mọi** SP đụng vào bảng nóng đó cùng theo một quy tắc.

| Kịch bản | Bảng nóng | Quy tắc bắt buộc |
|---|---|---|
| Dirty Read (TV1) | `TRANG_THAI_GHE`, `SUAT_CHIEU` | Đọc ở mức `READ COMMITTED` trở lên, không `NOLOCK`. Đổi trạng thái ghế chỉ qua `sp_GiuGhe`, `sp_BanGhe`, `sp_TraGhe` |
| Phantom Read (TV2) | `DAT_VE`, `VE`, `KHACH_HANG` | Thêm vé chỉ qua `sp_TaoPhieuDat`. Đếm vé bằng `WITH (UPDLOCK, HOLDLOCK)` trên `DAT_VE` theo `MaKhachHang`, có index `DAT_VE(MaKhachHang)`. Mỗi lần đặt tạo một phiếu `DAT_VE` mới |
| Unrepeatable Read (TV3) | `LOAI_THE` | Đổi tỷ lệ chỉ qua `sp_CapNhatTyLeGiam`. Giao tác lập phiếu dùng `REPEATABLE READ` hoặc đọc mức giảm đúng một lần |
| Deadlock (TV3) | `HOA_DON`, `DAT_VE` | Luôn khóa `HOA_DON` trước, `DAT_VE` sau. Bắt lỗi 1205 và thử lại. Job tự hủy phiếu đặt `SET DEADLOCK_PRIORITY LOW` |
| Lost Update (TV4) | `TON_KHO` | Đọc rồi ghi thì dùng `WITH (UPDLOCK)`, hoặc một câu `UPDATE … SET SoLuongTon = SoLuongTon - @n WHERE SoLuongTon >= @n` và kiểm tra `@@ROWCOUNT`. Trừ nhiều món theo thứ tự `MaSanPham` |

## 5. Hợp đồng SP trên bảng nóng

Chốt tên, tham số và mã kết quả trước khi người khác gọi. Đổi tham số phải báo nhóm.

| SP | Chủ | Người gọi | Ghi vào |
|---|---|---|---|
| `rap.sp_GiuGhe`, `rap.sp_BanGhe`, `rap.sp_TraGhe` | TV1 | TV2, TV3, job | `TRANG_THAI_GHE` |
| `datve.sp_TaoPhieuDat` | TV2 | TV2, TV3 | `DAT_VE`, `VE` |
| `datve.sp_CapNhatTrangThaiDatVe` | TV2 | TV3, job | `DAT_VE`, `VE` |
| `datve.sp_HuyVeTheoSuat` | TV2 | TV1 | `DAT_VE`, `VE` |
| `quay.sp_LapHoaDon`, `quay.sp_ChotTienVe`, `quay.sp_CapNhatTienMon`, `quay.sp_GhiNhanThanhToan` | TV3 | TV2, TV4 | `HOA_DON`, `THANH_TOAN` |
| `quay.sp_ThanhToanDonMon` | TV3 | TV2, TV4 | `HOA_DON`, `THANH_TOAN` |
| `quay.sp_CapNhatTyLeGiam` | TV3 | Màn Quản lý | `LOAI_THE`, `LICH_SU_TY_LE_GIAM` |
| `dv.sp_TaoDonDichVu` (kiểm tra và trừ kho, gồm combo) | TV4 | TV2, TV3 | `TON_KHO` và các bảng đơn dịch vụ |
| `dv.sp_HuyPhieuDichVu` (hoàn kho) | TV4 | TV4, TV3 | `TON_KHO` và các bảng đơn dịch vụ |

**Còn nợ:** `sql/dv/04_thanh_toan_va_giao_mon.sql` đang `INSERT` trực tiếp vào `HOA_DON` và `THANH_TOAN`. TV4 chuyển sang gọi SP của TV3 khi SP đó có.

### Hợp đồng bổ sung trong PR F2 (cần TV3 review)

`sql/quay/08_hop_dong_hoa_don_online.sql` bổ sung hai SP nội bộ, không đổi quyền/API tại quầy:

- `quay.sp_CapNhatTienMonOnline(@MaDatVe, @MaHoaDon, @TienMon, @MaKetQua OUTPUT)`: cộng tiền món vào hóa đơn Online đang chờ thu, giữ nguyên giảm vé, kiểm tra tràn số.
- `quay.sp_HuyHoaDonOnline(@MaDatVe, @MaHoaDon, @MaKetQua OUTPUT)`: hủy hóa đơn Online khi phiếu đã hủy/hết hạn; từ chối hóa đơn đã thanh toán.

TV2 gọi trong giao tác đang giữ khóa hóa đơn/phiếu; cả hai hỗ trợ giao tác lồng nhau, không commit giao tác ngoài và lọc Online ở câu khóa/cập nhật. GT2 và luồng dọn/hủy Online không UPDATE HOA_DON trực tiếp. Đây là phạm vi bổ sung cụ thể của PR; các tên SP dự kiến ở bảng trên không được coi là đã tồn tại.

## 6. Chuẩn viết SP

- `CREATE OR ALTER`, chạy lại nhiều lần không lỗi. Type, bảng và index bọc trong `IF … IS NULL`.
- Đầu SP: `SET NOCOUNT ON; SET XACT_ABORT ON;`.
- Chỉ tự mở giao tác khi `@@TRANCOUNT = 0`. Nếu được gọi trong giao tác của người khác thì để bên gọi commit hoặc rollback.
- Lỗi nghiệp vụ trả về cột `MaKetQua` (ví dụ `OK`, `KHONG_DU_TON`, `GHE_DA_CO_NGUOI`). Chỉ dùng `THROW` cho lỗi hệ thống.
- Tham chiếu bảng luôn ghi `dbo.TEN_BANG`.
- File mới phải được thêm vào `sql/docker-init.sql` theo đúng thứ tự phụ thuộc.

## 7. Checklist khi review PR có SQL

- [ ] SP nằm đúng schema của người viết.
- [ ] Có ghi vào bảng nóng của người khác không? Nếu có, phải đổi sang gọi SP ở mục 5.
- [ ] Có dùng `NOLOCK` hoặc `READ UNCOMMITTED` ngoài SP `_Loi` không?
- [ ] Thứ tự khóa và cách đếm, trừ có đúng mục 4 không?
- [ ] Script chạy lại được và đã thêm vào `docker-init.sql`?
- [ ] Có sửa cấu trúc bảng không? Nếu có, đã cập nhật ERD và được người giữ bảng duyệt chưa?
