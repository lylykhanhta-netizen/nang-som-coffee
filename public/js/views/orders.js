// "Đơn của tôi": danh sách đơn realtime của khách, hủy đơn khi còn trạng thái "Mới".
import { db, collection, query, where, onSnapshot, doc, updateDoc, serverTimestamp } from "../firebase.js";
import { state } from "../state.js";
import {
  STATUS,
  esc,
  fmtDate,
  fmtDateTime,
  fmtTime,
  fmtVND,
  friendlyError,
  isSameDay,
  mount,
  orderCode,
  toDate,
  toast,
} from "../util.js";

export function renderOrders(root) {
  const wrap = mount(root);
  let orders = null; // null = đang tải
  let armedId = null; // đơn đang chờ bấm hủy lần 2
  let armTimer;

  const when = (d) => {
    if (!d) return "";
    const now = new Date();
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    if (isSameDay(d, now)) return `${fmtTime(d)} hôm nay`;
    if (isSameDay(d, tomorrow)) return `${fmtTime(d)} ngày mai`;
    return `${fmtTime(d)} ${fmtDate(d)}`;
  };

  const card = (o) => {
    const st = STATUS[o.status] || { label: o.status, cls: "" };
    const created = toDate(o.createdAt);
    const canCancel = o.status === "new";
    return `
      <article class="card order-card">
        <header>
          <div><strong>Đơn #${esc(orderCode(o.id))}</strong><div class="muted">${esc(fmtDateTime(created))}</div></div>
          <span class="status ${st.cls}">${esc(st.label)}</span>
        </header>
        <p class="pickup">Lấy lúc <strong>${esc(when(toDate(o.pickupTime)))}</strong></p>
        <ul class="items">
          ${(o.items || []).map((i) => `<li><span>${Number(i.qty)}× ${esc(i.name)}</span><span>${fmtVND(i.price * i.qty)}</span></li>`).join("")}
        </ul>
        ${o.note ? `<p class="note">Ghi chú: ${esc(o.note)}</p>` : ""}
        <footer>
          <strong>Tổng: ${fmtVND(o.total)}</strong>
          ${
            canCancel
              ? `<button class="btn small ${armedId === o.id ? "danger" : "ghost"}" data-cancel="${esc(o.id)}">${
                  armedId === o.id ? "Bấm lần nữa để hủy đơn" : "Hủy đơn"
                }</button>`
              : ""
          }
        </footer>
        ${o.status === "ready" ? `<p class="ready-banner">🎉 Đồ uống của bạn đã sẵn sàng, mời bạn ra quầy nhận!</p>` : ""}
      </article>`;
  };

  const draw = () => {
    let body;
    if (orders === null) body = `<p class="muted center">Đang tải đơn hàng...</p>`;
    else if (!orders.length)
      body = `<div class="card notice"><p>Bạn chưa có đơn nào.</p><a class="btn primary" href="#/menu">Đặt món ngay</a></div>`;
    else {
      const sorted = [...orders].sort((a, b) => (toDate(b.createdAt) || new Date()) - (toDate(a.createdAt) || new Date()));
      body = sorted.map(card).join("");
    }
    wrap.innerHTML = `<h1>Đơn của tôi</h1>${body}`;
  };

  wrap.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-cancel]");
    if (!btn) return;
    const id = btn.dataset.cancel;
    if (armedId !== id) {
      armedId = id;
      clearTimeout(armTimer);
      armTimer = setTimeout(() => {
        armedId = null;
        draw();
      }, 4000);
      return draw();
    }
    clearTimeout(armTimer);
    armedId = null;
    btn.disabled = true;
    try {
      await updateDoc(doc(db, "orders", id), { status: "cancelled", updatedAt: serverTimestamp() });
      toast("Đã hủy đơn.", "success");
    } catch (err) {
      console.error(err);
      toast(friendlyError(err), "error");
      draw();
    }
  });

  draw();
  // Chỉ lọc theo uid (một điều kiện) để không cần composite index; sắp xếp ở client.
  const unsub = onSnapshot(
    query(collection(db, "orders"), where("uid", "==", state.user.uid)),
    (snap) => {
      orders = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      draw();
    },
    (err) => {
      console.error(err);
      orders = [];
      draw();
      toast(friendlyError(err), "error");
    }
  );

  return () => {
    unsub();
    clearTimeout(armTimer);
  };
}
