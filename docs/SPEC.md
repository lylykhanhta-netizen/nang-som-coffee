# Nắng Sớm Coffee — Đặc tả ứng dụng (SPEC)

> Ứng dụng web đặt món trước (pre-order) cho quán cà phê, giải quyết tình trạng xếp hàng và nhầm order giờ cao điểm.
> Công nghệ: HTML/CSS/JavaScript thuần + Firebase (Authentication, Cloud Firestore), code trên GitHub, deploy lên Firebase Hosting.

---

## 1. Doanh nghiệp và vấn đề

**Doanh nghiệp:** Nắng Sớm Coffee — quán cà phê độc lập quy mô nhỏ (1 cơ sở, 3–5 nhân viên), bán đồ uống và bánh ngọt, phục vụ chủ yếu khách đi làm và sinh viên trong khu vực lân cận.

**Vấn đề cần giải quyết:** Vào giờ cao điểm buổi sáng, khách đứng xếp hàng để gọi món, nhân viên vừa nhận order vừa pha chế nên dễ ghi nhầm hoặc quên món. Hệ quả:

| Hậu quả | Tác động lên doanh nghiệp |
|---|---|
| Hàng dài, thời gian chờ lâu | Khách bỏ đi, mất doanh thu |
| Ghi tay / nhớ miệng order | Nhầm món, nhầm ghi chú (ít đường, không đá...), phải làm lại |
| Không có dữ liệu bán hàng | Chủ quán không biết món nào bán chạy, giờ nào đông |
| Mọi order dồn vào cùng lúc | Nhân viên quá tải, chất lượng đồ uống giảm |

**Giải pháp:** Khách đặt món trước trên điện thoại, chọn giờ đến lấy (khung 15 phút). Quán nhìn thấy toàn bộ đơn theo thời gian thực, sắp theo giờ lấy, nên chuẩn bị trước và trả đúng hẹn. Thanh toán tại quầy khi nhận hàng.

> **Lưu ý về số liệu:** các con số về giờ cao điểm, thời gian chờ trong tài liệu này là *giả định của dự án*. Nhóm nên bổ sung số liệu thật (quan sát, phỏng vấn chủ quán, khảo sát khách) vào báo cáo.

## 2. Mục tiêu và KPI

| KPI | Cách đo trong app | Mục tiêu đề xuất |
|---|---|---|
| Tỷ lệ đơn sẵn sàng đúng giờ hẹn | % đơn có `readyAt` ≤ `pickupTime` (trang Thống kê) | ≥ 90% |
| Tỷ lệ đơn bị hủy | đơn `cancelled` / tổng đơn 7 ngày | ≤ 10% |
| Số đơn / doanh thu mỗi ngày | trang Thống kê | Theo dõi xu hướng |
| Món bán chạy | Top 5 món trong 7 ngày | Dùng để quyết định nhập hàng |
| Mức hài lòng của người dùng thử | Khảo sát nhanh 5 người dùng (thang 1–5) | ≥ 4/5 |

## 3. Người dùng và vai trò

| Vai trò | Mô tả | Cách có vai trò |
|---|---|---|
| **Khách vãng lai** | Xem menu, thêm vào giỏ | Không cần đăng nhập |
| **Khách hàng (`customer`)** | Đặt món, xem và hủy đơn của mình | Tự đăng ký |
| **Chủ quán / nhân viên (`admin`)** | Xử lý đơn, quản lý menu, xem thống kê | Được cấp thủ công trong Firestore (`users/{uid}.role = "admin"`), không thể tự đăng ký |

## 4. Chức năng MVP

### 4.1 Khách hàng

| Mã | Chức năng | Tiêu chí nghiệm thu |
|---|---|---|
| C1 | Đăng ký, đăng nhập, đăng xuất, quên mật khẩu (email + mật khẩu) | Đăng ký thành công tạo tài khoản Auth và hồ sơ `users/{uid}` với `role = customer`; sai mật khẩu hiện thông báo tiếng Việt; mật khẩu tối thiểu 6 ký tự |
| C2 | Xem menu theo danh mục (Cà phê, Trà, Đá xay, Bánh) | Món `available = false` hiển thị "Hết món" và không thêm được vào giỏ; menu tự cập nhật khi admin sửa |
| C3 | Giỏ hàng | Thêm / tăng / giảm / xóa món; tổng tiền cập nhật ngay; giỏ còn nguyên khi tải lại trang |
| C4 | Đặt hàng | Bắt buộc đăng nhập, họ tên, số điện thoại hợp lệ, chọn ngày (hôm nay/ngày mai) và giờ lấy (bước 15 phút, cách hiện tại tối thiểu 15 phút, trong giờ mở cửa 06:30–21:30); có ô ghi chú; giá lấy theo menu hiện tại, không lấy giá cũ trong giỏ; đặt xong chuyển sang trang "Đơn của tôi" |
| C5 | Theo dõi đơn của tôi | Danh sách đơn mới nhất lên đầu, trạng thái cập nhật realtime không cần tải lại; khách chỉ **hủy được khi đơn ở trạng thái "Mới"** |

### 4.2 Chủ quán (admin)

| Mã | Chức năng | Tiêu chí nghiệm thu |
|---|---|---|
| A1 | Bảng đơn hàng realtime | Đơn mới xuất hiện không cần tải lại và có thông báo; chia cột theo trạng thái; sắp theo giờ lấy tăng dần; đơn sắp đến giờ (≤ 15 phút) mà chưa sẵn sàng được tô nổi bật |
| A2 | Xử lý đơn | Chuyển trạng thái tuần tự Mới → Đang pha chế → Sẵn sàng → Đã nhận; có thể hủy đơn chưa hoàn tất; khi chuyển sang "Sẵn sàng" ghi lại `readyAt` |
| A3 | Quản lý menu | Thêm, sửa, ẩn/hiện (còn/hết món), xóa món; nút "Nạp menu mẫu" khi menu trống |
| A4 | Thống kê | Số đơn và doanh thu hôm nay, tỷ lệ hủy 7 ngày, tỷ lệ sẵn sàng đúng giờ, biểu đồ số đơn 7 ngày, Top 5 món bán chạy |

### 4.3 Phi chức năng

- Giao diện tiếng Việt, ưu tiên điện thoại (responsive), dùng được trên trình duyệt phổ biến.
- Dữ liệu được bảo vệ bằng Firestore Security Rules: khách chỉ đọc/hủy được đơn của chính mình; chỉ admin sửa menu và đổi trạng thái đơn; không ai tự nâng quyền thành admin.
- Mọi nội dung người dùng nhập (tên, ghi chú, tên món) đều được escape trước khi hiển thị để tránh XSS.
- Thanh toán trực tuyến, giao hàng, khuyến mãi nằm ngoài phạm vi MVP.

## 5. Luồng nghiệp vụ

```
Khách:  Menu → Giỏ hàng → (Đăng nhập) → Chọn giờ lấy + ghi chú → Đặt hàng → Đơn của tôi
Quán:   Đơn mới (🔔) → Đang pha chế → Sẵn sàng → Đã nhận (thu tiền tại quầy)
                 └──────────── Hủy (khách: chỉ khi "Mới"; quán: khi chưa hoàn tất)
```

Trạng thái đơn (`status`): `new` → `preparing` → `ready` → `done`; hoặc `cancelled`.

## 6. Mô hình dữ liệu Firestore

**`users/{uid}`**

| Trường | Kiểu | Ghi chú |
|---|---|---|
| email | string | |
| displayName | string | |
| phone | string | |
| role | string | `customer` (mặc định) hoặc `admin` (cấp thủ công) |
| createdAt | timestamp | |

**`products/{productId}`**

| Trường | Kiểu | Ghi chú |
|---|---|---|
| name | string | |
| description | string | |
| price | number (nguyên) | VND |
| category | string | `Cà phê`, `Trà`, `Đá xay`, `Bánh` |
| available | boolean | `false` = hết món |
| createdAt | timestamp | |

**`orders/{orderId}`**

| Trường | Kiểu | Ghi chú |
|---|---|---|
| uid | string | chủ đơn |
| customerName, phone | string | |
| items | array | `{ productId, name, price, qty }` (sao chép tại thời điểm đặt) |
| total | number (nguyên) | VND |
| pickupTime | timestamp | giờ khách đến lấy |
| note | string | |
| status | string | `new`, `preparing`, `ready`, `done`, `cancelled` |
| createdAt | timestamp | |
| updatedAt | timestamp | khi đổi trạng thái |
| readyAt | timestamp | khi chuyển sang `ready` (để tính KPI đúng giờ) |

## 7. Phân quyền (tóm tắt Security Rules)

| Dữ liệu | Khách vãng lai | Customer | Admin |
|---|---|---|---|
| `products` | Đọc | Đọc | Đọc, ghi |
| `users/{uid}` | — | Đọc/tạo hồ sơ của mình (chỉ với `role = customer`), sửa tên và SĐT, **không sửa `role`** | Đọc tất cả |
| `orders` | — | Tạo đơn của mình (`status = new`); đọc đơn của mình; hủy đơn của mình khi còn `new` | Đọc tất cả; chỉ sửa `status`, `updatedAt`, `readyAt` |

Chi tiết trong `firestore.rules`.

## 8. Kiến trúc

```
Trình duyệt (HTML/CSS/JS, ES modules)
   │  Firebase JS SDK (Auth + Firestore, tải từ CDN gstatic)
   ▼
Firebase Authentication  +  Cloud Firestore (Security Rules)

Code ──push──▶ GitHub;  firebase deploy ──▶ Firebase Hosting (file tĩnh, HTTPS)
```

- **Không cần build**: toàn bộ app là file tĩnh trong thư mục `public/`, deploy lên Firebase Hosting bằng `firebase deploy`.
- Cấu hình Firebase web (`public/js/config.js`) không phải bí mật; bảo mật dựa vào Security Rules và danh sách domain được phép trong Firebase Authentication.

## 9. Ngoài phạm vi và hạn chế đã biết

- Không có thanh toán online; thanh toán tại quầy.
- Tổng tiền đơn được tính ở trình duyệt. Security Rules chỉ kiểm tra tổng là số nguyên dương, không kiểm tra khớp với danh sách món. Phiên bản thương mại nên tính tổng bằng Cloud Function.
- Chưa giới hạn số đơn mỗi khung giờ (có thể phát triển: sức chứa tối đa mỗi khung 15 phút).
- Chưa có thông báo đẩy/SMS; khách xem trạng thái trên trang "Đơn của tôi".

## 10. Tiêu chí hoàn thành MVP

1. Đủ C1–C5 và A1–A4 như bảng trên, chạy được tại URL Firebase Hosting (`.web.app`).
2. Đăng nhập bằng tài khoản khách không vào được trang admin; thao tác trực tiếp lên Firestore bị Security Rules chặn.
3. Hoàn thành 10 ca kiểm thử chức năng và 2 ca phân quyền trong `docs/TEST-CASES.md`, có minh chứng.
4. Có nhật ký dùng AI (`AI-LOG.md`) và lịch sử commit rõ ràng trên GitHub.
