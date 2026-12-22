# Cấu hình URL và cổng web

Vite và Playwright của cả hai app đọc cấu hình từ env. Mỗi app chỉ dùng `.env` và `.env.example`. `.env.example` cung cấp giá trị mặc định cho checkout mới và CI; `.env` chứa cấu hình trên máy, biến môi trường tiến trình có ưu tiên cao nhất. File env thật không đưa lên Git. Vite chỉ nhúng `R2__PublicUrl` công khai vào client; không đưa secrets backend vào thư mục frontend.

Trong thư mục từng app, đặt `.env` cho chế độ phát triển:

```dotenv
CINEMAX_DEV_HOST=127.0.0.1
CINEMAX_DEV_PORT=5173
CINEMAX_API_TARGET=http://127.0.0.1:5090
R2__PublicUrl=https://your-public-assets.example.com
```

App nhân viên mặc định dùng cổng 5174; app khách dùng 5173. Cấu hình E2E cũng đặt ngay trong cùng file `.env`:

```dotenv
CINEMAX_TEST_HOST=127.0.0.1
CINEMAX_TEST_PORT=5181
CINEMAX_TEST_API=http://127.0.0.1:5090
```

Cổng E2E mặc định là 5181 cho nhân viên, 5182 cho khách. Playwright tự truyền host/cổng và API target vào Vite, không cần sửa command trong code. Biến môi trường tiến trình/CI có ưu tiên cao nhất. `CINEMAX_TEST_ASSET_URL` của app khách dành cho ảnh giả lập trong kiểm thử.

Để chạy E2E trên web đã có sẵn, đặt `CINEMAX_TEST_BASE_URL=https://your-app.vercel.app`. Playwright sẽ không khởi động Vite local; các bài test có ghi dữ liệu cần chạy trên môi trường kiểm thử riêng. Các test API/SQL có yêu cầu backend và database kiểm thử vẫn cần cấu hình riêng theo bộ test.

Trên Vercel, `R2__PublicUrl` là biến build của frontend. Các biến `CINEMAX_DEV_*`, `CINEMAX_TEST_*` và `CINEMAX_API_TARGET` chỉ điều khiển công cụ local/E2E, không thay URL API của bản build. Ứng dụng hiện gọi `/api` và `/hubs` tương đối; cấu hình routing tới backend là bước riêng. Không điền Resend API key, mật khẩu SQL hoặc khóa R2 vào frontend.
