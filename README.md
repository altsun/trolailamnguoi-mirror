# Bản sao lưu TroLaiLamNguoi.com

Bản sao không chính thức, lấy từ [gói HTML do TroLaiLamNguoi.com phát hành](https://trolailamnguoi.com/files/sao-luu-trolailamnguoi.html). Trang nguồn cho phép đưa gói sao lưu lên web cá nhân. Bản quyền nội dung thuộc các tác giả gốc; repo không cấp phép lại cho nội dung nguồn.

- **Đọc bản sao:** [GitHub Pages](https://altsun.github.io/trolailamnguoi-mirror/).
- **Cập nhật:** workflow tải đúng URL HTTPS công khai của `giainen.zip` do trang hướng dẫn chính thức công bố, không đăng nhập hoặc theo redirect. Chạy mỗi thứ Hai 10:23 giờ Việt Nam; chỉ bỏ qua nếu cả ZIP và commit dựng site trùng bản đang chạy. Khi URL hoặc nội dung không qua kiểm tra, workflow dừng, không ghi đè bản đã chạy.
- **Dự phòng:** Sau khi workflow lên `main`, đính `giainen.zip` đã xác minh vào một GitHub Release không phải prerelease. Vào Actions → Publish verified mirror → Run workflow trên `main`, nhập đúng tag vào `release_tag` và SHA-256 của **tệp ZIP đã kiểm tra độc lập** vào `release_sha256` (64 ký tự hex viết thường). Nếu ZIP trên Release bị thay sau khi chọn, workflow từ chối thay vì đăng tệp khác. Dùng tag dài 1–100 ký tự, bắt đầu bằng chữ hoặc số ASCII, phần còn lại chỉ gồm chữ, số, dấu chấm, gạch dưới hoặc gạch nối. Ví dụ: `snapshot-2026-12-11` hoặc `rollback-2026-12-11`; không dùng dấu `/`. Chỉ publish Release không tự triển khai. Workflow không đọc Latest, không mở quyền deploy cho tag và không commit ZIP vào Git.
- **Giữ bản đang chạy:** bản không qua kiểm tra không được deploy. Khi cần rollback có duyệt, chọn đúng tag có ZIP cũ đã xác minh. Nếu cần giữ bản cũ, đặt biến repo `MIRROR_PAUSE_UPSTREAM=true` trước khi rollback để chặn các lượt tải mới theo lịch hoặc chạy tay để trống tag; chờ lượt đang chạy kết thúc trước khi rollback. Bỏ biến để quay lại cập nhật tự động. Kiểm tra digest trên Pages sau khi deploy. Không dùng **Re-run jobs** để xuất bản lại: lần chạy lại không được lấy bản mới hoặc deploy. Hãy tạo lần chạy mới trên `main` để áp dụng trạng thái tạm dừng và mã hiện tại.
- **Giới hạn:** trang nguồn khuyến nghị PC/laptop. Audio và media nhúng phụ thuộc dịch vụ gốc; script theo dõi của X bị CSP chặn. Không nhân bản audio hay video về repo.
 
## Verification / Kiểm chứng

Chạy `python3 verification/check.py`. Bộ kiểm chứng duyệt hữu hạn đường dẫn archive so với tập cho phép độc lập, và chạy fixture ZIP thật: SHA-256 không khớp, đường dẫn ngoài thư mục, symlink, ghi trùng không phân biệt hoa thường, thiếu trang đầu, script lạ và cấu trúc HTML không cho chèn CSP đều phải không tạo thư mục deploy. Chỉ lần build hợp lệ mới tạo hiện vật có trang đầu và metadata. Không phải chứng minh bộ phân tích HTML của trình duyệt hay độ an toàn tuyệt đối của nội dung bên thứ ba.

Bản đầu tải từ Icedrive, 19.520.504 byte, SHA-256 `2781532590683c3501c763368d972280f221bbf42df18d5c8dbae75788e02bbe`. Build ngoại tuyến xác nhận **1.379 tệp HTML**. Chữ ký script được giới hạn theo hash của bản đã kiểm tra; script thay đổi cần duyệt lại. .htaccess và robots.txt của nguồn không được xuất bản.

Luồng tải công khai: chạy `node verification/upstream.test.mjs` để kiểm tra
480 tổ hợp URL đích, kiểu vận chuyển, tên tệp và kích thước theo bảng chân trị.
Digest của nguồn Icedrive là dấu vân tay của tải thực tế, không phải chữ ký tác giả.
Workflow **CI** chỉ chạy fixture ngoại tuyến cho PR và push lên `main`. Workflow **Publish verified mirror** giữ lịch thứ Hai và chạy tay trên `main`; lỗi tải nguồn chỉ làm đỏ lượt xuất bản đó và giữ nguyên bản đang chạy.
 
English: scheduled Actions downloads the exact public ZIP URL listed by the
publisher, with a 64 MiB limit and no redirects. Acquisition no longer needs
Icedrive or Chromium. The archive validator and CSP checks still gate publication.
For fallback or rollback, publish the reviewed ZIP as a stable Release, then dispatch the workflow on `main` with the exact `release_tag` and independently verified ZIP hash in `release_sha256`. The GitHub asset digest and the downloaded bytes must both match that reviewed value. Both snapshot and rollback tags must match `[A-Za-z0-9][A-Za-z0-9._-]{0,99}` (no slash). No tag gains Pages deployment permission. Set the optional repository variable `MIRROR_PAUSE_UPSTREAM=true` and let existing runs finish before a rollback that must persist.

`node verification/release.test.mjs` checks two distinct Release responses,
including a non-latest rollback, and rejects 13 malformed or mismatched
events/assets; it does not call GitHub or publish a release.

A failed transfer or archive audit leaves the previous deployment unchanged.
The SHA-256 records the transferred bytes; it is not an author signature.
The old Icedrive downloader is kept for reference and is no longer used by Pages.

## Checks added for review / Kiểm chứng bổ sung

- `python3 verification/csp-prefix.py`: 1.344 cấu trúc đầu HTML đối
  chiếu với bộ quy tắc độc lập, 1.296 trường hợp ngoài quy tắc bị từ chối.
  CSP luôn được chèn ngay sau charset trong phần head thật theo quy tắc cú
  pháp hẹp; không chứng minh toàn bộ HTML hay tính an toàn của nội dung gốc.
- `node verification/workflow-mode.test.mjs`: 420 trạng thái định tuyến,
  18 trạng thái so khớp bản đã deploy, 4 đối chứng sai. Cả hai job checkout
  và xác nhận cùng SHA bất biến. Lịch chỉ bỏ qua khi digest và SHA cùng khớp.
  Mười bốn ca Bash chạy đúng bước định tuyến trong workflow; đối chứng cho thấy
  lệnh cũ nuốt lỗi và ghi `mode=`. Không gọi GitHub hay deploy thật.
- `node verification/download-budget.test.mjs`: 49 quyết định hữu hạn về
  dung lượng và 24 kịch bản giám sát vòng đời. Chromium dùng thư mục tạm riêng,
  kiểm tra kích thước mỗi 100 ms; vẫn có thể vượt ngưỡng giữa hai lần lấy mẫu.
  Giới hạn 64 MiB khi sao chép và thời hạn tải vẫn áp dụng độc lập.

The CSP proof is bounded to a deliberately closed prefix grammar and does
not implement a browser parser. The workflow checks exact SHA wiring,
main-only publication and freshness, not actual availability of either
remote source. The download watchdog is best effort between polls; the
copy/build limits remain fail-closed. Pull requests and pushes to main run offline fixtures;
a successful CI run does not mean the mirror is live.


Publication safety / An toàn xuất bản: `node verification/publication.test.mjs`
checks 2916 decision states using the actual concurrency and job conditions
and independent truth tables; four weakened variants must fail. It checks
that an Actions rerun cannot acquire or publish even with retained successful
job outputs, and that a fresh paused upstream run cannot take the publication
queue slot. All 16 ASCII case variants of `true` must agree across both
queue admission and the JavaScript router; no whitespace normalization. Starting a new tagged dispatch on `main` remains supported.
This bounded model does not run the hosted Actions scheduler. Pause and let
already queued/running production work drain before starting a rollback.

Hàng đợi xuất bản giữ các lượt đã chờ, thay vì để yêu cầu đến sau
(thí dụ tag sai) hủy lượt rollback đang chờ. Khi hàng đợi đầy, yêu cầu
đến sau bị hủy. Chỉ một lượt xuất bản chạy tại một thời điểm.

The queue uses GitHub Actions' [documented max policy](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#example-queueing-multiple-pending-runs).
The publication verifier models all 10,100 combinations of queue size, rollback
position, and next arrival class, rejecting the default replacement behavior
as a negative control. This models admission of already pending runs,
not dispatch order, cancellation by an operator, or a live deployment.

Kiểm chứng ràng buộc ZIP / Release digest binding: `node verification/release.test.mjs`
checks 48 combinations of operator-reviewed, GitHub-reported and downloaded
digests. Two broken workflow links are rejected. This models digest binding,
not authorship or live asset availability. Obtain the SHA-256 from the
reviewed local file, not only from the mutable Release metadata.

Giới hạn tải Chromium / Chromium containment: `node verification/download-budget.test.mjs`
checks 49 storage states and 24 lifecycle traces with real files and a
synthetic transfer; three weakened wiring variants are rejected. The browser's
private download directory is monitored from before navigation through
shutdown; a sampled breach aborts the staged copy and closes the entire
browser. The staged file is promoted only after a successful shutdown.
This is sampled containment, not a hard filesystem quota: bytes can still
exceed the threshold between samples. No live Icedrive traffic or actual
browser scheduler is used by the verifier.

The same command checks all 8 bounded completion schedules (transfer vs.
in-flight sample, each success or failure) and rejects 2 mutants that skip
joining the sampler. The result must not settle while either gate is pending;
promotion requires both to succeed. This models promise ordering with fake I/O,
not Chromium timing or growth between samples.

Cùng lệnh trên kiểm tra đủ 8 thứ tự/kết quả trong mô hình hữu hạn và bắt được
2 đối chứng bỏ bước chờ lượt quét. Chỉ chấp nhận ZIP khi cả hai hoàn tất
thành công. Mô hình dùng I/O giả, không chứng minh giới hạn cứng của Chromium.

CI vs publication / Tách CI và xuất bản:
`node verification/workflow-split.test.mjs` checks the trigger and permission
wiring and 160 routing states. Seven negative controls cover reintroducing
PR/push publication, dropping main CI, widening permissions, changing
the schedule, adding network acquisition to fixtures, and a push route
that reaches upstream. The model reads the shipped workflows and runs the real
router offline; it does not simulate GitHub's scheduler or upstream availability.
CI xanh chỉ xác nhận fixture, không xác nhận nguồn hoạt động.

### Direct ZIP cutover verification

Run `bash verification/run.sh`. The acquisition harness exercises the shipped
shell entry point over 96 combinations of transfer status, HTTP code, byte
count and existing destinations, against a separate expected-acceptance table.
It also detects four weakened variants (HTTP status, nonempty body, redirect,
source URL). Any failed case must leave no new destination or partial file.
The ZIP harness verifies the newly admitted `tags/*.html` shape with 314 bounded
paths and nine invalid ZIPs, including executable entries under `tags/`.
No CSP directive was relaxed. The one extra exact hash is the archive's reviewed
DOM-only category index/filter code (no network, storage, or HTML injection);
an arbitrary new script still rejects the whole staged build.

On 2026-12-15 ICT the former builder refused the new upstream script and then the
new archive layout. The patched direct acquisition fetched the exact official
ZIP twice (19,962,825 bytes, SHA-256
`e9b7f5cde610678175df02b0b6c019fef4c4cd2215ada039eb094d5b26dd81b7`).
The patched builder staged 1,415 HTML files without publishing them. The local
fixture run validates bounded control flow and atomic staging, not GitHub
network availability, publisher identity beyond HTTPS, or future archive formats.

#### In-flight disk ceiling

On the Ubuntu runner, Bash sets the process file-size limit before executing
curl. This enforces 67,108,864 bytes even if the server omits Content-Length
and curl is older than 8.4.0. A failed transfer is cleaned up before any archive
can reach the builder. `node verification/direct-source.test.mjs` exercises
the real OS limit with a synthetic transport: byte 67,108,864 is writable,
the next byte fails with EFBIG, and no partial or destination survives.
The witness passes with and without inherited POSIX mode. Removing the
kernel limit allows the extra write even though the final size check rejects
publication. This is a local Linux file-size guarantee, not a bandwidth cap
or an availability test of the upstream host.

#### Release and rollback disk ceiling

The exact stable Release and rollback paths share the same capped acquisition
step in `.github/workflows/pages.yml`: the kernel limit is installed before
curl writes to a temporary file. HTTPS-only redirects (at most four), the
operator-reviewed SHA-256 and exact-tag selection remain mandatory. Curl's
configuration file is ignored. Only HTTP 200, a nonempty ZIP of at most 64 MiB,
and a matching downloaded SHA-256 allow promotion to the builder's input.
Failed transfers or checks remove the temporary file; the current published
snapshot remains untouched. This is a per-file extent limit, not a total disk
quota.

Run `node verification/release.test.mjs` or `bash verification/run.sh`.
See [the Release disk-budget verification](verification/release-disk-budget.md)
for the specification, independent known-answer cases, model, controls and
limits. No real Release asset or deployment is needed.
