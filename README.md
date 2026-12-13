# ☀️ Nắng Sớm Coffee

Ứng dụng web **đặt món trước** cho quán cà phê: khách chọn món và giờ đến lấy, quán nhìn thấy đơn theo thời gian thực để chuẩn bị trước, không còn cảnh xếp hàng và nhầm order giờ cao điểm.

- Mô tả đầy đủ: [`docs/SPEC.md`](docs/SPEC.md)
- Ca kiểm thử: [`docs/TEST-CASES.md`](docs/TEST-CASES.md)
- Hướng dẫn cho Claude Code: [`CLAUDE.md`](CLAUDE.md)

**Công nghệ:** HTML/CSS/JavaScript thuần (không cần build) · Firebase Authentication + Cloud Firestore · GitHub · Firebase Hosting (gói Spark miễn phí).

---

## Cần cài trước

| Công cụ | Dùng để | Kiểm tra |
|---|---|---|
| Git | đẩy code lên GitHub | `git --version` |
| Node.js (LTS) | cài Firebase CLI | `node --version` |
| Firebase CLI | deploy Security Rules | `npm install -g firebase-tools` → `firebase --version` |
| Python 3 (hoặc `npx serve`) | chạy thử trên máy | `python --version` |

---

## Bước 1. Gắn Firebase vào project Google Cloud

1. Vào <https://console.firebase.google.com> → **Add project** → chọn đúng **project Google Cloud mà nhóm đã tạo** (đã gắn billing) → Continue → Create.
2. **Build → Authentication → Get started → Sign-in method → Email/Password → Enable → Save.**
3. **Build → Firestore Database → Create database** → vị trí **`asia-southeast1` (Singapore)** → chọn **Production mode** → Create. (Vị trí không đổi được sau này.)
4. **Project settings (biểu tượng bánh răng) → Your apps → biểu tượng `</>` (Web)** → đặt tên app → Register app → copy khối `firebaseConfig`.
5. Dán các giá trị đó vào [`public/js/config.js`](public/js/config.js). (Cấu hình web của Firebase **không phải bí mật**, được phép commit.)

## Bước 2. Cài Security Rules

Cách nhanh nhất: Firebase Console → **Firestore Database → Rules** → xóa nội dung cũ, dán toàn bộ nội dung file [`firestore.rules`](firestore.rules) → **Publish**.

Hoặc dùng CLI:

```bash
firebase login
firebase deploy --only firestore:rules --project <PROJECT_ID>
```

## Bước 3. Chạy thử trên máy

```bash
cd public
python -m http.server 5173
```

Mở <http://localhost:5173> (phải chạy qua http, không mở thẳng file `index.html`).

## Bước 4. Tạo tài khoản admin và nạp menu

1. Trong app, bấm **Đăng nhập → Đăng ký** để tạo 1 tài khoản (đây sẽ là tài khoản chủ quán).
2. Firebase Console → **Firestore Database → Data → `users` → chọn tài khoản vừa tạo** → sửa trường `role` từ `customer` thành `admin`.
3. Tải lại app: trên thanh điều hướng xuất hiện mục **Quản lý**. Vào **Quản lý → Menu → Nạp menu mẫu** để có 12 món.
4. Dùng 1 trình duyệt/cửa sổ ẩn danh khác đăng ký tài khoản khách để thử đặt hàng.

## Bước 5. Đẩy code lên GitHub

```bash
git add .
git commit -m "feat: ban dau Nang Som Coffee"
git branch -M main
git remote add origin https://github.com/<tai-khoan>/<ten-repo>.git
git push -u origin main
```

## Bước 6. Deploy lên Firebase Hosting (miễn phí, không cần thẻ)

```bash
firebase login
firebase deploy --only hosting,firestore:rules
```

- Project đã được điền sẵn trong `.firebaserc` (`nangsom-coffee-1312`).
- Khi xong, Firebase in ra **Hosting URL** dạng `https://nangsom-coffee-1312.web.app`. Domain này đã được Firebase Authentication cho phép sẵn, không cần thêm.
- Mỗi lần sửa code chỉ cần chạy lại `firebase deploy --only hosting`.

> Bản trước dùng Cloud Run (cần gắn thẻ thanh toán). Nhóm chuyển sang Firebase Hosting gói Spark để không phát sinh chi phí. `Dockerfile` và `nginx.conf` vẫn giữ lại nếu sau này muốn chạy trên Cloud Run.

---

## Xử lý lỗi thường gặp

| Hiện tượng | Nguyên nhân và cách xử lý |
|---|---|
| Trang báo "Chưa cấu hình Firebase" | Chưa dán `firebaseConfig` vào `public/js/config.js` |
| Trang trắng, Console báo lỗi module/CORS | Đang mở file trực tiếp (`file://`); chạy bằng `python -m http.server` |
| `auth/unauthorized-domain` | Đang mở app từ domain lạ; dùng `localhost` hoặc link `.web.app` |
| `permission-denied` / "Bạn không có quyền" | Chưa publish `firestore.rules`, hoặc tài khoản chưa có `role = admin` cho thao tác quản lý |
| Menu trống | Chưa nạp menu: đăng nhập admin → Quản lý → Menu → Nạp menu mẫu |
| Đăng nhập xong vẫn không thấy mục Quản lý | Sửa `role` ở sai tài khoản/sai trường; tải lại trang sau khi sửa |
| Đăng ký báo `auth/operation-not-allowed` | Chưa bật Email/Password trong Authentication |

## Hạn chế đã biết

Xem `docs/SPEC.md` mục 9: tổng tiền tính ở trình duyệt (cần Cloud Function nếu triển khai thật), chưa giới hạn số đơn mỗi khung giờ, chưa có thanh toán online và thông báo đẩy.
