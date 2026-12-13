// Giỏ hàng và đặt hàng.
import { db, collection, addDoc, doc, updateDoc, serverTimestamp, Timestamp } from "../firebase.js";
import { state, subscribe, setQty, clearCart } from "../state.js";
import {
  SHOP,
  buildSlots,
  cartTotal,
  esc,
  fmtDate,
  fmtTime,
  fmtVND,
  friendlyError,
  go,
  isValidPhone,
  mount,
  toast,
} from "../util.js";

/** Ghép giỏ hàng với menu hiện tại: lấy giá mới nhất, đánh dấu món không còn bán. */
function resolveLines() {
  return state.cart.map((item) => {
    const p = state.products.find((x) => x.id === item.productId);
    const known = state.productsReady;
    const unavailable = known && (!p || p.available === false);
    return {
      productId: item.productId,
      name: p?.name ?? item.name,
      price: p ? p.price : item.price,
      qty: item.qty,
      unavailable,
    };
  });
}

export function renderCart(root) {
  const wrap = mount(root);
  let dayOffset = buildSlots(new Date(), 0).length ? 0 : 1;
  let submitting = false;

  wrap.innerHTML = `
    <h1>Giỏ hàng</h1>
    <div id="cart-lines"></div>
    <div id="checkout"></div>`;
  const $lines = wrap.querySelector("#cart-lines");
  const $checkout = wrap.querySelector("#checkout");

  const slotOptions = () => {
    const slots = buildSlots(new Date(), dayOffset);
    if (!slots.length) return `<option value="">Hết khung giờ</option>`;
    return slots.map((t) => `<option value="${t.toISOString()}">${fmtTime(t)}</option>`).join("");
  };

  const drawLines = () => {
    const lines = resolveLines();
    if (!lines.length) {
      $lines.innerHTML = `<div class="card notice"><p>Giỏ hàng đang trống.</p><a class="btn primary" href="#/menu">Xem menu</a></div>`;
      $checkout.hidden = true;
      return;
    }
    $checkout.hidden = false;
    const total = cartTotal(lines);
    $lines.innerHTML = `
      <div class="card">
        ${lines
          .map(
            (l) => `
          <div class="line ${l.unavailable ? "is-off" : ""}">
            <div class="grow">
              <strong>${esc(l.name)}</strong>
              <div class="muted">${fmtVND(l.price)}${l.unavailable ? ` · <span class="tag off">Hết món / ngừng bán</span>` : ""}</div>
            </div>
            <div class="stepper">
              <button data-dec="${esc(l.productId)}" aria-label="Giảm">−</button><span>${l.qty}</span>
              <button data-inc="${esc(l.productId)}" aria-label="Tăng" ${l.unavailable ? "disabled" : ""}>+</button>
            </div>
            <strong class="line-total">${fmtVND(l.price * l.qty)}</strong>
            <button class="icon-btn" data-remove="${esc(l.productId)}" aria-label="Xóa ${esc(l.name)}">✕</button>
          </div>`
          )
          .join("")}
        <div class="line total"><span>Tổng cộng</span><strong id="grand-total">${fmtVND(total)}</strong></div>
      </div>`;
    const btn = wrap.querySelector("#place-order");
    if (btn) btn.textContent = `Đặt hàng · ${fmtVND(total)}`;
  };

  const drawCheckout = () => {
    if (!state.user) {
      $checkout.innerHTML = `
        <div class="card notice">
          <p>Bạn cần đăng nhập để đặt hàng. Giỏ hàng của bạn sẽ được giữ nguyên.</p>
          <a class="btn primary" href="#/login?next=%2Fcart">Đăng nhập để đặt hàng</a>
          <a class="btn ghost" href="#/register?next=%2Fcart">Tạo tài khoản</a>
        </div>`;
      return;
    }
    const slots = buildSlots(new Date(), dayOffset);
    $checkout.innerHTML = `
      <form id="order-form" class="card form" novalidate>
        <h2>Thông tin nhận hàng</h2>
        <label>Họ và tên
          <input type="text" name="fullName" required maxlength="60" value="${esc(state.profile?.displayName || "")}" />
        </label>
        <label>Số điện thoại
          <input type="tel" name="phone" required inputmode="tel" value="${esc(state.profile?.phone || "")}" />
        </label>
        <div class="two">
          <label>Ngày lấy
            <select name="day">
              <option value="0" ${dayOffset === 0 ? "selected" : ""}>Hôm nay</option>
              <option value="1" ${dayOffset === 1 ? "selected" : ""}>Ngày mai</option>
            </select>
          </label>
          <label>Giờ lấy
            <select name="slot" required>${slotOptions()}</select>
          </label>
        </div>
        <p class="hint">Quán mở ${fmtTime(new Date(2000, 0, 1, 0, SHOP.openMinutes))}–${fmtTime(
      new Date(2000, 0, 1, 0, SHOP.closeMinutes)
    )}. Đặt trước tối thiểu ${SHOP.leadMinutes} phút. Thanh toán tại quầy khi nhận hàng.</p>
        ${slots.length ? "" : `<p class="error">Hôm nay đã hết khung giờ, hãy chọn ngày mai.</p>`}
        <label>Ghi chú (không bắt buộc)
          <textarea name="note" rows="2" maxlength="200" placeholder="Ví dụ: ít đường, không đá"></textarea>
        </label>
        <p class="error" id="order-error" role="alert" hidden></p>
        <button class="btn primary block" id="place-order" type="submit">Đặt hàng</button>
      </form>`;
    drawLines();
  };

  const showError = (msg) => {
    const box = wrap.querySelector("#order-error");
    if (box) {
      box.textContent = msg;
      box.hidden = !msg;
    }
  };

  wrap.addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    const id = t.dataset.inc || t.dataset.dec || t.dataset.remove;
    if (!id) return;
    const line = state.cart.find((i) => i.productId === id);
    if (!line) return;
    if (t.dataset.inc) setQty(id, line.qty + 1);
    else if (t.dataset.dec) setQty(id, line.qty - 1);
    else setQty(id, 0);
  });

  wrap.addEventListener("change", (e) => {
    if (e.target.name === "day") {
      dayOffset = Number(e.target.value);
      const select = wrap.querySelector("select[name=slot]");
      select.innerHTML = slotOptions();
    }
  });

  wrap.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (submitting || !state.user) return;
    const form = e.target;
    showError("");

    const lines = resolveLines();
    if (!lines.length) return showError("Giỏ hàng đang trống.");
    if (lines.some((l) => l.unavailable)) return showError("Có món đã hết hoặc ngừng bán. Vui lòng xóa khỏi giỏ để tiếp tục.");

    const name = form.fullName.value.trim();
    const phone = form.phone.value.replace(/[\s.-]/g, "");
    if (!name) return showError("Vui lòng nhập họ tên.");
    if (!isValidPhone(phone)) return showError("Số điện thoại không hợp lệ (ví dụ 0912345678).");
    if (!form.slot.value) return showError("Vui lòng chọn giờ lấy hàng.");

    const pickup = new Date(form.slot.value);
    if (pickup.getTime() < Date.now() + (SHOP.leadMinutes - 1) * 60000) {
      form.slot.innerHTML = slotOptions();
      return showError(`Khung giờ này đã quá sát. Vui lòng chọn giờ muộn hơn (đặt trước tối thiểu ${SHOP.leadMinutes} phút).`);
    }

    const items = lines.map((l) => ({ productId: l.productId, name: l.name, price: l.price, qty: l.qty }));
    const total = cartTotal(items);
    const btn = form.querySelector("#place-order");
    submitting = true;
    btn.disabled = true;
    try {
      await addDoc(collection(db, "orders"), {
        uid: state.user.uid,
        customerName: name,
        phone,
        items,
        total,
        pickupTime: Timestamp.fromDate(pickup),
        note: form.note.value.trim(),
        status: "new",
        createdAt: serverTimestamp(),
      });
      // Lưu lại tên/SĐT để lần sau điền sẵn (không quan trọng nếu lỗi)
      if (state.profile && (state.profile.displayName !== name || state.profile.phone !== phone)) {
        updateDoc(doc(db, "users", state.user.uid), { displayName: name, phone })
          .then(() => Object.assign(state.profile, { displayName: name, phone }))
          .catch(() => {});
      }
      clearCart();
      toast(`Đặt hàng thành công! Hẹn bạn lúc ${fmtTime(pickup)} ${fmtDate(pickup)}.`, "success");
      go("/orders");
    } catch (err) {
      console.error(err);
      showError(friendlyError(err));
      submitting = false;
      btn.disabled = false;
    }
  });

  drawCheckout();
  drawLines();
  // Giỏ/menu đổi thì chỉ vẽ lại phần danh sách món, giữ nguyên các ô đang nhập
  return subscribe(() => {
    drawLines();
  });
}
