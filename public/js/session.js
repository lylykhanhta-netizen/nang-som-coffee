// Phiên đăng nhập và dữ liệu nền (hồ sơ người dùng, menu) được nạp ngay khi mở app.
import {
  auth,
  db,
  onAuthStateChanged,
  doc,
  getDoc,
  setDoc,
  collection,
  onSnapshot,
  serverTimestamp,
} from "./firebase.js";
import { state, emit } from "./state.js";
import { CATEGORIES, toast } from "./util.js";

/** Đọc hồ sơ users/{uid}; nếu chưa có (tài khoản tạo từ console) thì tạo với role customer. */
export async function loadProfile(user = state.user) {
  if (!user) return;
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    state.profile = snap.data();
    return;
  }
  const data = {
    email: user.email || "",
    displayName: user.displayName || "",
    phone: "",
    role: "customer",
    createdAt: serverTimestamp(),
  };
  await setDoc(ref, data);
  state.profile = { ...data };
}

export function startSession() {
  onAuthStateChanged(auth, async (user) => {
    state.user = user;
    state.profile = null;
    if (user && !state.registering) {
      try {
        await loadProfile(user);
      } catch (err) {
        console.error("Không đọc được hồ sơ", err);
        toast("Không tải được hồ sơ người dùng.", "error");
      }
    }
    state.authReady = true;
    emit();
  });

  onSnapshot(
    collection(db, "products"),
    (snap) => {
      const order = (c) => {
        const i = CATEGORIES.indexOf(c);
        return i === -1 ? 99 : i;
      };
      state.products = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => order(a.category) - order(b.category) || String(a.name).localeCompare(String(b.name), "vi"));
      state.productsReady = true;
      emit();
    },
    (err) => {
      console.error("Không đọc được menu", err);
      state.productsReady = true;
      emit();
      toast("Không tải được menu.", "error");
    }
  );
}
