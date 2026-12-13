// Khu vực quản lý (chỉ admin): bảng đơn realtime, quản lý menu, thống kê.
import {
  db,
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  serverTimestamp,
  Timestamp,
} from "../firebase.js";
import { state, subscribe } from "../state.js";
import {
  CATEGORIES,
  NEXT_LABEL,
  NEXT_STATUS,
  SHOP,
  STATUS,
  addDays,
  esc,
  fmtDate,
  fmtTime,
  fmtVND,
  friendlyError,
  isSameDay,
  mount,
  orderCode,
  startOfDay,
  toDate,
  toast,
} from "../util.js";

function tabs(active) {
  const items = [
    ["/admin", "Đơn hàng", "orders"],
    ["/admin/menu", "Menu", "menu"],
    ["/admin/stats", "Thống kê", "stats"],
  ];
  return `<div class="tabs">${items
    .map(([href, label, key]) => `<a href="#${href}" class="${key === active ? "active" : ""}">${label}</a>`)
    .join("")}</div>`;
}

/* ------------------------------------------------------------------ */
/* 1. Bảng đơn hàng                                                    */
/* ------------------------------------------------------------------ */
export function renderAdminOrders(root) {
  const wrap = mount(root);
  wrap.innerHTML = `${tabs("orders")}<h1>Đơn hàng</h1><div id="board"></div>`;
  const $board = wrap.querySelector("#board");

  let orders = null;
  let armedId = null; // đơn đang chờ xác nhận hủy
  let armTimer;
  let firstLoad = true;

  const pickupOf = (o) => toDate(o.pickupTime) || new Date(0);

  const dayLabel = (d) => {
    const now = new Date();
    if (isSameDay(d, now)) return "Hôm nay";
    if (isSameDay(d, addDays(now, 1))) return "Ngày mai";
    return fmtDate(d);
  };

  const card = (o) => {
    const pickup = pickupOf(o);
    const mins = Math.round((pickup.getTime() - Date.now()) / 60000);
    const waiting = o.status === "new" || o.status === "preparing";
    const urgent = waiting && mins <= SHOP.urgentMinutes;
    const eta =
      waiting && isSameDay(pickup, new Date())
        ? `<span class="eta ${urgent ? "urgent" : ""}">${mins < 0 ? `Trễ ${-mins}′` : `Còn ${mins}′`}</span>`
        : "";
    const next = NEXT_STATUS[o.status];
    const canCancel = ["new", "preparing", "ready"].includes(o.status);
    return `
      <article class="card order ${urgent ? "urgent" : ""}">
        <header>
          <strong class="time">${esc(fmtTime(pickup))}</strong>
          <span class="muted">${esc(dayLabel(pickup))}</span>
          ${eta}
          <span class="code">#${esc(orderCode(o.id))}</span>
        </header>
        <div class="cust">${esc(o.customerName)} · <a href="tel:${esc(o.phone)}">${esc(o.phone)}</a></div>
        <ul class="items">
          ${(o.items || []).map((i) => `<li><span>${Number(i.qty)}× ${esc(i.name)}</span></li>`).join("")}
        </ul>
        ${o.note ? `<p class="note">📝 ${esc(o.note)}</p>` : ""}
        <footer>
          <strong>${fmtVND(o.total)}</strong>
          <span class="spacer"></span>
          ${canCancel ? `<button class="btn small ${armedId === o.id ? "danger" : "ghost"}" data-cancel="${esc(o.id)}">${armedId === o.id ? "Chắc chắn hủy?" : "Hủy"}</button>` : ""}
          ${next ? `<button class="btn small primary" data-next="${esc(o.id)}">${esc(NEXT_LABEL[o.status])}</button>` : ""}
        </footer>
      </article>`;
  };

  const draw = () => {
    if (orders === null) {
      $board.innerHTML = `<p class="muted center">Đang tải đơn hàng...</p>`;
      return;
    }
    const byTime = (a, b) => pickupOf(a) - pickupOf(b);
    const columns = [
      ["new", "Mới"],
      ["preparing", "Đang pha chế"],
      ["ready", "Sẵn sàng"],
    ];
    const cols = columns
      .map(([status, label]) => {
        const list = orders.filter((o) => o.status === status).sort(byTime);
        return `<div class="col"><h2>${label} <span class="count">${list.length}</span></h2>
          ${list.map(card).join("") || `<p class="muted">Không có đơn</p>`}</div>`;
      })
      .join("");
    const finished = orders.filter((o) => o.status === "done" || o.status === "cancelled").sort((a, b) => byTime(b, a));
    $board.innerHTML = `
      <div class="board">${cols}</div>
      <details class="finished">
        <summary>Đã xong / đã hủy (${finished.length})</summary>
        ${finished
          .map((o) => {
            const st = STATUS[o.status];
            return `<div class="line"><span class="grow">#${esc(orderCode(o.id))} · ${esc(o.customerName)} · ${esc(fmtTime(pickupOf(o)))} ${esc(dayLabel(pickupOf(o)))}</span>
              <span class="status ${st.cls}">${st.label}</span><strong>${fmtVND(o.total)}</strong></div>`;
          })
          .join("") || `<p class="muted">Chưa có đơn nào.</p>`}
      </details>`;
  };

  const setStatus = async (id, status) => {
    const patch = { status, updatedAt: serverTimestamp() };
    if (status === "ready") patch.readyAt = serverTimestamp();
    try {
      await updateDoc(doc(db, "orders", id), patch);
    } catch (err) {
      console.error(err);
      toast(friendlyError(err), "error");
      draw();
    }
  };

  wrap.addEventListener("click", (e) => {
    const nextBtn = e.target.closest("[data-next]");
    if (nextBtn) {
      const o = orders?.find((x) => x.id === nextBtn.dataset.next);
      if (o && NEXT_STATUS[o.status]) {
        nextBtn.disabled = true;
        setStatus(o.id, NEXT_STATUS[o.status]);
      }
      return;
    }
    const cancelBtn = e.target.closest("[data-cancel]");
    if (cancelBtn) {
      const id = cancelBtn.dataset.cancel;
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
      cancelBtn.disabled = true;
      setStatus(id, "cancelled");
    }
  });

  draw();
  // Một điều kiện range + orderBy trên cùng trường pickupTime nên không cần composite index.
  const unsub = onSnapshot(
    query(collection(db, "orders"), where("pickupTime", ">=", Timestamp.fromDate(startOfDay())), orderBy("pickupTime")),
    (snap) => {
      if (!firstLoad) {
        snap.docChanges().forEach((c) => {
          if (c.type === "added") toast(`🔔 Đơn mới #${orderCode(c.doc.id)} từ ${c.doc.data().customerName || "khách"}`, "success");
        });
      }
      firstLoad = false;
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
  const tick = setInterval(draw, 30000); // cập nhật "Còn X phút"

  return () => {
    unsub();
    clearInterval(tick);
    clearTimeout(armTimer);
  };
}

/* ------------------------------------------------------------------ */
/* 2. Quản lý menu                                                     */
/* ------------------------------------------------------------------ */
const SEED_MENU = [
  { name: "Cà phê sữa đá", price: 29000, category: "Cà phê", description: "Phin truyền thống, đậm vị" },
  { name: "Bạc xỉu", price: 32000, category: "Cà phê", description: "Nhiều sữa, ít cà phê" },
  { name: "Cà phê muối", price: 35000, category: "Cà phê", description: "Kem muối béo nhẹ" },
  { name: "Americano", price: 35000, category: "Cà phê", description: "Espresso pha loãng, thanh vị" },
  { name: "Latte nóng", price: 45000, category: "Cà phê", description: "Espresso và sữa tươi đánh nóng" },
  { name: "Trà đào cam sả", price: 42000, category: "Trà", description: "Đào miếng, cam tươi, sả thơm" },
  { name: "Trà vải hoa hồng", price: 42000, category: "Trà", description: "Vải ngâm, hương hoa hồng" },
  { name: "Matcha latte", price: 49000, category: "Trà", description: "Matcha Nhật pha sữa" },
  { name: "Cookie cà phê đá xay", price: 49000, category: "Đá xay", description: "Cà phê xay cùng bánh cookie" },
  { name: "Matcha đá xay", price: 52000, category: "Đá xay", description: "Mát lạnh, béo nhẹ" },
  { name: "Croissant bơ", price: 35000, category: "Bánh", description: "Nướng mới mỗi sáng" },
  { name: "Tiramisu", price: 45000, category: "Bánh", description: "Ly tiramisu cacao" },
];

export function renderAdminMenu(root) {
  const wrap = mount(root);
  wrap.innerHTML = `
    ${tabs("menu")}
    <h1>Quản lý menu</h1>
    <form id="pform" class="card form" novalidate>
      <h2 id="form-title">Thêm món mới</h2>
      <div class="two">
        <label>Tên món <input name="pname" maxlength="60" required /></label>
        <label>Giá (VNĐ) <input name="price" type="number" min="1000" max="1000000" step="500" inputmode="numeric" required /></label>
      </div>
      <div class="two">
        <label>Danh mục
          <select name="category">${CATEGORIES.map((c) => `<option>${esc(c)}</option>`).join("")}</select>
        </label>
        <label class="check"><input type="checkbox" name="available" checked /> Còn món</label>
      </div>
      <label>Mô tả ngắn <input name="description" maxlength="120" /></label>
      <p class="error" id="p-error" role="alert" hidden></p>
      <div class="actions">
        <button class="btn primary" type="submit" id="p-save">Thêm món</button>
        <button class="btn ghost" type="button" id="p-cancel" hidden>Hủy sửa</button>
      </div>
    </form>
    <div id="plist"></div>`;

  const form = wrap.querySelector("#pform");
  const $list = wrap.querySelector("#plist");
  const $err = wrap.querySelector("#p-error");
  const $title = wrap.querySelector("#form-title");
  const $save = wrap.querySelector("#p-save");
  const $cancel = wrap.querySelector("#p-cancel");
  let editingId = null;
  let armedDelete = null;
  let armTimer;

  const showError = (m) => {
    $err.textContent = m;
    $err.hidden = !m;
  };

  const resetForm = () => {
    editingId = null;
    form.reset();
    form.available.checked = true;
    $title.textContent = "Thêm món mới";
    $save.textContent = "Thêm món";
    $cancel.hidden = true;
    showError("");
  };

  const drawList = () => {
    if (!state.productsReady) {
      $list.innerHTML = `<p class="muted center">Đang tải menu...</p>`;
      return;
    }
    if (!state.products.length) {
      $list.innerHTML = `<div class="card notice"><p>Menu đang trống.</p>
        <button class="btn primary" data-seed>Nạp menu mẫu (${SEED_MENU.length} món)</button></div>`;
      return;
    }
    $list.innerHTML = `<div class="card">${state.products
      .map(
        (p) => `
      <div class="line ${p.available === false ? "is-off" : ""}">
        <div class="grow"><strong>${esc(p.name)}</strong>
          <div class="muted">${esc(p.category)} · ${fmtVND(p.price)}</div></div>
        <button class="btn small ghost" data-toggle="${esc(p.id)}">${p.available === false ? "Hết món" : "Còn món"}</button>
        <button class="btn small ghost" data-edit="${esc(p.id)}">Sửa</button>
        <button class="btn small ${armedDelete === p.id ? "danger" : "ghost"}" data-delete="${esc(p.id)}">${armedDelete === p.id ? "Chắc chắn xóa?" : "Xóa"}</button>
      </div>`
      )
      .join("")}</div>`;
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    showError("");
    const data = {
      name: form.pname.value.trim(),
      price: Number(form.price.value),
      category: form.category.value,
      description: form.description.value.trim(),
      available: form.available.checked,
    };
    if (!data.name) return showError("Vui lòng nhập tên món.");
    if (!Number.isInteger(data.price) || data.price < 1000 || data.price > 1000000)
      return showError("Giá phải là số nguyên từ 1.000 đến 1.000.000.");
    if (!CATEGORIES.includes(data.category)) return showError("Danh mục không hợp lệ.");

    $save.disabled = true;
    try {
      if (editingId) {
        await updateDoc(doc(db, "products", editingId), data);
        toast("Đã cập nhật món.", "success");
      } else {
        await addDoc(collection(db, "products"), { ...data, createdAt: serverTimestamp() });
        toast("Đã thêm món mới.", "success");
      }
      resetForm();
    } catch (err) {
      console.error(err);
      showError(friendlyError(err));
    } finally {
      $save.disabled = false;
    }
  });

  $cancel.addEventListener("click", resetForm);

  wrap.addEventListener("click", async (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    try {
      if (t.dataset.seed !== undefined) {
        t.disabled = true;
        const batch = writeBatch(db);
        SEED_MENU.forEach((p) => batch.set(doc(collection(db, "products")), { ...p, available: true, createdAt: serverTimestamp() }));
        await batch.commit();
        toast("Đã nạp menu mẫu.", "success");
      } else if (t.dataset.toggle) {
        const p = state.products.find((x) => x.id === t.dataset.toggle);
        if (p) await updateDoc(doc(db, "products", p.id), { available: p.available === false });
      } else if (t.dataset.edit) {
        const p = state.products.find((x) => x.id === t.dataset.edit);
        if (!p) return;
        editingId = p.id;
        form.pname.value = p.name || "";
        form.price.value = p.price ?? "";
        form.category.value = CATEGORIES.includes(p.category) ? p.category : CATEGORIES[0];
        form.description.value = p.description || "";
        form.available.checked = p.available !== false;
        $title.textContent = "Sửa món";
        $save.textContent = "Lưu thay đổi";
        $cancel.hidden = false;
        showError("");
        form.scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (t.dataset.delete) {
        const id = t.dataset.delete;
        if (armedDelete !== id) {
          armedDelete = id;
          clearTimeout(armTimer);
          armTimer = setTimeout(() => {
            armedDelete = null;
            drawList();
          }, 4000);
          return drawList();
        }
        clearTimeout(armTimer);
        armedDelete = null;
        await deleteDoc(doc(db, "products", id));
        if (editingId === id) resetForm();
        toast("Đã xóa món.", "success");
      }
    } catch (err) {
      console.error(err);
      toast(friendlyError(err), "error");
      drawList();
    }
  });

  drawList();
  const unsub = subscribe(drawList);
  return () => {
    unsub();
    clearTimeout(armTimer);
  };
}

/* ------------------------------------------------------------------ */
/* 3. Thống kê                                                         */
/* ------------------------------------------------------------------ */
export function renderAdminStats(root) {
  const wrap = mount(root);
  wrap.innerHTML = `${tabs("stats")}<h1>Thống kê</h1><div id="stats"><p class="muted center">Đang tải...</p></div>`;
  const $stats = wrap.querySelector("#stats");

  const draw = (orders) => {
    const today0 = startOfDay();
    const createdOf = (o) => toDate(o.createdAt) || new Date();
    const valid = orders.filter((o) => o.status !== "cancelled");
    const todayValid = valid.filter((o) => createdOf(o) >= today0);
    const revenueToday = todayValid.filter((o) => o.status === "done").reduce((s, o) => s + Number(o.total || 0), 0);
    const cancelled = orders.length - valid.length;
    const cancelRate = orders.length ? cancelled / orders.length : null;

    const withReady = orders.filter((o) => toDate(o.readyAt) && toDate(o.pickupTime));
    const onTime = withReady.filter((o) => toDate(o.readyAt) <= toDate(o.pickupTime)).length;
    const onTimeRate = withReady.length ? onTime / withReady.length : null;

    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = addDays(today0, -i);
      days.push({ d, count: valid.filter((o) => isSameDay(createdOf(o), d)).length });
    }
    const maxCount = Math.max(1, ...days.map((x) => x.count));

    const dishes = new Map();
    valid.forEach((o) => (o.items || []).forEach((i) => dishes.set(i.name, (dishes.get(i.name) || 0) + Number(i.qty || 0))));
    const top = [...dishes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const maxQty = Math.max(1, ...top.map((x) => x[1]));

    const pct = (v) => (v === null ? "—" : `${Math.round(v * 100)}%`);

    $stats.innerHTML = `
      <div class="kpis">
        <div class="card kpi"><span class="muted">Đơn hôm nay</span><strong>${todayValid.length}</strong></div>
        <div class="card kpi"><span class="muted">Doanh thu hôm nay<br><small>(đơn đã nhận)</small></span><strong>${fmtVND(revenueToday)}</strong></div>
        <div class="card kpi"><span class="muted">Sẵn sàng đúng giờ<br><small>(7 ngày, ${withReady.length} đơn)</small></span><strong>${pct(onTimeRate)}</strong></div>
        <div class="card kpi"><span class="muted">Tỷ lệ hủy<br><small>(7 ngày, ${orders.length} đơn)</small></span><strong>${pct(cancelRate)}</strong></div>
      </div>
      <div class="card">
        <h2>Số đơn 7 ngày gần nhất</h2>
        <div class="bars">${days
          .map(
            (x) => `<div class="bar-col"><span class="bar-val">${x.count}</span>
              <div class="bar" style="height:${Math.round((x.count / maxCount) * 100)}%"></div>
              <small>${esc(fmtDate(x.d))}</small></div>`
          )
          .join("")}</div>
      </div>
      <div class="card">
        <h2>Top 5 món bán chạy (7 ngày)</h2>
        ${
          top.length
            ? top
                .map(
                  ([name, qty]) => `<div class="hbar"><span class="grow">${esc(name)}</span>
              <div class="track"><div class="fill" style="width:${Math.round((qty / maxQty) * 100)}%"></div></div>
              <strong>${qty}</strong></div>`
                )
                .join("")
            : `<p class="muted">Chưa có dữ liệu.</p>`
        }
      </div>`;
  };

  const since = startOfDay(addDays(new Date(), -6));
  const unsub = onSnapshot(
    query(collection(db, "orders"), where("createdAt", ">=", Timestamp.fromDate(since)), orderBy("createdAt")),
    (snap) => draw(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (err) => {
      console.error(err);
      $stats.innerHTML = `<p class="error">${esc(friendlyError(err))}</p>`;
    }
  );
  return () => unsub();
}
