# Bản sao lưu TroLaiLamNguoi.com

Bản sao không chính thức, lấy từ [gói HTML do TroLaiLamNguoi.com phát hành](https://trolailamnguoi.com/files/sao-luu-trolailamnguoi.html). Trang nguồn cho phép đưa gói sao lưu lên web cá nhân. Bản quyền nội dung thuộc các tác giả gốc; repo không cấp phép lại cho nội dung nguồn.

- **Đọc bản sao:** [GitHub Pages](https://altsun.github.io/trolailamnguoi-mirror/) sau khi có bản triển khai đầu tiên.
- **Cập nhật:** lấy đúng `giainen.zip` từ thư mục Icedrive gắn trên trang nguồn, tải lên **GitHub Release** của repo này với tên `giainen.zip`, rồi publish release (không phải prerelease). Không commit ZIP vào Git. Workflow xuất bản theo release mới và kiểm tra lại mỗi thứ Hai 10:23 giờ Việt Nam. Icedrive hiện dùng trang chia sẻ, không phải URL ZIP trực tiếp ổn định; lịch GitHub không tự giả định rằng đường dẫn đó tải được ZIP.
- **Giữ bản đang chạy:** bản không qua kiểm tra không được deploy. Khi cần rollback, đánh dấu release đã xác minh trước đó là Latest và chạy workflow thủ công.
- **Giới hạn:** trang nguồn khuyến nghị PC/laptop. Audio và media nhúng phụ thuộc dịch vụ gốc; script theo dõi của X bị CSP chặn. Không nhân bản audio hay video về repo.
 
## Verification / Kiểm chứng

Chạy `python3 verification/check.py`. Bộ kiểm chứng duyệt hữu hạn đường dẫn archive so với tập cho phép độc lập, và chạy fixture ZIP thật: SHA-256 không khớp, đường dẫn ngoài thư mục, symlink, ghi trùng không phân biệt hoa thường, thiếu trang đầu, script lạ và cấu trúc HTML không cho chèn CSP đều phải không tạo thư mục deploy. Chỉ lần build hợp lệ mới tạo hiện vật có trang đầu và metadata. Không phải chứng minh bộ phân tích HTML của trình duyệt hay độ an toàn tuyệt đối của nội dung bên thứ ba.

Bản đầu tải từ Icedrive, 19.520.504 byte, SHA-256 `2781532590683c3501c763368d972280f221bbf42df18d5c8dbae75788e02bbe`. Build ngoại tuyến xác nhận **1.379 tệp HTML**. Chữ ký script được giới hạn theo hash của bản đã kiểm tra; script thay đổi cần duyệt lại. .htaccess và robots.txt của nguồn không được xuất bản.

English: this is an unofficial mirror of the author's publicly offered static ZIP. Only a published release asset with a GitHub-provided SHA-256 is eligible to deploy. The weekly check does not assume that an Icedrive share page is a direct ZIP URL.
