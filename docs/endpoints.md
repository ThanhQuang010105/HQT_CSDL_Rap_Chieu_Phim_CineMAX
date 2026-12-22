# Danh sách endpoint theo controller

[Hướng dẫn API](api.md) · [README](../README.md)

Trích từ [OpenAPI v1](http://127.0.0.1:5090/swagger/v1/swagger.json) của bản Development. Có 37 nhóm, 165 đường dẫn và 187 thao tác. Cột cuối ghi tên tham số truy vấn, kiểu JSON hoặc kiểu dữ liệu tải lên nếu có. Xem Swagger để biết trường bắt buộc, định dạng và phản hồi của phiên bản đang chạy.

[Auth](#auth) · [BangGia](#banggia) · [Banner](#banner) · [BannerCongKhai](#bannercongkhai) · [BaoCaoDoanhThu](#baocaodoanhthu) · [BaoTriGhe](#baotrighe) · [ComboQuanLy](#comboquanly) · [CumRap](#cumrap) · [DanhMucKhach](#danhmuckhach) · [DanhMucPhim](#danhmucphim) · [DanhMucQuanLy](#danhmucquanly) · [DatVe](#datve) · [Demo](#demo) · [DichVuKemVe](#dichvukemve) · [DoiMatKhau](#doimatkhau) · [DonMonOnline](#donmononline) · [HoSoKhach](#hosokhach) · [HuyPhieuOnline](#huyphieuonline) · [HuyVe](#huyve) · [Kho](#kho) · [LichChieu](#lichchieu) · [LuongQuanLy](#luongquanly) · [NghiPhep](#nghiphep) · [NhanSu](#nhansu) · [PhieuDichVu](#phieudichvu) · [PhimCongKhai](#phimcongkhai) · [PhimTaiRap](#phimtairap) · [PhongChieu](#phongchieu) · [QuanTriHoanTre](#quantrihoantre) · [Quay](#quay) · [Rap](#rap) · [TaiKhoanNhanVien](#taikhoannhanvien) · [TepAnh](#tepanh) · [ThamSo](#thamso) · [ThanhToanOnline](#thanhtoanonline) · [TraCuuHoan](#tracuuhoan) · [UuDai](#uudai)

## Auth

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/auth/ping` |  |
| `POST` | `/api/auth/nhan-vien/login` | `DangNhapRequest` |
| `POST` | `/api/auth/logout` |  |
| `GET` | `/api/auth/me` |  |
| `POST` | `/api/auth/khach-hang/login` | `DangNhapRequest` |
| `POST` | `/api/auth/khach-hang/logout` |  |
| `GET` | `/api/auth/khach-hang/me` |  |

## BangGia

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/rap/bang-gia` |  |
| `POST` | `/api/rap/bang-gia` | `ThemBangGiaRequest` |
| `POST` | `/api/rap/bang-gia/{maGia}/ket-thuc` | `KetThucBangGiaRequest` |

## Banner

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/quan-tri/banner` |  |
| `PUT` | `/api/quan-tri/banner/{ma}` | `BannerRequest` |

## BannerCongKhai

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/banner` |  |

## BaoCaoDoanhThu

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/bao-cao/doanh-thu` | `tuNgay`, `denNgay`, `maCumRap`, `kemXepHang` |

## BaoTriGhe

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/rap/bao-tri-ghe` |  |
| `GET` | `/api/rap/bao-tri-ghe/{maGhe}` |  |
| `POST` | `/api/rap/bao-tri-ghe/{maGhe}` | `BaoHongGheRequest` |
| `PUT` | `/api/rap/bao-tri-ghe/{maGhe}/mo-ta` | `BaoHongGheRequest` |
| `POST` | `/api/rap/bao-tri-ghe/{maGhe}/hoan-tat` |  |

## ComboQuanLy

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/dichvu/quan-ly/danh-muc/combo` | `tuKhoa`, `trangThai` |
| `POST` | `/api/dichvu/quan-ly/danh-muc/combo` | `LuuComboRequest` |
| `GET` | `/api/dichvu/quan-ly/danh-muc/combo/{maCombo}` |  |
| `PUT` | `/api/dichvu/quan-ly/danh-muc/combo/{maCombo}` | `LuuComboRequest` |
| `PATCH` | `/api/dichvu/quan-ly/danh-muc/combo/{maCombo}/trang-thai` | `DoiTrangThaiComboRequest` |

## CumRap

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/quan-tri/cum-rap` |  |
| `POST` | `/api/quan-tri/cum-rap` | `CumRapRequest` |
| `GET` | `/api/quan-tri/cum-rap/quan-ly` |  |
| `GET` | `/api/quan-tri/cum-rap/{ma}` |  |
| `PUT` | `/api/quan-tri/cum-rap/{ma}` | `CumRapRequest` |
| `PUT` | `/api/quan-tri/cum-rap/{ma}/trang-thai` | `TrangThaiCumRapRequest` |
| `DELETE` | `/api/quan-tri/cum-rap/{ma}/anh` | `PhienBanCumRapRequest` |
| `POST` | `/api/quan-tri/cum-rap/{ma}/phong` | `TaoPhongQuanTriRequest` |
| `DELETE` | `/api/quan-tri/cum-rap/{ma}/phong/{phong}` | `XoaPhongQuanTriRequest` |

## DanhMucKhach

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/datve/phim` |  |
| `GET` | `/api/datve/phim/{maPhim}` |  |
| `GET` | `/api/datve/mon-rieng/rap` |  |
| `GET` | `/api/datve/rap/{maCumRap}` |  |
| `GET` | `/api/datve/mon-rieng/rap/{maCumRap}` |  |

## DanhMucPhim

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/quan-tri/phim` | `tim`, `suDung`, `congBo`, `tuoi`, `sapXep`, `trang`, `coTrang`, `luuTru`, `tuNgay`, `denNgay` |
| `POST` | `/api/quan-tri/phim` | `LuuPhimRequest` |
| `GET` | `/api/quan-tri/phim/de-xuat-luu-tru` | `tim`, `trang`, `coTrang` |
| `POST` | `/api/quan-tri/phim/luu-tru/{tacVu}` | `LuuTruPhimRequest` |
| `GET` | `/api/quan-tri/phim/{ma}` |  |
| `PUT` | `/api/quan-tri/phim/{ma}` | `LuuPhimRequest` |
| `GET` | `/api/quan-tri/phim/{ma}/anh-huong` |  |
| `PUT` | `/api/quan-tri/phim/{ma}/su-dung` | `SuDungPhimRequest` |
| `PUT` | `/api/quan-tri/phim/{ma}/cong-bo` | `CongBoPhimRequest` |

## DanhMucQuanLy

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/dichvu/quan-ly/danh-muc/san-pham` | `tuKhoa`, `loaiSanPham`, `trangThai` |
| `POST` | `/api/dichvu/quan-ly/danh-muc/san-pham` | `LuuSanPhamRequest` |
| `PUT` | `/api/dichvu/quan-ly/danh-muc/san-pham/{maSanPham}` | `LuuSanPhamRequest` |
| `PATCH` | `/api/dichvu/quan-ly/danh-muc/san-pham/{maSanPham}/trang-thai` | `DoiTrangThaiSanPhamRequest` |

## DatVe

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/datve/ping` |  |
| `GET` | `/api/datve/suat-chieu` | `maCumRap`, `maPhim` |
| `GET` | `/api/datve/suat-chieu/{maSuatChieu}/so-do-ghe` |  |
| `GET` | `/api/datve/the-uu-dai` |  |
| `POST` | `/api/datve/phieu` | `TaoPhieuDatRequest` |
| `PUT` | `/api/datve/phieu/{maDatVe}/ghe/{maGhe}` | `CapNhatGheGiuRequest` |
| `PUT` | `/api/datve/phieu/{maDatVe}/khach-vang-lai` | `CapNhatKhachVangLaiRequest` |
| `GET` | `/api/datve/phieu/dang-giu` |  |
| `POST` | `/api/datve/phieu/{maDatVe}/tra-cuu-ve` | `TraCuuVeVangLaiRequest` |
| `GET` | `/api/datve/phieu/{maDatVe}` | `yeuCauDangNhap` |

## Demo

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/demo/ping` |  |

## DichVuKemVe

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/datve/suat-chieu/{maSuatChieu}/dich-vu` |  |
| `POST` | `/api/datve/phieu/{maDatVe}/dich-vu` | `ThemMonKemVeRequest` |

## DoiMatKhau

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/auth/nhan-vien/mat-khau/chinh-sach` |  |
| `PUT` | `/api/auth/nhan-vien/mat-khau` | `DoiMatKhauRequest` |

## DonMonOnline

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `POST` | `/api/datve/mon-rieng/phien` |  |
| `GET` | `/api/datve/mon-rieng` |  |
| `POST` | `/api/datve/mon-rieng` | `TaoDonMonOnlineRequest` |
| `GET` | `/api/datve/mon-rieng/{id}` |  |
| `POST` | `/api/datve/mon-rieng/{id}/huy` |  |
| `PUT` | `/api/datve/mon-rieng/{id}/khach-vang-lai` | `CapNhatKhachVangLaiRequest` |
| `POST` | `/api/datve/mon-rieng/{id}/thanh-toan` | `ThanhToanOnlineRequest` |

## HoSoKhach

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `POST` | `/api/auth/khach-hang/otp` | `YeuCauMa` |
| `POST` | `/api/auth/khach-hang/dang-ky` | `HoSoKhach` |
| `PUT` | `/api/auth/khach-hang/ho-so` | `HoSoKhach` |
| `POST` | `/api/auth/khach-hang/doi-mat-khau` | `MatKhauKhach` |
| `POST` | `/api/auth/khach-hang/quen-mat-khau` | `MatKhauKhach` |

## HuyPhieuOnline

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `POST` | `/api/datve/phieu/{maDatVe}/huy` | `HuyPhieuOnlineRequest` |

## HuyVe

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `POST` | `/api/datve/phieu/{maDatVe}/huy-ve/xem-truoc` | `HuyVeRequest` |
| `POST` | `/api/datve/phieu/{maDatVe}/huy-ve` | `HuyVeRequest` |

## Kho

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/dichvu/kho/kiem-ke` |  |
| `POST` | `/api/dichvu/kho/kiem-ke` | `LuuKiemKeRequest` |
| `GET` | `/api/dichvu/kho/ton-hien-tai` |  |
| `GET` | `/api/dichvu/kho/nhap-dau-ky` |  |
| `POST` | `/api/dichvu/kho/nhap-dau-ky` | `NhapTonDauKyRequest` |
| `PATCH` | `/api/dichvu/kho/san-pham/{maSanPham}/muc-ton-toi-thieu` | `CapNhatMucTonToiThieuRequest` |

## LichChieu

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/rap/lich-chieu/du-lieu` | `ngay` |
| `GET` | `/api/rap/lich-chieu` | `ngay` |
| `POST` | `/api/rap/lich-chieu` | `TaoSuatChieuRequest` |
| `GET` | `/api/rap/lich-chieu/su-co` |  |
| `POST` | `/api/rap/lich-chieu/{maSuatChieu}/huy` | `HuySuatRequest` |
| `POST` | `/api/rap/lich-chieu/{maSuatChieu}/chuyen-phong` | `ChuyenPhongRequest` |

## LuongQuanLy

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/quan-tri/tai-khoan-nhan-vien/{maNhanVien}/luong` |  |
| `PUT` | `/api/quan-tri/tai-khoan-nhan-vien/{maNhanVien}/luong` | `SuaLuongQuanLyRequest` |

## NghiPhep

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/nghi-phep` |  |
| `POST` | `/api/nghi-phep` | `GuiDonNghiPhepRequest` |
| `POST` | `/api/nghi-phep/{maDonNghiPhep}/thu-hoi` |  |

## NhanSu

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/nhan-su/nhan-vien` | `tuKhoa`, `loaiNV`, `trangThai` |
| `POST` | `/api/nhan-su/nhan-vien` | `LuuHoSoNhanVienRequest` |
| `GET` | `/api/nhan-su/nhan-vien/{maNhanVien}` |  |
| `PUT` | `/api/nhan-su/nhan-vien/{maNhanVien}` | `LuuHoSoNhanVienRequest` |
| `GET` | `/api/nhan-su/phan-ca` | `tuNgay` |
| `GET` | `/api/nhan-su/cham-cong` | `ngayLam` |
| `PUT` | `/api/nhan-su/cham-cong/{maPhanCong}/xac-nhan` | `XacNhanChamCongRequest` |
| `PUT` | `/api/nhan-su/cham-cong/{ngayLam}/{maCa}` | `XacNhanChamCongTheoCaRequest` |
| `GET` | `/api/nhan-su/hoa-hong` | `nam`, `thang` |
| `PUT` | `/api/nhan-su/hoa-hong/{nam}/{thang}` | `ChotHoaHongRequest` |
| `GET` | `/api/nhan-su/luong` | `nam`, `thang`, `maLanChot` |
| `POST` | `/api/nhan-su/luong/{nam}/{thang}/chot` | `ChotBangLuongRequest` |
| `POST` | `/api/nhan-su/luong/{nam}/{thang}/mo-lai/{maLanChot}` | `MoLaiBangLuongRequest` |
| `PUT` | `/api/nhan-su/luong/{nam}/{thang}` | `LuuKyLuongRequest` |
| `PUT` | `/api/nhan-su/luong/{nam}/{thang}/nghi-huong-luong/{maDon}/{ngay}` | `LuuNghiHuongLuongRequest` |
| `DELETE` | `/api/nhan-su/luong/{nam}/{thang}/nghi-huong-luong/{maDon}/{ngay}` |  |
| `GET` | `/api/nhan-su/nhan-vien/vi-tri` | `loaiNV` |
| `GET` | `/api/nhan-su/nhan-vien/{id}/vi-tri` | `loaiNV` |
| `PUT` | `/api/nhan-su/nhan-vien/{id}/vi-tri` | `LuuViTriRequest` |
| `GET` | `/api/nhan-su/phan-ca/ung-vien` | `ngayLam`, `maCa`, `tuKhoa`, `loaiNV` |
| `GET` | `/api/nhan-su/phan-ca/de-xuat` | `ngayLam`, `maCa` |
| `PUT` | `/api/nhan-su/phan-ca/{ngayLam}/{maCa}` | `LuuPhanCongCaRequest` |
| `GET` | `/api/nhan-su/nghi-phep` | `tuKhoa`, `trangThaiDuyet` |
| `GET` | `/api/nhan-su/nghi-phep/{maDon}` |  |
| `PATCH` | `/api/nhan-su/nghi-phep/{maDon}/quyet-dinh` | `XuLyDonNghiPhepRequest` |

## PhieuDichVu

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/dichvu/ping` |  |
| `GET` | `/api/dichvu/danh-muc` |  |
| `POST` | `/api/dichvu/phieu` | `LapPhieuRequest` |
| `POST` | `/api/dichvu/phieu/{maDonHang}/huy` |  |
| `GET` | `/api/dichvu/phieu/{maDonHang}/thanh-toan` |  |
| `POST` | `/api/dichvu/phieu/{maDonHang}/thanh-toan` | `XacNhanThanhToanRequest` |
| `GET` | `/api/dichvu/hoa-don/{maHoaDon}/giao-mon` |  |
| `POST` | `/api/dichvu/hoa-don/{maHoaDon}/giao-mon` |  |

## PhimCongKhai

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/phim/sap-chieu` |  |

## PhimTaiRap

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/rap/phim` | `chung`, `tim`, `trangThai`, `tuoi`, `sapXep`, `lichSu`, `trang`, `coTrang` |
| `GET` | `/api/rap/phim/{ma}` |  |
| `GET` | `/api/rap/phim/{ma}/anh-huong` |  |
| `POST` | `/api/rap/phim/{ma}/{tacVu}` | `KhaiThacRequest` |
| `POST` | `/api/rap/lich-chieu/{ma}/trang-thai-nhap` | `moBan` |

## PhongChieu

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/rap/phong-chieu` |  |
| `POST` | `/api/rap/phong-chieu/{maPhong}/trang-thai` | `TrangThaiPhongRequest` |
| `POST` | `/api/rap/phong-chieu/{maPhong}/bao-tri` | `BaoTriPhongRequest` |
| `POST` | `/api/rap/phong-chieu/bao-tri/{maBaoTriPhong}/hoan-tat` |  |

## QuanTriHoanTre

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/quan-tri/hoan-thu-tre` |  |
| `POST` | `/api/quan-tri/hoan-thu-tre/duyet` | `DuyetHoanTreRequest` |

## Quay

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/quay/ping` |  |
| `GET` | `/api/quay/suat-chieu` | `ngay` |
| `GET` | `/api/quay/suat-chieu/{maSuatChieu}/so-do-ghe` |  |
| `GET` | `/api/quay/khach-hang` | `dienThoai` |
| `GET` | `/api/quay/khach-hang/tim` | `tuKhoa` |
| `GET` | `/api/quay/khach-hang/{maKhachHang}` |  |
| `POST` | `/api/quay/thanh-vien` | `DangKyThanhVienRequest` |
| `POST` | `/api/quay/khach-hang/{maKhachHang}/the` | `CapTheRequest` |
| `GET` | `/api/quay/loai-the` |  |
| `GET` | `/api/quay/danh-muc-mon` |  |
| `POST` | `/api/quay/phieu` | `LapPhieuTaiQuayRequest` |
| `POST` | `/api/quay/phieu/{maHoaDon}/mon-kem` | `ThemMonKemRequest` |
| `GET` | `/api/quay/phieu/cho-thanh-toan` |  |
| `GET` | `/api/quay/phieu/tra-cuu` | `ma` |
| `GET` | `/api/quay/phieu/{maHoaDon}` |  |
| `GET` | `/api/quay/giao-dich-cho-xu-ly` |  |
| `POST` | `/api/quay/phieu/{maHoaDon}/thanh-toan` | `ThanhToanQuayRequest` |
| `POST` | `/api/quay/phieu/{maHoaDon}/xu-ly-lai-giao-dich` |  |
| `POST` | `/api/quay/phieu/{maHoaDon}/huy` |  |
| `POST` | `/api/quay/phieu/{maHoaDon}/huy-ve` | `QuayHuyVeRequest` |
| `POST` | `/api/quay/phieu/{maHoaDon}/xac-nhan-hoan-tien` | `XacNhanHoanTienRequest` |

## Rap

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/rap/ping` |  |

## TaiKhoanNhanVien

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `POST` | `/api/quan-tri/tai-khoan-nhan-vien/ho-so-quan-ly` | `TaoHoSoQuanLyRequest` |
| `GET` | `/api/quan-tri/tai-khoan-nhan-vien` | `tuKhoa`, `trangThaiTaiKhoan` |
| `POST` | `/api/quan-tri/tai-khoan-nhan-vien/{maNhanVien}` | `TaoTaiKhoanNhanVienRequest` |
| `PUT` | `/api/quan-tri/tai-khoan-nhan-vien/{maNhanVien}/trang-thai` | `TrangThaiTaiKhoanRequest` |
| `PUT` | `/api/quan-tri/tai-khoan-nhan-vien/{maNhanVien}/mat-khau` | `CapLaiMatKhauRequest` |

## TepAnh

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `POST` | `/api/tep-anh/san-pham/{ma}` | `multipart/form-data` |
| `POST` | `/api/tep-anh/combo/{ma}` | `multipart/form-data` |
| `PUT` | `/api/tep-anh/combo/{ma}` | `multipart/form-data` |
| `POST` | `/api/tep-anh/phim/{ma}/poster` | `multipart/form-data` |
| `POST` | `/api/tep-anh/banner` | `multipart/form-data` |
| `PUT` | `/api/tep-anh/cum-rap/{ma}` | `multipart/form-data` |
| `PUT` | `/api/tep-anh/banner/{ma}` | `multipart/form-data` |

## ThamSo

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/dichvu/tham-so` |  |
| `POST` | `/api/dichvu/tham-so/{tenThamSo}` | `CapNhatThamSoRequest` |

## ThanhToanOnline

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/datve/ve-da-xuat` |  |
| `POST` | `/api/datve/phieu/{maDatVe}/thanh-toan` | `ThanhToanOnlineRequest` |

## TraCuuHoan

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/datve/hoan-tre` |  |
| `POST` | `/api/datve/hoan-tre/{id}/chuan-bi` | `ChuanBiHoanRequest` |
| `POST` | `/api/datve/hoan-tre/{id}` | `TraHoanRequest` |

## UuDai

| HTTP | Đường dẫn | Tham số hoặc kiểu dữ liệu |
|---|---|---|
| `GET` | `/api/quay/uu-dai/loai-the` |  |
| `PUT` | `/api/quay/uu-dai/loai-the/{maLoaiThe}/ty-le-giam` | `CapNhatTyLeGiamRequest` |
| `GET` | `/api/quay/uu-dai/lich-su` | `maLoaiThe`, `tuNgay`, `denNgay` |
