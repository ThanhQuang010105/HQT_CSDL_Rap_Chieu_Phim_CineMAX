# Quy ước Git

Đặt tên nhánh theo mẫu `<loại>/<tv>-<mô-tả>`. Dùng chữ thường, không dấu và dấu gạch nối giữa các từ. Chọn loại theo mục đích chính của công việc.

| Loại nhánh | Mục đích | Ví dụ |
|---|---|---|
| `feature/` | Thêm chức năng mới | `feature/tv4-combo-catalog` |
| `fix/` | Sửa lỗi hoặc bổ sung hành vi còn thiếu của chức năng hiện có | `fix/tv4-catalog-images` |
| `refactor/` | Cải tổ code, giữ nguyên hành vi nghiệp vụ | `refactor/tv4-catalog-components` |
| `chore/` | Bảo trì, cấu hình và công cụ phát triển | `chore/tv4-docker-config` |
| `test/` | Bổ sung hoặc sửa kiểm thử | `test/tv4-combo-workflows` |
| `docs/` | Cập nhật tài liệu | `docs/tv4-git-conventions` |
| `ci/` | Cập nhật workflow CI | `ci/tv4-test-discovery` |
| `hotfix/` | Sửa gấp lỗi của phiên bản đang chạy trên production | `hotfix/tv4-payment-error` |

Tạo nhánh công việc từ `develop` đã cập nhật và mở Pull Request về `develop`. Với `hotfix/`, tạo nhánh từ `main`, mở Pull Request về `main`, sau đó đưa bản sửa vào `develop`.

Tên nhánh thể hiện mục đích chung. Từng commit dùng loại phù hợp với thay đổi của commit, ví dụ nhánh `feature/` có thể chứa commit `feat`, `fix`, `test` và `docs`.

- Nhánh `main` luôn chạy được
- Sửa `/app/backend/CineMax.Api/Core` hoặc `/sql/00_contracts`: phải tạo Pull Request và có chủ sở hữu duyệt
