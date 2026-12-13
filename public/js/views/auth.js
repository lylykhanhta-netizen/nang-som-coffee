// Đăng nhập, đăng ký, quên mật khẩu.
import {
  auth,
  db,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  doc,
  setDoc,
  serverTimestamp,
} from "../firebase.js";
import { state, emit } from "../state.js";
import { loadProfile } from "../session.js";
import { esc, friendlyError, isValidPhone, mount, nextParam, toast } from "../util.js";

const nextQuery = () => (nextParam() ? `?next=${encodeURIComponent(nextParam())}` : "");

export function renderLogin(root) {
  const wrap = mount(root);
  wrap.innerHTML = `
    <div class="card auth">
      <h1>Đăng nhập</h1>
      <p class="muted">Đăng nhập để đặt món và theo dõi đơn của bạn.</p>
      <form id="login-form" novalidate>
        <label>Email
          <input type="email" name="email" autocomplete="email" required placeholder="ban@email.com" />
        </label>
        <label>Mật khẩu
          <input type="password" name="password" autocomplete="current-password" required minlength="6" />
        </label>
        <p class="error" id="login-error" role="alert" hidden></p>
        <button class="btn primary block" type="submit">Đăng nhập</button>
      </form>
      <p class="links">
        <a href="#" id="forgot">Quên mật khẩu?</a>
        <span>Chưa có tài khoản? <a href="#/register${esc(nextQuery())}">Đăng ký</a></span>
      </p>
    </div>`;

  const form = wrap.querySelector("#login-form");
  const errBox = wrap.querySelector("#login-error");
  const showError = (msg) => {
    errBox.textContent = msg;
    errBox.hidden = !msg;
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    showError("");
    const email = form.email.value.trim();
    const password = form.password.value;
    if (!email || !password) return showError("Vui lòng nhập email và mật khẩu.");
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      await signInWithEmailAndPassword(auth, email, password);
      // app.js tự chuyển trang khi trạng thái đăng nhập thay đổi
    } catch (err) {
      showError(friendlyError(err));
      btn.disabled = false;
    }
  });

  wrap.querySelector("#forgot").addEventListener("click", async (e) => {
    e.preventDefault();
    const email = form.email.value.trim();
    if (!email) return showError("Nhập email của bạn vào ô trên rồi bấm lại \"Quên mật khẩu\".");
    try {
      await sendPasswordResetEmail(auth, email);
      showError("");
      toast("Đã gửi email đặt lại mật khẩu (kiểm tra cả mục Spam).", "success");
    } catch (err) {
      showError(friendlyError(err));
    }
  });
}

export function renderRegister(root) {
  const wrap = mount(root);
  wrap.innerHTML = `
    <div class="card auth">
      <h1>Tạo tài khoản</h1>
      <form id="register-form" novalidate>
        <label>Họ và tên
          <input type="text" name="fullName" autocomplete="name" required maxlength="60" />
        </label>
        <label>Số điện thoại
          <input type="tel" name="phone" autocomplete="tel" required inputmode="tel" placeholder="09xxxxxxxx" />
        </label>
        <label>Email
          <input type="email" name="email" autocomplete="email" required />
        </label>
        <label>Mật khẩu (tối thiểu 6 ký tự)
          <input type="password" name="password" autocomplete="new-password" required minlength="6" />
        </label>
        <p class="error" id="register-error" role="alert" hidden></p>
        <button class="btn primary block" type="submit">Đăng ký</button>
      </form>
      <p class="links"><span>Đã có tài khoản? <a href="#/login${esc(nextQuery())}">Đăng nhập</a></span></p>
    </div>`;

  const form = wrap.querySelector("#register-form");
  const errBox = wrap.querySelector("#register-error");
  const showError = (msg) => {
    errBox.textContent = msg;
    errBox.hidden = !msg;
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    showError("");
    const name = form.fullName.value.trim();
    const phone = form.phone.value.replace(/[\s.-]/g, "");
    const email = form.email.value.trim();
    const password = form.password.value;
    if (!name) return showError("Vui lòng nhập họ tên.");
    if (!isValidPhone(phone)) return showError("Số điện thoại không hợp lệ (ví dụ 0912345678).");
    if (!email) return showError("Vui lòng nhập email.");
    if (password.length < 6) return showError("Mật khẩu tối thiểu 6 ký tự.");

    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true;
    state.registering = true; // chặn việc tạo hồ sơ trùng và chuyển trang sớm
    let ok = false;
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      try {
        await updateProfile(cred.user, { displayName: name });
      } catch {
        /* không quan trọng */
      }
      await setDoc(doc(db, "users", cred.user.uid), {
        email,
        displayName: name,
        phone,
        role: "customer",
        createdAt: serverTimestamp(),
      });
      state.user = cred.user;
      state.profile = { email, displayName: name, phone, role: "customer" };
      ok = true;
    } catch (err) {
      showError(friendlyError(err));
    } finally {
      state.registering = false;
      if (!ok && state.user && !state.profile) {
        try {
          await loadProfile(state.user);
        } catch {
          /* bỏ qua */
        }
      }
      btn.disabled = false;
      emit(); // app.js sẽ chuyển trang vì đã đăng nhập
    }
    if (ok) toast("Tạo tài khoản thành công. Chào mừng bạn!", "success");
  });
}
