# Bản sao lưu TroLaiLamNguoi.com

Bản sao không chính thức, lấy từ [gói HTML do TroLaiLamNguoi.com phát hành](https://trolailamnguoi.com/files/sao-luu-trolailamnguoi.html). Trang nguồn cho phép đưa gói sao lưu lên web cá nhân. Bản quyền nội dung thuộc các tác giả gốc; repo không cấp phép lại cho nội dung nguồn.

- **Đọc bản sao:** [GitHub Pages](https://altsun.github.io/trolailamnguoi-mirror/) sau khi có bản triển khai đầu tiên.
- **Cập nhật:** workflow mở trang Icedrive công khai gắn trên trang nguồn, chọn đúng `giainen.zip` và tải bằng nút Download, không dùng tài khoản hay URL tải phiên tạm. Chạy mỗi thứ Hai 10:23 giờ Việt Nam; bản giống bản đang chạy được bỏ qua. Khi giao diện nguồn đổi, workflow dừng, không ghi đè bản đã chạy.
- **Dự phòng:** workflow dùng đúng release vừa đăng, không đọc Latest. Nếu nguồn đang lỗi, publish đúng `giainen.zip` đã xác minh thành tài sản GitHub Release để kích hoạt một lần build thay thế. Không commit ZIP vào Git.
- **Giữ bản đang chạy:** bản không qua kiểm tra không được deploy. Khi cần rollback có duyệt, publish lại ZIP đã xác minh trước đó như một Release mới; tạm dừng lịch nếu muốn giữ bản cũ.
- **Giới hạn:** trang nguồn khuyến nghị PC/laptop. Audio và media nhúng phụ thuộc dịch vụ gốc; script theo dõi của X bị CSP chặn. Không nhân bản audio hay video về repo.
 
## Verification / Kiểm chứng

Chạy `python3 verification/check.py`. Bộ kiểm chứng duyệt hữu hạn đường dẫn archive so với tập cho phép độc lập, và chạy fixture ZIP thật: SHA-256 không khớp, đường dẫn ngoài thư mục, symlink, ghi trùng không phân biệt hoa thường, thiếu trang đầu, script lạ và cấu trúc HTML không cho chèn CSP đều phải không tạo thư mục deploy. Chỉ lần build hợp lệ mới tạo hiện vật có trang đầu và metadata. Không phải chứng minh bộ phân tích HTML của trình duyệt hay độ an toàn tuyệt đối của nội dung bên thứ ba.

Bản đầu tải từ Icedrive, 19.520.504 byte, SHA-256 `2781532590683c3501c763368d972280f221bbf42df18d5c8dbae75788e02bbe`. Build ngoại tuyến xác nhận **1.379 tệp HTML**. Chữ ký script được giới hạn theo hash của bản đã kiểm tra; script thay đổi cần duyệt lại. .htaccess và robots.txt của nguồn không được xuất bản.

Luồng tải công khai: chạy `node verification/upstream.test.mjs` để kiểm tra
480 tổ hợp URL đích, kiểu vận chuyển, tên tệp và kích thước theo bảng chân trị.
Digest của nguồn Icedrive là dấu vân tay của tải thực tế, không phải chữ ký tác giả.
CI của PR chỉ chạy fixture cục bộ và không tải nguồn thật hay deploy. Job xuất bản riêng xác minh ZIP thật từ main hoặc sự kiện Release hợp lệ.
 
English: weekly Actions follows the normal public Icedrive Download UI, without
credentials. The frozen Playwright dependency and disposable sandboxed browser
are used only for acquisition; the checked archive is never executed by CI.
A manually uploaded Release ZIP is the fallback and its GitHub digest is checked.

Sandbox / Release routing: CI uses the supported Ubuntu 22.04 runner for
Chromium with sandboxing still enabled. No host security settings are changed.
`node verification/release.test.mjs` checks two distinct release events,
including a non-latest rollback, and rejects 13 malformed or mismatched
events/assets; it does not call GitHub or publish a release.

On missing-file errors, the public downloader uses Playwright's documented
full Chromium headless channel (not the separate headless-shell build) and
waits up to 45 seconds for the exact filename. If the public page still does
not expose the item, CI fails with its phase and redacted status counters;
the previous deployment is left unchanged. No alternate identities or
anti-bot workarounds are used. Run `node verification/browser-profile.test.mjs`
to check the exact compatible install/launch pair and five rejected profile
variants. This narrow profile check is not proof that the external site is
available, that Chromium's sandbox has no defects, or that every browser
will render the source UI the same way.


PR check vs. live publishing: `node verification/workflow-mode.test.mjs`
checks 210 combinations of event, ref, repository and prerequisite. PRs
run deterministic fixture checks even when Icedrive is down. The separate
live acquisition job still fails on an unavailable download, and deploy is
not run; a green PR fixture check is not evidence that Pages is live.
