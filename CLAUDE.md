# CLAUDE.md — Nắng Sớm Coffee

Ứng dụng web đặt món trước cho quán cà phê. Đọc `docs/SPEC.md` để biết đầy đủ chức năng, dữ liệu và phân quyền trước khi sửa code.

## Công nghệ

- Frontend: HTML + CSS + JavaScript thuần (ES modules), **không có bước build, không dùng npm trong app**.
- Firebase JS SDK 10.14.1 nạp từ CDN `gstatic` (xem `public/js/firebase.js`): Authentication (email/mật khẩu) và Cloud Firestore.
- Deploy: Firebase Hosting (gói Spark miễn phí), phục vụ thư mục `public/`. Project: `nangsom-coffee-1312`.
- Giao diện và thông báo cho người dùng viết bằng **tiếng Việt**.

## Cấu trúc

```
public/
  index.html            khung trang, nạp js/app.js
  css/style.css
  js/config.js          cấu hình Firebase web (điền thông tin dự án thật)
  js/firebase.js        khởi tạo Firebase, export các hàm SDK dùng trong app
  js/state.js           state chung (user, profile, products, cart) và hàm giỏ hàng
  js/util.js            tiện ích: định dạng tiền/giờ, esc(), khung giờ lấy, toast, trạng thái đơn
  js/app.js             router theo hash, header, theo dõi đăng nhập và menu
  js/views/auth.js      đăng nhập, đăng ký, quên mật khẩu
  js/views/menu.js      menu
  js/views/cart.js      giỏ hàng và đặt hàng
  js/views/orders.js    đơn của tôi
  js/views/admin.js     bảng đơn, quản lý menu, thống kê
firestore.rules         Security Rules
firebase.json           chỉ dùng để deploy rules
firebase.json, .firebaserc  cấu hình Firebase Hosting + rules
Dockerfile, nginx.conf  (tùy chọn) chạy trên Cloud Run nếu có billing
docs/                   SPEC.md, TEST-CASES.md
AI-LOG.md               nhật ký dùng AI (cập nhật sau mỗi lần làm việc với Claude Code)
```

## Chạy thử trên máy

```bash
cd public
python -m http.server 5173     # hoặc: npx serve public
# mở http://localhost:5173
```

App phải chạy qua HTTP (không mở trực tiếp file `index.html`) vì dùng ES modules.

## Quy tắc khi sửa code

1. **Mọi chuỗi từ người dùng/dữ liệu (tên, ghi chú, tên món...) phải qua `esc()`** trước khi đưa vào `innerHTML`.
2. **Không thêm bí mật** (service account, private key, mật khẩu) vào repo. `config.js` chỉ chứa cấu hình web của Firebase.
3. Đổi cấu trúc dữ liệu thì cập nhật đồng thời: `docs/SPEC.md` (mục 6), `firestore.rules` và code đọc/ghi liên quan.
4. Không để khách tự nâng quyền: rule của `users` luôn chặn việc ghi `role` khác `customer`.
5. Query Firestore giữ ở dạng một trường (một `where` hoặc một `orderBy`) để không cần tạo composite index; lọc/sắp xếp thêm ở client.
6. Mỗi thay đổi chạy được thì commit với message rõ ràng (ví dụ `feat: giỏ hàng lưu localStorage`, `fix: lỗi hủy đơn`).
7. Sau khi làm việc với AI, ghi 1 dòng vào `AI-LOG.md` (prompt chính, kết quả, chỗ phải sửa tay).

## Lệnh thường dùng

```bash
firebase deploy --only firestore:rules
firebase deploy --only hosting
```

## Cấp quyền admin

Đăng ký 1 tài khoản bình thường trong app, rồi vào Firebase Console → Firestore → `users/<uid>` → sửa `role` thành `admin`. Không có cách nào khác (cố ý).
