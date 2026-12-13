# Bộ ca kiểm thử — Nắng Sớm Coffee

Môi trường test: URL Cloud Run (hoặc `http://localhost:5173`). Chuẩn bị: 1 tài khoản admin, 2 tài khoản khách (A, B), menu đã nạp. Với mỗi ca, điền **Kết quả** (Pass/Fail), **Minh chứng** (tên file ảnh chụp màn hình) và **Ghi chú/Lỗi**.

## A. Kiểm thử chức năng (tối thiểu 10 ca)

| ID | Chức năng | Các bước | Kết quả mong đợi | Kết quả | Minh chứng |
|---|---|---|---|---|---|
| F01 | Đăng ký hợp lệ (C1) | Đăng ký với họ tên, SĐT `0912345678`, email mới, mật khẩu 6+ ký tự | Tạo tài khoản, tự đăng nhập, về trang menu; trong Firestore có `users/{uid}` với `role = customer` | | |
| F02 | Đăng ký sai dữ liệu (C1) | Thử SĐT `123`, rồi mật khẩu 3 ký tự, rồi email đã tồn tại | Mỗi trường hợp hiện thông báo lỗi tiếng Việt rõ ràng, không tạo tài khoản | | |
| F03 | Đăng nhập sai (C1) | Nhập đúng email, sai mật khẩu | Thông báo "Email hoặc mật khẩu không đúng", không đăng nhập | | |
| F04 | Xem và lọc menu (C2) | Mở menu, bấm lần lượt các danh mục | Chỉ hiện món đúng danh mục; "Tất cả" hiện đủ | | |
| F05 | Món hết hàng (C2) | Admin chuyển 1 món sang "Hết món"; khách mở menu | Món hiển thị "Hết món", không có nút Thêm; menu tự cập nhật không cần tải lại | | |
| F06 | Giỏ hàng (C3) | Thêm 2 món, tăng 1 món lên 3, giảm, xóa 1 món | Số lượng và tổng tiền luôn đúng; badge trên thanh điều hướng khớp | | |
| F07 | Giỏ lưu khi tải lại (C3) | Thêm món rồi bấm F5 | Giỏ hàng còn nguyên | | |
| F08 | Đặt hàng thành công (C4) | Đăng nhập khách A, giỏ có 2 món, chọn giờ lấy, ghi chú "ít đường", đặt hàng | Chuyển sang "Đơn của tôi", đơn trạng thái "Mới"; Firestore có `orders` đúng `items`, `total`, `pickupTime`, `status = new` | | |
| F09 | Kiểm tra dữ liệu đặt hàng (C4) | Xóa tên, nhập SĐT sai, đặt hàng | Hiện lỗi tương ứng, không tạo đơn | | |
| F10 | Chưa đăng nhập mà đặt hàng (C4) | Đăng xuất, thêm món, vào giỏ | Hiện yêu cầu đăng nhập; sau khi đăng nhập quay lại giỏ và giỏ vẫn còn | | |
| F11 | Khách hủy đơn (C5) | Ở "Đơn của tôi", bấm Hủy đơn 2 lần cho đơn trạng thái Mới | Đơn chuyển "Đã hủy"; admin cũng thấy đơn ở mục đã hủy | | |
| F12 | Admin xử lý đơn realtime (A1, A2) | Mở bảng đơn (admin) cùng lúc khách A đặt đơn mới; admin bấm Bắt đầu pha chế → Sẵn sàng → Khách đã nhận | Đơn mới xuất hiện kèm thông báo không cần tải lại; khách A thấy trạng thái đổi theo từng bước, khi "Sẵn sàng" có thông báo mời nhận | | |
| F13 | Quản lý menu (A3) | Thêm món mới, sửa giá, ẩn món, xóa món | Thay đổi hiện ngay ở menu của khách | | |
| F14 | Thống kê (A4) | Sau khi có vài đơn (kể cả 1 đơn hủy, 1 đơn đã nhận) mở Thống kê | Số đơn, doanh thu (chỉ đơn đã nhận), tỷ lệ hủy, biểu đồ 7 ngày và Top món khớp với dữ liệu thực tế | | |

## B. Kiểm thử phân quyền (tối thiểu 2 ca)

Ca R02, R03 dùng **Firebase Console → Firestore Database → Rules → Rules playground**: chọn thao tác, chọn "Authenticated" và nhập UID của tài khoản khách cần giả lập, rồi bấm **Run**.

| ID | Mô tả | Cách làm | Kết quả mong đợi | Kết quả | Minh chứng |
|---|---|---|---|---|---|
| R01 | Khách không vào được trang quản lý | Đăng nhập tài khoản khách, mở `#/admin`, `#/admin/menu`, `#/admin/stats` | Hiện "Không có quyền truy cập"; không có mục "Quản lý" trên thanh điều hướng | | |
| R02 | Khách không tự phong admin hoặc sửa menu | Playground: `update` trên `users/{uid khách}` đặt `role = admin`; `create` trên `products/x` | Cả hai bị **Denied** | | |
| R03 | Khách không xem/sửa đơn của người khác | Playground: giả lập khách A, `get` trên `orders/{id đơn của khách B}`; `update` đặt `status = done` cho đơn của chính A | Cả hai bị **Denied** | | |

## C. Dùng thử với người dùng thật (5 người)

Cho 5 bạn (không thuộc nhóm) đặt 1 đơn hoàn chỉnh trên điện thoại, đo và ghi lại:

| Người dùng | Đặt xong trong (giây) | Gặp khó khăn ở đâu | Điểm hài lòng (1–5) | Góp ý |
|---|---|---|---|---|
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |
| 4 | | | | |
| 5 | | | | |
| **Trung bình** | | | | |

## D. Nhật ký lỗi và vòng sửa (Bước 6)

| # | Mô tả lỗi | Phát hiện ở ca | Mức độ | Nhánh sửa / commit | Đã test lại |
|---|---|---|---|---|---|
| 1 | | | | | |
