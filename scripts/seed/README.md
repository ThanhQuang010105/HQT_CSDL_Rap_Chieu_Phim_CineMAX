# Seed dịch vụ Cinestar

Chạy trên Windows với SQL Server đã có schema CineMax. Thư mục export cần có services.json, CHI_TIET_COMBO.csv và images/services.

    python -m pip install -r scripts/seed/requirements.txt
    $env:CINEMAX_SEED_CONNECTION_STRING = 'Server=localhost;Database=CineMaxSched_V3;Integrated Security=True;TrustServerCertificate=True'
    python scripts/seed/services.py --source scripts/seed/data/services

Đặt R2__AccountId, R2__AccessKeyId, R2__SecretAccessKey và R2__BucketName trong .env hoặc biến môi trường. Frontend cần R2__PublicUrl trỏ tới public domain của cùng bucket.

- Upload 16 ảnh thật vào R2 với ObjectKey chứa mã nguồn và hash nội dung. Metadata đọc từ file thật.
- Thêm 13 sản phẩm. 11 sản phẩm giữ giá nguồn. Coke 22oz có giá mẫu 30.000đ và bắp hai ngăn 64oz phô mai + caramel có giá mẫu 79.000đ, được người dùng cho phép ước lượng. Mã nguồn không phải khóa chính CineMax.
- Thêm 3 combo với đầy đủ 9 dòng thành phần theo mô tả nguồn. Combo chưa có thành phần được khởi tạo công thức rồi chuyển Đang bán. Combo đã có công thức được giữ nguyên khi chạy lại.
- Không sinh tồn kho. Nhập số lượng thực tế tại Kho / Nhập đầu kỳ.
- Chạy lại khớp theo ảnh hoặc tên chính xác. Tên trùng nhiều dòng sẽ dừng nhập. Chỉ khởi tạo công thức đầy đủ khi combo còn trống. Bản ghi đã có giữ nguyên ID, giá, trạng thái, thành phần combo và tồn kho, chỉ gắn metadata ảnh.
- SQL chạy trong một giao tác và khóa chống seed đồng thời. Upload R2 trước SQL, nên có thể chạy lại nếu SQL thất bại để dùng lại ảnh.
## Seed phim

Chạy migration sql/00_contracts/08_thong_tin_phim.sql trên database hiện có trước khi seed. Database mới đã được cập nhật trong 01_taoCSDL.sql và docker-init.sql. Bốn trường LinkTrailer, NgonNgu, QuocGia, DienVien là cột nullable trực tiếp, không có khóa ngoại.

    python scripts/seed/movies.py --source scripts/seed/data/movies --limit 40

Bộ dữ liệu và poster 40 phim đã được lưu kèm trong scripts/seed/data/movies. Khi dùng bộ export khác, chọn 40 phim đầu tiên có thời lượng hợp lệ và poster đọc được từ bộ export. Upload poster lên R2, lưu metadata và gắn MaAnhPoster. Nhận diện phim bằng ảnh hoặc tên chính xác để chạy lại không tạo trùng. Giữ mã phim, thời lượng và tuổi giới hạn của bản ghi đã có.

Nguồn không cung cấp GioiHanTuoi cho phim nào. Phim mới dùng mức 18 tạm thời cho dữ liệu thử nghiệm, có thể chỉ định --unrated-age. Đây không phải phân loại chính thức. Ngày khởi chiếu từ export chưa được nhập vì bảng hiện chưa có cột tương ứng. Seed không tạo suất chiếu hoặc vé.
