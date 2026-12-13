// Tiện ích dùng chung: định dạng, escape HTML, khung giờ lấy hàng, trạng thái đơn, toast.

export const SHOP = {
  name: "Nắng Sớm Coffee",
  openMinutes: 6 * 60 + 30, // 06:30
  closeMinutes: 21 * 60 + 30, // 21:30
  slotMinutes: 15,
  leadMinutes: 15, // phải đặt trước tối thiểu
  urgentMinutes: 15, // đơn sắp đến giờ trong vòng X phút thì tô nổi bật
};

export const CATEGORIES = ["Cà phê", "Trà", "Đá xay", "Bánh"];
export const CATEGORY_EMOJI = { "Cà phê": "☕", Trà: "🍵", "Đá xay": "🧋", Bánh: "🥐" };

export const STATUS = {
  new: { label: "Mới", cls: "st-new" },
  preparing: { label: "Đang pha chế", cls: "st-preparing" },
  ready: { label: "Sẵn sàng lấy", cls: "st-ready" },
  done: { label: "Đã nhận", cls: "st-done" },
  cancelled: { label: "Đã hủy", cls: "st-cancelled" },
};
export const NEXT_STATUS = { new: "preparing", preparing: "ready", ready: "done" };
export const NEXT_LABEL = { new: "Bắt đầu pha chế", preparing: "Xong, sẵn sàng", ready: "Khách đã nhận" };

/** Escape ký tự HTML. BẮT BUỘC dùng cho mọi chuỗi từ người dùng/dữ liệu đưa vào innerHTML. */
export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

export function fmtVND(n) {
  return new Intl.NumberFormat("vi-VN").format(Math.round(Number(n) || 0)) + "đ";
}

const pad = (n) => String(n).padStart(2, "0");
export const fmtTime = (d) => (d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : "--:--");
export const fmtDate = (d) => (d ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}` : "--/--");
export const fmtDateTime = (d) => (d ? `${fmtTime(d)} ${fmtDate(d)}` : "");

export function startOfDay(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
export function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
export const isSameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** Firestore Timestamp | Date | null → Date | null */
export function toDate(v) {
  if (!v) return null;
  if (typeof v.toDate === "function") return v.toDate();
  if (v instanceof Date) return v;
  return null;
}

/** Mã đơn ngắn hiển thị cho khách và quán (6 ký tự đầu của id). */
export const orderCode = (id) => String(id || "").slice(0, 6).toUpperCase();

/** Danh sách khung giờ lấy hàng của ngày (hôm nay + dayOffset), đã bỏ các khung quá sát giờ hiện tại. */
export function buildSlots(now = new Date(), dayOffset = 0) {
  const base = startOfDay(addDays(now, dayOffset));
  const earliest = now.getTime() + SHOP.leadMinutes * 60000;
  const slots = [];
  for (let m = SHOP.openMinutes; m <= SHOP.closeMinutes; m += SHOP.slotMinutes) {
    const t = new Date(base.getTime() + m * 60000);
    if (t.getTime() >= earliest) slots.push(t);
  }
  return slots;
}

export const cartTotal = (items) => items.reduce((s, i) => s + i.price * i.qty, 0);

export const isValidPhone = (p) => /^(0|\+84)\d{9,10}$/.test(String(p || "").replace(/[\s.-]/g, ""));

/** Dịch mã lỗi Firebase Auth/Firestore sang thông báo tiếng Việt. */
export function friendlyError(err) {
  const code = err && err.code ? String(err.code) : "";
  const map = {
    "auth/invalid-email": "Email không hợp lệ.",
    "auth/user-not-found": "Email hoặc mật khẩu không đúng.",
    "auth/wrong-password": "Email hoặc mật khẩu không đúng.",
    "auth/invalid-credential": "Email hoặc mật khẩu không đúng.",
    "auth/invalid-login-credentials": "Email hoặc mật khẩu không đúng.",
    "auth/email-already-in-use": "Email này đã được đăng ký.",
    "auth/weak-password": "Mật khẩu quá yếu (tối thiểu 6 ký tự).",
    "auth/too-many-requests": "Thử quá nhiều lần, vui lòng đợi một lúc rồi thử lại.",
    "auth/network-request-failed": "Không có kết nối mạng.",
    "permission-denied": "Bạn không có quyền thực hiện thao tác này.",
    unavailable: "Không kết nối được máy chủ, vui lòng thử lại.",
  };
  const key = code.replace(/^firestore\//, "");
  return map[code] || map[key] || "Có lỗi xảy ra, vui lòng thử lại.";
}

let toastTimer;
export function toast(message, type = "info") {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = message;
  el.className = `toast show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.className = "toast"), 3500);
}

/** Tạo khung <section> mới cho một view (listener gắn vào đây sẽ biến mất khi đổi view). */
export function mount(root) {
  const el = document.createElement("section");
  el.className = "view";
  root.replaceChildren(el);
  return el;
}

/** Chuyển trang bằng hash router. */
export function go(path) {
  location.hash = "#" + path;
}

/** Tham số ?next=... trong hash hiện tại (chỉ chấp nhận đường dẫn nội bộ). */
export function nextParam() {
  const q = (location.hash.split("?")[1] || "");
  const next = new URLSearchParams(q).get("next") || "";
  return next.startsWith("/") && !next.startsWith("//") ? next : "";
}
